import { expect, test, type Page } from "@playwright/test";

const noHScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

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

  test("avisa si faltan datos", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText("Escriba un usuario y una clave.");
  });

  test("la capa de la foto de fondo se activa con --bg-image", async ({ page }) => {
    await page.goto("/");
    const photo = page.getByTestId("bg-photo");
    await expect(photo).toHaveCSS("background-image", "none");
    await page.addStyleTag({ content: ":root{--bg-image:url(/fondo-bar.jpg)}" });
    await expect(photo).toHaveCSS("background-image", /fondo-bar\.jpg/);
  });

  test("en teléfono no hay desplazamiento horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator("form.glass")).toBeVisible();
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
