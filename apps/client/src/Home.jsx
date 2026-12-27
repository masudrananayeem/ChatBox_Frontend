import { useEffect, useState } from "react";
import { API_URL } from "@chatbox/shared";

const ADJ = ["নীল", "সবুজ", "লাল", "চুপচাপ", "দুষ্টু", "রঙিন"];
const NOUN = ["দোয়েল", "বাঘ", "মেঘ", "জোনাকি", "শালিক", "ইলিশ"];
const FACES = ["🦊", "🐼", "🐯", "🦉", "🐸", "🐙", "🦋", "🐳"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const bn = (n) => n.toLocaleString("bn-BD");

// online সংখ্যা আর room list, ২০ সেকেন্ড পরপর
function useStats() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      fetch(`${API_URL}/stats`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => alive && setStats(data))
        .catch(() => alive && setStats(null));
    };
    load();
    const timer = setInterval(load, 20_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  return stats;
}

export default function Home({ nick, setNick, onStart, error, onTheme }) {
  const stats = useStats();
  const [room, setRoom] = useState("");
  const [face, setFace] = useState(() => pick(FACES));
  const selected = stats?.rooms.includes(room) ? room : stats?.rooms[0] || "";

  function shuffle() {
    setNick(`${pick(ADJ)} ${pick(NOUN)}`);
    setFace(pick(FACES));
  }

  return (
    <div className="home">
      <header className="top">
        <b>💬 Chatbox</b>
        <button className="mini" onClick={onTheme}>🌓 Theme</button>
      </header>

      <main className="hero">
        <section className="intro">
          <span className="live">
            <i className={stats ? "" : "off"} />
            {stats ? `এখন ${bn(stats.online)} জন online` : "Server-এর সাথে যোগাযোগ হচ্ছে না"}
          </span>
          <h1>নাম ছাড়াই <em>মনের কথা</em> বলুন</h1>
          <p>Email, password বা phone number কিছুই লাগবে না। একটা room বেছে নিন, আর আড্ডা শুরু করুন।</p>
          <div className="demo" aria-hidden="true">
            <small>দেখতে যেমন হবে</small>
            <span>আজ সবাই কেমন আছেন? 👋</span>
            <span className="right">ভালো! আপনি? 😄</span>
            <span>চলুন গানের গল্প করি 🎵</span>
          </div>
        </section>

        <form className="card" onSubmit={(e) => onStart(e, selected)}>
          <div className="face">{face}</div>
          <h2>Chat-এ যোগ দিন</h2>
          <div className="nick">
            <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} placeholder="Nickname (ইচ্ছা হলে)" aria-label="Nickname" />
            <button type="button" onClick={shuffle} title="Random নাম" aria-label="Random নাম">🎲</button>
          </div>
          {stats && (
            <div className="pick">
              {stats.rooms.map((r) => (
                <button type="button" key={r} className={r === selected ? "on" : ""} aria-pressed={r === selected} onClick={() => setRoom(r)}>
                  <span># {r}</span>
                  <small>{bn(stats.counts[r] || 0)} জন</small>
                </button>
              ))}
            </div>
          )}
          <button className="go">আড্ডা শুরু করুন →</button>
          {error && <p className="error">{error}</p>}
          <p className="note">শেষ ৩০০টা message database-এ রাখা হয় এবং Admin দেখতে পারেন।</p>
        </form>
      </main>

      <ul className="features">
        <li><b>🎭 Anonymous</b><span>আসল নাম কেউ জানতে চাইবে না</span></li>
        <li><b>⚡ Live chat</b><span>Reply আর reaction সাথে সাথে</span></li>
        <li><b>🛡️ Safe থাকুন</b><span>খারাপ message দেখলে Report করুন</span></li>
      </ul>
      <footer className="foot">নিজের personal info share করবেন না। গালি বা harassment করলে ban হতে পারেন।</footer>
    </div>
  );
}
