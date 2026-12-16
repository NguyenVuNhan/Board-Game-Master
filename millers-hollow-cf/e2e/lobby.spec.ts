import { expect, test } from '@playwright/test';
import {
  deal,
  deckSection,
  hostGame,
  joinRoom,
  newPhone,
  setRole,
  setupTable,
  setWolves,
} from './helpers';

// Covers: LOBBY-01, LOBBY-02, LOBBY-03, LOBBY-12, LOBBY-16
test('invite modal, GM recovery code, deal gate below 4 players, and player removal', async ({ browser }) => {
  const { gm, code } = await hostGame(browser);

  // LOBBY-16: GM recovery code can be shown and hidden in the lobby.
  const showRecovery = gm.getByRole('button', { name: 'Show recovery code' });
  await expect(showRecovery).toBeVisible();
  await showRecovery.tap();
  const recoveryCodeBtn = gm.getByRole('button', { name: /^Recovery code .* Tap to hide\.$/ });
  await expect(recoveryCodeBtn).toBeVisible();
  await expect(recoveryCodeBtn).toHaveText(/^[A-Z0-9]{8}$/);
  await recoveryCodeBtn.tap();
  await expect(showRecovery).toBeVisible();

  // LOBBY-01: Invite button opens the share dialog and can be closed.
  await gm.getByRole('button', { name: 'Invite', exact: true }).tap();
  const dialog = gm.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /close/i }).tap();
  await expect(dialog).toBeHidden();

  // LOBBY-12: Deal is disabled below 4 players with blocker text.
  const dealBtn = gm.getByRole('button', { name: 'Deal the cards' });
  await expect(dealBtn).toBeDisabled();
  await expect(gm.getByText('Need at least 4 players to deal (0 joined).')).toBeVisible();

  // Join 6 players; Deal becomes enabled.
  const names = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam'];
  const players = [];
  for (const n of names) players.push(await joinRoom(browser, code, n));
  await expect(gm.getByRole('heading', { name: '6 players joined' })).toBeVisible();
  await expect(dealBtn).toBeEnabled();

  // LOBBY-02 & LOBBY-03: Remove a player (X then Remove) and that player sees the removal alert.
  await gm.getByRole('button', { name: 'Remove Sam' }).tap();
  await gm.getByRole('button', { name: 'Remove', exact: true }).tap();
  await expect(gm.getByRole('heading', { name: '5 players joined' })).toBeVisible();
  await expect(players[5].getByRole('alert')).toContainText('The Game Master removed you from this room');
});

// Covers: LOBBY-04, LOBBY-06, LOBBY-07, LOBBY-08, LOBBY-09, LOBBY-11, LOBBY-12
test('quick-start preset grows with joins, hand edit clears preset, wolf controls, and more roles', async ({
  browser,
}) => {
  const { gm, code } = await hostGame(browser);
  const deck = deckSection(gm);

  // LOBBY-04: Tap Classic in an empty lobby -> stays selected as players join.
  const classicBtn = deck.getByRole('button', { name: 'Classic' });
  await classicBtn.tap();
  await expect(classicBtn).toHaveAttribute('aria-pressed', 'true');

  const joinNames = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam', 'Tuan'];
  const players = [];
  for (let i = 0; i < joinNames.length; i++) {
    players.push(await joinRoom(browser, code, joinNames[i]));
    await expect(classicBtn).toHaveAttribute('aria-pressed', 'true');
    if (i === 4) {
      await expect(deck.locator('button[aria-pressed][aria-label^="Hunter,"]')).toHaveAttribute('aria-pressed', 'true');
    } else if (i === 5) {
      await expect(deck.locator('button[aria-pressed][aria-label^="Cupid,"]')).toHaveAttribute('aria-pressed', 'true');
    } else if (i === 6) {
      await expect(deck.locator('button[aria-pressed][aria-label^="Little Girl,"]')).toHaveAttribute(
        'aria-pressed',
        'true'
      );
    }
  }

  // LOBBY-09: Hand edit (toggle Thief) clears the preset, shows "In play" on a player's phone, and survives next join.
  await setRole(gm, 'Thief', true);
  await expect(classicBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(deckSection(players[0]).locator('button[aria-label^="Thief,"]')).toContainText('In play');

  await joinRoom(browser, code, 'Khanh');
  await expect(deck.locator('button[aria-pressed][aria-label^="Thief,"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(classicBtn).toHaveAttribute('aria-pressed', 'false');

  // LOBBY-06, LOBBY-07, LOBBY-08: Werewolf -/+ and "Use N" suggestion.
  await setWolves(gm, 3);
  await setWolves(gm, 2);
  await setWolves(gm, 3);
  const useSuggested = deck.getByRole('button', { name: /^Use \d+$/ });
  await expect(useSuggested).toBeVisible();
  await useSuggested.tap();
  await expect(useSuggested).toBeHidden();

  // LOBBY-11: More roles expands and collapses (aria-expanded).
  const collapseBtn = deck.getByRole('button', { name: 'Show fewer roles' });
  await expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
  await collapseBtn.tap();
  const expandBtn = deck.getByRole('button', { name: /^More roles/ });
  await expect(expandBtn).toHaveAttribute('aria-expanded', 'false');

  // LOBBY-12: Deal the cards is enabled and transitions out of lobby.
  await deal(gm);
});

// Covers: LOBBY-05, LOBBY-10
test('role info button opens the role guide on that role', async ({ browser }) => {
  const table = await setupTable(browser);
  const { gm } = table;
  const deck = deckSection(gm);

  // LOBBY-05: Explain Werewolf
  await deck.getByRole('button', { name: 'Explain Werewolf' }).tap();
  const dialog = gm.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Werewolf');
  await dialog.getByRole('button', { name: /close/i }).tap();
  await expect(dialog).toBeHidden();

  // LOBBY-10: Explain Seer
  await deck.getByRole('button', { name: 'Explain Seer' }).tap();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Seer');
  await dialog.getByRole('button', { name: /close/i }).tap();
  await expect(dialog).toBeHidden();
});

// Covers: LOBBY-13, LOBBY-15
test('seat request after deal: GM gives offline player seat to new device', async ({ browser }) => {
  const table = await setupTable(browser);
  const { gm, code } = table;

  await deal(gm);

  // Sam's phone goes offline; Huy also goes offline so other offline seat button (LOBBY-15) is rendered.
  await table.player('Sam').context().close();
  await table.player('Huy').context().close();

  // A new device joins with Sam's name.
  const { page: newDevice } = await newPhone(browser);
  await newDevice.goto(`/room/${code}`);
  await newDevice.locator('#display-name').fill('Sam');
  await newDevice.getByRole('button', { name: 'Join the game' }).click();

  const requests = gm.locator('section[aria-label="Seat requests"]');
  await expect(requests).toBeVisible();
  await expect(requests.getByRole('button', { name: 'Huy', exact: true })).toBeVisible();

  await requests.getByRole('button', { name: 'Give Sam’s seat' }).tap();
  await expect(requests).toBeHidden();
  await expect(newDevice.getByRole('heading', { name: 'Your card is dealt' })).toBeVisible();
});

// Covers: LOBBY-14
test('seat request after deal: GM turns down seat request', async ({ browser }) => {
  const table = await setupTable(browser);
  const { gm, code } = table;

  await deal(gm);

  await table.player('Sam').context().close();

  const { page: newDevice } = await newPhone(browser);
  await newDevice.goto(`/room/${code}`);
  await newDevice.locator('#display-name').fill('Sam');
  await newDevice.getByRole('button', { name: 'Join the game' }).click();

  const requests = gm.locator('section[aria-label="Seat requests"]');
  await expect(requests).toBeVisible();
  await requests.getByRole('button', { name: 'Turn down' }).tap();
  await expect(requests).toBeHidden();
  await expect(newDevice.getByRole('alert')).toBeVisible();
});
