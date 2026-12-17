import type { MsgParam, RoleTextField } from '../../shared/i18n';
import { ROLES } from '../../shared/roles';
import type { NightStep, RoleId } from '../../shared/types';

export type TFn = (s: string, p?: Record<string, MsgParam>) => string;
export type RoleFn = (id: RoleId, field?: RoleTextField) => string;

/** Roles that wake as a group are called by the plural. */
export function groupName(id: RoleId, t: TFn): string | null {
  if (id === 'werewolf') return t('Werewolves');
  if (id === 'sister') return t('Sisters');
  if (id === 'brother') return t('Brothers');
  return null;
}

/** What the GM sees and reads for a night step. The Lovers' step borrows Cupid's card. */
export function stepInfo(
  step: NightStep,
  witchPotions: { healUsed: boolean; poisonUsed: boolean },
  t: TFn,
  role: RoleFn,
  noWolfKillTonight = false
) {
  if (step === 'lovers') {
    return {
      name: t('The Lovers'),
      img: ROLES.cupid.img,
      script: t(
        'I will touch the two Lovers on the shoulder. Lovers, open your eyes and look at each other. If one of you dies, the other dies of grief.'
      ),
      closer: t('Lovers, close your eyes.'),
      note: null as string | null,
    };
  }
  if (step === 'charmed') {
    return {
      name: t('The Charmed'),
      img: ROLES.piper.img,
      script: t(
        'I will touch the players the Piper charmed tonight. Everyone who is charmed, open your eyes and recognise one another.'
      ),
      closer: t('Charmed ones, close your eyes.'),
      note: null as string | null,
    };
  }
  if (step === 'hunter') {
    return {
      name: role('hunter'),
      img: ROLES.hunter.img,
      script: t('Hunter, open your eyes and point to the player you will shoot if you die.'),
      closer: t('{name}, close your eyes.', { name: role('hunter') }),
      note: null as string | null,
    };
  }
  const roleDef = ROLES[step];
  // The call itself never changes, so the table can't count the Witch's potions by ear; the note is for the GM only.
  let note: string | null = null;
  if (step === 'witch') {
    const { healUsed, poisonUsed } = witchPotions;
    if (healUsed && poisonUsed) note = t('Both potions are used: pause as if she were choosing.');
    else if (healUsed) note = t('Only the poison is left.');
    else if (poisonUsed) note = t('Only the heal is left.');
  }
  const group = groupName(step, t);
  const name =
    step === 'werewolf'
      ? t('The Werewolves')
      : step === 'sister'
        ? t('The Sisters')
        : step === 'brother'
          ? t('The Brothers')
          : role(step);
  const closer = t('{name}, close your eyes.', { name: group ?? role(step) });
  const script =
    step === 'werewolf' && noWolfKillTonight
      ? t('Werewolves, open your eyes and recognise one another. Nobody dies tonight.')
      : role(step, 'script');
  return { name, img: roleDef.img, script, closer, note };
}

/** What the table voice reads aloud for a night step in no-GM mode. */
export function tableScript(
  step: NightStep,
  t: TFn,
  role: RoleFn,
  noWolfKillTonight = false
): { script: string; closer: string } {
  if (step === 'lovers') {
    return {
      script: t('Lovers, open your eyes and look at each other. If one of you dies, the other dies of grief.'),
      closer: t('Lovers, close your eyes.'),
    };
  }
  if (step === 'charmed') {
    return {
      script: t('Everyone who is charmed, open your eyes and recognise one another.'),
      closer: t('Charmed ones, close your eyes.'),
    };
  }
  const { script, closer } = stepInfo(step, { healUsed: false, poisonUsed: false }, t, role, noWolfKillTonight);
  return { script, closer };
}
