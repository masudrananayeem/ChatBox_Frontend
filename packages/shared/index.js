export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
export const formatTime = (t) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
