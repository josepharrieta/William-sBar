"use client";

import { useRef, useState, type FormEvent } from "react";
import { balance, type AccountAction } from "@/lib/accounts";
import { apiFetch } from "@/lib/api";
import { BAR_TIME_ZONE } from "@/lib/constants";
import { s } from "@/lib/style";
import { money } from "./AccountConsumption";
import { AccountDetail } from "./AccountDetail";
import { useClientsData } from "./useClientsData";

const dateFormat = new Intl.DateTimeFormat("es-CR", { timeZone: BAR_TIME_ZONE, dateStyle: "short", timeStyle: "short" });
type AccountView = "open" | "closed";

export function ClientsScreen() {
  const { accounts, products, offline, ready, error } = useClientsData();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<AccountView>("open");
  const [motion, setMotion] = useState("swapB");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<string[]>([]);
  const inflight = useRef(new Set<string>());
  const retries = useRef(new Map<string, string>());
  const selection = useRef<string | null>(null);
  const opened = accounts.filter(account => account.status === "open");
  const closed = accounts.filter(account => account.status === "closed");
  const list = view === "open" ? opened : closed;
  const current = accounts.find(account => account.id === selected);

  function select(id: string | null) {
    selection.current = id;
    setSelected(id);
  }

  async function send(id: string | null, body: { name: string } | AccountAction) {
    const key = id ?? "new";
    if (!ready || !navigator.onLine || inflight.current.has(key)) return null;
    const retryKey = JSON.stringify([key, body]);
    const requestId = retries.current.get(retryKey) ?? crypto.randomUUID();
    inflight.current.add(key);
    setPending([...inflight.current]);
    setErrors(previous => ({ ...previous, [key]: "" }));
    try {
      const response = await apiFetch<{ id: string }>(id ? "/api/accounts/" + id : "/api/accounts", {
        method: id ? "PATCH" : "POST", body: { ...body, requestId },
      });
      if (response.ok) {
        retries.current.delete(retryKey);
        return response.data;
      }
      if (response.status === 0 || response.status >= 500) retries.current.set(retryKey, requestId);
      else retries.current.delete(retryKey);
      setErrors(previous => ({ ...previous, [key]: response.error }));
      return null;
    } finally {
      inflight.current.delete(key);
      setPending([...inflight.current]);
    }
  }

  async function openAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    const result = await send(null, { name: name.trim() });
    if (result) {
      select(result.id);
      setName("");
      setView("open");
    }
  }

  async function updateAccount(id: string, action: AccountAction) {
    const result = await send(id, action);
    if (result && selection.current === id) {
      if (action.action === "close") setView("closed");
      if (action.action === "reopen") setView("open");
      if (action.action === "delete") select(null);
    }
    return !!result;
  }

  return <section aria-label="Clientes" style={s("display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start")}>
    <div style={s("flex:1 1 320px;min-width:0;max-width:420px;display:flex;flex-direction:column;gap:16px")}>
      <form className="glass rise" onSubmit={openAccount} style={s("padding:18px;display:flex;flex-direction:column;gap:12px")}>
        <div className="hd" style={s("font-size:18px;font-weight:700")}>Agregar cliente</div>
        <input className="inp" type="text" placeholder="Nombre del cliente" aria-label="Nombre del cliente"
          required maxLength={100} disabled={pending.includes("new")} value={name} onChange={event => setName(event.target.value)} />
        <button className="btn btn-primary" type="submit" disabled={!ready || pending.includes("new")}>Agregar</button>
        {errors.new && <div role="alert">{errors.new}</div>}
      </form>
      <div className="glass rise" style={s("padding:18px;display:flex;flex-direction:column;gap:14px;animation-delay:.1s")}>
        <div style={s("display:flex;gap:8px;flex-wrap:wrap")}>
          {([["open", "Abiertos", opened.length], ["closed", "Cerrados", closed.length]] as const).map(([value, label, count]) =>
            <button key={value} className={"pill " + (view === value ? "on" : "")} aria-pressed={view === value}
              onClick={() => { setView(value); setMotion(previous => previous === "swapA" ? "swapB" : "swapA"); }}>
              {label} ({count})
            </button>,
          )}
        </div>
        {offline ? <div role="status">Sin conexión</div>
          : error ? <div role="alert">{error}</div>
          : !ready ? <div role="status">Cargando cuentas…</div>
          : !list.length && <div className="muted" style={s("font-size:14px;padding:8px 2px")}>Todavía no hay clientes en esta lista.</div>}
        <div style={s("display:flex;flex-direction:column;gap:10px")}>
          {list.map((account, index) => <button key={account.id} className={"ccard " + motion + (account.id === selected ? " on" : "")}
            aria-pressed={account.id === selected} onClick={() => select(account.id)} style={{ animationDelay: Math.min(index, 10) * 0.05 + "s" }}>
            <span style={s("display:flex;flex-direction:column;gap:2px;min-width:0;overflow-wrap:anywhere")}>
              <span className="hd" style={s("font-size:17px;font-weight:700")}>{account.name}</span>
              <span className="muted" style={s("font-size:13px")}>
                {dateFormat.format(account.openedAt.toDate())} · {account.openedByName} · {account.count} artículos
              </span>
            </span>
            <span className="hd" style={s("font-size:17px;font-weight:700")}>{money(balance(account))}</span>
          </button>)}
        </div>
      </div>
    </div>
    <div style={s("flex:999 1 520px;min-width:0")}>
      {current ? <AccountDetail key={current.id} account={current} products={products}
        locked={!ready || pending.includes(current.id)} error={errors[current.id] ?? ""}
        onAction={action => updateAccount(current.id, action)} />
        : <div className="glass rise" style={s("padding:60px 30px;text-align:center;display:flex;flex-direction:column;gap:8px")}>
          <div className="hd" style={s("font-size:24px;font-weight:700")}>Selecciona o agrega un cliente</div>
          <div className="muted">Aquí anotas lo que está tomando y comiendo; el inventario se rebaja solo.</div>
        </div>}
    </div>
  </section>;
}
