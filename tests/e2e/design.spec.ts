import { expect, test, type Page } from "@playwright/test";

const noHScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

async function loginDemo(page: Page, user: string) {
  await page.goto("/design");
  await page.getByLabel("Usuario").fill(user);
  await page.getByLabel("Contraseña").fill("clave-de-prueba");
  await page.getByRole("button", { name: "Entrar" }).click();
}

test.describe("login (/)", () => {
  test("se ve como el prototipo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "William's Bar" })).toBeVisible();
    await expect(page.getByText("Inventario y control de clientes")).toBeVisible();
    await expect(page.getByPlaceholder("Usuario")).toBeVisible();
    await expect(page.getByPlaceholder("Contraseña")).toBeVisible();
    const card = page.locator("form.glass");
    await expect(card).toHaveCSS("width", "430px");
    await expect(card).toHaveCSS("border-radius", "24px");
    await expect(card).toHaveCSS("animation-duration", "0.9s");
    await expect(card).toHaveCSS("backdrop-filter", /blur\(24px\)/);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(11, 8, 6)");
    await expect(page.getByRole("heading", { name: "William's Bar" })).toHaveCSS("font-family", /Bricolage/);
  });

  test("avisa si faltan datos y rechaza (sin Firebase todavía no hay acceso real)", async ({ page }) => {
    await page.goto("/");
    const alert = page.locator("form").getByRole("alert");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(alert).toHaveText("Escriba un usuario y una clave.");
    await page.getByLabel("Usuario").fill("x");
    await page.getByLabel("Contraseña").fill("y");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(alert).toHaveText("Usuario o contraseña incorrectos.");
    await expect(page.getByRole("button", { name: "Salir" })).toHaveCount(0);
  });

  test("la capa de la foto de fondo se activa con --bg-image", async ({ page }) => {
    await page.goto("/");
    const photo = page.getByTestId("bg-photo");
    await expect(photo).toHaveCSS("background-image", "none");
    await page.addStyleTag({ content: ":root{--bg-image:url(/fondo-bar.jpg)}" });
    await expect(photo).toHaveCSS("background-image", /fondo-bar\.jpg/);
  });
});

test.describe("flujo animado (/design, solo desarrollo)", () => {
  test("administrador: botella 'Pura vida', cinco pestañas en orden y 'Hasta luego' al salir", async ({ page }) => {
    await loginDemo(page, "admin");
    await expect(page.locator(".ov-open")).toBeAttached();
    await expect(page.getByText("¡Pura vida!")).toBeAttached();
    const nav = page.getByRole("navigation", { name: "Secciones" });
    await expect(nav.getByRole("button")).toHaveText(["Inventario", "Clientes", "Ganancias", "Reportes", "Usuarios"]);
    await expect(nav.getByRole("button", { name: "Inventario" })).toHaveClass(/\bon\b/);
    await nav.getByRole("button", { name: "Ganancias" }).click();
    await expect(nav.getByRole("button", { name: "Ganancias" })).toHaveClass(/\bon\b/);
    await expect(page.getByText("admin · Administrador")).toBeVisible();

    await page.getByRole("button", { name: "Salir" }).click();
    await expect(page.locator(".ov-close")).toBeAttached();
    await expect(page.getByText("¡Hasta luego!")).toBeAttached();
    await expect(page.getByRole("heading", { name: "William's Bar" })).toBeVisible();
    await expect(page.locator("form.glass")).toHaveCSS("animation-delay", "1.2s");
  });

  test("empleado: solo Clientes", async ({ page }) => {
    await loginDemo(page, "ana");
    const nav = page.getByRole("navigation", { name: "Secciones" });
    await expect(nav.getByRole("button")).toHaveText(["Clientes"]);
    await expect(page.getByText("ana · Empleado")).toBeVisible();
  });

  test("con movimiento reducido no hay botella ni animaciones", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await loginDemo(page, "admin");
    await expect(page.locator(".ov")).toBeHidden();
    await expect(page.getByRole("button", { name: "Salir" })).toBeVisible({ timeout: 1000 });
  });

  test("en teléfono no hay desplazamiento horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    expect(await noHScroll(page)).toBe(true);
    await loginDemo(page, "admin");
    await expect(page.getByRole("button", { name: "Salir" })).toBeVisible();
    expect(await noHScroll(page)).toBe(true);
  });
});

test.describe("componentes base (/design/componentes)", () => {
  test("usan los valores exactos del prototipo", async ({ page }) => {
    await page.goto("/design/componentes");
    await expect(page.locator(".btn-primary").first()).toHaveCSS("min-height", "44px");
    await expect(page.locator(".pill.on").first()).toHaveCSS("background-color", "rgb(229, 168, 95)");
    await expect(page.locator(".st-low").first()).toHaveCSS("color", "rgb(26, 15, 8)");
    await expect(page.locator(".st-out").first()).toHaveCSS("background-color", "rgb(247, 239, 230)");
    await expect(page.locator(".inp").first()).toHaveCSS("border-radius", "16px");
    await expect(page.locator(".pick").first()).toHaveCSS("border-radius", "18px");
    await expect(page.locator(".ccard").first()).toHaveCSS("border-radius", "20px");
    await expect(page.locator(".big").first()).toHaveCSS("font-size", "44px");
    await expect(page.locator(".rr-t").first()).toHaveCSS("font-weight", "700");
  });

  test("en teléfono no hay desplazamiento horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/design/componentes");
    expect(await noHScroll(page)).toBe(true);
  });
});
