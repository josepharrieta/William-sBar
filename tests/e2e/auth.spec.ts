import { expect, test, type Browser, type Page } from "@playwright/test";
import { resetEmulators } from "../helpers/emulator";
import { createUser } from "@/server/users";

const ADMIN = { username: "jackeline", name: "Jackeline", password: "clave-segura-1" };
const ANA = { username: "ana", name: "Ana", password: "clave-ana-123" };

test.beforeEach(async () => {
  await resetEmulators();
  await createUser({ ...ADMIN, role: "admin" }, null);
  await createUser({ ...ANA, role: "empleado" }, null);
});

async function login(page: Page, u: { username: string; password: string }) {
  await page.goto("/");
  await page.getByLabel("Usuario").fill(u.username);
  await page.getByLabel("Contraseña").fill(u.password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function newSession(browser: Browser, u: { username: string; password: string }) {
  const page = await (await browser.newContext()).newPage();
  await login(page, u);
  return page;
}

const noHScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.describe("inicio de sesión", () => {
  test("clave incorrecta o usuario inexistente: mismo aviso", async ({ page }) => {
    const alert = page.locator("form").getByRole("alert");
    await login(page, { username: "ana", password: "equivocada-1" });
    await expect(alert).toHaveText("Usuario o contraseña incorrectos.");
    await page.getByLabel("Usuario").fill("nadie");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(alert).toHaveText("Usuario o contraseña incorrectos.");
    await expect(page.getByRole("button", { name: "Salir" })).toHaveCount(0);
  });

  test("administrador: botella, cinco pestañas en orden, 'Hasta luego' al salir", async ({ page }) => {
    await login(page, ADMIN);
    await expect(page).toHaveURL(/\/inventario$/);
    await expect(page.locator(".ov-open")).toBeAttached();
    await expect(page.getByText("¡Pura vida!")).toBeAttached();
    const nav = page.getByRole("navigation", { name: "Secciones" });
    await expect(nav.getByRole("button")).toHaveText(["Inventario", "Clientes", "Ganancias", "Reportes", "Usuarios"]);
    await expect(nav.getByRole("button", { name: "Inventario" })).toHaveClass(/\bon\b/);
    await expect(page.getByText("Jackeline · Administrador")).toBeVisible();
    await nav.getByRole("button", { name: "Ganancias" }).click();
    await expect(page).toHaveURL(/\/ganancias$/);
    await expect(nav.getByRole("button", { name: "Ganancias" })).toHaveClass(/\bon\b/);

    await page.getByRole("button", { name: "Salir" }).click();
    await expect(page.locator(".ov-close")).toBeAttached();
    await expect(page.getByText("¡Hasta luego!")).toBeAttached();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("form.glass")).toHaveCSS("animation-delay", "1.2s");
  });

  test("después de salir no se puede volver a las pantallas", async ({ page }) => {
    await login(page, ADMIN);
    await page.getByRole("button", { name: "Salir" }).click();
    await page.goto("/usuarios");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "William's Bar" })).toBeVisible();
  });

  test("con movimiento reducido no hay botella", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page, ADMIN);
    await expect(page.locator(".ov")).toBeHidden();
    await expect(page.getByRole("button", { name: "Salir" })).toBeVisible({ timeout: 3000 });
  });

  test("en teléfono no hay desplazamiento horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, ADMIN);
    await expect(page.getByRole("button", { name: "Salir" })).toBeVisible();
    await page.getByRole("button", { name: "Usuarios" }).click();
    await expect(page.getByTestId("user-ana")).toBeVisible();
    expect(await noHScroll(page)).toBe(true);
  });
});

test.describe("protección de rutas por rol", () => {
  test("sin sesión todas las pantallas llevan al login", async ({ page }) => {
    for (const path of ["/inventario", "/clientes", "/ganancias", "/reportes", "/usuarios"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/$/);
    }
  });

  test("el empleado solo llega a Clientes", async ({ page }) => {
    await login(page, ANA);
    await expect(page).toHaveURL(/\/clientes$/);
    await expect(page.getByRole("navigation", { name: "Secciones" }).getByRole("button")).toHaveText(["Clientes"]);
    await expect(page.getByText("Ana · Empleado")).toBeVisible();
    for (const path of ["/inventario", "/ganancias", "/reportes", "/usuarios"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/clientes$/);
      await expect(page.getByTestId("user-ana")).toHaveCount(0);
    }
  });

  test("la API de usuarios no responde sin token", async ({ request }) => {
    expect((await request.get("/api/users")).status()).toBe(401);
    expect((await request.get("/api/me")).status()).toBe(401);
  });
});

test.describe("pantalla Usuarios", () => {
  test("el administrador crea un usuario y esa persona puede entrar", async ({ page, browser }) => {
    await login(page, ADMIN);
    await page.getByRole("button", { name: "Usuarios" }).click();
    await page.getByPlaceholder("Ej. Joseph").fill("Pedro Mora");
    await page.getByPlaceholder("Para iniciar sesión").fill("Pedro");
    await page.getByPlaceholder("Clave", { exact: true }).fill("clave-pedro-1");
    await page.getByRole("button", { name: "Agregar usuario" }).click();
    await expect(page.getByText("Usuario agregado.")).toBeVisible();
    await expect(page.getByTestId("user-pedro")).toContainText("Pedro Mora");

    const pedro = await newSession(browser, { username: "pedro", password: "clave-pedro-1" });
    await expect(pedro).toHaveURL(/\/clientes$/);
  });

  test("avisa si el usuario ya existe o la clave es corta", async ({ page }) => {
    await login(page, ADMIN);
    await page.getByRole("button", { name: "Usuarios" }).click();
    await page.getByPlaceholder("Para iniciar sesión").fill("ana");
    await page.getByPlaceholder("Clave", { exact: true }).fill("clave-larga-1");
    await page.getByRole("button", { name: "Agregar usuario" }).click();
    await expect(page.getByText("Ese usuario ya existe.")).toBeVisible();
    await page.getByPlaceholder("Para iniciar sesión").fill("nuevo");
    await page.getByPlaceholder("Clave", { exact: true }).fill("corta");
    await page.getByRole("button", { name: "Agregar usuario" }).click();
    await expect(page.getByText("La clave debe tener al menos 8 caracteres.")).toBeVisible();
  });

  test("cambiar clave: la nueva sirve y la vieja no", async ({ page, browser }) => {
    await login(page, ADMIN);
    await page.getByRole("button", { name: "Usuarios" }).click();
    const row = page.getByTestId("user-ana");
    await row.getByLabel("Nueva clave").fill("clave-renovada-5");
    await row.getByRole("button", { name: "Cambiar clave" }).click();
    await expect(page.getByText("Clave cambiada para Ana.")).toBeVisible();

    const ok = await newSession(browser, { username: "ana", password: "clave-renovada-5" });
    await expect(ok).toHaveURL(/\/clientes$/);
    const old = await newSession(browser, ANA);
    await expect(old.locator("form").getByRole("alert")).toHaveText("Usuario o contraseña incorrectos.");
  });

  test("cambiar rol: no hay botón de rol ni de eliminar en la propia fila", async ({ page }) => {
    await login(page, ADMIN);
    await page.getByRole("button", { name: "Usuarios" }).click();
    const own = page.getByTestId("user-jackeline");
    await expect(own).toBeVisible();
    await expect(own.getByRole("button", { name: /Pasar a empleado|Hacer administrador|Eliminar/ })).toHaveCount(0);
    const ana = page.getByTestId("user-ana");
    await ana.getByRole("button", { name: "Hacer administrador" }).click();
    await expect(ana).toContainText("Administrador");
    await expect(ana.getByRole("button", { name: "Pasar a empleado" })).toBeVisible();
  });

  test("eliminar pide confirmación y el usuario conectado pierde la sesión", async ({ page, browser }) => {
    const ana = await newSession(browser, ANA);
    await expect(ana).toHaveURL(/\/clientes$/);

    await login(page, ADMIN);
    await page.getByRole("button", { name: "Usuarios" }).click();
    const row = page.getByTestId("user-ana");
    await row.getByRole("button", { name: "Eliminar" }).click();
    await expect(row).toBeVisible(); // primer clic solo pide confirmar
    await row.getByRole("button", { name: "Confirmar: eliminar" }).click();
    await expect(page.getByText("Usuario eliminado.")).toBeVisible();
    await expect(page.getByTestId("user-ana")).toHaveCount(0);

    await expect(ana.getByRole("heading", { name: "William's Bar" })).toBeVisible({ timeout: 20_000 });
    await expect(ana).toHaveURL(/\/$/);

    const again = await newSession(browser, ANA);
    await expect(again.locator("form").getByRole("alert")).toHaveText("Usuario o contraseña incorrectos.");
  });
});
