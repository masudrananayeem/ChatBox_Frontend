import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { API_URL, formatTime } from "@chatbox/shared";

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
  const [reported, setReported] = useState([]);
  const socketRef = useRef(null);
  const timers = useRef({ typing: 0, sent: 0, clear: null });
  const bottom = useRef(null);

  const add = (item) => setItems((list) => [...list.slice(-199), item]);
  const system = (text) => add({ id: crypto.randomUUID?.() ?? String(Math.random()), system: text });
  const enterRoom = (name) => {
    setRoom(name);
    setItems([]);
    setReplyTo(null);
    setTyping("");
  };

  useEffect(() => () => socketRef.current?.disconnect(), []);
  useEffect(() => {
    bottom.current?.scrollIntoView();
  }, [items]);

  function start(e) {
    e.preventDefault();
    setError("");
    socketRef.current?.disconnect();
    const socket = io(API_URL);
    socketRef.current = socket;
    let name = nick;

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
        enterRoom(res.room);
        setOnline(true);
      });
    });
    socket.on("connect_error", (err) => (err.message === "banned" ? ban() : setError("Server e connect hocche na...")));
    socket.on("disconnect", (reason) => {
      setOnline(false);
      // admin kick korle login screen e ferot
      if (reason === "io server disconnect") {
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
    socket.on("moved", (name) => {
      enterRoom(name);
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
      <form className="login" onSubmit={start}>
        <h1>💬 Chatbox</h1>
        <p className="muted">Email ba password lagbe na. Anonymous vabe adda daw.</p>
        <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} placeholder="Nickname (optional)" />
        <button>Chat e dhuko</button>
        {error && <p className="error">{error}</p>}
        <p className="muted">Nijer personal info share koro na.</p>
      </form>
    );

  return (
    <main className="chat">
      <header>
        <b>💬 Chatbox</b>
        <span>
          <small>{me.name}</small>
          <button className="mini" title="Light / Dark" onClick={() => document.documentElement.classList.toggle("light")}>🌓</button>
          <button className="mini" onClick={() => location.reload()}>Ber how</button>
        </span>
      </header>
      <nav>
        {rooms.map((r) => (
          <button key={r} className={"mini" + (r === room ? " on" : "")} onClick={() => socketRef.current.emit("room", r, enterRoom)}>
            {r} ({counts[r] || 0})
          </button>
        ))}
      </nav>
      <section className="messages">
        {items.map((m) =>
          m.system ? (
            <div key={m.id} className="system">{m.system}</div>
          ) : (
            <article key={m.id} className={"msg" + (m.from === socketRef.current.id ? " me" : "")}>
              {m.from !== socketRef.current.id && <b style={{ color: m.color }}>{m.name}</b>}
              {m.reply && <span className="quote">{m.reply.name}: {m.reply.text}</span>}
              <span>{m.text}</span>
              <footer>
                <button onClick={() => setReplyTo(m)}>↩ Reply</button>
                {m.from !== socketRef.current.id && (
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
        <div ref={bottom} />
      </section>
      <div className="typing">{online ? typing : "Connection chole geche..."}</div>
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
    </main>
  );
}
