const express = require("express");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 10_000 });
app.use(express.static(path.join(__dirname, "public")));

const ADJ = ["Nil", "Shobuj", "Lal", "Chupchap", "Dushtu", "Rongin"];
const NOUN = ["Doel", "Bagh", "Megh", "Jonaki", "Shalik", "Ilish"];
const COLORS = ["#f97066", "#f79009", "#32d583", "#36bffa", "#9b8afb", "#f670c7"];
const pick = (a) => a[crypto.randomInt(a.length)];
const users = new Map(); // socket.id -> { name, color, room }. Kono database nei.
const ROOMS = ["Adda", "Study", "Gaan-Movie", "Khela"];
const BAD = ["fuck", "shit", "bitch", "bastard", "sala", "shala", "harami"]; // nijer moto shobdo add koro
const badRe = new RegExp(`(?<![\\p{L}])(${BAD.join("|")})(?![\\p{L}])`, "giu");
const reports = new Map(); // message id -> { room, by: Set }

function counts() {
  const c = Object.fromEntries(ROOMS.map((r) => [r, 0]));
  for (const u of users.values()) c[u.room]++;
  return c;
}

io.on("connection", (socket) => {
  let last = 0;

  socket.on("join", (nick, done) => {
    if (typeof done !== "function" || users.has(socket.id)) return;
    let name = String(nick || "").trim().slice(0, 20).replace(badRe, "***") || pick(ADJ) + " " + pick(NOUN);
    const taken = [...users.values()].some((u) => u.name.toLowerCase() === name.toLowerCase());
    if (taken) name += " #" + crypto.randomInt(100, 1000);
    const user = { name, color: pick(COLORS), room: ROOMS[0] };
    users.set(socket.id, user);
    socket.join(user.room);
    done(user, ROOMS);
    socket.to(user.room).emit("system", `${user.name} join korlo`);
    io.emit("counts", counts());
  });

  socket.on("room", (room, done) => {
    const user = users.get(socket.id);
    if (!user || typeof done !== "function" || !ROOMS.includes(room) || room === user.room) return;
    socket.leave(user.room);
    socket.to(user.room).emit("system", `${user.name} onno room e gelo`);
    user.room = room;
    socket.join(room);
    socket.to(room).emit("system", `${user.name} join korlo`);
    done(room);
    io.emit("counts", counts());
  });

  socket.on("report", (id) => {
    const user = users.get(socket.id);
    const r = reports.get(id);
    if (!user || !r || r.room !== user.room) return;
    r.by.add(socket.id);
    if (r.by.size >= 3) { // 3 jon report korle message muche jabe
      io.to(r.room).emit("remove", id);
      reports.delete(id);
    }
  });

  socket.on("message", (text, reply) => {
    const user = users.get(socket.id);
    if (!user || typeof text !== "string") return;
    const clean = text.trim().slice(0, 500).replace(badRe, "***");
    if (!clean || Date.now() - last < 700) return; // spam atkanor jonno
    last = Date.now();
    const id = crypto.randomUUID();
    reports.set(id, { room: user.room, by: new Set() });
    if (reports.size > 1000) reports.delete(reports.keys().next().value);
    const quote = reply && typeof reply.name === "string" && typeof reply.text === "string"
      ? { name: reply.name.slice(0, 30), text: reply.text.slice(0, 80).replace(badRe, "***") } : null;
    io.to(user.room).emit("message", { id, from: socket.id, name: user.name, color: user.color, text: clean, reply: quote, time: last });
  });

  socket.on("typing", () => {
    const user = users.get(socket.id);
    if (user) socket.to(user.room).emit("typing", user.name);
  });

  socket.on("disconnect", () => {
    const user = users.get(socket.id);
    if (!user) return;
    users.delete(socket.id);
    io.to(user.room).emit("system", `${user.name} chole gelo`);
    io.emit("counts", counts());
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Chat cholche: http://localhost:${PORT}`));
