// Plain WebSocket er upor choto wrapper: on, emit, disconnect ar auto reconnect
export function connect(url, { token } = {}) {
  const handlers = {};
  const acks = new Map();
  let ws, pinger, retry, seq = 0, closed = false, attempts = 0;
  const fire = (event, data) => (handlers[event] || []).forEach((fn) => fn(data));

  const socket = {
    id: null,
    on(event, fn) {
      (handlers[event] ||= []).push(fn);
    },
    emit(e, d, callback) {
      if (ws.readyState !== WebSocket.OPEN) return;
      let a;
      if (callback) acks.set((a = ++seq), callback);
      ws.send(JSON.stringify({ e, d, a }));
    },
    disconnect() {
      closed = true;
      clearTimeout(retry);
      clearInterval(pinger);
      ws.close();
    },
  };

  function open() {
    const target = url.replace(/^http/, "ws");
    ws = token ? new WebSocket(target, ["chatbox", token]) : new WebSocket(target);
    let ready = false;
    ws.onmessage = (event) => {
      const { e, d } = JSON.parse(event.data);
      if (e === "ack") {
        acks.get(d.a)?.(d.value);
        acks.delete(d.a);
      } else if (e === "hello") {
        ready = true;
        attempts = 0;
        socket.id = d.id;
        pinger = setInterval(() => socket.emit("ping"), 30_000);
        fire("connect");
      } else fire(e, d);
    };
    ws.onclose = ({ code }) => {
      clearInterval(pinger);
      acks.clear();
      if (closed) return;
      if (code === 4000) return fire("disconnect", "kicked");
      if (code === 4001) return fire("connect_error", new Error("unauthorized"));
      if (code === 4003) return fire("connect_error", new Error("banned"));
      if (ready) fire("disconnect", "lost");
      else fire("connect_error", new Error("offline"));
      retry = setTimeout(open, Math.min(1000 * 2 ** attempts++, 15_000));
    };
  }
  open();
  return socket;
}
