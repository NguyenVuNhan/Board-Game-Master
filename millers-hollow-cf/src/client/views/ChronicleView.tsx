import { useEffect, useState } from 'react';
import { Check, Heart, Moon, PawPrint, Share2, Skull, Sun } from 'lucide-react';
import { isWolf, ROLES } from '../../shared/roles';
import type { ChronicleEntry, GmAction, ProjectedRoomState } from '../../shared/types';
import { recordGame } from '../lib/history';

interface ChronicleViewProps {
  state: ProjectedRoomState;
  onGmAction: (action: GmAction) => void;
}

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** "The first night", "The second day": the chronicle reads as chapters the GM can read aloud. */
function chapterTitle(entry: ChronicleEntry) {
  if (entry.phase === 'SETUP') return 'The cards are dealt';
  const nth = ORDINALS[entry.round - 1] ?? `${entry.round}th`;
  const part = entry.phase === 'NIGHT' ? 'night' : entry.phase === 'DAWN_RESOLVE' ? 'dawn' : 'day';
  return `The ${nth} ${part}`;
}

function chapters(entries: ChronicleEntry[]) {
  const out: Array<{ title: string; lines: string[] }> = [];
  for (const e of entries) {
    const title = chapterTitle(e);
    const last = out[out.length - 1];
    if (last && last.title === title) last.lines.push(e.text);
    else out.push({ title, lines: [e.text] });
  }
  return out;
}

export function ChronicleView({ state, onGmAction }: ChronicleViewProps) {
  const [confirmAgain, setConfirmAgain] = useState(false);
  const winner = state.winner!;
  const cast = state.isHostView
    ? (state.gmState?.players ?? [])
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
  const chronicle = state.isHostView ? (state.gmState?.chronicle ?? []) : (state.playerView?.chronicle ?? []);
  const [shared, setShared] = useState(false);

  const taleText = () =>
    [
      `The tale of ${state.roomCode}`,
      `${winner.title}. ${winner.reason}`,
      '',
      ...chapters(chronicle).map((ch) => `${ch.title}: ${ch.lines.join(' ')}`),
    ].join('\n');
  const shareTale = async () => {
    const text = taleText();
    try {
      if (navigator.share) {
        await navigator.share({ title: `The tale of ${state.roomCode}`, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setShared(true);
      window.setTimeout(() => setShared(false), 2500);
    } catch {
      // The share sheet was dismissed: nothing to do.
    }
  };

  const won = (c: (typeof cast)[number]) =>
    winner.team === 'LOVERS'
      ? c.lover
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
      ? 'text-crimson-ink'
      : winner.team === 'LOVERS'
        ? 'text-plum-ink'
        : 'text-amberlamp';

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
    { title: 'The pack', members: cast.filter((c) => c.wolf) },
    { title: 'The village', members: cast.filter((c) => !c.wolf) },
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <header className="bg-slateink border border-amberlamp/50 rounded-2xl p-6 text-center space-y-3">
        {winArt && (
          <img
            src={winArt}
            alt=""
            className="w-full max-w-xs mx-auto aspect-[3/4] max-h-80 rounded-xl object-cover border border-hairline"
          />
        )}
        <WinIcon aria-hidden="true" className={`w-8 h-8 mx-auto ${winTone}`} />
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-parchment">{winner.title}</h1>
        <p className="text-base text-ash">{winner.reason}</p>
        {myEntry && (
          <p
            className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
              won(myEntry) ? 'bg-sage/20 text-sage-ink' : 'bg-crimson/20 text-crimson-ink'
            }`}
          >
            {won(myEntry) ? 'You won' : 'You lost'}
          </p>
        )}
        {state.isHostView ? (
          <div className="pt-2 space-y-3">
            <p className="text-sm text-ash">Read the tale below aloud, then deal again or go back to the lobby.</p>
            {confirmAgain ? (
              <div className="flex flex-wrap justify-center items-center gap-2.5">
                <span className="text-sm text-parchment">Deal new cards now? Everyone leaves this screen.</span>
                <button
                  type="button"
                  autoFocus
                  onClick={() => onGmAction({ type: 'START_GAME' })}
                  className="h-11 px-4 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 transition"
                >
                  Deal now
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAgain(false)}
                  className="h-11 px-4 rounded-xl bg-obsidian border border-hairline text-parchment text-sm"
                >
                  Not yet
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmAgain(true)}
                  className="h-11 px-4 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 transition"
                >
                  Play again, same group
                </button>
                <button
                  type="button"
                  onClick={() => onGmAction({ type: 'RESET_TO_LOBBY' })}
                  className="h-11 px-4 rounded-xl bg-obsidian border border-hairline text-parchment text-sm font-medium hover:border-amberlamp/50 transition"
                >
                  Back to lobby
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-ash pt-1">The Game Master can start another round from their phone.</p>
        )}
      </header>

      <section aria-labelledby="tale-heading" className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="tale-heading" className="font-serif text-xl font-semibold text-parchment flex items-center gap-2">
            <Moon aria-hidden="true" className="w-5 h-5 text-amberlamp" />
            The tale of {state.roomCode}
          </h2>
          <button
            type="button"
            onClick={shareTale}
            className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-parchment flex items-center gap-1.5 shrink-0"
          >
            {shared ? (
              <Check aria-hidden="true" className="w-4 h-4 text-sage-ink" />
            ) : (
              <Share2 aria-hidden="true" className="w-4 h-4" />
            )}
            {shared ? 'Copied' : 'Share the tale'}
          </button>
        </div>
        {chapters(chronicle).map((ch, i) => (
          <article key={i} className="space-y-1.5">
            <h3 className="text-sm font-semibold text-amberlamp">{ch.title}</h3>
            <p className="font-serif text-lg leading-relaxed text-parchment/90">{ch.lines.join(' ')}</p>
          </article>
        ))}
      </section>

      {sides.map(
        (side) =>
          side.members.length > 0 && (
            <section key={side.title} aria-label={side.title} className="space-y-3 pt-6 border-t border-hairline">
              <div className="flex items-center gap-2.5">
                <h2 className="font-serif text-xl font-semibold text-parchment">{side.title}</h2>
                {(winner.team === 'VILLAGER' || winner.team === 'WEREWOLF' || winner.team === 'NOBODY') && (
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      won(side.members[0]) ? 'bg-sage/20 text-sage-ink' : 'bg-crimson/20 text-crimson-ink'
                    }`}
                  >
                    {won(side.members[0]) ? 'Won' : 'Lost'}
                  </span>
                )}
              </div>
              <ul className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {side.members.map((c) => (
                  <li key={c.id} className="text-center space-y-1">
                    <img
                      src={ROLES[c.role].img}
                      alt=""
                      className={`w-full aspect-[3/4] rounded-lg object-cover border ${
                        won(c) ? 'border-amberlamp/50' : 'border-hairline'
                      } ${!c.alive && !won(c) ? 'grayscale brightness-50' : ''}`}
                    />
                    <div className="flex items-center justify-center gap-1 min-w-0">
                      <span className={`text-sm font-medium truncate ${c.alive ? 'text-parchment' : 'text-ash'}`}>
                        {c.name}
                      </span>
                      {c.lover && <Heart aria-label="Lover" className="w-3.5 h-3.5 text-plum-ink shrink-0" />}
                    </div>
                    <div className={`text-xs ${c.wolf ? 'text-crimson-ink' : 'text-ash'}`}>
                      {ROLES[c.role].name}
                      {!c.alive && ' · died'}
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
