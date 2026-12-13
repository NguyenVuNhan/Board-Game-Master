import { expect, test, type Page } from '@playwright/test';
import {
  advanceToStep,
  confirm,
  deal,
  gmCard,
  nextButton,
  playersWithRole,
  roleOf,
  setPacing,
  setRole,
  setWolves,
  setupTable,
  startNight,
  stepHeading,
} from './helpers';

/** Steps through the remaining night turns and reveals dawn, waiting for each server transition. */
async function completeNight(gm: Page) {
  for (let i = 0; i < 25; i++) {
    const heading = await stepHeading(gm).innerText();
    const btn = nextButton(gm);
    await expect(btn).toBeEnabled();
    const label = await btn.innerText();
    await btn.tap();
    if (/Reveal dawn/.test(label)) {
      await confirm(gm);
      await expect(stepHeading(gm)).toBeHidden();
      return;
    }
    await expect(stepHeading(gm)).not.toHaveText(heading);
  }
  throw new Error('Did not reach dawn within 25 night steps');
}

// Covers: NIGHT-01, NIGHT-03, NIGHT-04, NIGHT-05, NIGHT-06, NIGHT-08, NIGHT-10, NIGHT-34, NIGHT-35, NIGHT-37
test('deal screen shows looked counts, More menu (Recovery & Restart), pacing hold, and Narrate', async ({
  browser,
}) => {
  const table = await setupTable(browser);
  const { gm } = table;

  await deal(gm);
  await expect(gm.getByText(/0\s*(of|\/)\s*6/i)).toBeVisible();

  // More -> Recovery shows and hides the recovery code.
  await gm.getByRole('button', { name: 'More' }).tap();
  await gm.getByRole('menuitem', { name: 'Recovery' }).tap();
  await expect(gm.getByText(table.code).or(gm.getByText(/recovery/i)).first()).toBeVisible();
  await gm.getByRole('button', { name: 'More' }).tap();
  await gm.getByRole('menuitem', { name: 'Hide recovery code' }).tap();

  // More -> Restart -> Cancel stays in DEAL.
  await gm.getByRole('button', { name: 'More' }).tap();
  await gm.getByRole('menuitem', { name: 'Restart' }).tap();
  await gm.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).tap();
  await expect(gm.getByRole('heading', { name: 'Everyone looks at their card' })).toBeVisible();

  // More -> Restart -> Confirm re-deals and players see "Your card is dealt".
  await gm.getByRole('button', { name: 'More' }).tap();
  await gm.getByRole('menuitem', { name: 'Restart' }).tap();
  await confirm(gm);
  await expect(table.players[0].getByRole('heading', { name: 'Your card is dealt' })).toBeVisible();

  // Start without waiting asks to confirm, then enters Night 1 with pacing ON.
  await gm.getByRole('button', { name: 'Start without waiting' }).tap();
  await confirm(gm);
  await expect(stepHeading(gm)).toBeVisible();

  // Pacing ON holds "Hold Ns"; toggling "8s per step" off enables "Next role" at once.
  await expect(gm.getByRole('button', { name: /^Hold \d+s$/ }).last()).toBeDisabled();
  await setPacing(gm, false);
  await expect(nextButton(gm)).toBeEnabled();

  // Narrate & Read again (when speechSynthesis is available).
  const narrateBtn = gm.getByRole('button', { name: 'Narrate' });
  if (await narrateBtn.isVisible().catch(() => false)) {
    await narrateBtn.tap();
    const readAgain = gm.getByRole('button', { name: 'Read again' });
    if (await readAgain.isVisible().catch(() => false)) {
      await readAgain.tap();
    }
  }
});

// Covers: NIGHT-07, NIGHT-14, NIGHT-22, NIGHT-23, NIGHT-30, NIGHT-32, NIGHT-33, NIGHT-35, NIGHT-37
test('Undo reverts Cupid link, Seer Inspect & Show the Seer opens/closes, Werewolves Target, and Dawn shows death', async ({
  browser,
}) => {
  const names = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam'];
  const table = await setupTable(browser, names);
  const { gm } = table;

  await setRole(gm, 'Cupid', true);
  await setRole(gm, 'Seer', true);
  await setRole(gm, 'Witch', false);
  await setRole(gm, 'Hunter', false);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  await startNight(gm);

  // Cupid links two Lovers; Undo reverts the second link.
  await advanceToStep(gm, 'Cupid');
  const [loverA, loverB] = names;
  await gmCard(gm, loverA).getByRole('button', { name: 'Link' }).tap();
  await expect(gmCard(gm, loverA).getByRole('button', { name: 'Linked' })).toHaveAttribute('aria-pressed', 'true');
  await gmCard(gm, loverB).getByRole('button', { name: 'Link' }).tap();
  await expect(gmCard(gm, loverB).getByRole('button', { name: 'Linked' })).toHaveAttribute('aria-pressed', 'true');

  await gm.getByRole('button', { name: 'Undo' }).tap();
  await expect(gmCard(gm, loverB).getByRole('button', { name: 'Link' })).toBeVisible();
  await gmCard(gm, loverB).getByRole('button', { name: 'Link' }).tap();
  await expect(gmCard(gm, loverB).getByRole('button', { name: 'Linked' })).toBeVisible();

  // Seer Inspects a player, opens "Show the Seer", closes with Done and backdrop.
  await advanceToStep(gm, 'Seer');
  const seers = await playersWithRole(gm, 'Seer', names);
  const inspectTarget = names.find((n) => !seers.includes(n))!;
  await gmCard(gm, inspectTarget).getByRole('button', { name: 'Inspect' }).tap();
  await expect(gmCard(gm, inspectTarget).getByRole('button', { name: 'Inspected' })).toBeVisible();

  await gm.getByRole('button', { name: 'Show the Seer' }).tap();
  await expect(gm.getByRole('dialog')).toBeVisible();
  await gm.getByRole('dialog').getByRole('button', { name: 'Done' }).tap();
  await expect(gm.getByRole('dialog')).toBeHidden();

  await gm.getByRole('button', { name: 'Show the Seer' }).tap();
  await expect(gm.getByRole('dialog')).toBeVisible();
  await gm.getByRole('dialog').tap({ position: { x: 4, y: 4 } });
  await expect(gm.getByRole('dialog')).toBeHidden();

  // Werewolves Target a non-wolf victim who is not one of the Lovers.
  await advanceToStep(gm, 'The Werewolves');
  const wolves = await playersWithRole(gm, 'Werewolf', names);
  const victim = names.find((n) => !wolves.includes(n) && n !== loverA && n !== loverB)!;
  await gmCard(gm, victim).getByRole('button', { name: 'Target' }).tap();

  await completeNight(gm);

  // Dawn/Day shows the death and Lovers' phones show "In love with" when peeking at their cards.
  await expect(gm.getByText('Day 1', { exact: true })).toBeVisible();
  await expect(gm.getByText(new RegExp(`${victim}.*devoured by Werewolves`))).toBeVisible();
  await table.player(loverA).getByRole('button', { name: 'Show for 8s' }).click();
  await expect(table.player(loverA).getByText(/In love with/i)).toBeVisible();
  await table.player(loverB).getByRole('button', { name: 'Show for 8s' }).click();
  await expect(table.player(loverB).getByText(/In love with/i)).toBeVisible();
});

// Covers: NIGHT-20, NIGHT-30, NIGHT-35, NIGHT-37
test('Witch heal saves the Werewolf victim so nobody dies', async ({ browser }) => {
  const names = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam'];
  const table = await setupTable(browser, names);
  const { gm } = table;

  await setRole(gm, 'Witch', true);
  await setRole(gm, 'Cupid', false);
  await setRole(gm, 'Seer', false);
  await setRole(gm, 'Hunter', false);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  await startNight(gm);

  await advanceToStep(gm, 'The Werewolves');
  const wolves = await playersWithRole(gm, 'Werewolf', names);
  const victim = names.find((n) => !wolves.includes(n))!;
  await gmCard(gm, victim).getByRole('button', { name: 'Target' }).tap();

  await advanceToStep(gm, 'Witch');
  await gm.getByRole('button', { name: 'Use heal potion' }).tap();
  await expect(gm.getByRole('button', { name: 'Healing' })).toHaveAttribute('aria-pressed', 'true');

  await completeNight(gm);
  await expect(gm.getByText('Day 1', { exact: true })).toBeVisible();
  await expect(gm.getByText('A peaceful night. Nobody died.')).toBeVisible();
});

// Covers: NIGHT-21, NIGHT-30, NIGHT-31, NIGHT-35, NIGHT-37
test('Witch poison kills a second player and Clear poison undoes it', async ({ browser }) => {
  const names = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam'];
  const table = await setupTable(browser, names);
  const { gm } = table;

  await setRole(gm, 'Witch', true);
  await setRole(gm, 'Cupid', false);
  await setRole(gm, 'Seer', false);
  await setRole(gm, 'Hunter', false);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  await startNight(gm);

  await advanceToStep(gm, 'The Werewolves');
  const wolves = await playersWithRole(gm, 'Werewolf', names);
  const victim = names.find((n) => !wolves.includes(n))!;
  await gmCard(gm, victim).getByRole('button', { name: 'Target' }).tap();

  await advanceToStep(gm, 'Witch');
  const poisonTarget = names.find((n) => n !== victim && !wolves.includes(n))!;
  await gmCard(gm, poisonTarget).getByRole('button', { name: 'Poison' }).tap();
  await expect(gm.getByRole('button', { name: 'Clear poison' })).toBeVisible();
  await gm.getByRole('button', { name: 'Clear poison' }).tap();
  await expect(gm.getByRole('button', { name: 'Clear poison' })).toBeHidden();

  await gmCard(gm, poisonTarget).getByRole('button', { name: 'Poison' }).tap();
  await completeNight(gm);

  await expect(gm.getByText('Day 1', { exact: true })).toBeVisible();
  await expect(gm.getByText(new RegExp(`${victim}.*devoured by Werewolves`))).toBeVisible();
  await expect(gm.getByText(new RegExp(`${poisonTarget}.*poisoned by the Witch`))).toBeVisible();
});

// Covers: NIGHT-11, NIGHT-12, NIGHT-13
test('Thief shows spare cards, takes a spare, undoes, and keeps the Thief card', async ({ browser }) => {
  const names = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
  const table = await setupTable(browser, names);
  const { gm } = table;

  await setRole(gm, 'Thief', true);
  await setRole(gm, 'Seer', false);
  await setRole(gm, 'Witch', false);
  await setRole(gm, 'Hunter', false);
  await setRole(gm, 'Cupid', false);
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);

  // Re-deal if the Thief or both Werewolves landed in the two spare cards so both Take and Keep are available.
  for (let attempt = 0; attempt < 15; attempt++) {
    const thieves = await playersWithRole(gm, 'Thief', names);
    const wolves = await playersWithRole(gm, 'Werewolf', names);
    if (thieves.length === 1 && wolves.length >= 1) break;
    const prevUndo = await gm.getByRole('button', { name: 'Undo' }).getAttribute('aria-label');
    await gm.getByRole('button', { name: 'More' }).tap();
    await gm.getByRole('menuitem', { name: 'Restart' }).tap();
    await confirm(gm);
    await expect(gm.getByRole('button', { name: 'Undo' })).not.toHaveAttribute('aria-label', prevUndo ?? '');
  }
  expect((await playersWithRole(gm, 'Thief', names)).length).toBe(1);
  expect((await playersWithRole(gm, 'Werewolf', names)).length).toBeGreaterThanOrEqual(1);

  await startNight(gm);
  await advanceToStep(gm, 'Thief');

  // Show the Thief opens and closes the spare-cards dialog.
  await gm.getByRole('button', { name: 'Show the Thief' }).tap();
  await expect(gm.getByRole('dialog')).toBeVisible();
  await gm.getByRole('dialog').getByRole('button', { name: 'Done' }).tap();
  await expect(gm.getByRole('dialog')).toBeHidden();

  // Take a spare swaps and advances; Undo returns to Thief; Keep the Thief card advances.
  await gm.getByRole('button', { name: /^Take / }).first().tap();
  await expect(stepHeading(gm)).toHaveText('The Werewolves');
  await gm.getByRole('button', { name: 'Undo' }).tap();
  await expect(stepHeading(gm)).toHaveText('Thief');
  await gm.getByRole('button', { name: 'Keep the Thief card' }).tap();
  await expect(stepHeading(gm)).toHaveText('The Werewolves');

  await completeNight(gm);
  await expect(gm.getByText('Day 1', { exact: true })).toBeVisible();
});

// Covers: NIGHT-15, NIGHT-16, NIGHT-17, NIGHT-18, NIGHT-19, NIGHT-24, NIGHT-25, NIGHT-26, NIGHT-28, NIGHT-29
test('expansion roles: Wild Child, Wolf-Hound, Defender, Little Girl, Father, Big Bad Wolf, Raven, Piper', async ({
  browser,
}) => {
  const names = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11'];
  const table = await setupTable(browser, names);
  const { gm } = table;

  await setWolves(gm, 1);
  for (const off of ['Seer', 'Witch', 'Hunter', 'Cupid']) {
    await setRole(gm, off, false);
  }
  for (const r of [
    'Defender',
    'Wolf-Hound',
    'Wild Child',
    'Little Girl',
    'Accursed Wolf-Father',
    'Big Bad Wolf',
    'Raven',
    'Piper',
  ]) {
    await setRole(gm, r, true);
  }
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  await startNight(gm);

  // Night 1 order: Wild Child -> Wolf-Hound -> Defender -> The Werewolves -> Big Bad Wolf -> Raven -> Piper.
  await advanceToStep(gm, 'Wild Child');
  const wildChildren = await playersWithRole(gm, 'Wild Child', names);
  const model = names.find((n) => !wildChildren.includes(n))!;
  await gmCard(gm, model).getByRole('button', { name: 'Role model' }).tap();
  await expect(gmCard(gm, model).getByRole('button', { name: 'Role model' })).toHaveAttribute('aria-pressed', 'true');

  // Wolf-Hound: side choice.
  await advanceToStep(gm, 'Wolf-Hound');
  await gm.getByRole('button', { name: 'Joins the Werewolves' }).tap();
  await expect(gm.getByRole('button', { name: 'Joins the Werewolves' })).toHaveAttribute('aria-pressed', 'true');

  // Defender: Protect.
  await advanceToStep(gm, 'Defender');
  await gmCard(gm, names[0]).getByRole('button', { name: 'Protect' }).tap();
  await expect(gmCard(gm, names[0]).getByRole('button', { name: 'Protected' })).toBeVisible();

  // Werewolves: Catch Little Girl (toggle on & off), then Target and Infect instead.
  await advanceToStep(gm, 'The Werewolves');
  const nonWolves: string[] = [];
  for (const n of names) {
    const r = await roleOf(gm, n);
    if (!/Werewolf|Wolf-Father|Big Bad Wolf|with the pack/i.test(r)) nonWolves.push(n);
  }
  await gm.getByRole('button', { name: /^Catch Little Girl/ }).tap();
  await expect(gm.getByRole('button', { name: /^Little Girl .* caught$/ })).toHaveAttribute('aria-pressed', 'true');
  await gm.getByRole('button', { name: /^Little Girl .* caught$/ }).tap();
  await expect(gm.getByRole('button', { name: /^Catch Little Girl/ })).toHaveAttribute('aria-pressed', 'false');

  await gmCard(gm, nonWolves[0]).getByRole('button', { name: 'Target' }).tap();
  const infectBtn = gm.getByRole('button', { name: /^Infect instead/ });
  await expect(infectBtn).toBeEnabled();
  await infectBtn.tap();
  await expect(gm.getByRole('button', { name: /infects/i })).toHaveAttribute('aria-pressed', 'true');

  // Big Bad Wolf: Devour and Nobody tonight.
  await advanceToStep(gm, 'Big Bad Wolf');
  await gmCard(gm, nonWolves[1]).getByRole('button', { name: 'Devour' }).tap();
  await expect(gmCard(gm, nonWolves[1]).getByRole('button', { name: 'Devour' })).toHaveAttribute('aria-pressed', 'true');
  await gm.getByRole('button', { name: 'Nobody tonight' }).tap();
  await expect(gm.getByRole('button', { name: 'Nobody tonight' })).toBeHidden();
  await gmCard(gm, nonWolves[1]).getByRole('button', { name: 'Devour' }).tap();

  // Raven: Mark and Nobody tonight.
  await advanceToStep(gm, 'Raven');
  await gmCard(gm, nonWolves[2]).getByRole('button', { name: 'Mark' }).tap();
  await expect(gmCard(gm, nonWolves[2]).getByRole('button', { name: 'Mark' })).toHaveAttribute('aria-pressed', 'true');
  await gm.getByRole('button', { name: 'Nobody tonight' }).tap();
  await expect(gm.getByRole('button', { name: 'Nobody tonight' })).toBeHidden();
  await gmCard(gm, nonWolves[2]).getByRole('button', { name: 'Mark' }).tap();

  // Piper: Charm two living players and verify charmed phones at day.
  await advanceToStep(gm, 'Piper');
  const pipers = await playersWithRole(gm, 'Piper', names);
  const charmTargets = names.filter((n) => !pipers.includes(n) && n !== nonWolves[1]).slice(0, 2);
  await gmCard(gm, charmTargets[0]).getByRole('button', { name: 'Charm' }).tap();
  await gmCard(gm, charmTargets[1]).getByRole('button', { name: 'Charm' }).tap();

  await completeNight(gm);
  await expect(gm.getByText('Day 1', { exact: true })).toBeVisible();
  await expect(table.player(charmTargets[0]).getByText(new RegExp(`The Raven marked ${nonWolves[2]}`))).toBeVisible();
  await table.player(charmTargets[0]).getByRole('button', { name: 'Show for 8s' }).click();
  await expect(table.player(charmTargets[0]).getByText(/Charmed by the Piper/i)).toBeVisible();
  await table.player(charmTargets[1]).getByRole('button', { name: 'Show for 8s' }).click();
  await expect(table.player(charmTargets[1]).getByText(/Charmed by the Piper/i)).toBeVisible();
});

// Covers: NIGHT-02, NIGHT-27
test('White Werewolf kills a fellow wolf on Night 2 and Day More menu toggles pacing', async ({ browser }) => {
  const names = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
  const table = await setupTable(browser, names);
  const { gm } = table;

  await setWolves(gm, 2);
  await setRole(gm, 'White Werewolf', true);
  for (const off of ['Seer', 'Witch', 'Hunter', 'Cupid']) {
    await setRole(gm, off, false);
  }
  await expect(gm.getByRole('button', { name: 'Deal the cards' })).toBeEnabled();
  await deal(gm);
  await startNight(gm);
  await completeNight(gm);

  // Day 1: More menu -> "8s per step" menuitemcheckbox toggles pacing on and back off.
  await expect(gm.getByText('Day 1', { exact: true })).toBeVisible();
  await gm.getByRole('button', { name: 'More' }).tap();
  const pacingToggle = gm.getByRole('menuitemcheckbox', { name: '8s per step' });
  await expect(pacingToggle).toHaveAttribute('aria-checked', 'false');
  await pacingToggle.tap();
  await gm.getByRole('button', { name: 'More' }).tap();
  await expect(pacingToggle).toHaveAttribute('aria-checked', 'true');
  await pacingToggle.tap();

  // Skip Captain election, then lynch a non-wolf player on Day 1 to enter Night 2.
  await gm.getByRole('button', { name: 'Play without a Captain' }).tap();
  const wolves = await playersWithRole(gm, 'Werewolf', names);
  const whiteWolves = await playersWithRole(gm, 'White Werewolf', names);
  const lynchTarget = names.find((n) => !wolves.includes(n) && !whiteWolves.includes(n))!;
  await gmCard(gm, lynchTarget).getByRole('button', { name: 'Lynch' }).tap();
  await confirm(gm);

  await expect(gm.getByText('Night 2', { exact: true })).toBeVisible();
  await expect(stepHeading(gm)).toBeVisible();
  await setPacing(gm, false);

  await advanceToStep(gm, 'White Werewolf');
  const fellowWolf = wolves[0];
  await gmCard(gm, fellowWolf).getByRole('button', { name: 'Kill' }).tap();
  await expect(gmCard(gm, fellowWolf).getByRole('button', { name: 'Kill' })).toHaveAttribute('aria-pressed', 'true');
  await completeNight(gm);

  await expect(gm.getByText('Day 2', { exact: true })).toBeVisible();
  await expect(gm.getByText(new RegExp(`${fellowWolf}.*torn apart by the White Werewolf`))).toBeVisible();
});
