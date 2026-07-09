import { useEffect, useMemo, useState } from "react";
import { Login } from "./components/Login";
import { Sidebar, type Room } from "./components/Sidebar";
import { Chat } from "./components/Chat";
import { ChatSocket } from "./lib/socket";
import { clearAuth, getToken, getUser } from "./lib/api";

export function App() {
  const [user, setUser] = useState(getUser());
  const [room, setRoom] = useState<Room | null>(null);
  const [online, setOnline] = useState<string[]>([]);

  const socket = useMemo(() => {
    const t = getToken();
    return t && user ? new ChatSocket(t) : null;
  }, [user?.id]);

  useEffect(() => {
    if (!socket) return;
    const off = socket.on((m) => {
      if (m.type === "presence") setOnline(m.online);
    });
    return () => { off(); };
  }, [socket]);

  if (!user || !socket) return <Login onAuthed={() => setUser(getUser())} />;

  return (
    <div className="flex h-full">
      <Sidebar
        currentRoom={room}
        onSelect={setRoom}
        onlineCount={online.length}
        username={user.username}
        onLogout={() => { socket.close(); clearAuth(); setUser(null); }}
      />
      {room ? (
        <Chat socket={socket} room={room} meId={user.id} />
      ) : (
        <div className="flex flex-1 items-center justify-center text-cxes-muted">Select a room to start chatting</div>
      )}
    </div>
  );
}
