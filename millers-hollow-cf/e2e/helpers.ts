import { expect, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';

/**
 * A table of phones in one room: the Game Master's phone (touch) and the players' phones.
 * Every journey starts from here so the specs read like the game: host, join, deal, play.
 */
export interface Table {
  code: string;
  gm: Page;
  players: Page[];
  /** A player's page by the name they joined with. */
  player(name: string): Page;
}

export type ShareMode = 'hang' | 'reject' | 'none';

const DEFAULT_NAMES = ['Linh', 'Bao', 'Alex', 'Mai', 'Huy', 'Sam'];

/** One phone. `share` controls navigator.share: real headless Chromium never resolves it ('hang'). */
export async function newPhone(
  browser: Browser,
  opts: { touch?: boolean; share?: ShareMode; lang?: 'en' | 'vi' } = {}
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    hasTouch: opts.touch ?? false,
    isMobile: opts.touch ?? false,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  await context.addInitScript(
    ({ share, lang }) => {
      // about:blank has no storage; only the app's own pages take the language.
      try {
        if (lang) localStorage.setItem('mh_lang', lang);
      } catch {
        // Not an app page.
      }
      if (share === 'reject') {
        navigator.share = () => Promise.reject(new DOMException('no share target', 'NotAllowedError'));
      } else if (share === 'none') {
        Object.defineProperty(navigator, 'share', { value: undefined });
      }
    },
    { share: opts.share ?? 'none', lang: opts.lang ?? 'en' }
  );
  return { context, page: await context.newPage() };
}

/** The GM opens the home page and hosts a new room. */
export async function hostGame(
  browser: Browser,
  gmName = 'Nhan',
  opts: { share?: ShareMode; mode?: 'GM' | 'NO_GM' } = {}
) {
  const { page } = await newPhone(browser, { touch: true, share: opts.share });
  await page.goto('/');
  await page.locator('#display-name').fill(gmName);
  await page.getByRole('button', { name: 'Host a new game' }).tap();
  await page.waitForURL(/\/room\//);
  const code = page.url().split('/room/')[1];
  await expect(page.getByRole('heading', { name: /players? joined/i })).toBeVisible();
  if (opts.mode === 'NO_GM') {
    await page.getByRole('button', { name: 'Join as a player' }).tap();
  }
  return { gm: page, code };
}

/** A player follows the invite link and joins with a name. */
export async function joinRoom(browser: Browser, code: string, name: string, opts: { share?: ShareMode } = {}) {
  const { page } = await newPhone(browser, { share: opts.share });
  await page.goto(`/room/${code}`);
  await page.locator('#display-name').fill(name);
  await page.getByRole('button', { name: 'Join the game' }).click();
  await expect(page.getByRole('heading', { name: /players? joined/i })).toBeVisible();
  return page;
}

/** Hosts a room and seats the named players; waits until the GM sees all of them. */
export async function setupTable(
  browser: Browser,
  names: string[] = DEFAULT_NAMES,
  opts: { share?: ShareMode } = {}
): Promise<Table> {
  const { gm, code } = await hostGame(browser, 'Nhan', opts);
  const players: Page[] = [];
  for (const n of names) players.push(await joinRoom(browser, code, n, opts));
  await expect(gm.getByRole('heading', { name: new RegExp(`^${names.length} players? joined$`, 'i') })).toBeVisible();
  return {
    code,
    gm,
    players,
    player: (name) => {
      const i = names.indexOf(name);
      if (i < 0) throw new Error(`No player named ${name}`);
      return players[i];
    },
  };
}

/** The lobby's deck section. */
export const deckSection = (gm: Page) => gm.locator('section[aria-labelledby=deck-heading]');

/** Lobby: switch a special role on or off by its English name ("Seer", "Big Bad Wolf", "Two Sisters"). */
export async function setRole(gm: Page, roleName: string, on: boolean) {
  const deck = deckSection(gm);
  const more = deck.getByRole('button', { name: /^More roles/ });
  if (await more.isVisible()) await more.tap();
  const toggle = deck.locator(`button[aria-pressed][aria-label^="${roleName},"]`);
  if ((await toggle.getAttribute('aria-pressed')) !== String(on)) await toggle.tap();
  await expect(toggle).toHaveAttribute('aria-pressed', String(on));
}

/** Lobby: set the werewolf count with the -/+ buttons. */
export async function setWolves(gm: Page, count: number) {
  const deck = deckSection(gm);
  for (let i = 0; i < 8; i++) {
    const shown = Number(await deck.locator('span[aria-live=polite]').first().innerText());
    if (shown === count) return;
    await deck.getByRole('button', { name: shown < count ? 'One more Werewolf' : 'One fewer Werewolf' }).tap();
    await expect(deck.locator('span[aria-live=polite]').first()).not.toHaveText(String(shown));
  }
  throw new Error(`Could not set wolves to ${count}`);
}

/** The confirmation sheet at the bottom of the GM console. */
export const confirmSheet = (gm: Page) => gm.getByRole('alertdialog');

/** Presses the confirm (last) button of the GM's confirmation sheet. */
export async function confirm(gm: Page) {
  const sheet = confirmSheet(gm);
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button').last().tap();
  await expect(sheet).toBeHidden();
}

/** Lobby -> deal. */
export async function deal(gm: Page) {
  await gm.getByRole('button', { name: 'Deal the cards' }).tap();
  await expect(gm.getByRole('heading', { name: 'Everyone looks at their card' })).toBeVisible();
}

/** Deal -> Night 1 without waiting for every player to peek. Turns 8-second pacing off by default. */
export async function startNight(gm: Page, opts: { pacing?: boolean } = {}) {
  await gm.getByRole('button', { name: /^(Start night 1|Start without waiting)$/ }).tap();
  await confirmIfAsked(gm);
  await expect(stepHeading(gm)).toBeVisible();
  if (!opts.pacing) await setPacing(gm, false);
}

/** The pacing toggle ("8s per step"): a toolbar pill at night. */
export async function setPacing(gm: Page, on: boolean) {
  const pill = gm.getByRole('button', { name: '8s per step' });
  if ((await pill.getAttribute('aria-pressed')) !== String(on)) await pill.tap();
  await expect(pill).toHaveAttribute('aria-pressed', String(on));
}

/** The current night step's title ("The Seer", "Cupid", "The Werewolves"). */
export const stepHeading = (gm: Page) => gm.locator('#night-step-heading');

/** The primary night action under the thumb (mobile bottom bar). */
export const nextButton = (gm: Page) => gm.getByRole('button', { name: /^(Next role|Reveal dawn|Hold \d+s)$/ }).last();

/** Advances one night step; on the last step it reveals dawn through the confirm sheet. */
export async function nextStep(gm: Page) {
  const btn = nextButton(gm);
  await expect(btn).toBeEnabled();
  const label = await btn.innerText();
  await btn.tap();
  // Dawn asks for confirmation when the night left something undone (no victim, no inspection).
  if (/Reveal dawn/.test(label)) await confirmIfAsked(gm);
}

/** Confirms the sheet if it opens within a moment; some actions only ask in certain states. */
export async function confirmIfAsked(gm: Page, waitMs = 1500) {
  const sheet = confirmSheet(gm);
  try {
    await sheet.waitFor({ state: 'visible', timeout: waitMs });
  } catch {
    return false;
  }
  await confirm(gm);
  return true;
}

/** Steps the night until the step title matches, failing if dawn comes first. */
export async function advanceToStep(gm: Page, title: string | RegExp) {
  for (let i = 0; i < 25; i++) {
    const now = await stepHeading(gm).innerText();
    if (typeof title === 'string' ? now === title : title.test(now)) return;
    const label = await nextButton(gm).innerText();
    if (/Reveal dawn/.test(label)) throw new Error(`Reached dawn before step ${title}`);
    await nextStep(gm);
    await expect(stepHeading(gm)).not.toHaveText(now);
  }
  throw new Error(`Never reached night step ${title}`);
}

/** Steps through the rest of the night and reveals dawn. */
export async function finishNight(gm: Page) {
  for (let i = 0; i < 25; i++) {
    if (!(await stepHeading(gm).isVisible().catch(() => false))) return;
    const before = await stepHeading(gm).innerText();
    await nextStep(gm);
    // Wait for the server's next state: a new step, or dawn (the step card goes away).
    await expect
      .poll(async () => ((await stepHeading(gm).isVisible().catch(() => false)) ? stepHeading(gm).innerText() : '#dawn'))
      .not.toBe(before);
  }
}

/** A player's card in the GM console grid. */
export const gmCard = (gm: Page, name: string): Locator =>
  gm
    .getByRole('list', { name: 'Players' })
    .getByRole('listitem')
    .filter({ has: gm.getByText(name, { exact: true }) });

/** Status badges that can sit between a player's name and their role on a GM card. */
const CARD_BADGES = new Set(['Wakes now', 'Charmed', 'Spared · no vote', 'offline']);

/** The role shown under a player's name in the GM grid ("Seer", "Werewolf"). */
export async function roleOf(gm: Page, name: string): Promise<string> {
  const lines = (await gmCard(gm, name).innerText())
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  return lines.slice(1).find((l) => !CARD_BADGES.has(l)) ?? '';
}

/** Names of the players whose GM card shows the given role. */
export async function playersWithRole(gm: Page, roleName: string, names: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const n of names) if ((await roleOf(gm, n)).startsWith(roleName)) out.push(n);
  return out;
}
