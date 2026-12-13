import type { RoleId, RoomState, TableRules } from './types';

/** How the app played before table rules existed. An absent rule means this value. */
export const TABLE_RULE_DEFAULTS: Required<TableRules> = {
  hunterMayHoldFire: false,
  hunterShotWhen: 'any',
  hunterPreAims: false,
  seerSees: 'card',
  witchSelfHeal: 'any',
  witchOnePotionPerNight: false,
  witchSeesVictim: 'always',
  witchCanHealCaughtLittleGirl: true,
  doubleSaveKills: false,
  revealOnDeath: false,
  lastWords: 'off',
  elderPowerLoss: 'byVillage',
  elderSparesHunter: false,
  tieVote: 'nobody',
  allowNoLynch: true,
  captainVoteWeight: 2,
  captainMayDestroyBadge: false,
  idiotSparedRevote: false,
  scapegoatPicksVoters: false,
  wolvesAutoWinAtParity: false,
  wolvesMayBitePackmate: false,
  noWolfKillNight1: false,
  wolfSelfDestruct: false,
  infectedKeepsPower: true,
  thiefMustTakeAnyWolf: false,
  littleGirlPeeksFromNight2: false,
  cupidMayLinkSelf: true,
  loversSeeRoles: false,
  cupidWinsWithMixedLovers: false,
  defenderMayProtectSelf: true,
  defenderMayRepeat: false,
};

/** The rule in force: the table's choice, else the default. */
export function tableRule<K extends keyof TableRules>(
  state: Pick<RoomState, 'tableRules'>,
  key: K
): Required<TableRules>[K] {
  const v = state.tableRules?.[key];
  return (v === undefined ? TABLE_RULE_DEFAULTS[key] : v) as Required<TableRules>[K];
}

export type TableRuleGroup = 'deaths' | 'votes' | 'wolves' | 'seer' | 'witch' | 'hunter' | 'others';

export interface TableRuleOption {
  value: string | number | boolean;
  /** English label; the client translates it with t(). */
  label: string;
}

export interface TableRuleDef {
  key: keyof TableRules;
  group: TableRuleGroup;
  /** English label; the client translates it with t(). */
  label: string;
  /** One line of help, English. */
  help: string;
  /** Booleans are a switch; anything else a segmented choice. */
  options?: TableRuleOption[];
  /** Shown only when one of these roles is in the deck. Absent: always shown. */
  roles?: RoleId[];
}

const WOLF_DECK: RoleId[] = ['werewolf', 'accursed_wolf_father', 'big_bad_wolf', 'white_werewolf'];

/** Display order of the lobby's Table rules section. */
export const TABLE_RULE_DEFS: TableRuleDef[] = [
  // Deaths and cards
  { key: 'revealOnDeath', group: 'deaths', label: "Reveal a dead player's card", help: 'Off: cards stay face down until the game ends.' },
  {
    key: 'lastWords',
    group: 'deaths',
    label: 'Last words',
    help: 'Remind the GM to let the dead speak once.',
    options: [
      { value: 'off', label: 'Off' },
      { value: 'lynched', label: 'Lynched players' },
      { value: 'lynchedAndNight1', label: 'Lynched + Night 1 victims' },
    ],
  },
  // Votes and Captain
  {
    key: 'tieVote',
    group: 'votes',
    label: 'On a tied vote',
    help: 'A living Scapegoat still takes the blame first.',
    options: [
      { value: 'nobody', label: 'Nobody dies' },
      { value: 'revote', label: 'Revote between the tied' },
      { value: 'captain', label: 'Captain decides' },
    ],
  },
  { key: 'allowNoLynch', group: 'votes', label: 'The village may vote for nobody', help: 'Off: the day ends with an elimination unless the vote ties.' },
  {
    key: 'captainVoteWeight',
    group: 'votes',
    label: "Captain's vote counts",
    help: 'The official Captain counts twice.',
    options: [
      { value: 2, label: '2 votes' },
      { value: 1.5, label: '1.5 votes' },
      { value: 1, label: '1 vote, breaks ties' },
    ],
  },
  { key: 'captainMayDestroyBadge', group: 'votes', label: 'A dying Captain may tear up the badge', help: 'Instead of naming a successor.' },
  { key: 'idiotSparedRevote', group: 'votes', label: 'Revote after sparing the Village Idiot', help: 'Off: the day ends.', roles: ['village_idiot'] },
  { key: 'scapegoatPicksVoters', group: 'votes', label: "The Scapegoat picks tomorrow's voters", help: 'The official New Moon rule.', roles: ['scapegoat'] },
  // Werewolves
  { key: 'wolvesAutoWinAtParity', group: 'wolves', label: 'Wolves win at parity', help: 'Off: the GM calls it, or the wolves must kill everyone.', roles: WOLF_DECK },
  { key: 'noWolfKillNight1', group: 'wolves', label: 'No wolf kill on Night 1', help: 'The pack only meets on the first night.', roles: WOLF_DECK },
  { key: 'wolvesMayBitePackmate', group: 'wolves', label: 'Wolves may bite a packmate', help: 'Off: the pack never hunts its own.', roles: WOLF_DECK },
  { key: 'wolfSelfDestruct', group: 'wolves', label: 'A wolf may self-destruct by day', help: 'Reveals, dies, and night falls at once.', roles: WOLF_DECK },
  { key: 'infectedKeepsPower', group: 'wolves', label: 'An infected player keeps their power', help: 'Off: they become a plain werewolf.', roles: ['accursed_wolf_father'] },
  // Seer
  {
    key: 'seerSees',
    group: 'seer',
    label: 'The Seer sees',
    help: 'Team only: wolf or not wolf.',
    roles: ['seer'],
    options: [
      { value: 'card', label: 'The exact card' },
      { value: 'team', label: 'Team only' },
    ],
  },
  // Witch
  {
    key: 'witchSelfHeal',
    group: 'witch',
    label: 'The Witch may heal herself',
    help: 'When the wolves attack her.',
    roles: ['witch'],
    options: [
      { value: 'any', label: 'Any night' },
      { value: 'night1', label: 'Night 1 only' },
      { value: 'never', label: 'Never' },
    ],
  },
  { key: 'witchOnePotionPerNight', group: 'witch', label: 'One potion per night', help: 'Off: she may heal and poison the same night.', roles: ['witch'] },
  {
    key: 'witchSeesVictim',
    group: 'witch',
    label: "The Witch learns the wolves' victim",
    help: 'Whether the GM shows her who was attacked.',
    roles: ['witch'],
    options: [
      { value: 'always', label: 'Always' },
      { value: 'whileHeal', label: 'While she has the heal' },
      { value: 'never', label: 'Never' },
    ],
  },
  { key: 'witchCanHealCaughtLittleGirl', group: 'witch', label: 'The Witch may save a caught Little Girl', help: 'The Defender never can.', roles: ['witch'] },
  { key: 'doubleSaveKills', group: 'witch', label: 'Shield + heal on the same player kills them', help: 'Off: the Witch cannot heal a shielded victim.', roles: ['witch'] },
  // Hunter
  { key: 'hunterMayHoldFire', group: 'hunter', label: 'Hunter may hold fire', help: 'Off = the Hunter must shoot (official rule).', roles: ['hunter'] },
  {
    key: 'hunterShotWhen',
    group: 'hunter',
    label: 'The Hunter shoots when',
    help: 'Which deaths give the final shot.',
    roles: ['hunter'],
    options: [
      { value: 'any', label: 'Any death' },
      { value: 'notPoisoned', label: 'Not if poisoned' },
      { value: 'lynchOnly', label: 'Only if lynched' },
    ],
  },
  { key: 'hunterPreAims', group: 'hunter', label: 'The Hunter aims at night', help: 'Wakes each night to pin a target, shot on death.', roles: ['hunter'] },
  {
    key: 'elderPowerLoss',
    group: 'others',
    label: "The Elder's death strips powers",
    help: "Every villager loses their power.",
    roles: ['elder'],
    options: [
      { value: 'byVillage', label: 'If the village killed him' },
      { value: 'anyDeath', label: 'On any death' },
      { value: 'never', label: 'Never' },
    ],
  },
  { key: 'elderSparesHunter', group: 'others', label: 'The Hunter keeps the shot after the Elder', help: 'Even when the village has lost its powers.', roles: ['elder'] },
  // Others
  { key: 'thiefMustTakeAnyWolf', group: 'others', label: 'The Thief must take any spare wolf', help: 'Off: only when both spares are wolves.', roles: ['thief'] },
  { key: 'littleGirlPeeksFromNight2', group: 'others', label: 'The Little Girl peeks from Night 2', help: 'She cannot be caught on Night 1.', roles: ['little_girl'] },
  { key: 'cupidMayLinkSelf', group: 'others', label: 'Cupid may pair himself', help: 'Off: two other players.', roles: ['cupid'] },
  { key: 'loversSeeRoles', group: 'others', label: "Lovers see each other's card", help: 'Off: they only learn the name.', roles: ['cupid'] },
  { key: 'cupidWinsWithMixedLovers', group: 'others', label: 'Cupid wins with a mixed couple', help: 'Cupid and the Lovers win as three.', roles: ['cupid'] },
  { key: 'defenderMayProtectSelf', group: 'others', label: 'The Defender may protect himself', help: '', roles: ['defender'] },
  { key: 'defenderMayRepeat', group: 'others', label: 'The Defender may protect the same player twice in a row', help: '', roles: ['defender'] },
];

/** A common Vietnamese table, from docs/vn-table-rules-research.md. */
export const VN_TABLE_PRESET: TableRules = {
  seerSees: 'team',
  witchSelfHeal: 'night1',
  witchOnePotionPerNight: true,
  wolvesAutoWinAtParity: true,
  hunterMayHoldFire: true,
  hunterShotWhen: 'notPoisoned',
  tieVote: 'revote',
  lastWords: 'lynched',
};
