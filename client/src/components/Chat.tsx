import { useEffect, useRef, useState } from "react";
import type { Room } from "./Sidebar";
import type { ChatSocket } from "../lib/socket";

interface Msg { id: number; userId: string; username: string; body: string; createdAt: number }

export function Chat({ socket, room, meId }: { socket: ChatSocket; room: Room; meId: string }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<number | null>(null);

  useEffect(() => {
    setMessages([]);
    socket.send({ type: "join", roomId: room.id });
    const off = socket.on((m) => {
      if (m.type === "history" && m.roomId === room.id) setMessages(m.messages);
      else if (m.type === "message" && m.message.roomId === room.id) {
        setMessages((prev) => [...prev, m.message]);
      } else if (m.type === "typing" && m.roomId === room.id) {
        setTyping((prev) => {
          const s = new Set(prev);
          if (m.on) s.add(m.username); else s.delete(m.username);
          return [...s];
        });
      }
    });
    return () => { off(); socket.send({ type: "leave", roomId: room.id }); };
  }, [room.id, socket]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);

  function onChange(v: string) {
    setDraft(v);
    socket.send({ type: "typing", roomId: room.id, on: true });
    if (typingTimer.current) window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      socket.send({ type: "typing", roomId: room.id, on: false });
    }, 1500);
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    socket.send({ type: "message", roomId: room.id, body });
    setDraft("");
    socket.send({ type: "typing", roomId: room.id, on: false });
  }

  return (
    <section className="flex flex-1 flex-col bg-cxes-bg">
      <header className="flex items-center gap-2 border-b border-slate-800 px-6 py-4">
        <span className="text-slate-500">#</span>
        <h2 className="font-semibold">{room.name}</h2>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {messages.map((m) => (
          <div key={m.id} className={`mb-3 flex ${m.userId === meId ? "justify-end" : ""}`}>
            <div className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm ${
              m.userId === meId ? "bg-cxes-accent text-slate-900" : "bg-slate-800 text-slate-100"
            }`}>
              {m.userId !== meId && (
                <p className="mb-0.5 text-xs font-semibold text-cxes-muted">{m.username}</p>
              )}
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-1 text-[10px] ${m.userId === meId ? "text-slate-800/70" : "text-slate-500"}`}>
                {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>
        ))}
        {typing.length > 0 && (
          <p className="text-xs italic text-cxes-muted">
            {typing.join(", ")} {typing.length === 1 ? "is" : "are"} typing…
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="border-t border-slate-800 px-4 py-3 flex gap-2">
        <input
          value={draft}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Message #${room.name}`}
          className="flex-1 rounded-md bg-slate-900 border border-slate-700 px-3 py-2 outline-none focus:border-cxes-accent"
        />
        <button className="rounded-md bg-cxes-accent px-4 font-semibold text-slate-900 hover:brightness-110">
          Send
        </button>
      </form>
    </section>
  );
}
