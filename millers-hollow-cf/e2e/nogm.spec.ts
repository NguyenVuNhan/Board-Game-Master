import { expect, test, type Page } from '@playwright/test';
import { hostGame, joinRoom, setRole, setWolves } from './helpers';

/**
 * Everyone plays: the host is dealt a card, their phone in the middle is the table voice,
 * and the night and the votes run from four phones with no Game Master.
 */

const sleepButton = (p: Page) => p.getByRole('button', { name: 'Tap to continue' });
const ballot = (p: Page) => p.locator('section[aria-labelledby=day-ballot-heading]');
/** The night turn is a full-screen panel; the host's table face also shows the call as a heading. */
const nightPanel = (p: Page) => p.locator('main div.fixed.inset-0');
const turnTitle = (p: Page, name: RegExp) => nightPanel(p).locator('h1').filter({ hasText: name });

/** The host's phone shows the table face; their own turn is behind "My card". */
async function hostToCard(host: Page) {
  const myCard = host.getByRole('button', { name: 'My card' });
  if (await myCard.isVisible().catch(() => false)) {
    await myCard.tap();
    // Wait for the card face: the dark tap target or the role's own panel.
    await sleepButton(host).or(nightPanel(host)).or(ballot(host)).first().waitFor({ timeout: 3000 }).catch(() => {});
  }
}

/** One pass over every phone: act if called, tap the dark screen if not. */
async function nightPass(phones: Page[], host: Page) {
  await hostToCard(host);
  for (const p of phones) {
    if (await sleepButton(p).isVisible().catch(() => false)) {
      await sleepButton(p).click({ force: true });
      continue;
    }
    // Scoped to the turn panel: the header and the table face also have aria-pressed toggles.
    const targets = nightPanel(p).locator('button[aria-pressed]:not([disabled])');
    if (await turnTitle(p, /^Seer$/).isVisible().catch(() => false)) {
      if (await targets.count()) await targets.first().click();
      const done = p.getByRole('button', { name: 'Done' });
      if (await done.isEnabled().catch(() => false)) await done.click();
    } else if (await turnTitle(p, /^Werewol/).isVisible().catch(() => false)) {
      if (await targets.count()) await targets.first().click();
    }
  }
}

test('everyone plays: the host is dealt a card and the table runs the night and the votes', async ({ browser }) => {
  test.setTimeout(240_000);
  const { gm: host, code } = await hostGame(browser, 'Nhan', { mode: 'NO_GM' });
  const others: Page[] = [];
  for (const n of ['Linh', 'Bao', 'Alex']) others.push(await joinRoom(browser, code, n));
  // The host counts as a player: four seats, no Game Master.
  await expect(host.getByRole('heading', { name: /^4 players joined$/i })).toBeVisible();

  await setWolves(host, 1);
  for (const r of ['Witch', 'Hunter', 'Cupid']) await setRole(host, r, false);
  await host.getByRole('button', { name: 'Deal the cards' }).tap();

  // The host's phone is the table face, never the GM console; the host has a card like everyone else.
  await expect(host.getByRole('button', { name: 'Start night 1' })).toBeVisible();
  await expect(host.locator('#night-step-heading')).toHaveCount(0);
  await host.getByRole('button', { name: 'Start night 1' }).tap();

  // Night: the Seer and the wolf act on their own phones; every other phone is a dark tap target.
  const phones = [host, ...others];
  let sawDecoy = false;
  await expect(async () => {
    await nightPass(phones, host);
    for (const p of others) {
      if (await sleepButton(p).isVisible().catch(() => false)) {
        sawDecoy = true;
        // A sleeping phone shows no role name at all.
        await expect(p.locator('main')).not.toContainText(/Seer|Werewolf/);
      }
    }
    // Dawn: the Captain vote opens on the living phones.
    const open = await Promise.all(others.map((p) => ballot(p).isVisible().catch(() => false)));
    expect(open.some(Boolean)).toBe(true);
  }).toPass({ timeout: 150_000, intervals: [1000] });
  expect(sawDecoy).toBe(true);

  // Day 1 opens with the Captain vote on every living phone, the host's included.
  await hostToCard(host);
  const voteFirst = async (p: Page) => {
    const choices = ballot(p).locator('button[aria-pressed]');
    if (await choices.count()) await choices.first().click();
  };
  await expect(async () => {
    for (const p of phones) await voteFirst(p);
    await hostToCard(host);
    await host.getByRole('button', { name: 'Back to the table' }).tap();
    await expect(host.getByRole('button', { name: 'Vote now' })).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 60_000, intervals: [1000] });

  // The host opens the lynch vote from the table face; everyone votes on their own phone.
  await host.getByRole('button', { name: 'Vote now' }).tap();
  await expect(async () => {
    await hostToCard(host);
    for (const p of phones) await voteFirst(p);
    const back = host.getByRole('button', { name: 'Back to the table' });
    if (await back.isVisible().catch(() => false)) await back.tap();
    // The count lands: night 2 falls, or the game is over and the host may deal again.
    await expect(
      host.getByText('Night 2').or(host.getByRole('button', { name: 'Play again, same group' })).first()
    ).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 60_000, intervals: [1000] });
});
