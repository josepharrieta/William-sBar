"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/components/AuthProvider";
import { ProfitPeriodProvider } from "@/components/ProfitPeriodPicker";
import { homeFor, tabsFor } from "@/lib/constants";
import { s } from "@/lib/style";

// Guardia de pantallas por rol. Es solo comodidad: la protección real de los datos está en las
// rutas de servidor y en las reglas de Firestore (nada sensible viaja en estas pantallas).
export default function AppLayout({ children }: { children: ReactNode }) {
  const { status, me, ov, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const tabs = me ? tabsFor(me.role) : [];
  const current = tabs.find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`));

  useEffect(() => {
    if (status === "out") router.replace("/");
    else if (status === "in" && me && !current) router.replace(homeFor(me.role));
  }, [status, me, current, router]);

  if (status !== "in" || !me || !current) return null;
  return (
    <div className={ov === "open" ? "app-late" : "app-in"} style={s("max-width:1280px;margin:0 auto;padding:24px;display:flex;flex-direction:column;gap:20px")}>
      <AppHeader name={me.name} role={me.role} tab={current.id} onTab={(t) => router.push(tabs.find((x) => x.id === t)!.href)} onLogout={() => void logout()} />
      <ProfitPeriodProvider key={me.uid}>{children}</ProfitPeriodProvider>
    </div>
  );
}
