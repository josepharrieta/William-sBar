import { expect, test } from "@playwright/test";
import { resetEmulators } from "../helpers/emulator";
import { seedCatalog } from "@/server/catalog";
import { getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";

test("dos administradores ven los cambios del inventario sin recargar", async ({ page, browser }) => {
  await resetEmulators();
  const password = "clave-segura-1";
  for (const username of ["primero", "segundo"]) {
    await createUser({ username, name: username, password, role: "admin" }, null);
  }
  await seedCatalog(getDb());
  const other = await browser.newContext({ viewport: { width: 320, height: 800 }, reducedMotion: "reduce" });
  try {
    const second = await other.newPage();
    const sessions = [[page, "primero"], [second, "segundo"]] as const;
    await Promise.all(sessions.map(async ([tab, username]) => {
      await tab.goto("/");
      await tab.getByLabel("Usuario").fill(username);
      await tab.getByLabel("Contraseña").fill(password);
      await tab.getByRole("button", { name: "Entrar" }).click();
      await tab.getByRole("searchbox", { name: "Buscar producto" }).fill("Pilsen");
    }));
    const firstCard = page.getByRole("article", { name: "Pilsen" });
    const secondCard = second.getByRole("article", { name: "Pilsen" });
    await expect(secondCard.getByText("Agotado", { exact: true })).toBeVisible();
    await firstCard.getByRole("button", { name: "Sumar una unidad" }).click();
    await expect(secondCard.getByRole("spinbutton", { name: "Conteo total" })).toHaveValue("1");
    await expect(secondCard.getByText("Bajo", { exact: true })).toBeVisible();
    await secondCard.getByRole("button", { name: "+ 1 caja" }).click();
    await expect(firstCard.getByRole("spinbutton", { name: "Conteo total" })).toHaveValue("25");
    await expect(firstCard.getByText("Disponible", { exact: true })).toBeVisible();
    await expect(firstCard.getByText("1 cajas completas + 1 sueltas · 24 por caja")).toBeVisible();
    expect(await second.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const count = firstCard.getByRole("spinbutton", { name: "Conteo total" });
    await count.fill("8");
    await count.press("Enter");
    await expect(secondCard.getByRole("spinbutton", { name: "Conteo total" })).toHaveValue("8");
    const price = secondCard.getByRole("spinbutton", { name: "Precio ₡" });
    await price.fill("1450");
    await price.press("Enter");
    await expect(firstCard.getByRole("spinbutton", { name: "Precio ₡" })).toHaveValue("1450");

    await page.getByRole("searchbox").fill("Cacique");
    const liquor = page.getByRole("article", { name: "Cacique" });
    const bottles = liquor.getByRole("spinbutton", { name: "Conteo total" });
    await liquor.getByRole("button", { name: "Sumar una botella" }).click();
    await expect(bottles).toHaveValue("1");
    await liquor.getByRole("button", { name: "Sumar una botella" }).click();
    await expect(bottles).toHaveValue("2");
    await liquor.getByRole("button", { name: "Botella terminada" }).click();
    await expect(bottles).toHaveValue("2"); // el primer toque solo pide confirmar
    await liquor.getByRole("button", { name: "Confirmar: terminada" }).click();
    await expect(bottles).toHaveValue("1");
    await liquor.getByText("Costo de compra").click();
    await expect(liquor.getByText("(ml)")).toHaveCount(0);

    await page.getByRole("button", { name: "Nuevo producto" }).click();
    await page.getByRole("textbox", { name: "Nombre" }).fill("Cerveza de prueba");
    await page.getByRole("button", { name: "Agregar al inventario" }).click();
    await second.getByRole("searchbox").fill("Cerveza de prueba");
    await expect(second.getByRole("article", { name: "Cerveza de prueba" })).toBeVisible();
  } finally {
    await other.close();
  }
});
