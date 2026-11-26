import { expect, test } from "@playwright/test";
import { profitMoney } from "@/lib/profits";
import { getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";
import { resetEmulators } from "../helpers/emulator";

test("Reportes conserva el período de Ganancias y descarga PDF y Excel", async ({ page }) => {
  await resetEmulators();
  const password = "clave-segura-1";
  await createUser({ name: "Admin", username: "admin", password, role: "admin" }, null);
  await getDb().doc("ledger/cobro").set({ type: "payment", workDay: "2024-02-15", accountName: "Peña", amount: 5000 });
  await getDb().doc("ledger/venta").set({ type: "sale", workDay: "2024-02-15", category: "Cervezas", cost: 833.33 });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByLabel("Usuario").fill("admin");
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  const navigation = page.getByRole("navigation", { name: "Secciones" });
  await navigation.getByRole("button", { name: "Ganancias" }).click();
  await page.getByLabel("Día", { exact: true }).fill("2024-02-15");
  await expect(page.getByLabel("Ganancia neta")).toHaveText(profitMoney(4166.67));
  await navigation.getByRole("button", { name: "Reportes" }).click();
  await expect(page.getByLabel("Día", { exact: true })).toHaveValue("2024-02-15");
  await expect(page.getByText("Peña", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Ganancia neta")).toHaveText(profitMoney(4166.67));

  for (const [name, ext] of [["PDF", "pdf"], ["Excel", "xlsx"]] as const) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Exportar " + name }).click(),
    ]);
    expect(file.suggestedFilename()).toBe("ganancias-2024-02-15." + ext);
    expect(await file.failure()).toBeNull();
  }
  await page.getByRole("button", { name: "Mes", exact: true }).click();
  await expect(page.getByLabel("Mes", { exact: true })).toHaveValue("2024-02");
  await expect(page.getByText("Mes 02/2024")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
