import { useState } from 'react';
import { Moon, Users } from 'lucide-react';
import { CARD_BACK_IMG } from '../../shared/roles';

interface HomeViewProps {
  initialRoomCode?: string;
  onEnterRoom: (roomCode: string, playerName: string) => void;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `MH-${out}`;
}

export function HomeView({ initialRoomCode = '', onEnterRoom }: HomeViewProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState(initialRoomCode.toUpperCase());

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanName || !cleanCode) return;
    onEnterRoom(cleanCode, cleanName);
  };

  const handleCreate = () => {
    const cleanName = name.trim() || 'Game Master';
    onEnterRoom(generateRoomCode(), cleanName);
  };

  return (
    <div className="max-w-md mx-auto mt-6 sm:mt-10 space-y-6">
      <div className="text-center space-y-3">
        <div className="w-24 mx-auto rounded-xl overflow-hidden border border-amberlamp/40 shadow-2xl">
          <img src={CARD_BACK_IMG} alt="" className="w-full aspect-[3/4] object-cover" />
        </div>
        <h1 className="font-serif text-3xl font-bold text-parchment">Miller's Hollow</h1>
        <p className="text-xs text-ash">
          Real-time tabletop companion for The Werewolves of Miller's Hollow
        </p>
      </div>

      <div className="bg-slateink border border-hairline rounded-2xl p-5 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="display-name" className="text-[11px] uppercase tracking-wider text-ash font-semibold">
            Your Display Name
          </label>
          <input
            id="display-name"
            type="text"
            autoComplete="nickname"
            maxLength={18}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Alex"
            className="w-full bg-obsidian border border-hairline focus:border-amberlamp rounded-xl px-3.5 py-2.5 text-sm text-parchment outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleCreate}
          className="w-full py-3 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 transition flex items-center justify-center gap-2"
        >
          <Moon className="w-4 h-4" />
          Host New Room (Game Master)
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-hairline" />
          <span id="join-label" className="px-3 text-[11px] text-ash uppercase tracking-wider">Or Join Room</span>
          <div className="flex-grow border-t border-hairline" />
        </div>

        <form onSubmit={handleJoin} className="space-y-2">
          <div className="flex gap-2">
          <input
            type="text"
            aria-labelledby="join-label"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="MH-4829"
            className="flex-1 bg-obsidian border border-hairline focus:border-amberlamp rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase text-parchment outline-none"
          />
          <button
            type="submit"
            disabled={!name.trim() || !code.trim()}
            className="px-4 py-2.5 rounded-xl bg-obsidian border border-amberlamp/50 hover:bg-amberlamp/15 disabled:border-hairline disabled:text-ash disabled:cursor-not-allowed text-amberlamp text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Users className="w-3.5 h-3.5" />
            Join
          </button>
          </div>
          {code.trim() && !name.trim() && (
            <p className="text-[11px] text-amberlamp">Enter your display name above to join.</p>
          )}
        </form>
      </div>
    </div>
  );
}
