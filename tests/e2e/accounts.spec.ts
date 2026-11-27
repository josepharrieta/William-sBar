import { expect, test, type Page } from "@playwright/test";
import { resetEmulators } from "../helpers/emulator";
import { seedCatalog } from "@/server/catalog";
import { getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";

const accountAlert = (page: Page) => page.getByRole("region", { name: "Detalle de la cuenta" }).getByRole("alert");

test("dos empleados intentan vender la última unidad y solo se anota una", async ({ page, browser }) => {
  await resetEmulators();
  const password = "clave-segura-1";
  for (const username of ["ana", "juan"]) {
    await createUser({ username, name: username, password, role: "empleado" }, null);
  }
  await seedCatalog(getDb());
  await getDb().doc("products/pilsen").update({ stock: 1 });
  await getDb().doc("products/cacique").update({ stock: 2000 });
  const other = await browser.newContext({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
  try {
    const second = await other.newPage();
    const sessions = [[page, "ana", "Mesa de Ana"], [second, "juan", "Mesa de Juan"]] as const;
    await Promise.all(sessions.map(async ([tab, username, name]) => {
      await tab.goto("/");
      await tab.getByLabel("Usuario").fill(username);
      await tab.getByLabel("Contraseña").fill(password);
      await tab.getByRole("button", { name: "Entrar" }).click();
      await tab.getByRole("textbox", { name: "Nombre del cliente" }).fill(name);
      await tab.getByRole("button", { name: "Agregar", exact: true }).click();
      await expect(tab.getByRole("heading", { name })).toBeVisible();
      await expect(tab.getByRole("button", { name: /^Pilsen / })).toBeEnabled();
      await expect(tab.getByRole("button", { name: /^Cacique pequeño .*2 botellas/ })).toBeEnabled();
      await expect(tab.getByRole("button", { name: /^Tequila grande .*Agotado/ })).toBeDisabled();
    }));
    await expect(page.getByRole("button", { name: /^Mesa de Juan/ })).toBeVisible();
    await other.setOffline(true);
    await expect(second.getByText("Sin conexión", { exact: true })).toBeVisible();
    await expect(second.getByRole("button", { name: /^Pilsen / })).toBeDisabled();
    await other.setOffline(false);
    await expect(second.getByRole("button", { name: /^Pilsen / })).toBeEnabled({ timeout: 15000 });
    const waiting: (() => void)[] = [];
    for (const [tab] of sessions) {
      await tab.route("**/api/accounts/*", async route => {
        if (route.request().method() !== "PATCH") return route.continue();
        await new Promise<void>(resolve => waiting.push(resolve));
        await route.continue();
      });
    }
    await Promise.all(sessions.map(([tab]) => tab.getByRole("button", { name: /^Pilsen / }).click()));
    await expect.poll(() => waiting.length).toBe(2);
    waiting.forEach(release => release());

    await expect.poll(async () => {
      const alerts = await Promise.all(sessions.map(([tab]) => accountAlert(tab).allTextContents()));
      return alerts.flat();
    }, { timeout: 25000 }).toEqual(["Agotado"]);
    const winner = await accountAlert(page).count() ? second : page;
    const loser = winner === page ? second : page;
    await expect(winner.getByLabel("Consumo de la cuenta").getByText("Pilsen", { exact: true })).toBeVisible();
    await expect(loser.getByText("Aún no hay consumo anotado.")).toBeVisible();
    expect(await second.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await winner.unrouteAll();
    await winner.getByRole("button", { name: "Cerrar cuenta" }).click();
    await expect(winner.getByText("Cuenta cerrada", { exact: true })).toBeVisible();
    await winner.getByRole("button", { name: "Eliminar cliente" }).click();
    await expect(winner.getByText("Cuenta cerrada", { exact: true })).toBeVisible();
    await winner.getByRole("button", { name: "Confirmar: eliminar" }).click();
    await expect(winner.getByText("Selecciona o agrega un cliente")).toBeVisible();
  } finally {
    await other.close();
  }
});
