import { notFound } from "next/navigation";

// Vistas para comparar con el prototipo: existen solo en desarrollo.
export default function DesignLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
