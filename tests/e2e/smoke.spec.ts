import { expect, test } from "@playwright/test";

test("la página principal carga", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "William's Bar" })).toBeVisible();
});

test("el endpoint de salud responde", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBe(true);
});
