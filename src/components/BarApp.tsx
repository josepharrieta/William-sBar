"use client";

import { useState } from "react";
import { s } from "@/lib/style";
import type { Role, TabId } from "@/lib/constants";
import { AppHeader } from "./AppHeader";
import { LoginCard } from "./LoginCard";
import { Overlay } from "./Overlay";

type Me = { name: string; role: Role };

// Flujo login -> app -> login con las animaciones del prototipo.
// `demo` solo lo usa /design (404 en producción): deja entrar a cualquiera para ver las animaciones.
// Fase 2: aquí entra Firebase Authentication y desaparece `demo`.
export function BarApp({ demo = false }: { demo?: boolean }) {
  const [me, setMe] = useState<Me | null>(null);
  const [tab, setTab] = useState<TabId>("inv");
  // '' | 'open' | 'close' — como en el prototipo, no se reinicia (cambiar la clase repetiría la animación)
  const [ov, setOv] = useState<"" | "open" | "close">("");

  async function login(user: string): Promise<string | null> {
    if (!demo) return "Usuario o contraseña incorrectos.";
    const role: Role = user.toLowerCase() === "admin" ? "admin" : "empleado";
    setMe({ name: user, role });
    setTab(role === "admin" ? "inv" : "cli");
    setOv("open");
    return null;
  }

  function logout() {
    setMe(null);
    setOv("close");
  }

  return (
    <>
      {ov === "open" && <Overlay kind="open" />}
      {ov === "close" && <Overlay kind="close" />}
      {!me ? (
        <LoginCard animClass={ov === "close" ? "card-late" : "card-in"} onLogin={login} />
      ) : (
        <div className={ov === "open" ? "app-late" : "app-in"} style={s("max-width:1280px;margin:0 auto;padding:24px;display:flex;flex-direction:column;gap:20px")}>
          <AppHeader name={me.name} role={me.role} tab={me.role === "admin" ? tab : "cli"} onTab={setTab} onLogout={logout} />
        </div>
      )}
    </>
  );
}
