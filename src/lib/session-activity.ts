import { SESSION_IDLE_MS } from "./security";

const key = "williamsbar.sessionActivity";

export function savedActivity(uid: string) {
  try {
    const record = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return record?.uid === uid && typeof record.lastActive === "number" ? record.lastActive : 0;
  } catch {
    return 0;
  }
}

export function saveActivity(uid: string, lastActive: number) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ uid, lastActive }));
  } catch {
    // La sesión en memoria sigue pudiendo caducar.
  }
}

export function clearActivity() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // El estado en memoria se limpia al cerrar la sesión.
  }
}

export function idleRemaining(lastActive: number, now = Date.now()) {
  if (!Number.isFinite(lastActive) || lastActive <= 0 || lastActive > now) return 0;
  return Math.max(0, SESSION_IDLE_MS - (now - lastActive));
}
