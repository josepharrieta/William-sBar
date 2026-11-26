"use client";

import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiFetch, SESSION_EXPIRED } from "@/lib/api";
import type { Role } from "@/lib/constants";
import { getClientAuth } from "@/lib/firebase/client";
import { usernameToEmail } from "@/lib/user-schemas";
import { clearActivity, idleRemaining, savedActivity, saveActivity } from "@/lib/session-activity";
import type { LoginFn } from "./LoginCard";
import { Overlay } from "./Overlay";

export type Me = { uid: string; name: string; username: string; role: Role };
type Status = "loading" | "out" | "in";
type Ov = "" | "open" | "close"; // como en el prototipo, no se reinicia (cambiar la clase repetiría la animación)
type Auth = { status: Status; me: Me | null; ov: Ov; notice: string; login: LoginFn; logout: () => Promise<void> };

const Ctx = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth fuera de AuthProvider");
  return v;
}

// Cada cuánto se comprueba que la sesión siga válida (un usuario eliminado la pierde en menos de esto).
const CHECK_MS = 10_000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [me, setMe] = useState<Me | null>(null);
  const [ov, setOv] = useState<Ov>("");
  const [notice, setNotice] = useState("");
  const loggingIn = useRef(false);
  const lastActive = useRef(0);

  const endSession = useCallback(async (animate: boolean) => {
    lastActive.current = 0;
    clearActivity();
    await signOut(getClientAuth()).catch(() => {});
    setMe(null);
    setStatus("out");
    if (animate) setOv("close");
  }, []);

  const expireIdle = useCallback((animate: boolean) => {
    setNotice("La sesión se cerró por inactividad.");
    return endSession(animate);
  }, [endSession]);

  // Sesión que sobrevive a recargar la página (misma pestaña)
  useEffect(
    () =>
      onAuthStateChanged(getClientAuth(), async (u) => {
        if (loggingIn.current) return;
        if (!u) {
          setMe(null);
          setStatus("out");
          return;
        }
        lastActive.current = savedActivity(u.uid);
        if (!idleRemaining(lastActive.current)) {
          await expireIdle(false);
          return;
        }
        const r = await apiFetch<Me>("/api/me");
        if (getClientAuth().currentUser !== u) return;
        if (r.ok) {
          setMe(r.data);
          setStatus("in");
        } else await endSession(false);
      }),
    [endSession, expireIdle],
  );

  // Cualquier respuesta 401 (usuario eliminado, desactivado o con la clave/rol cambiados) cierra la sesión
  useEffect(() => {
    if (status !== "in" || !me) return;
    const uid = me.uid;
    let timer: ReturnType<typeof setTimeout>;
    let expired = false;
    let persisted = lastActive.current;

    function schedule() {
      clearTimeout(timer);
      if (expired) return false;
      const remaining = idleRemaining(lastActive.current);
      if (!remaining) {
        expired = true;
        void expireIdle(true);
        return false;
      }
      timer = setTimeout(schedule, remaining);
      return true;
    }

    function activity(event: Event) {
      if (!event.isTrusted) return;
      if (!schedule()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      lastActive.current = Date.now();
      if (lastActive.current - persisted >= 1000) {
        persisted = lastActive.current;
        saveActivity(uid, persisted);
      }
      schedule();
    }

    const actions = ["pointerdown", "keydown", "wheel"] as const;
    for (const action of actions) window.addEventListener(action, activity, { capture: true, passive: false });
    document.addEventListener("visibilitychange", schedule);
    schedule();
    return () => {
      clearTimeout(timer);
      for (const action of actions) window.removeEventListener(action, activity, true);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [status, me, expireIdle]);

  useEffect(() => {
    const expired = () => {
      if (!loggingIn.current) void endSession(true);
    };
    window.addEventListener(SESSION_EXPIRED, expired);
    return () => window.removeEventListener(SESSION_EXPIRED, expired);
  }, [endSession]);

  useEffect(() => {
    if (status !== "in") return;
    const check = () => void apiFetch("/api/me"); // un 401 dispara SESSION_EXPIRED
    const id = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [status]);

  const login = useCallback<LoginFn>(async (user, pass) => {
    loggingIn.current = true;
    try {
      await signInWithEmailAndPassword(getClientAuth(), usernameToEmail(user), pass);
      const r = await apiFetch<Me>("/api/me");
      if (!r.ok) {
        await signOut(getClientAuth());
        if (r.status === 403 || r.status === 429) return r.error;
        return r.status === 0 ? "Sin conexión." : "Usuario o contraseña incorrectos.";
      }
      lastActive.current = Date.now();
      saveActivity(r.data.uid, lastActive.current);
      setNotice("");
      setMe(r.data);
      setStatus("in");
      setOv("open");
      return null;
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "auth/network-request-failed") return "Sin conexión.";
      if (code === "auth/too-many-requests") return "Demasiados intentos. Espere un momento e intente de nuevo.";
      return "Usuario o contraseña incorrectos.";
    } finally {
      loggingIn.current = false;
    }
  }, []);

  const logout = useCallback(() => endSession(true), [endSession]);
  const value = useMemo(() => ({ status, me, ov, notice, login, logout }), [status, me, ov, notice, login, logout]);

  return (
    <Ctx.Provider value={value}>
      {ov === "open" && <Overlay kind="open" />}
      {ov === "close" && <Overlay kind="close" />}
      {children}
    </Ctx.Provider>
  );
}
