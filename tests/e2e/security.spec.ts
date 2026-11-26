import { expect, test } from "@playwright/test";
import { SESSION_IDLE_MS } from "@/lib/security";
import { createUser } from "@/server/users";
import { resetEmulators } from "../helpers/emulator";

test("el documento usa un nonce distinto por respuesta y conserva la seguridad de los recursos", async ({ page, request }) => {
  const response = await page.goto("/");
  const csp = response?.headers()["content-security-policy"] ?? "";
  const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
  expect(nonce).toBeTruthy();
  expect(csp).toContain("frame-ancestors 'none'");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  const second = (await request.get("/")).headers()["content-security-policy"];
  expect(second).toContain("'nonce-");
  expect(second).not.toBe(csp);
  expect(await page.locator("script").evaluateAll(
    (scripts, expectedNonce) => scripts.some(script => script.nonce === expectedNonce), nonce,
  )).toBe(true);
  await expect(page.getByLabel("Usuario")).toBeVisible();
});

test("la actividad renueva el plazo y recargar no evita el cierre tras 30 minutos", async ({ page }) => {
  await resetEmulators();
  const password = "clave-segura-1";
  await createUser({ name: "Ana", username: "ana", password, role: "empleado" }, null);
  await page.clock.install();
  await page.goto("/");
  await page.getByLabel("Usuario").fill("ana");
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/clientes$/);
  await page.clock.fastForward(SESSION_IDLE_MS - 60_000);
  await page.getByRole("textbox", { name: "Nombre del cliente" }).press("Tab");
  await page.clock.fastForward(60_000);
  await expect(page).toHaveURL(/\/clientes$/);
  await page.clock.fastForward(SESSION_IDLE_MS - 120_000);
  await page.reload();
  await expect(page.getByRole("button", { name: "Salir" })).toBeVisible();
  await page.clock.fastForward(60_001);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("La sesión se cerró por inactividad.")).toBeVisible();
});
