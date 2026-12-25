export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8787";
export { connect } from "./socket.js";
export const formatTime = (t) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
