import { useEffect, useRef, useState } from "react";
import { API_URL, connect, formatTime } from "@chatbox/shared";
import Home from "./Home.jsx";

const EMOJIS = ["😀", "😂", "😍", "😢", "😡", "👍", "❤️", "🔥"];
const REACTIONS = ["👍", "❤️", "😂", "😮", "😢"];

// audio file ছাড়াই ছোট একটা beep
let audio;
function beep() {
  try {
    audio ||= new AudioContext();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    gain.gain.value = 0.05;
    osc.frequency.value = 660;
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.12);
  } catch {}
}

const savedSound = () => {
  try { return localStorage.getItem("sound") !== "off"; } catch { return true; }
};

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
  const [sound, setSound] = useState(savedSound);
  const [picker, setPicker] = useState(null);
  const soundRef = useRef(sound);
  const missed = useRef(0);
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

  // tab-এ ফিরে এলে title আগের মতো
  useEffect(() => {
    const seen = () => {
      if (document.hidden) return;
      missed.current = 0;
      document.title = "Chatbox";
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);

  function toggleSound() {
    soundRef.current = !sound;
    setSound(!sound);
    try { localStorage.setItem("sound", sound ? "off" : "on"); } catch {}
  }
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

  function start(e, picked) {
    e.preventDefault();
    roomRef.current = picked;
    setError("");
    socketRef.current?.disconnect();
    const socket = connect(`${API_URL}/ws`);
    socketRef.current = socket;
    let name = nick;
    setError("");

    const ban = () => {
      socket.disconnect();
      setMe(null);
      setError("Admin আপনাকে block করেছে।");
    };
    socket.on("connect", () => {
      socket.emit("join", { name, room: roomRef.current }, (res) => {
        name = res.name;
        setMe({ name: res.name, id: socket.id });
        setRooms(res.rooms);
        setCounts(res.counts);
        enterRoom(res.room, res.history);
        setOnline(true);
        setError("");
      });
    });
    socket.on("connect_error", (err) => (err.message === "banned" ? ban() : setError("Server-এ connect হচ্ছে না, আবার চেষ্টা করা হচ্ছে...")));
    socket.on("disconnect", (reason) => {
      setOnline(false);
      // admin kick korle login screen e ferot
      if (reason === "kicked") {
        setMe(null);
        setError("আপনাকে chat থেকে বের করে দেওয়া হয়েছে।");
      }
    });
    socket.on("banned", ban);
    socket.on("message", (m) => {
      add(m);
      if (!document.hidden || m.from === socket.id) return;
      document.title = `(${++missed.current}) Chatbox`;
      if (soundRef.current) beep();
    });
    socket.on("reactions", ({ id, reactions }) =>
      setItems((list) => list.map((m) => (m.id === id ? { ...m, reactions } : m)))
    );
    socket.on("system", system);
    socket.on("remove", (id) => setItems((list) => list.filter((m) => m.id !== id)));
    socket.on("rooms", (r) => {
      setRooms(r.rooms);
      setCounts(r.counts);
    });
    socket.on("members", setMembers);
    socket.on("moved", ({ room: name, history }) => {
      enterRoom(name, history);
      system(`Room-টি বন্ধ হয়ে গেছে, আপনি এখন ${name} room-এ`);
    });
    socket.on("typing", (who) => {
      setTyping(`${who} লিখছে...`);
      clearTimeout(timers.current.clear);
      timers.current.clear = setTimeout(() => setTyping(""), 1500);
    });
  }

  function react(id, emoji) {
    socketRef.current.emit("react", { id, emoji });
    setPicker(null);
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
    return <Home nick={nick} setNick={setNick} onStart={start} error={error} onTheme={toggleTheme} />;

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
        <h2>এই Room-এ ({members.length})</h2>
        <ul className="members">
          {members.map((u) => (
            <li key={u.id}><i style={{ background: u.color }} />{u.name}{u.id === mine ? " (আপনি)" : ""}</li>
          ))}
        </ul>
        <div className="me">
          <span>{me.name}</span>
          <button className="mini" title="Sound" aria-label="Sound" onClick={toggleSound}>{sound ? "🔔" : "🔕"}</button>
          <button className="mini" title="Light / Dark" onClick={toggleTheme}>🌓</button>
          <button className="mini" onClick={() => location.reload()}>বের হোন</button>
        </div>
      </aside>
      {drawer && <div className="shade" onClick={() => setDrawer(false)} />}

      <section className="panel">
        <header>
          <button className="mini only-mobile" aria-label="Open menu" onClick={() => setDrawer(true)}>☰</button>
          <div>
            <b># {room}</b>
            <small className={online ? "" : "error"}>{online ? `${members.length} জন online` : "Connection চলে গেছে..."}</small>
          </div>
        </header>
        <div className="messages" ref={list} onScroll={onScroll}>
          {!items.length && <p className="system">এখনো কোনো message নেই। প্রথম message-টা আপনিই দিন!</p>}
          {items.map((m) =>
            m.system ? (
              <div key={m.id} className="system">{m.system}</div>
            ) : (
              <article key={m.id} className={"msg" + (m.from === mine ? " me-msg" : "")}>
                {m.from !== mine && <b style={{ color: m.color }}>{m.name}</b>}
                {m.reply && <span className="quote">{m.reply.name}: {m.reply.text}</span>}
                <span>{m.text}</span>
                {Object.keys(m.reactions || {}).length > 0 && (
                  <div className="reactions">
                    {Object.entries(m.reactions).map(([emoji, ids]) => (
                      <button key={emoji} className={ids.includes(mine) ? "on" : ""} onClick={() => react(m.id, emoji)}>
                        {emoji} {ids.length}
                      </button>
                    ))}
                  </div>
                )}
                {picker === m.id && (
                  <div className="reactions">
                    {REACTIONS.map((emoji) => <button key={emoji} onClick={() => react(m.id, emoji)}>{emoji}</button>)}
                  </div>
                )}
                <footer>
                  <button aria-label="React" onClick={() => setPicker(picker === m.id ? null : m.id)}>☺ React</button>
                  <button onClick={() => setReplyTo(m)}>↩ Reply</button>
                  {m.from === mine && (
                    <button onClick={() => confirm("Message-টা delete করবেন?") && socketRef.current.emit("unsend", m.id)}>🗑 Delete</button>
                  )}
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
        {unread && <button className="jump" onClick={scrollDown}>↓ নতুন message</button>}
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
          <input value={text} onChange={(e) => type(e.target.value)} maxLength={500} placeholder="Message লিখুন..." />
          <button className="round" aria-label="Send" disabled={!online}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M3 20.5 22 12 3 3.5v6.6L15 12 3 13.9z" /></svg>
          </button>
        </form>
      </section>
    </main>
  );
}
