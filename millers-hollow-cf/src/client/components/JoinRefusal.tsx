import { Hourglass } from 'lucide-react';

interface JoinRefusalProps {
  roomCode: string;
  code: string;
  message: string;
  onLeave: () => void;
}

/** What a device sees when the room won't seat it straight away. */
export function JoinRefusal({ roomCode, code, message, onLeave }: JoinRefusalProps) {
  if (code === 'SEAT_REQUESTED') {
    return (
      <div className="max-w-sm mx-auto mt-16 bg-slateink border border-amberlamp/40 rounded-2xl p-6 text-center space-y-4">
        <Hourglass aria-hidden="true" className="w-6 h-6 text-amberlamp mx-auto" />
        <h1 className="font-serif text-xl font-semibold text-parchment">Waiting for your seat</h1>
        <p role="status" className="text-sm text-ash">
          The game in {roomCode} has already started. Tell the Game Master you're here: they'll give you back your
          seat, and your card appears on this screen.
        </p>
        <button
          type="button"
          onClick={onLeave}
          className="w-full h-11 rounded-xl bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm font-medium text-parchment transition"
        >
          Cancel
        </button>
      </div>
    );
  }

  const title =
    code === 'KICKED'
      ? `Removed from ${roomCode}`
      : code === 'SEAT_DENIED'
      ? 'Seat request turned down'
      : `Can't join ${roomCode}`;

  return (
    <div role="alert" className="max-w-sm mx-auto mt-16 bg-slateink border border-crimson/50 rounded-2xl p-6 text-center space-y-4">
      <h1 className="font-serif text-xl font-semibold text-parchment">{title}</h1>
      <p className="text-sm text-ash">{message}</p>
      <button
        type="button"
        onClick={onLeave}
        className="w-full h-11 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 transition"
      >
        Back to start
      </button>
    </div>
  );
}
