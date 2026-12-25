import { useEffect, useRef, useState } from "react";
import { API_URL, connect, formatTime } from "@chatbox/shared";

const EMOJIS = ["😀", "😂", "😍", "😢", "😡", "👍", "❤️", "🔥"];

export default function App() {
  const [nick, setNick] = useState("");
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [counts, setCounts] = useState({});
  const [room, setRoom] = useState("");
  const [items, setItems] = useState([]);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [typing, setTyping] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [members, setMembers] = useState([]);
  const [drawer, setDrawer] = useState(false);
  const [unread, setUnread] = useState(false);
  const [reported, setReported] = useState([]);
  const socketRef = useRef(null);
  const timers = useRef({ typing: 0, sent: 0, clear: null });
  const list = useRef(null);
  const atBottom = useRef(true);
  const roomRef = useRef("");

  const add = (item) => setItems((list) => [...list.slice(-199), item]);
  const system = (text) => add({ id: crypto.randomUUID?.() ?? String(Math.random()), system: text });
  const enterRoom = (name, history = []) => {
    roomRef.current = name;
    atBottom.current = true;
    setUnread(false);
    setDrawer(false);
    setRoom(name);
    setItems(history);
    setReplyTo(null);
    setTyping("");
  };

  useEffect(() => () => socketRef.current?.disconnect(), []);
  // niche thakle auto scroll, upore porte thakle button dekhabe
  useEffect(() => {
    if (atBottom.current) scrollDown();
    else setUnread(true);
  }, [items]);

  function scrollDown() {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
    atBottom.current = true;
    setUnread(false);
  }

  function onScroll() {
    const el = list.current;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    if (atBottom.current) setUnread(false);
  }

  function switchRoom(name) {
    if (name === room) return setDrawer(false);
    socketRef.current.emit("room", name, (res) => enterRoom(res.room, res.history));
  }

  function toggleTheme() {
    const light = document.documentElement.classList.toggle("light");
    try { localStorage.setItem("theme", light ? "light" : "dark"); } catch {}
  }

  function start(e) {
    e.preventDefault();
    setError("");
    socketRef.current?.disconnect();
    const socket = connect(`${API_URL}/ws`);
    socketRef.current = socket;
    let name = nick;
    setError("");

    const ban = () => {
      socket.disconnect();
      setMe(null);
      setError("Admin tomake block koreche.");
    };
    socket.on("connect", () => {
      socket.emit("join", name, (res) => {
        name = res.name;
        setMe({ name: res.name, id: socket.id });
        setRooms(res.rooms);
        setCounts(res.counts);
        const previous = roomRef.current;
        enterRoom(res.room, res.history);
        setOnline(true);
        setError("");
        // reconnect hole ager room e ferot
        if (previous && previous !== res.room && res.rooms.includes(previous))
          socket.emit("room", previous, (r) => enterRoom(r.room, r.history));
      });
    });
    socket.on("connect_error", (err) => (err.message === "banned" ? ban() : setError("Server e connect hocche na, abar chesta kora hocche...")));
    socket.on("disconnect", (reason) => {
      setOnline(false);
      // admin kick korle login screen e ferot
      if (reason === "kicked") {
        setMe(null);
        setError("Tomake chat theke ber kore deya hoyeche.");
      }
    });
    socket.on("banned", ban);
    socket.on("message", add);
    socket.on("system", system);
    socket.on("remove", (id) => setItems((list) => list.filter((m) => m.id !== id)));
    socket.on("rooms", (r) => {
      setRooms(r.rooms);
      setCounts(r.counts);
    });
    socket.on("members", setMembers);
    socket.on("moved", ({ room: name, history }) => {
      enterRoom(name, history);
      system(`Room ta bondho hoyeche, tumi ekhon ${name} e`);
    });
    socket.on("typing", (who) => {
      setTyping(`${who} likhche...`);
      clearTimeout(timers.current.clear);
      timers.current.clear = setTimeout(() => setTyping(""), 1500);
    });
  }

  function send(e) {
    e.preventDefault();
    if (!text.trim() || !online || Date.now() - timers.current.sent < 800) return;
    timers.current.sent = Date.now();
    socketRef.current.emit("message", { text, replyTo: replyTo?.id });
    setText("");
    setReplyTo(null);
    setShowEmoji(false);
    scrollDown();
  }

  function type(value) {
    setText(value);
    if (Date.now() - timers.current.typing > 1000) {
      timers.current.typing = Date.now();
      socketRef.current.emit("typing");
    }
  }

  if (!me)
    return (
      <div className="home">
        <header className="top">
          <b>💬 Chatbox</b>
          <button className="mini" onClick={toggleTheme}>🌓 Theme</button>
        </header>
        <div className="hero">
          <div>
            <h1>Naam chara moner kotha bolo</h1>
            <p className="muted">Email, password, phone number kichui lagbe na. Dhuko ar adda shuru koro.</p>
            <ul className="features">
              <li><b>🎭 Anonymous</b><span className="muted">Nickname dao ba random naam nao</span></li>
              <li><b>🏠 Onek room</b><span className="muted">Pochonder topic e adda</span></li>
              <li><b>🛡️ Moderation</b><span className="muted">Report ar admin control</span></li>
            </ul>
          </div>
          <form className="login" onSubmit={start}>
            <h2>Chat e jog dao</h2>
            <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} placeholder="Nickname (optional)" />
            <button>Chat e dhuko</button>
            {error && <p className="error">{error}</p>}
            <p className="muted">Nijer personal info share koro na. Gali ba harassment korle ban hote paro.</p>
          </form>
        </div>
      </div>
    );

  const mine = socketRef.current.id;

  return (
    <main className="chat">
      <aside className={drawer ? "open" : ""}>
        <div className="brand">
          <b>💬 Chatbox</b>
          <button className="mini only-mobile" aria-label="Close menu" onClick={() => setDrawer(false)}>✕</button>
        </div>
        <h2>Rooms</h2>
        <nav>
          {rooms.map((r) => (
            <button key={r} className={r === room ? "on" : ""} onClick={() => switchRoom(r)}>
              <span># {r}</span><span>{counts[r] || 0}</span>
            </button>
          ))}
        </nav>
        <h2>Ei room e ({members.length})</h2>
        <ul className="members">
          {members.map((u) => (
            <li key={u.id}><i style={{ background: u.color }} />{u.name}{u.id === mine ? " (tumi)" : ""}</li>
          ))}
        </ul>
        <div className="me">
          <span>{me.name}</span>
          <button className="mini" title="Light / Dark" onClick={toggleTheme}>🌓</button>
          <button className="mini" onClick={() => location.reload()}>Ber how</button>
        </div>
      </aside>
      {drawer && <div className="shade" onClick={() => setDrawer(false)} />}

      <section className="panel">
        <header>
          <button className="mini only-mobile" aria-label="Open menu" onClick={() => setDrawer(true)}>☰</button>
          <div>
            <b># {room}</b>
            <small className={online ? "" : "error"}>{online ? `${members.length} jon online` : "Connection chole geche..."}</small>
          </div>
        </header>
        <div className="messages" ref={list} onScroll={onScroll}>
          {!items.length && <p className="system">Ekhono kono message nei. Prothom message ta tumi dao!</p>}
          {items.map((m) =>
            m.system ? (
              <div key={m.id} className="system">{m.system}</div>
            ) : (
              <article key={m.id} className={"msg" + (m.from === mine ? " me-msg" : "")}>
                {m.from !== mine && <b style={{ color: m.color }}>{m.name}</b>}
                {m.reply && <span className="quote">{m.reply.name}: {m.reply.text}</span>}
                <span>{m.text}</span>
                <footer>
                  <button onClick={() => setReplyTo(m)}>↩ Reply</button>
                  {m.from !== mine && (
                    <button
                      disabled={reported.includes(m.id)}
                      onClick={() => {
                        socketRef.current.emit("report", m.id);
                        setReported((ids) => [...ids, m.id]);
                      }}
                    >
                      {reported.includes(m.id) ? "Reported" : "⚑ Report"}
                    </button>
                  )}
                  <time>{formatTime(m.time)}</time>
                </footer>
              </article>
            )
          )}
        </div>
        {unread && <button className="jump" onClick={scrollDown}>↓ Notun message</button>}
        <div className="typing">{typing}</div>
        {replyTo && (
          <div className="replybar">
            <span>↩ {replyTo.name}: {replyTo.text}</span>
            <button className="mini" onClick={() => setReplyTo(null)}>✕</button>
          </div>
        )}
        {showEmoji && (
          <div className="emojis">
            {EMOJIS.map((x) => <button key={x} type="button" onClick={() => setText((t) => t + x)}>{x}</button>)}
          </div>
        )}
        <form className="send" onSubmit={send}>
          <button type="button" className="emoji" title="Emoji" onClick={() => setShowEmoji((v) => !v)}>😊</button>
          <input value={text} onChange={(e) => type(e.target.value)} maxLength={500} placeholder="Type a message" />
          <button className="round" aria-label="Send" disabled={!online}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M3 20.5 22 12 3 3.5v6.6L15 12 3 13.9z" /></svg>
          </button>
        </form>
      </section>
    </main>
  );
}
