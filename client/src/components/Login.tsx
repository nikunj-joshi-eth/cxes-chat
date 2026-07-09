import { useState } from "react";
import { api, setAuth } from "../lib/api";

export function Login({ onAuthed }: { onAuthed: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const { token, user } = mode === "login"
        ? await api.login(username, password)
        : await api.register(username, password);
      setAuth(token, user);
      onAuthed();
    } catch (e: any) {
      setErr(e.message ?? "failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full items-center justify-center bg-cxes-bg">
      <form onSubmit={submit} className="w-[380px] rounded-2xl bg-cxes-panel p-8 shadow-xl border border-slate-800">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cxes-accent text-slate-900 font-black">C</div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">CXES Chat</h1>
            <p className="text-xs text-cxes-muted">real-time messaging over WebSockets</p>
          </div>
        </div>
        <div className="mb-4 flex text-sm">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 py-2 rounded-md ${mode === m ? "bg-slate-800 text-white" : "text-cxes-muted"}`}
            >
              {m === "login" ? "Log in" : "Sign up"}
            </button>
          ))}
        </div>
        <label className="block text-xs uppercase tracking-wider text-cxes-muted mb-1">Username</label>
        <input value={username} onChange={(e) => setUsername(e.target.value)}
          className="mb-3 w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 outline-none focus:border-cxes-accent" />
        <label className="block text-xs uppercase tracking-wider text-cxes-muted mb-1">Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 outline-none focus:border-cxes-accent" />
        {err && <p className="mb-3 text-sm text-rose-400">{err}</p>}
        <button disabled={busy} className="w-full rounded-md bg-cxes-accent py-2 font-semibold text-slate-900 hover:brightness-110 disabled:opacity-50">
          {busy ? "..." : mode === "login" ? "Log in" : "Create account"}
        </button>
      </form>
    </div>
  );
}
