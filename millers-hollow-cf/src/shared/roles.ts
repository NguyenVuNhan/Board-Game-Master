import type { DeckConfig, RoleId } from './types';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  team: 'VILLAGER' | 'WEREWOLF';
  teamLabel: string;
  wakeOrder: number;
  timing: string;
  weight: number;
  img: string;
  summary: string;
  /** One line that fits under the name on the role card. */
  cardLine: string;
  winCondition: string;
  tip: string;
  script: string;
}

export const CARD_BACK_IMG = '/cards/card-back.webp';

export const ROLES: Record<RoleId, RoleDefinition> = {
  werewolf: {
    id: 'werewolf',
    cardLine: 'Hunt with your pack at night. Blend in by day.',
    name: 'Werewolf',
    team: 'WEREWOLF',
    teamLabel: 'Werewolf Pack',
    wakeOrder: 4,
    timing: 'Every night',
    weight: -6,
    img: '/cards/werewolf.webp',
    summary:
      'Each night, awaken with your pack to silently choose one villager to devour. Blend in during daytime debates.',
    winCondition: 'Eliminate all Villagers.',
    tip: 'Coordinate alibis subtly during the day—never defend a fellow wolf too aggressively.',
    script: 'Werewolves, open your eyes, recognize one another, and silently choose tonight’s victim.',
  },
  seer: {
    id: 'seer',
    cardLine: 'Each night, learn one player’s true card.',
    name: 'Seer',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 3,
    timing: 'Every night',
    weight: 7,
    img: '/cards/seer.webp',
    summary: 'Each night, choose one player to inspect and learn their true secret identity.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Avoid revealing yourself on Day 1—gather 2 nights of intel before leading the village vote.',
    script: 'Seer, open your eyes and point to one player whose true nature you wish to uncover.',
  },
  witch: {
    id: 'witch',
    cardLine: 'One potion to save, one to kill. Each works once.',
    name: 'Witch',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 5,
    timing: 'Every night',
    weight: 6,
    img: '/cards/witch.webp',
    summary:
      'You hold two single-use potions: a Healing Potion to revive tonight’s Werewolf victim (including yourself) and a Poison Potion to eliminate any player. Both may be used on the same night.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Saving the Night 1 victim is often high value, while holding Poison until mid-game prevents accidental friendly fire.',
    script:
      'Witch, open your eyes. I will show you tonight’s victim. Will you use your Healing Potion or Poison Potion?',
  },
  hunter: {
    id: 'hunter',
    cardLine: 'When you die, you take one player with you.',
    name: 'Hunter',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 99,
    timing: 'On death',
    weight: 3,
    img: '/cards/hunter.webp',
    summary:
      'If you are eliminated at any time—by Werewolves, Witch poison, or village vote—you immediately fire your final shot to eliminate one other player.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Keep a clear shortlist of suspects during debates so you never waste your retaliatory shot.',
    script: 'The Hunter falls! With their dying breath, they raise their rifle to take one player down with them.',
  },
  cupid: {
    id: 'cupid',
    cardLine: 'On the first night, bind two Lovers for life.',
    name: 'Cupid',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 2,
    timing: 'Night 1 only',
    weight: 1,
    img: '/cards/cupid.webp',
    summary:
      'On Night 1, link two players (you may include yourself) as Lovers. If one Lover dies, the other dies immediately of heartbreak. A mixed Villager–Werewolf couple forms a secret 3rd team.',
    winCondition: 'Eliminate all Werewolves (or survive as mixed Lovers if self-linked).',
    tip: 'Linking two outspoken players creates unforgettable mid-game twists.',
    script: 'Cupid, open your eyes and choose two souls to bind together as Lovers.',
  },
  defender: {
    id: 'defender',
    cardLine: 'Each night, shield one player from the wolves.',
    name: 'Defender',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 2.5,
    timing: 'Every night',
    weight: 5,
    img: '/cards/defender.webp',
    summary:
      'Each night, choose one player to protect. If the Werewolves attack that player, nobody dies. You may protect yourself, but never the same player two nights in a row. Your shield does not stop the Witch’s poison.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Guarding the player who just spoke up most convincingly often saves the Seer before anyone knows who they are.',
    script: 'Defender, open your eyes and point to the player you will protect tonight.',
  },
  little_girl: {
    id: 'little_girl',
    cardLine: 'Peek while the wolves hunt. Get caught and you die.',
    name: 'Little Girl',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 4.5,
    timing: 'During Werewolves',
    weight: 3,
    img: '/cards/little-girl.webp',
    summary:
      'While the Werewolves are awake, you may secretly peek through your fingers. If the Werewolves catch you peeking, you die immediately instead of their chosen victim.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Wait for a quiet moment before peeking, and never blurt out what you saw without cover.',
    script: 'During the Werewolves’ turn, the Little Girl may dare to peek—if caught, she becomes the victim.',
  },
  thief: {
    id: 'thief',
    cardLine: 'On the first night, you may trade for a spare card.',
    name: 'Thief',
    team: 'VILLAGER',
    teamLabel: 'Neutral / Village',
    wakeOrder: 1,
    timing: 'Night 1 only',
    weight: 1,
    img: '/cards/thief.webp',
    summary:
      'Adds 2 extra cards to the deal. On Night 1, inspect both spare cards and optionally swap into one. If both spare cards are Werewolves, you must choose a Werewolf.',
    winCondition: 'Follows the win condition of your chosen role.',
    tip: 'Even if you keep your original card, you now know two roles that are NOT in play.',
    script: 'Thief, open your eyes and inspect the two spare cards on the table. Choose whether to swap your fate.',
  },
  elder: {
    id: 'elder',
    cardLine: 'The wolves must strike you twice.',
    name: 'Elder',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 99,
    timing: 'Passive',
    weight: 3,
    img: '/cards/elder.webp',
    summary:
      'You survive the first Werewolf attack; only a second one kills you. But if the village itself kills you, by vote, the Hunter’s shot or the Witch’s poison, every villager loses their special powers for the rest of the game.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Surviving a night attack is proof of innocence few others can offer. Spend it wisely.',
    script: 'The Elder sleeps through the night.',
  },
  scapegoat: {
    id: 'scapegoat',
    cardLine: 'When the vote ties, you take the blame.',
    name: 'Scapegoat',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 99,
    timing: 'On a tied vote',
    weight: 1,
    img: '/cards/scapegoat.webp',
    summary: 'If the village vote ends in a tie, you are eliminated instead of the tied players.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Push the village toward clear majorities. Every tie is a vote against you.',
    script: 'The Scapegoat sleeps through the night.',
  },
  village_idiot: {
    id: 'village_idiot',
    cardLine: 'Voted out? You are spared, but lose your vote.',
    name: 'Village Idiot',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 99,
    timing: 'When voted out',
    weight: 2,
    img: '/cards/village-idiot.webp',
    summary:
      'The first time the village votes you out, your card is turned face up and you are spared. You stay in the game and may still speak, but you can no longer vote. The Werewolves can still kill you.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Being a little reckless draws votes that would otherwise land on someone who matters.',
    script: 'The Village Idiot sleeps through the night.',
  },
  sister: {
    id: 'sister',
    cardLine: 'You and your sister know each other.',
    name: 'Sister',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 2.2,
    timing: 'Night 1',
    weight: 2,
    img: '/cards/two-sisters.webp',
    summary:
      'Two Sisters are dealt together. On the first night you open your eyes to recognise each other: from then on each of you knows one villager she can trust.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Defend each other quietly. Two voices that always agree draw the wolves’ attention.',
    script: 'Sisters, open your eyes and recognise each other. You may trust one another.',
  },
  brother: {
    id: 'brother',
    cardLine: 'You and your brothers know each other.',
    name: 'Brother',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 2.3,
    timing: 'Night 1',
    weight: 2,
    img: '/cards/three-brothers.webp',
    summary:
      'Three Brothers are dealt together. On the first night you open your eyes to recognise each other, so each of you knows two villagers to trust.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Three trusted votes can swing a day. Use them before the wolves thin you out.',
    script: 'Brothers, open your eyes and recognise each other. You may trust one another.',
  },
  wolf_hound: {
    id: 'wolf_hound',
    cardLine: 'On the first night, choose your side.',
    name: 'Wolf-Hound',
    team: 'VILLAGER',
    teamLabel: 'Village or Pack',
    wakeOrder: 1.8,
    timing: 'Night 1',
    weight: -2,
    img: '/cards/wolf-hound.webp',
    summary:
      'On the first night you secretly choose: stay a loyal villager, or join the Werewolves and hunt with them every night after. Nobody else is told.',
    winCondition: 'Win with the side you chose.',
    tip: 'Whichever side you pick, play your first day exactly the same way.',
    script: 'Wolf-Hound, open your eyes. Thumb up to join the Werewolves, thumb down to stay with the village.',
  },
  wild_child: {
    id: 'wild_child',
    cardLine: 'Choose a role model. If they die, you turn wolf.',
    name: 'Wild Child',
    team: 'VILLAGER',
    teamLabel: 'Village, maybe Pack',
    wakeOrder: 1.7,
    timing: 'Night 1',
    weight: -1,
    img: '/cards/wild-child.webp',
    summary:
      'On the first night you choose another player as your role model. While they live, you are a villager. If they die, you become a Werewolf and hunt with the pack from then on.',
    winCondition: 'Eliminate all Werewolves, unless you have turned.',
    tip: 'Keep your role model alive, or pick someone you would gladly see fall.',
    script: 'Wild Child, open your eyes and point to the player who will be your role model.',
  },
  accursed_wolf_father: {
    id: 'accursed_wolf_father',
    cardLine: 'Once per game, turn the victim into a wolf.',
    name: 'Accursed Wolf-Father',
    team: 'WEREWOLF',
    teamLabel: 'Werewolf Pack',
    wakeOrder: 4,
    timing: 'With the Werewolves',
    weight: -8,
    img: '/cards/accursed-wolf-father.webp',
    summary:
      'You wake and hunt with the Werewolves. Once per game, instead of killing the pack’s victim, you may infect them: they live, but secretly join the pack and keep any power they had.',
    winCondition: 'Eliminate all Villagers.',
    tip: 'Infect a player the village already trusts. A wolf nobody suspects is worth two.',
    script: 'Accursed Wolf-Father, raise your hand if you infect the victim instead.',
  },
  big_bad_wolf: {
    id: 'big_bad_wolf',
    cardLine: 'Hunt with the pack, then alone for a second kill.',
    name: 'Big Bad Wolf',
    team: 'WEREWOLF',
    teamLabel: 'Werewolf Pack',
    wakeOrder: 4.2,
    timing: 'Every night',
    weight: -9,
    img: '/cards/big-bad-wolf.webp',
    summary:
      'You hunt with the Werewolves. Then, while no member of the pack has died, you wake again alone and devour a second villager.',
    winCondition: 'Eliminate all Villagers.',
    tip: 'Your second kill is the pack’s edge. Keep your packmates alive and it keeps coming.',
    script: 'Big Bad Wolf, open your eyes and choose a second victim.',
  },
  white_werewolf: {
    id: 'white_werewolf',
    cardLine: 'Hunt with the pack. Every other night, betray it.',
    name: 'White Werewolf',
    team: 'WEREWOLF',
    teamLabel: 'Alone',
    wakeOrder: 4.1,
    timing: 'Every night, alone every 2nd',
    weight: -7,
    img: '/cards/white-werewolf.webp',
    summary:
      'The pack thinks you are one of them, and you hunt with it. But every second night you wake alone and may kill one of the Werewolves. You win only if you are the last player standing.',
    winCondition: 'Be the sole survivor.',
    tip: 'Let the village thin the pack by day, and finish the wolves yourself by night.',
    script: 'White Werewolf, open your eyes. You may kill one of the Werewolves, or spare them tonight.',
  },
  raven: {
    id: 'raven',
    cardLine: 'Mark a suspect: they start the day with two votes.',
    name: 'Raven',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 6,
    timing: 'Every night',
    weight: 2,
    img: '/cards/raven.webp',
    summary:
      'Each night you may mark one player. At dawn the village learns who: that player starts the day’s vote with two votes against them.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Mark the player you suspect but can’t yet prove. Two votes start a landslide.',
    script: 'Raven, open your eyes and point to the player who will carry two votes against them tomorrow.',
  },
  stuttering_judge: {
    id: 'stuttering_judge',
    cardLine: 'Once per game, call for a second vote.',
    name: 'Stuttering Judge',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 2.4,
    timing: 'Night 1, then once by day',
    weight: 2,
    img: '/cards/stuttering-judge.webp',
    summary:
      'On the first night you agree a secret sign with the Game Master. Once per game, give that sign during a vote: as soon as it ends, the village votes again, the same day.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Save your second vote for a day when the first one exposed a wolf’s friend.',
    script: 'Stuttering Judge, open your eyes and show me the sign you will make to call a second vote.',
  },
  angel: {
    id: 'angel',
    cardLine: 'Die in the first round and you win alone.',
    name: 'Angel',
    team: 'VILLAGER',
    teamLabel: 'Alone, then Village',
    wakeOrder: 99,
    timing: 'First round',
    weight: 0,
    img: '/cards/angel.webp',
    summary:
      'If you are eliminated during the first round, the first night or the first day’s vote, you win the game alone, at once. Survive it, and you become a simple villager.',
    winCondition: 'Be eliminated in the first round; otherwise win with the village.',
    tip: 'Act suspicious from the very first word, but not so much that the wolves see the trap.',
    script: 'The Angel sleeps through the night.',
  },
  piper: {
    id: 'piper',
    cardLine: 'Charm two players a night. Charm them all to win.',
    name: 'Piper',
    team: 'VILLAGER',
    teamLabel: 'Alone',
    wakeOrder: 7,
    timing: 'Every night',
    weight: -3,
    img: '/cards/piper.webp',
    summary:
      'Each night you charm two players. The charmed learn who else is charmed, but not who you are. You win alone the moment every other living player is charmed.',
    winCondition: 'Charm every other living player.',
    tip: 'The charmed tend to trust each other. Let them protect you without knowing it.',
    script: 'Piper, open your eyes and point to two players to charm.',
  },
  villager: {
    id: 'villager',
    cardLine: 'No powers. Win with your wits and your vote.',
    name: 'Simple Villager',
    team: 'VILLAGER',
    teamLabel: 'Village',
    wakeOrder: 99,
    timing: 'Day only',
    weight: 1,
    img: '/cards/villager.webp',
    summary: 'No nocturnal powers—your weapons are sharp observation, voting patterns, and persuasive daytime debate.',
    winCondition: 'Eliminate all Werewolves.',
    tip: 'Track who consistently deflects suspicion or jumps late onto vote wagons.',
    script: 'Simple Villagers sleep through the night and rely on their wits at dawn.',
  },
};

// Official call order: the Defender is called before the Seer.
export const NIGHT_1_ORDER: RoleId[] = [
  'thief',
  'cupid',
  'wild_child',
  'wolf_hound',
  'sister',
  'brother',
  'stuttering_judge',
  'defender',
  'seer',
  'werewolf',
  'white_werewolf',
  'big_bad_wolf',
  'hunter',
  'witch',
  'raven',
  'piper',
];
export const NIGHT_N_ORDER: RoleId[] = [
  'defender',
  'seer',
  'werewolf',
  'white_werewolf',
  'big_bad_wolf',
  'hunter',
  'witch',
  'raven',
  'piper',
];

export const DEFAULT_DECK_CONFIG: DeckConfig = {
  werewolf: 2,
  seer: true,
  witch: true,
  hunter: true,
  cupid: true,
  little_girl: false,
  defender: false,
  thief: false,
};

/** Lobby toggles that add role cards; the Sisters and Brothers each add a set. */
export type DeckToggle = Exclude<keyof DeckConfig, 'werewolf'>;
export const DECK_TOGGLE_ROLE: Record<DeckToggle, RoleId> = {
  seer: 'seer',
  witch: 'witch',
  hunter: 'hunter',
  cupid: 'cupid',
  little_girl: 'little_girl',
  thief: 'thief',
  defender: 'defender',
  elder: 'elder',
  scapegoat: 'scapegoat',
  village_idiot: 'village_idiot',
  two_sisters: 'sister',
  three_brothers: 'brother',
  wolf_hound: 'wolf_hound',
  wild_child: 'wild_child',
  accursed_wolf_father: 'accursed_wolf_father',
  big_bad_wolf: 'big_bad_wolf',
  white_werewolf: 'white_werewolf',
  raven: 'raven',
  stuttering_judge: 'stuttering_judge',
  angel: 'angel',
  piper: 'piper',
};

/** Cards that hunt with the pack from the deal. */
export const WOLF_ROLES: RoleId[] = ['werewolf', 'accursed_wolf_father', 'big_bad_wolf', 'white_werewolf'];

/** On the pack: a wolf card, or a villager who joined it (infected, turned, or by choice). */
export function isWolf(p: { role: RoleId; wolfSide?: boolean }) {
  return WOLF_ROLES.includes(p.role) || Boolean(p.wolfSide);
}
export const DECK_TOGGLE_LABEL: Partial<Record<DeckToggle, string>> = {
  two_sisters: 'Two Sisters',
  three_brothers: 'Three Brothers',
};

/** Village roles that stop working once the village has killed its own Elder. */
export const VILLAGE_POWERS: RoleId[] = [
  'seer',
  'witch',
  'hunter',
  'cupid',
  'little_girl',
  'defender',
  'scapegoat',
  'village_idiot',
  'sister',
  'brother',
  'raven',
  'stuttering_judge',
];

/**
 * The box's guidance: 2 Werewolves for 8–11 players, 3 for 12–17, 4 for 18.
 * Below 8 (outside the official range) a single wolf keeps the pack from starting level with the village.
 */
export function recommendedWolves(playerCount: number) {
  if (playerCount <= 7) return 1;
  if (playerCount <= 11) return 2;
  if (playerCount <= 17) return 3;
  return 4;
}

export function computeDeckAndBalance(playerCount: number, cfg: DeckConfig) {
  const cards: RoleId[] = [];
  for (let i = 0; i < cfg.werewolf; i++) cards.push('werewolf');
  const singles = [
    'seer',
    'witch',
    'hunter',
    'cupid',
    'little_girl',
    'thief',
    'defender',
    'elder',
    'scapegoat',
    'village_idiot',
    'wolf_hound',
    'wild_child',
    'accursed_wolf_father',
    'big_bad_wolf',
    'white_werewolf',
    'raven',
    'stuttering_judge',
    'angel',
    'piper',
  ] as const;
  singles.forEach((r) => {
    if (cfg[r]) cards.push(r);
  });
  if (cfg.two_sisters) cards.push('sister', 'sister');
  if (cfg.three_brothers) cards.push('brother', 'brother', 'brother');

  const targetTotal = playerCount + (cfg.thief ? 2 : 0);
  const villagersNeeded = Math.max(0, targetTotal - cards.length);
  for (let i = 0; i < villagersNeeded; i++) cards.push('villager');

  const score = cards.reduce((sum, r) => sum + ROLES[r].weight, 0);
  let label = 'Balanced';
  let tone: 'sage' | 'crimson' | 'amber' = 'sage';
  if (score < -2) {
    label = 'Wolf-Favored';
    tone = 'crimson';
  } else if (score > 8) {
    label = 'Village-Favored';
    tone = 'amber';
  }

  return {
    cards,
    villagersNeeded,
    targetTotal,
    overCapacity: cards.length > targetTotal,
    score,
    label,
    tone,
  };
}
