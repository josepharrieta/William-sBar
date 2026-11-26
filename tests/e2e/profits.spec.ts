import { expect, test } from "@playwright/test";
import { profitMoney } from "@/lib/profits";
import { getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";
import { resetEmulators } from "../helpers/emulator";

test("Ganancias muestra el cálculo manual y guarda gastos y horas del período", async ({ page }) => {
  await resetEmulators();
  const password = "clave-segura-1";
  await createUser({ name: "Admin", username: "admin", password, role: "admin" }, null);
  const db = getDb();
  await db.doc("ledger/cobro").set({ type: "payment", workDay: "2024-02-15", accountName: "Jimena", amount: 5000 });
  await db.doc("ledger/venta").set({ type: "sale", workDay: "2024-02-15", category: "Cervezas", cost: 20000 / 24 });

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByLabel("Usuario").fill("admin");
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("navigation", { name: "Secciones" }).getByRole("button", { name: "Ganancias" }).click();
  await page.getByLabel("Día", { exact: true }).fill("2024-02-15");
  await expect(page.getByText("Jimena", { exact: true })).toBeVisible();
  const net = page.getByLabel("Ganancia neta");
  await expect(net).toHaveText(profitMoney(4166.67));

  for (const [label, amount, updated] of [["Alquiler", "2900", 4066.67], ["Luz", "1450", 4016.67]] as const) {
    const input = page.getByRole("spinbutton", { name: label, exact: true });
    await input.fill(amount);
    await input.press("Enter");
    await expect(net).toHaveText(profitMoney(updated));
  }
  await page.getByRole("textbox", { name: "Empleado" }).fill("Ana");
  await page.getByRole("spinbutton", { name: "Horas trabajadas" }).fill("1.5");
  await page.getByRole("button", { name: "Agregar horas" }).click();
  await expect(net).toHaveText(profitMoney(1316.67));

  await page.getByRole("textbox", { name: "Descripción" }).fill("Hielo");
  await page.getByRole("spinbutton", { name: "Monto (₡)" }).fill("200");
  await page.getByRole("button", { name: "Agregar gasto" }).click();
  await expect(net).toHaveText(profitMoney(1116.67));
  await page.getByRole("button", { name: "Mes", exact: true }).click();
  await expect(page.getByLabel("Mes", { exact: true })).toHaveValue("2024-02");
  await expect(net).toHaveText(profitMoney(-3083.33));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
