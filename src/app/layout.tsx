import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { connection } from "next/server";
import { AuthProvider } from "@/components/AuthProvider";
import { Background } from "@/components/Background";
import { BAR_NAME } from "@/lib/constants";
import { s } from "@/lib/style";
import "./globals.css";
import "./extras.css";

// latin-ext incluye el símbolo ₡ (U+20A1)
const bricolage = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], weight: ["500", "700", "800"], variable: "--font-bricolage", display: "swap" });
const inter = Inter({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = { title: BAR_NAME };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  return (
    <html lang="es">
      <body className={`${bricolage.variable} ${inter.variable}`}>
        <div className="root" style={s("position:relative;min-height:100dvh;overflow:hidden;background:#0b0806")}>
          <Background />
          <div style={s("position:relative;z-index:2")}>
            <AuthProvider>{children}</AuthProvider>
          </div>
        </div>
      </body>
    </html>
  );
}
