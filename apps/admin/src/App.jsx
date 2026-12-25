import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { API_URL, formatTime } from "@chatbox/shared";

const readToken = () => {
  try { return sessionStorage.getItem("token"); } catch { return null; }
};

function AddForm({ placeholder, button, onAdd }) {
  const [value, setValue] = useState("");
  return (
    <form className="row" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onAdd(value); setValue(""); }}>
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} />
      <button>{button}</button>
    </form>
  );
}

export default function App() {
  const [token, setToken] = useState(readToken);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [state, setState] = useState(null);
  const [onlyReported, setOnlyReported] = useState(false);
  const [tab, setTab] = useState("messages");
  const socket = useRef(null);

  function logout(message = "") {
    try { sessionStorage.removeItem("token"); } catch {}
    setToken(null);
    setState(null);
    setError(message);
  }

  useEffect(() => {
    if (!token) return;
    const s = io(`${API_URL}/admin`, { auth: { token } });
    socket.current = s;
    s.on("state", setState);
    s.on("connect_error", (e) =>
      e.message === "unauthorized" ? logout("Abar login koro") : setError("Server e connect hocche na...")
    );
    s.on("disconnect", (reason) => reason === "io server disconnect" && logout("Session shesh, abar login koro"));
    return () => s.disconnect();
  }, [token]);

  async function login(e) {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch(`${API_URL}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      try { sessionStorage.setItem("token", data.token); } catch {}
      setPassword("");
      setToken(data.token);
    } catch {
      setError("Backend cholche kina check koro");
    }
  }

  const act = (event, value) => socket.current.emit(event, value);
  const ban = (id, name) => confirm(`${name} ke ban korbe?`) && act("ban", id);

  if (!token)
    return (
      <form className="login" onSubmit={login}>
        <h1>🛡️ Chatbox Admin</h1>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Admin password" />
        <button>Login</button>
        {error && <p className="error">{error}</p>}
      </form>
    );
  if (!state) return <p className="login">{error || "Loading..."}</p>;

  const reported = state.messages.filter((m) => m.reports > 0).length;
  const messages = state.messages.filter((m) => !onlyReported || m.reports > 0).reverse();

  return (
    <div className="page">
      <header>
        <h1>🛡️ Chatbox Admin</h1>
        <button className="mini" onClick={() => logout()}>Logout</button>
      </header>

      <div className="stats">
        {[["Online", state.users.length], ["Rooms", state.rooms.length], ["Reported", reported], ["Banned", state.bans.length]].map(([label, n]) => (
          <div className="card" key={label}><b>{n}</b><span className="muted">{label}</span></div>
        ))}
      </div>

      <div className="card">
        <h2>Announcement</h2>
        <AddForm placeholder="Sobai ke message pathao" button="Send" onAdd={(v) => act("announce", v)} />
      </div>

      <nav className="tabs">
        {[["messages", "Messages"], ["users", "Users"], ["settings", "Settings"]].map(([key, label]) => (
          <button key={key} className={tab === key ? "" : "mini"} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>

      <div className={"grid show-" + tab}>
        <div className="card messages">
          <h2>Messages</h2>
          <label className="muted">
            <input type="checkbox" checked={onlyReported} onChange={(e) => setOnlyReported(e.target.checked)} /> Shudhu reported
          </label>
          <ul className="scroll">
            {messages.map((m) => (
              <li key={m.id} className={m.reports ? "flagged" : ""}>
                <div>
                  <span className="muted">{m.room} · {m.name} · {formatTime(m.time)}{m.reports ? ` · ⚑ ${m.reports}` : ""}</span>
                  <p>{m.text}</p>
                </div>
                <span className="actions">
                  <button className="mini" onClick={() => act("delete", m.id)}>Delete</button>
                  <button className="mini danger" onClick={() => ban(m.id, m.name)}>Ban</button>
                </span>
              </li>
            ))}
            {!messages.length && <li className="muted">Kono message nei</li>}
          </ul>
        </div>

        <div className="side">
          <div className="card users">
            <h2>Online users</h2>
            <ul className="scroll short">
              {state.users.map((u) => (
                <li key={u.id}>
                  <div>{u.name} <span className="muted">{u.room}</span></div>
                  <span className="actions">
                    <button className="mini" onClick={() => act("kick", u.id)}>Kick</button>
                    <button className="mini danger" onClick={() => ban(u.id, u.name)}>Ban</button>
                  </span>
                </li>
              ))}
              {!state.users.length && <li className="muted">Keu online nei</li>}
            </ul>
          </div>

          <div className="card settings">
            <h2>Rooms</h2>
            <ul>
              {state.rooms.map((r) => (
                <li key={r}>
                  <div>{r} <span className="muted">{state.counts[r] || 0} jon</span></div>
                  <button className="mini danger" disabled={state.rooms.length < 2} onClick={() => confirm(`${r} room delete korbe?`) && act("removeRoom", r)}>✕</button>
                </li>
              ))}
            </ul>
            <AddForm placeholder="Notun room" button="Add" onAdd={(v) => act("addRoom", v)} />
          </div>

          <div className="card settings">
            <h2>Blocked words</h2>
            <div className="chips">
              {state.words.map((w) => (
                <button key={w} className="mini" onClick={() => act("removeWord", w)}>{w} ✕</button>
              ))}
            </div>
            <AddForm placeholder="Notun shobdo" button="Add" onAdd={(v) => act("addWord", v)} />
          </div>

          <div className="card users">
            <h2>Banned</h2>
            <ul>
              {state.bans.map((b) => (
                <li key={b.hash}>
                  <div>{b.name} <span className="muted">{new Date(b.at).toLocaleDateString()}</span></div>
                  <button className="mini" onClick={() => act("unban", b.hash)}>Unban</button>
                </li>
              ))}
              {!state.bans.length && <li className="muted">Keu banned nei</li>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
