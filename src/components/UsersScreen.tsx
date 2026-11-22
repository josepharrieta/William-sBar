"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { Role } from "@/lib/constants";
import { s } from "@/lib/style";
import { useAuth } from "./AuthProvider";

type Row = { uid: string; name: string; username: string; role: Role };

// Pantalla Usuarios del prototipo; todo cambio pasa por las rutas de servidor (/api/users).
export function UsersScreen() {
  const { me } = useAuth();
  const [users, setUsers] = useState<Row[]>([]);
  const [nu, setNu] = useState({ name: "", user: "", pass: "", role: "empleado" as Role });
  const [msg, setMsg] = useState("");
  const [pw, setPw] = useState<Record<string, string>>({});
  const [delConf, setDelConf] = useState<string | null>(null);

  const fetchUsers = useCallback(() => apiFetch<{ users: Row[] }>("/api/users"), []);
  const load = useCallback(async () => {
    const r = await fetchUsers();
    if (r.ok) setUsers(r.data.users);
  }, [fetchUsers]);
  useEffect(() => {
    let alive = true;
    void fetchUsers().then((r) => alive && r.ok && setUsers(r.data.users));
    return () => {
      alive = false;
    };
  }, [fetchUsers]);

  async function add() {
    const username = nu.user.trim();
    if (!username || !nu.pass) return setMsg("Escriba el usuario y la clave.");
    const r = await apiFetch("/api/users", { method: "POST", body: { name: nu.name.trim() || username, username, password: nu.pass, role: nu.role } });
    if (!r.ok) return setMsg(r.error);
    setNu({ name: "", user: "", pass: "", role: nu.role });
    setMsg("Usuario agregado.");
    await load();
  }

  async function savePw(u: Row) {
    const password = pw[u.uid];
    if (!password) return setMsg("Escriba la nueva clave.");
    const r = await apiFetch(`/api/users/${u.uid}`, { method: "PATCH", body: { password } });
    if (!r.ok) return setMsg(r.error);
    setPw({ ...pw, [u.uid]: "" });
    setMsg(`Clave cambiada para ${u.name}.`);
  }

  async function toggleRole(u: Row) {
    const r = await apiFetch(`/api/users/${u.uid}`, { method: "PATCH", body: { role: u.role === "admin" ? "empleado" : "admin" } });
    setMsg(r.ok ? "" : r.error);
    if (r.ok) await load();
  }

  async function del(u: Row) {
    if (delConf !== u.uid) return setDelConf(u.uid);
    const r = await apiFetch(`/api/users/${u.uid}`, { method: "DELETE" });
    setDelConf(null);
    setMsg(r.ok ? "Usuario eliminado." : r.error);
    if (r.ok) await load();
  }

  return (
    <div style={s("display:flex;flex-direction:column;gap:20px")}>
      <div className="glass rise" style={s("padding:22px;display:flex;flex-direction:column;gap:16px")}>
        <div className="hd" style={s("font-size:18px;font-weight:700")}>Agregar usuario</div>
        <div style={s("display:grid;grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr));gap:14px")}>
          <label className="lbl">Nombre
            <input className="inp" type="text" placeholder="Ej. Joseph" value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} />
          </label>
          <label className="lbl">Usuario
            <input className="inp" type="text" placeholder="Para iniciar sesión" value={nu.user} onChange={(e) => setNu({ ...nu, user: e.target.value })} />
          </label>
          <label className="lbl">Clave
            <input className="inp" type="password" autoComplete="new-password" placeholder="Clave" value={nu.pass} onChange={(e) => setNu({ ...nu, pass: e.target.value })} />
          </label>
        </div>
        <div style={s("display:flex;flex-wrap:wrap;gap:8px")}>
          {([["empleado", "Empleado"], ["admin", "Administrador"]] as const).map(([k, label]) => (
            <button key={k} className={`pill ${nu.role === k ? "on" : ""}`} type="button" onClick={() => setNu({ ...nu, role: k })}>{label}</button>
          ))}
        </div>
        <div style={s("display:flex;flex-wrap:wrap;gap:12px;align-items:center")}>
          <button className="btn btn-primary" type="button" onClick={() => void add()}>Agregar usuario</button>
          {msg && <span className="muted" role="status" style={s("font-size:14px")}>{msg}</span>}
        </div>
      </div>
      <div className="glass rise" style={s("padding:22px;display:flex;flex-direction:column;gap:14px")}>
        <div className="hd" style={s("font-size:18px;font-weight:700")}>Usuarios</div>
        {users.map((u) => {
          const own = u.uid === me?.uid;
          return (
            <div key={u.uid} data-testid={`user-${u.username}`} style={s("display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:18px;background:rgba(8,5,3,.35);border:1px solid rgba(255,235,210,.12)")}>
              <div style={s("flex:1 1 180px;min-width:0")}>
                <div className="hd" style={s("font-size:18px;font-weight:700")}>{u.name}</div>
                <div className="muted" style={s("font-size:13px")}>{u.username}</div>
              </div>
              <span className={`chip ${u.role === "admin" ? "st-low" : "st-ok"}`}>{u.role === "admin" ? "Administrador" : "Empleado"}</span>
              <div style={s("display:flex;flex-wrap:wrap;gap:8px;align-items:center")}>
                <input className="inp" type="password" autoComplete="new-password" placeholder="Nueva clave" aria-label="Nueva clave" style={s("width:150px;min-height:44px")} value={pw[u.uid] ?? ""} onChange={(e) => setPw({ ...pw, [u.uid]: e.target.value })} />
                <button className="btn" type="button" onClick={() => void savePw(u)}>Cambiar clave</button>
                {!own && <button className="btn" type="button" onClick={() => void toggleRole(u)}>{u.role === "admin" ? "Pasar a empleado" : "Hacer administrador"}</button>}
                {!own && <button className="btn" type="button" onClick={() => void del(u)}>{delConf === u.uid ? "Confirmar: eliminar" : "Eliminar"}</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
