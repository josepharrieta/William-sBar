"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where, type Timestamp } from "firebase/firestore";
import type { AccountData, WorkClock } from "@/lib/accounts";
import { apiFetch } from "@/lib/api";
import { getClientDb } from "@/lib/firebase/firestore";
import { categories, productSchema, type Product } from "@/lib/inventory";

export type ClientAccount = AccountData<Timestamp> & { id: string };

const collator = new Intl.Collator("es-CR");
type Snapshot<T> = { data: T; connected: boolean; error?: string };

export function useClientsData() {
  const [online, setOnline] = useState(true);
  const [workDay, setWorkDay] = useState("");
  const [clockError, setClockError] = useState("");
  const [menu, setMenu] = useState<Snapshot<Product[]> | null>(null);
  const [accounts, setAccounts] = useState<(Snapshot<ClientAccount[]> & { workDay: string }) | null>(null);

  useEffect(() => {
    let stopped = false;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refresh() {
      const current = ++generation;
      clearTimeout(timer);
      setOnline(navigator.onLine);
      if (!navigator.onLine) return;

      const result = await apiFetch<WorkClock>("/api/accounts/clock");
      if (stopped || current !== generation) return;
      if (result.ok) {
        setWorkDay(result.data.workDay);
        setClockError("");
        timer = setTimeout(refresh, result.data.refreshInMs + 50);
      } else {
        setClockError(result.error);
        if (result.status !== 401 && result.status !== 403) timer = setTimeout(refresh, 5000);
      }
    }
    function onVisibility() {
      if (document.visibilityState === "visible") void refresh();
    }
    void refresh();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, []);

  useEffect(() => onSnapshot(collection(getClientDb(), "products"), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) {
      setMenu(previous => previous && { ...previous, connected: false });
      return;
    }
    const items = snapshot.docs.flatMap(doc => {
      const product = productSchema.safeParse(doc.data());
      return product.success && product.data.active ? [{ ...product.data, id: doc.id }] : [];
    });
    items.sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category) || collator.compare(a.name, b.name));
    setMenu({ data: items, connected: true });
  }, () => setMenu({ data: [], connected: false, error: "No se pudo cargar el menú." })), []);

  useEffect(() => {
    if (!workDay) return;
    const visible = query(collection(getClientDb(), "accounts"), where("visibleThrough", ">=", workDay));
    return onSnapshot(visible, { includeMetadataChanges: true }, snapshot => {
      if (snapshot.metadata.fromCache) {
        setAccounts(previous => previous && { ...previous, connected: false });
        return;
      }
      const data = snapshot.docs.map(doc => ({ ...(doc.data() as AccountData<Timestamp>), id: doc.id }));
      data.sort((a, b) => b.openedAt.toMillis() - a.openedAt.toMillis());
      setAccounts({ workDay, data, connected: true });
    }, () => setAccounts({ workDay, data: [], connected: false, error: "No se pudieron cargar las cuentas." }));
  }, [workDay]);

  const error = clockError || menu?.error || accounts?.error;
  const offline = !online || !!(accounts && !accounts.connected && !accounts.error) ||
    !!(menu && !menu.connected && !menu.error) || clockError === "Sin conexión.";
  const ready = !error && !offline && !!menu && !!accounts && accounts.workDay === workDay;
  return {
    accounts: accounts?.data.filter(account => account.visibleThrough >= workDay) ?? [],
    products: menu?.data ?? [],
    offline, ready, error,
  };
}
