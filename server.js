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
const users = new Map(); // socket.id -> { name, color }. Kono database nei.

io.on("connection", (socket) => {
  let last = 0;

  socket.on("join", (nick, done) => {
    if (typeof done !== "function" || users.has(socket.id)) return;
    let name = String(nick || "").trim().slice(0, 20) || pick(ADJ) + " " + pick(NOUN);
    const taken = [...users.values()].some((u) => u.name.toLowerCase() === name.toLowerCase());
    if (taken) name += " #" + crypto.randomInt(100, 1000);
    const user = { name, color: pick(COLORS) };
    users.set(socket.id, user);
    socket.join("room");
    done(user);
    socket.to("room").emit("system", `${user.name} join korlo`);
    io.to("room").emit("count", users.size);
  });

  socket.on("message", (text) => {
    const user = users.get(socket.id);
    if (!user || typeof text !== "string") return;
    const clean = text.trim().slice(0, 500);
    if (!clean || Date.now() - last < 700) return; // spam atkanor jonno
    last = Date.now();
    io.to("room").emit("message", { ...user, id: socket.id, text: clean, time: last });
  });

  socket.on("typing", () => {
    const user = users.get(socket.id);
    if (user) socket.to("room").emit("typing", user.name);
  });

  socket.on("disconnect", () => {
    const user = users.get(socket.id);
    if (!user) return;
    users.delete(socket.id);
    io.to("room").emit("system", `${user.name} chole gelo`);
    io.to("room").emit("count", users.size);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Chat cholche: http://localhost:${PORT}`));
