import { useEffect, useState } from 'react';
import { Check, Heart, PawPrint, Share2, Skull, Sun } from 'lucide-react';
import type { Msg, MsgParam } from '../../shared/i18n';
import { isWolf, ROLES } from '../../shared/roles';
import { tableRule } from '../../shared/tableRules';
import type { ChronicleEntry, GmAction, ProjectedRoomState } from '../../shared/types';
import { recordGame } from '../lib/history';
import { useT } from '../lib/i18n';

interface ChronicleViewProps {
  state: ProjectedRoomState;
  onGmAction: (action: GmAction) => void;
}

type TFn = (s: string, p?: Record<string, MsgParam>) => string;

function ordinal(n: number, t: TFn): string {
  switch (n) {
    case 1:
      return t('first');
    case 2:
      return t('second');
    case 3:
      return t('third');
    case 4:
      return t('fourth');
    case 5:
      return t('fifth');
    case 6:
      return t('sixth');
    case 7:
      return t('seventh');
    case 8:
      return t('eighth');
    case 9:
      return t('ninth');
    case 10:
      return t('tenth');
    default:
      return t('{n}th', { n });
  }
}

/** "The first night", "The second day": the chronicle reads as chapters the GM can read aloud. */
function chapterTitle(entry: ChronicleEntry, t: TFn): string {
  if (entry.phase === 'SETUP') return t('The cards are dealt');
  const nth = ordinal(entry.round, t);
  if (entry.phase === 'NIGHT') return t('The {nth} night', { nth });
  if (entry.phase === 'DAWN_RESOLVE') return t('The {nth} dawn', { nth });
  return t('The {nth} day', { nth });
}

function chapters(entries: ChronicleEntry[], t: TFn, tm: (m: Msg) => string) {
  const out: Array<{ title: string; lines: string[] }> = [];
  for (const e of entries) {
    const title = chapterTitle(e, t);
    const line = e.msg ? tm(e.msg) : e.text;
    const last = out[out.length - 1];
    if (last && last.title === title) last.lines.push(line);
    else out.push({ title, lines: [line] });
  }
  return out;
}

export function ChronicleView({ state, onGmAction }: ChronicleViewProps) {
  const { t, tm, role } = useT();
  const [confirmAgain, setConfirmAgain] = useState(false);
  const winner = state.winner!;
  const cast =
    state.isHostView && state.gmState
      ? state.gmState.players
          .filter((p) => !p.isHost)
          .map((p) => ({
            id: p.id,
            name: p.name,
            alive: p.alive,
            role: p.role,
            lover: p.loverId !== null,
            wolf: isWolf(p),
          }))
      : (state.playerView?.roster ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          alive: p.alive,
          role: p.revealedRole ?? 'villager',
          lover: p.revealedLover,
          wolf: p.revealedPack,
        }));
  const chronicle =
    state.isHostView && state.gmState ? state.gmState.chronicle : (state.playerView?.chronicle ?? []);
  const [shared, setShared] = useState(false);

  const winTitle = winner.titleMsg ? tm(winner.titleMsg) : winner.title;
  const winReason = winner.reasonMsg ? tm(winner.reasonMsg) : winner.reason;
  const storyChapters = chapters(chronicle, t, tm);
  const taleHeading = t('The tale of {roomCode}', { roomCode: state.roomCode });

  const taleText = () =>
    [
      taleHeading,
      `${winTitle}. ${winReason}`,
      '',
      ...storyChapters.map((ch) => `${ch.title}: ${ch.lines.join(' ')}`),
    ].join('\n');
  const shareTale = async () => {
    const text = taleText();
    if (navigator.share) {
      try {
        await navigator.share({ title: taleHeading, text });
        return;
      } catch (err) {
        // The player closed the share sheet: nothing to do. Any other failure falls back to copying.
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setShared(true);
      window.setTimeout(() => setShared(false), 2500);
    } catch {
      // No clipboard either (an insecure page or a refused permission): nothing more to try.
    }
  };

  const won = (c: (typeof cast)[number]) =>
    winner.team === 'LOVERS'
      ? c.lover || (tableRule(state, 'cupidWinsWithMixedLovers') && c.role === 'cupid')
      : winner.team === 'WHITE_WEREWOLF'
        ? c.role === 'white_werewolf'
        : winner.team === 'ANGEL'
          ? c.role === 'angel'
          : winner.team === 'PIPER'
            ? c.role === 'piper'
            : (c.wolf ? 'WEREWOLF' : 'VILLAGER') === winner.team;
  const me = state.playerView?.me ?? null;
  const myEntry = me ? cast.find((c) => c.id === me.id) : undefined;

  // Remember this game on this device, once per result.
  useEffect(() => {
    recordGame({
      id: `${state.roomCode}-${chronicle.length}-${winner.title}`,
      roomCode: state.roomCode,
      endedAt: Date.now(),
      title: winner.title,
      team: winner.team,
      players: cast.length,
      myRole: myEntry?.role,
      won: myEntry ? won(myEntry) : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.roomCode, chronicle.length, winner.title]);

  const WinIcon =
    winner.team === 'WEREWOLF' || winner.team === 'WHITE_WEREWOLF'
      ? PawPrint
      : winner.team === 'LOVERS'
        ? Heart
        : winner.team === 'NOBODY'
          ? Skull
          : Sun;
  const winTone =
    winner.team === 'WEREWOLF' || winner.team === 'NOBODY' || winner.team === 'WHITE_WEREWOLF'
      ? 'text-danger-ink'
      : winner.team === 'LOVERS'
        ? 'text-charm-ink'
        : 'text-accent-ink';

  const winArt =
    winner.team === 'WEREWOLF'
      ? '/cards/pack-victory.webp'
      : winner.team === 'VILLAGER'
        ? '/cards/village-victory.webp'
        : winner.team === 'NOBODY'
          ? '/cards/death-card.webp'
          : winner.team === 'WHITE_WEREWOLF'
            ? '/cards/white-werewolf.webp'
            : winner.team === 'ANGEL'
              ? '/cards/angel.webp'
              : winner.team === 'PIPER'
                ? '/cards/piper.webp'
                : null;

  const sides: Array<{ title: string; members: typeof cast }> = [
    { title: t('The pack'), members: cast.filter((c) => c.wolf) },
    { title: t('The village'), members: cast.filter((c) => !c.wolf) },
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <header className="bg-surface border border-accent/50 rounded-3xl p-6 text-center space-y-3">
        {winArt && (
          <img
            src={winArt}
            alt=""
            className="w-full max-w-xs mx-auto aspect-[3/4] max-h-80 rounded-2xl object-cover border border-line"
          />
        )}
        <WinIcon aria-hidden="true" className={`w-8 h-8 mx-auto ${winTone}`} />
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">{winTitle}</h1>
        <p className="text-base text-muted">{winReason}</p>
        {myEntry && (
          <p
            className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
              won(myEntry) ? 'bg-good/20 text-good-ink' : 'bg-danger/20 text-danger-ink'
            }`}
          >
            {won(myEntry) ? t('You won') : t('You lost')}
          </p>
        )}
        {state.isHostView || Boolean(state.hostChores) ? (
          <div className="pt-2 space-y-3">
            <p className="text-sm text-muted">
              {t('Read the tale below aloud, then deal again or go back to the lobby.')}
            </p>
            {confirmAgain ? (
              <div className="flex flex-wrap justify-center items-center gap-2.5">
                <span className="text-sm text-ink">{t('Deal new cards now? Everyone leaves this screen.')}</span>
                <button
                  type="button"
                  autoFocus
                  onClick={() => onGmAction({ type: 'START_GAME' })}
                  className="h-12 px-6 rounded-2xl bg-accent text-white font-bold text-base shadow-glow hover:brightness-110 transition"
                >
                  {t('Deal now')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAgain(false)}
                  className="h-12 px-5 rounded-2xl bg-raised text-ink text-base font-semibold"
                >
                  {t('Not yet')}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmAgain(true)}
                  className="h-12 px-6 rounded-2xl bg-accent text-white font-bold text-base shadow-glow hover:brightness-110 transition"
                >
                  {t('Play again, same group')}
                </button>
                <button
                  type="button"
                  onClick={() => onGmAction({ type: 'RESET_TO_LOBBY' })}
                  className="h-12 px-5 rounded-2xl bg-raised text-ink text-base font-semibold hover:bg-line transition"
                >
                  {t('Back to lobby')}
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted pt-1">{t('The Game Master can start another round from their phone.')}</p>
        )}
      </header>

      <section aria-labelledby="tale-heading" className="space-y-5">
        <div className="space-y-3">
          <h2 id="tale-heading" className="font-display text-2xl font-extrabold text-ink">
            {taleHeading}
          </h2>
          <button
            type="button"
            onClick={shareTale}
            className="h-10 px-4 rounded-full bg-raised hover:bg-line text-sm font-semibold text-ink inline-flex items-center gap-1.5"
          >
            {shared ? (
              <Check aria-hidden="true" className="w-4 h-4 text-good-ink" />
            ) : (
              <Share2 aria-hidden="true" className="w-4 h-4" />
            )}
            {shared ? t('Copied') : t('Share the tale')}
          </button>
        </div>
        {storyChapters.map((ch, i) => (
          <article key={i} className="space-y-1.5">
            <h3 className="text-sm font-semibold text-accent-ink">{ch.title}</h3>
            <p className="font-display text-lg leading-relaxed text-ink/90">{ch.lines.join(' ')}</p>
          </article>
        ))}
      </section>

      {sides.map(
        (side) =>
          side.members.length > 0 && (
            <section key={side.title} aria-label={side.title} className="space-y-3 pt-6 border-t border-line">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-xl font-extrabold text-ink">{side.title}</h2>
                {(winner.team === 'VILLAGER' || winner.team === 'WEREWOLF' || winner.team === 'NOBODY') && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      won(side.members[0]) ? 'bg-ink text-ground' : 'bg-raised text-muted'
                    }`}
                  >
                    {won(side.members[0]) ? t('Won') : t('Lost')}
                  </span>
                )}
              </div>
              <ul className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {side.members.map((c) => (
                  <li key={c.id} className="text-center space-y-1">
                    <img
                      src={ROLES[c.role].img}
                      alt=""
                      className={`w-full aspect-[3/4] rounded-xl object-cover border ${
                        won(c) ? 'border-ink/40' : 'border-line'
                      } ${!c.alive && !won(c) ? 'grayscale brightness-50' : ''}`}
                    />
                    <div className="flex items-center justify-center gap-1 min-w-0">
                      <span className={`text-sm font-medium truncate ${c.alive ? 'text-ink' : 'text-muted'}`}>
                        {c.name}
                      </span>
                      {c.lover && <Heart aria-label={t('Lover')} className="w-3.5 h-3.5 text-charm-ink shrink-0" />}
                    </div>
                    <div className={`text-xs ${c.wolf ? 'text-danger-ink' : 'text-muted'}`}>
                      {role(c.role)}
                      {!c.alive && <> · {t('died')}</>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )
      )}
    </div>
  );
}
