"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { homeFor } from "@/lib/constants";
import { useAuth } from "./AuthProvider";
import { LoginCard } from "./LoginCard";

export function LoginScreen() {
  const { status, me, ov, notice, login } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "in" && me) router.replace(homeFor(me.role));
  }, [status, me, router]);

  if (status !== "out") return null;
  return <LoginCard animClass={ov === "close" ? "card-late" : "card-in"} onLogin={login} notice={notice} />;
}
