import { expect, test, type Page } from '@playwright/test';
import {
  confirm,
  deal,
  gmCard,
  nextButton,
  playersWithRole,
  setRole,
  setupTable,
  startNight,
  stepHeading,
} from './helpers';

const TEN_PLAYERS = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam', 'Tuan', 'Nga', 'Minh', 'Lan'];

/** Steps cleanly through a night until dawn/day arrives, waiting for each server transition. */
async function playThroughNight(gm: Page) {
  await expect(stepHeading(gm)).toBeVisible();
  for (let i = 0; i < 25; i++) {
    const btn = nextButton(gm);
    await expect(btn).toBeEnabled();
    const label = await btn.innerText();
    if (/Reveal dawn/.test(label)) {
      await btn.tap();
      await confirm(gm);
      await expect(stepHeading(gm)).toBeHidden();
      return;
    }
    const prevStep = await stepHeading(gm).innerText();
    await btn.tap();
    await expect(stepHeading(gm)).not.toHaveText(prevStep);
  }
  throw new Error('Night did not finish within 25 steps');
}

// Covers: DAY-20, DAY-21, DAY-22, DAY-23, DAY-24
test('player peeks at card, uses 8s show, opens role guide, and checks card at night', async ({ browser }) => {
  const table = await setupTable(browser);
  const { gm } = table;
  const p1 = table.players[0];

  await deal(gm);

  // DAY-20: Press & hold to peek -> role shows, GM looked count rises, release hides.
  const card = p1.locator('.card-scene');
  const box = await card.boundingBox();
  if (!box) throw new Error('Card bounding box not found');
  await p1.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p1.mouse.down();
  await p1.waitForTimeout(250);
  await expect(p1.locator('.card-inner.is-flipped')).toBeVisible();
  await expect(gm.getByText('1 of 6 have looked')).toBeVisible();
  await p1.mouse.up();
  await expect(p1.locator('.card-inner.is-flipped')).toBeHidden();

  // DAY-22: Show for 8s / Hide card
  await p1.getByRole('button', { name: 'Show for 8s' }).click();
  const hideBtn = p1.getByRole('button', { name: 'Hide card' });
  await expect(hideBtn).toHaveAttribute('aria-pressed', 'true');
  await hideBtn.click();
  await expect(p1.getByRole('button', { name: 'Show for 8s' })).toBeVisible();

  // DAY-21: Explain my role opens role guide on player's own role
  await p1.getByRole('button', { name: 'Explain my role' }).click();
  const dialog = p1.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /close/i }).click();
  await expect(dialog).toBeHidden();

  // DAY-24 & DAY-23: Check my card / Put the card away at night
  await startNight(gm);
  await p1.getByRole('button', { name: 'Check my card' }).click();
  await expect(p1.locator('.card-scene')).toBeVisible();
  await p1.getByRole('button', { name: 'Put the card away' }).click();
  await expect(p1.getByRole('button', { name: 'Check my card' })).toBeVisible();
});

// Covers: DAY-01, DAY-02, DAY-04, DAY-07, DAY-10, DAY-11, DAY-12, DAY-13, DAY-14, DAY-15, DAY-16, DAY-18, DAY-19
test('captain election, debate timer, and vote counter flows', async ({ browser }) => {
  const table = await setupTable(browser);
  const { gm } = table;

  await setRole(gm, 'Hunter', false);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  await startNight(gm);
  await playThroughNight(gm);

  // DAY-01 & DAY-02: Debate timer Start/Pause and 1-min defense
  await gm.getByRole('button', { name: 'Start' }).tap();
  await expect(gm.getByRole('button', { name: 'Pause' })).toBeVisible();
  await gm.getByRole('button', { name: 'Pause' }).tap();
  await expect(gm.getByRole('button', { name: 'Start' })).toBeVisible();
  await gm.getByRole('button', { name: '1-min defense' }).tap();
  await expect(gm.getByRole('timer')).toHaveText(/^0(1:00|0:5\d)$/);
  await expect(table.players[0].getByText(/Debate ends in/i)).toBeVisible();

  // DAY-07: Make captain -> crown shows on GM and player rosters
  await gmCard(gm, 'Linh').getByRole('button', { name: 'Make captain' }).tap();
  await expect(gm.locator('#vote-heading')).toBeVisible();
  await expect(gmCard(gm, 'Linh').getByLabel('Captain')).toBeVisible();
  await expect(table.players[0].getByLabel('Captain')).toBeVisible();

  // DAY-18: Zero votes -> Nobody is out -> Cancel (DAY-10)
  await gm.getByRole('button', { name: 'Nobody is out' }).tap();
  await gm.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).tap();
  await expect(gm.getByRole('alertdialog')).toBeHidden();

  // DAY-15 & DAY-19: Tie between two players -> Nobody is out or Lynch <name>
  await gm.getByRole('button', { name: 'One vote more for Linh' }).tap();
  await gm.getByRole('button', { name: 'One vote more for Bao' }).tap();
  await expect(gm.getByRole('button', { name: 'Nobody is out' })).toBeVisible();
  await expect(gm.getByRole('button', { name: 'Lynch Linh' })).toBeVisible();
  await expect(gm.getByRole('button', { name: 'Lynch Bao' })).toBeVisible();

  // DAY-14 & DAY-16: Subtract one vote -> single leader -> <name> has the most votes: Lynch
  await gm.getByRole('button', { name: 'One vote fewer for Bao' }).tap();
  await expect(gm.getByRole('button', { name: 'Linh has the most votes: Lynch' })).toBeVisible();

  // DAY-12: Clear resets votes
  const clearBtn = gm.getByRole('button', { name: 'Clear' });
  await clearBtn.tap();
  await expect(clearBtn).toBeDisabled();

  // DAY-13 & DAY-11: Captain crown vote -> single leader -> confirm -> night falls
  const crownBtn = gm.getByRole('button', { name: 'Linh votes for Alex' });
  await crownBtn.tap();
  await expect(crownBtn).toHaveAttribute('aria-pressed', 'true');
  await gm.getByRole('button', { name: 'Alex has the most votes: Lynch' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 2', { exact: true })).toBeVisible();
});

// Covers: DAY-04, DAY-18, DAY-11
test('play without a captain and zero votes leads to nobody is out and night', async ({ browser }) => {
  const table = await setupTable(browser);
  const { gm } = table;

  await deal(gm);
  await startNight(gm);
  await playThroughNight(gm);

  await gm.getByRole('button', { name: 'Play without a Captain' }).tap();
  await gm.getByRole('button', { name: 'Nobody is out' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 2', { exact: true })).toBeVisible();
});

// Covers: DAY-17
test('scapegoat is eliminated on a tie vote', async ({ browser }) => {
  const table = await setupTable(browser, TEN_PLAYERS);
  const { gm } = table;

  await setRole(gm, 'Scapegoat', true);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  const [scapegoat] = await playersWithRole(gm, 'Scapegoat', TEN_PLAYERS);
  const others = TEN_PLAYERS.filter((n) => n !== scapegoat);

  await startNight(gm);
  await playThroughNight(gm);

  await gm.getByRole('button', { name: 'Play without a Captain' }).tap();
  await gm.getByRole('button', { name: `One vote more for ${others[0]}` }).tap();
  await gm.getByRole('button', { name: `One vote more for ${others[1]}` }).tap();
  await gm.getByRole('button', { name: 'Eliminate the Scapegoat' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 2', { exact: true })).toBeVisible();
});

// Covers: DAY-05, DAY-08
test('stuttering judge signal triggers a second vote after lynch', async ({ browser }) => {
  const table = await setupTable(browser, TEN_PLAYERS);
  const { gm } = table;

  await setRole(gm, 'Stuttering Judge', true);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  const [judge] = await playersWithRole(gm, 'Stuttering Judge', TEN_PLAYERS);
  const hunters = await playersWithRole(gm, 'Hunter', TEN_PLAYERS);
  const target = TEN_PLAYERS.find((n) => n !== judge && !hunters.includes(n))!;

  await startNight(gm);
  await playThroughNight(gm);

  await gm.getByRole('button', { name: 'Play without a Captain' }).tap();
  await gm.getByRole('button', { name: 'The Judge gave their sign' }).tap();
  await expect(gm.getByText('Judge signalled: a second vote follows')).toBeVisible();

  await gmCard(gm, target).getByRole('button', { name: 'Lynch' }).tap();
  await confirm(gm);
  await expect(gmCard(gm, target)).toContainText('dead');
  await expect(gm.getByText('Day 1', { exact: true })).toBeVisible();
  await expect(gm.getByRole('heading', { name: /Day 1: debate and vote/i })).toBeVisible();
  await expect(gm.getByRole('button', { name: /Judge/i })).toBeHidden();
});

// Covers: DAY-06, DAY-08
test('hunter lynch opens shoot resolution and captain lynch opens successor resolution', async ({ browser }) => {
  const table = await setupTable(browser, TEN_PLAYERS);
  const { gm } = table;

  await setRole(gm, 'Hunter', true);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  const [hunter] = await playersWithRole(gm, 'Hunter', TEN_PLAYERS);
  const wolves = await playersWithRole(gm, 'Werewolf', TEN_PLAYERS);
  const [captain, shotTarget, successor] = TEN_PLAYERS.filter((n) => n !== hunter && !wolves.includes(n));

  await startNight(gm);
  await playThroughNight(gm);

  await gmCard(gm, captain).getByRole('button', { name: 'Make captain' }).tap();

  // Lynch Hunter -> Shoot resolution
  await gmCard(gm, hunter).getByRole('button', { name: 'Lynch' }).tap();
  await confirm(gm);
  await gmCard(gm, shotTarget).getByRole('button', { name: 'Shoot' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 2', { exact: true })).toBeVisible();

  // Next day: lynch Captain -> Make captain successor resolution
  await playThroughNight(gm);
  await gmCard(gm, captain).getByRole('button', { name: 'Lynch' }).tap();
  await confirm(gm);
  await gmCard(gm, successor).getByRole('button', { name: 'Make captain' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 3', { exact: true })).toBeVisible();
  await expect(gmCard(gm, successor).getByLabel('Captain')).toBeVisible();
});

// Covers: DAY-03, DAY-25, DAY-26, DAY-27, DAY-28, DAY-29
test('parity ends the game and chronicle supports share, play again, and back to lobby', async ({ browser }) => {
  const names = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam'];
  const table = await setupTable(browser, names, { share: 'reject' });
  const { gm, code } = table;

  await setRole(gm, 'Hunter', false);
  await setRole(gm, 'Cupid', false);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  const wolves = await playersWithRole(gm, 'Werewolf', names);
  const villagers = names.filter((n) => !wolves.includes(n));

  await startNight(gm);
  await playThroughNight(gm);
  await gm.getByRole('button', { name: 'Play without a Captain' }).tap();
  await gmCard(gm, villagers[0]).getByRole('button', { name: 'Lynch' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 2', { exact: true })).toBeVisible();

  await playThroughNight(gm);
  await gmCard(gm, villagers[1]).getByRole('button', { name: 'Lynch' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 3', { exact: true })).toBeVisible();

  // DAY-03: Parity (2 wolves vs 2 villagers) -> End game: Werewolves win
  await gm.getByRole('button', { name: 'End game: Werewolves win' }).tap();
  await confirm(gm);
  await expect(gm.getByRole('heading', { name: /The Werewolves Claim the Hollow/i })).toBeVisible();
  await expect(table.players[0].getByRole('heading', { name: /The Werewolves Claim the Hollow/i })).toBeVisible();

  // DAY-29: Share the tale (with share: 'reject' fallback to clipboard)
  await gm.getByRole('button', { name: 'Share the tale' }).tap();
  await expect(gm.getByRole('button', { name: 'Copied' })).toBeVisible();
  const clip = await gm.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain(`The tale of ${code}`);

  // DAY-27 & DAY-26: Play again, same group -> Not yet
  await gm.getByRole('button', { name: 'Play again, same group' }).tap();
  await gm.getByRole('button', { name: 'Not yet' }).tap();
  await expect(gm.getByRole('button', { name: 'Play again, same group' })).toBeVisible();

  // DAY-27 & DAY-25: Play again, same group -> Deal now -> back to DEAL for everyone
  await gm.getByRole('button', { name: 'Play again, same group' }).tap();
  await gm.getByRole('button', { name: 'Deal now' }).tap();
  await expect(gm.getByRole('heading', { name: 'Everyone looks at their card' })).toBeVisible();
  await expect(table.players[0].getByRole('heading', { name: 'Your card is dealt' })).toBeVisible();
});

// Covers: DAY-28
test('chronicle back to lobby returns GM and players to lobby', async ({ browser }) => {
  const names = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam'];
  const table = await setupTable(browser, names);
  const { gm } = table;

  await setRole(gm, 'Hunter', false);
  await setRole(gm, 'Cupid', false);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  const wolves = await playersWithRole(gm, 'Werewolf', names);
  const villagers = names.filter((n) => !wolves.includes(n));

  await startNight(gm);
  await playThroughNight(gm);
  await gm.getByRole('button', { name: 'Play without a Captain' }).tap();
  await gmCard(gm, villagers[0]).getByRole('button', { name: 'Lynch' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 2', { exact: true })).toBeVisible();

  await playThroughNight(gm);
  await gmCard(gm, villagers[1]).getByRole('button', { name: 'Lynch' }).tap();
  await confirm(gm);
  await expect(gm.getByText('Night 3', { exact: true })).toBeVisible();

  await gm.getByRole('button', { name: 'End game: Werewolves win' }).tap();
  await confirm(gm);

  await gm.getByRole('button', { name: 'Back to lobby' }).tap();
  await expect(gm.getByRole('heading', { name: /6 players joined/i })).toBeVisible();
  await expect(table.players[0].getByRole('heading', { name: /6 players joined/i })).toBeVisible();
});
