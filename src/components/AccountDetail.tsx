"use client";

import { useEffect, useState, type FormEvent } from "react";
import { collection, onSnapshot, query, where, type Timestamp } from "firebase/firestore";
import { balance, type AccountAction, type AccountItem } from "@/lib/accounts";
import { getClientDb } from "@/lib/firebase/firestore";
import type { Product } from "@/lib/inventory";
import { s } from "@/lib/style";
import { AccountConsumption, AccountMenu, money, type ClientItem } from "./AccountConsumption";
import type { ClientAccount } from "./useClientsData";

export function AccountDetail({ account, products, locked, error, onAction }: {
  account: ClientAccount;
  products: Product[];
  locked: boolean;
  error: string;
  onAction: (action: AccountAction) => Promise<boolean>;
}) {
  const [items, setItems] = useState<ClientItem[] | null>(null);
  const [realtime, setRealtime] = useState(false);
  const [itemsError, setItemsError] = useState("");
  const [payment, setPayment] = useState("");
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    const entries = query(collection(getClientDb(), "accounts", account.id, "items"), where("removed", "==", false));
    return onSnapshot(entries, { includeMetadataChanges: true }, snapshot => {
      setRealtime(!snapshot.metadata.fromCache);
      if (snapshot.metadata.fromCache) return;
      const result = snapshot.docs.map(doc => ({ ...(doc.data() as AccountItem<Timestamp>), id: doc.id }));
      result.sort((a, b) => a.at.toMillis() - b.at.toMillis() || a.id.localeCompare(b.id));
      setItems(result);
    }, () => setItemsError("No se pudo cargar el consumo."));
  }, [account.id]);

  const open = account.status === "open";
  const due = balance(account);
  const disabled = locked || !realtime || !!itemsError;
  const act = (action: AccountAction) => {
    setConfirm(false);
    void onAction(action);
  };

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConfirm(false);
    if (await onAction({ action: "pay", amount: payment === "" ? undefined : Number(payment) })) setPayment("");
  }

  return <section className="glass rise" aria-label="Detalle de la cuenta"
    style={s("padding:24px;display:flex;flex-direction:column;gap:22px")}>
    <div style={s("display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px")}>
      <div style={s("min-width:0;overflow-wrap:anywhere")}>
        <div className="eyebrow">{open ? "Cuenta abierta" : "Cuenta cerrada"}</div>
        <h2 className="hd" style={s("margin:0;font-size:32px;font-weight:800;letter-spacing:-.02em")}>{account.name}</h2>
      </div>
      <div style={s("text-align:right")}>
        <div className="eyebrow">Debe</div>
        <div className="hd" style={s("font-size:36px;font-weight:800;letter-spacing:-.02em")}>{money(due)}</div>
        <div className="muted" style={s("font-size:13px")}>Consumo {money(account.total)} · Pagado {money(account.paid)}</div>
      </div>
    </div>

    {error && <div role="alert">{error}</div>}
    {open && <AccountMenu products={products} locked={disabled} onAction={act} />}
    {itemsError ? <div role="alert">{itemsError}</div>
      : items ? <AccountConsumption items={items} products={products} open={open} locked={disabled} onAction={act} />
      : <div role="status">Cargando consumo…</div>}

    <form onSubmit={pay} style={s("display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end")}>
      {open ? <>
        <input className="inp" type="number" min={1} step={1} placeholder="Monto (vacío = todo)" aria-label="Monto del pago"
          style={s("width:200px;max-width:100%")} value={payment} disabled={disabled}
          onChange={event => setPayment(event.target.value)} />
        <button className="btn btn-primary" type="submit" disabled={disabled || !due}>Pago</button>
        <button className="btn" type="button" disabled={disabled} onClick={() => act({ action: "close" })}>Cerrar cuenta</button>
      </> : <button className="btn" type="button" disabled={disabled} onClick={() => act({ action: "reopen" })}>Reabrir cuenta</button>}
      <button className="btn" type="button" disabled={disabled} onClick={() => {
        if (confirm) act({ action: "delete", confirm: true });
        else setConfirm(true);
      }}>{confirm ? "Confirmar: eliminar" : "Eliminar cliente"}</button>
    </form>
  </section>;
}
