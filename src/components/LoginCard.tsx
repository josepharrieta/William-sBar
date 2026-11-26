"use client";

import { useState, type FormEvent } from "react";
import { BAR_NAME } from "@/lib/constants";
import { s } from "@/lib/style";

// Devuelve el mensaje de error, o null si entró.
export type LoginFn = (user: string, pass: string) => Promise<string | null>;

export function LoginCard({ animClass, onLogin, notice }: { animClass: string; onLogin: LoginFn; notice?: string }) {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = user.trim();
    if (!name || !pass) {
      setError("Escriba un usuario y una clave.");
      return;
    }
    const err = await onLogin(name, pass);
    if (err) setError(err);
    else setPass("");
  }

  return (
    <div style={s("min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px")}>
      <form className={`glass ${animClass}`} onSubmit={submit} style={s("width:min(430px,100%);padding:44px 38px 38px;display:flex;flex-direction:column;gap:22px")}>
        <div style={s("display:flex;flex-direction:column;align-items:center;gap:16px;text-align:center")}>
          <div className="mark" style={s("width:84px;height:84px;border-radius:28px;display:flex;align-items:center;justify-content:center;background:rgba(255,235,210,.1);border:1px solid rgba(255,235,210,.28)")}>
            <svg width="46" height="46" viewBox="0 0 64 64" fill="none" stroke="#f7efe6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 20h28l-3 32a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4z" />
              <path d="M44 26h4a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5h-5" />
              <path d="M17 20c0-5 4-8 9-6 3-5 12-4 14 2 3 0 5 2 4 4" />
              <circle className="bub1" cx="27" cy="44" r="1.6" fill="#f7efe6" stroke="none" />
              <circle className="bub2" cx="33" cy="46" r="1.6" fill="#f7efe6" stroke="none" />
              <circle className="bub3" cx="38" cy="43" r="1.6" fill="#f7efe6" stroke="none" />
            </svg>
          </div>
          <div>
            <h1 className="hd" style={s("margin:0;font-size:34px;font-weight:800;letter-spacing:-.02em")}>{BAR_NAME}</h1>
            <p className="muted" style={s("margin:6px 0 0;font-size:15px")}>Inventario y control de clientes</p>
          </div>
        </div>
        <label className="lbl">Usuario
          <input className="inp" type="text" autoComplete="username" placeholder="Usuario" value={user} onChange={(e) => { setUser(e.target.value); setError(""); }} />
        </label>
        <label className="lbl">Contraseña
          <input className="inp" type="password" autoComplete="current-password" placeholder="Contraseña" value={pass} onChange={(e) => { setPass(e.target.value); setError(""); }} />
        </label>
        {notice && !error && <div role="status" className="muted">{notice}</div>}
        {error && (
          <div role="alert" className="rise" style={s("font-size:14px;font-weight:600;color:#ffd9b0;background:rgba(0,0,0,.35);border:1px solid rgba(255,217,176,.3);border-radius:14px;padding:10px 14px")}>{error}</div>
        )}
        <button className="btn btn-primary" type="submit" style={s("min-height:52px;font-size:16px")}>Entrar</button>
      </form>
    </div>
  );
}
