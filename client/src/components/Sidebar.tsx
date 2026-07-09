import { useEffect, useState } from "react";
import { api } from "../lib/api";

export interface Room { id: string; name: string }

export function Sidebar({
  currentRoom, onSelect, onlineCount, username, onLogout,
}: {
  currentRoom: Room | null;
  onSelect: (r: Room) => void;
  onlineCount: number;
  username: string;
  onLogout: () => void;
}) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [newRoom, setNewRoom] = useState("");

  async function refresh() {
    const r = await api.listRooms();
    setRooms(r.rooms);
    if (!currentRoom && r.rooms.length) onSelect(r.rooms[0]);
  }
  useEffect(() => { refresh(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!newRoom.trim()) return;
    try {
      const r = await api.createRoom(newRoom.trim().toLowerCase());
      setNewRoom("");
      await refresh();
      onSelect(r);
    } catch {}
  }

  return (
    <aside className="flex w-64 flex-col bg-cxes-panel border-r border-slate-800">
      <div className="flex items-center gap-2 px-4 py-4 border-b border-slate-800">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cxes-accent text-slate-900 font-black">C</div>
        <div className="leading-tight">
          <p className="text-sm font-semibold">CXES Chat</p>
          <p className="text-xs text-cxes-muted">{onlineCount} online</p>
        </div>
      </div>

      <p className="px-4 pt-4 text-[10px] uppercase tracking-widest text-cxes-muted">Rooms</p>
      <ul className="flex-1 overflow-y-auto px-2 py-2">
        {rooms.map((r) => (
          <li key={r.id}>
            <button
              onClick={() => onSelect(r)}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
                currentRoom?.id === r.id ? "bg-slate-800 text-white" : "text-cxes-muted hover:bg-slate-800/50"
              }`}
            >
              <span className="text-slate-500">#</span> {r.name}
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={create} className="px-3 pb-3">
        <input
          value={newRoom}
          onChange={(e) => setNewRoom(e.target.value)}
          placeholder="new-room"
          className="w-full rounded-md bg-slate-900 border border-slate-700 px-2 py-1.5 text-sm outline-none focus:border-cxes-accent"
        />
      </form>

      <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-sm">
        <span className="truncate">{username}</span>
        <button onClick={onLogout} className="text-xs text-cxes-muted hover:text-white">log out</button>
      </div>
    </aside>
  );
}
