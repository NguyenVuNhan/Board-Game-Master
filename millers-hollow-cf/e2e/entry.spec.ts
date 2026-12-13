import { expect, test } from '@playwright/test';
import {
  deal,
  hostGame,
  joinRoom,
  newPhone,
  setupTable,
} from './helpers';

// Covers: ENTRY-02, ENTRY-03, ENTRY-04, ENTRY-06, ENTRY-24, ENTRY-25, ENTRY-26, ENTRY-27, ENTRY-28
test('global chrome switches language, toggles ambience, dismisses toast, and browses role guide', async ({ browser }) => {
  const { page } = await newPhone(browser);
  await page.goto('/');

  // Language switch EN -> VI -> EN (ENTRY-02)
  const langBtn = page.getByRole('button', { name: 'VI' });
  await expect(page.getByRole('button', { name: 'Host a new game' })).toBeVisible();
  await langBtn.click();
  await expect(page.getByRole('button', { name: 'EN' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Host a new game' })).toBeHidden();
  await page.getByRole('button', { name: 'EN' }).click();
  await expect(page.getByRole('button', { name: 'Host a new game' })).toBeVisible();

  // Ambience toggle aria-pressed + toast dismiss (ENTRY-03, ENTRY-06)
  const ambienceBtn = page.getByRole('button', { name: /Ambience/i });
  await expect(ambienceBtn).toHaveAttribute('aria-pressed', 'false');
  await ambienceBtn.click();
  await expect(ambienceBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Night ambience active')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByText('Night ambience active')).toBeHidden();

  // Role guide opens from header, switches tabs, opens a role, closes by X and backdrop (ENTRY-04, ENTRY-24..28)
  await page.getByRole('button', { name: 'Open the role guide' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const allRolesTab = dialog.getByRole('tab', { name: /^All roles/i });
  await expect(allRolesTab).toHaveAttribute('aria-selected', 'true');

  // Open a role card -> switches to Selected role tab
  await dialog.getByRole('button', { name: /Seer/i }).first().click();
  const selectedTab = dialog.getByRole('tab', { name: /Selected role/i });
  await expect(selectedTab).toHaveAttribute('aria-selected', 'true');

  // Switch back to All roles tab
  await allRolesTab.click();
  await expect(allRolesTab).toHaveAttribute('aria-selected', 'true');

  // Close by X
  await dialog.getByRole('button', { name: 'Close role guide' }).click();
  await expect(dialog).toBeHidden();

  // Re-open and close by backdrop click (widen past max-w-md so the backdrop is visible beside the drawer)
  await page.setViewportSize({ width: 800, height: 844 });
  await page.getByRole('button', { name: 'Open the role guide' }).click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
});

// Covers: ENTRY-01, ENTRY-06, ENTRY-07, ENTRY-11, ENTRY-12, ENTRY-21, ENTRY-22, ENTRY-23
test('host a game, join by room code and invite link, copy header link, and use invite modal', async ({ browser }) => {
  const { gm, code } = await hostGame(browser, 'Nhan');

  // Header room-code copy: clipboard holds /room/<code>, toast shows and can be dismissed (ENTRY-01, ENTRY-06)
  await gm.getByRole('button', { name: new RegExp(`Copy invite link for room ${code}`) }).tap();
  await expect(gm.getByText(`Copied invite link (${code})`)).toBeVisible();
  const headerCopied = await gm.evaluate(() => navigator.clipboard.readText());
  expect(headerCopied).toContain(`/room/${code}`);
  await gm.getByRole('button', { name: 'Dismiss' }).tap();
  await expect(gm.getByText(`Copied invite link (${code})`)).toBeHidden();

  // Lobby Invite modal: shows code, Copy link fills clipboard, closes by X and backdrop (ENTRY-21, ENTRY-22, ENTRY-23)
  await gm.getByRole('button', { name: 'Invite', exact: true }).tap();
  const shareDialog = gm.getByRole('dialog');
  await expect(shareDialog).toBeVisible();
  await expect(shareDialog.getByText(code)).toBeVisible();
  await shareDialog.getByRole('button', { name: 'Copy link' }).tap();
  await expect(gm.getByText(`Copied invite link (${code})`)).toBeVisible();
  const modalCopied = await gm.evaluate(() => navigator.clipboard.readText());
  expect(modalCopied).toContain(`/room/${code}`);
  await shareDialog.getByRole('button', { name: 'Close invite' }).tap();
  await expect(shareDialog).toBeHidden();

  await gm.getByRole('button', { name: 'Invite', exact: true }).tap();
  await expect(shareDialog).toBeVisible();
  await gm.mouse.click(10, 10);
  await expect(shareDialog).toBeHidden();

  // Join by typing room code on home (ENTRY-12)
  const { page: p1 } = await newPhone(browser);
  await p1.goto('/');
  await p1.locator('#display-name').fill('Linh');
  await p1.getByLabel(/Room code/i).fill(code);
  await p1.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(p1.getByRole('heading', { name: /players? joined/i })).toBeVisible();

  // Join from an invite link (ENTRY-07)
  const p2 = await joinRoom(browser, code, 'Bao');
  await expect(p2.getByRole('heading', { name: /players? joined/i })).toBeVisible();
  await expect(gm.getByRole('heading', { name: /^2 players joined$/i })).toBeVisible();
});

// Covers: ENTRY-08, ENTRY-09, ENTRY-10, ENTRY-18, ENTRY-19, ENTRY-20
test('GM shows recovery code and a new GM phone takes over the room', async ({ browser }) => {
  const { gm, code } = await hostGame(browser, 'Nhan');

  // Show and hide recovery code in lobby (ENTRY-19, ENTRY-20)
  await gm.getByRole('button', { name: 'Show recovery code' }).tap();
  const codeBtn = gm.getByRole('button', { name: /Recovery code .* Tap to hide\./i });
  await expect(codeBtn).toBeVisible();
  const recoveryCode = (await codeBtn.innerText()).trim();
  expect(recoveryCode).toHaveLength(8);
  await codeBtn.tap();
  await expect(gm.getByRole('button', { name: 'Show recovery code' })).toBeVisible();

  // New GM phone opens invite link, toggles recovery form, tests Back, then takes over (ENTRY-08, ENTRY-09, ENTRY-10)
  const { page: newGm } = await newPhone(browser, { touch: true });
  await newGm.goto(`/room/${code}`);
  await newGm.getByRole('button', { name: "I'm the Game Master of this room" }).tap();
  await expect(newGm.getByRole('button', { name: 'Take over' })).toBeVisible();
  await newGm.getByRole('button', { name: 'Back' }).tap();
  await expect(newGm.getByRole('button', { name: 'Join the game' })).toBeVisible();

  await newGm.getByRole('button', { name: "I'm the Game Master of this room" }).tap();
  await newGm.getByLabel('Recovery code').fill(recoveryCode);
  await newGm.getByRole('button', { name: 'Take over' }).tap();

  // New GM becomes GM; old GM phone is refused and Back to start returns home (ENTRY-18)
  await expect(newGm.getByRole('heading', { name: /players? joined/i })).toBeVisible();
  await expect(gm.getByRole('button', { name: 'Back to start' })).toBeVisible();
  await gm.getByRole('button', { name: 'Back to start' }).tap();
  await expect(gm.getByRole('button', { name: 'Host a new game' })).toBeVisible();
});

// Covers: ENTRY-18
test('a kicked player sees the refusal and Back to start returns home', async ({ browser }) => {
  const table = await setupTable(browser, ['Linh', 'Bao']);
  const { gm } = table;
  const linh = table.player('Linh');

  // GM kicks Linh from the lobby (inline confirm: X then "Remove")
  await gm.getByRole('button', { name: /Remove Linh/i }).tap();
  await gm.getByRole('button', { name: 'Remove', exact: true }).tap();

  // Live lobby shows the removed alert; reloading triggers the KICKED refusal screen with Back to start
  await expect(linh.getByRole('alert')).toContainText(/removed you from this room/i);
  await linh.reload();
  await expect(linh.getByRole('button', { name: 'Back to start' })).toBeVisible();
  await linh.getByRole('button', { name: 'Back to start' }).click();
  await expect(linh.getByRole('button', { name: 'Host a new game' })).toBeVisible();
});

// Covers: ENTRY-14, ENTRY-15, ENTRY-16, ENTRY-17
test('latecomer sees waiting for seat and can toggle GM recovery or cancel home', async ({ browser }) => {
  const table = await setupTable(browser);
  await deal(table.gm);

  const { page: latecomer } = await newPhone(browser);
  await latecomer.goto(`/room/${table.code}`);
  await latecomer.locator('#display-name').fill('Latecomer');
  await latecomer.getByRole('button', { name: 'Join the game' }).click();

  await expect(latecomer.getByText(/Waiting for your seat/i)).toBeVisible();
  await latecomer.getByRole('button', { name: "I'm the Game Master on a new device" }).click();
  await expect(latecomer.getByRole('button', { name: 'Take over' })).toBeVisible();
  await latecomer.getByRole('button', { name: 'Back to waiting' }).click();
  await expect(latecomer.getByText(/Waiting for your seat/i)).toBeVisible();

  await latecomer.getByRole('button', { name: 'Cancel' }).click();
  await expect(latecomer.getByRole('button', { name: 'Host a new game' })).toBeVisible();
});

// Covers: ENTRY-13
test('past games appear on home from localStorage and Clear removes them', async ({ browser }) => {
  const { context, page } = await newPhone(browser);
  await context.addInitScript(() => {
    localStorage.setItem(
      'mh_history',
      JSON.stringify([
        {
          id: 'MH-TEST-1',
          roomCode: 'MH-TEST',
          endedAt: Date.now() - 60_000,
          title: 'The Village Triumphs',
          team: 'VILLAGE',
          players: 6,
          myRole: 'SEER',
          won: true,
        },
      ])
    );
  });

  await page.goto('/');
  await expect(page.getByText('The Village Triumphs')).toBeVisible();
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByText('The Village Triumphs')).toBeHidden();
});
