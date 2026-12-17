import { expect, test } from "@playwright/test";

test("sem sessão, /painel redireciona para o login", async ({ page }) => {
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/login\?next=%2Fpainel/);
  await expect(
    page.getByRole("heading", { name: "Entrar" }),
  ).toBeVisible();
});

test("sem sessão, /importar também redireciona para o login", async ({ page }) => {
  await page.goto("/importar");
  await expect(page).toHaveURL(/\/login\?next=%2Fimportar/);
});

test("login com credenciais inválidas mostra erro", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill("pessoa@exemplo.com");
  await page.getByLabel("Senha", { exact: true }).fill("qualquer");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator("p[role='alert']")).toContainText(
    "E-mail ou senha inválidos",
  );
});

test("recuperar responde sem revelar se o e-mail existe", async ({ page }) => {
  await page.goto("/recuperar");
  await page.getByLabel("E-mail").fill("pessoa@exemplo.com");
  await page
    .getByRole("button", { name: "Enviar link de recuperação" })
    .click();
  await expect(page.locator("p[role='status']")).toContainText(
    "Se o e-mail estiver cadastrado",
  );
});

test("redefinir sem sessão mostra link expirado", async ({ page }) => {
  await page.goto("/redefinir");
  await expect(page.locator("p[role='alert']")).toContainText("expirou");
  await expect(
    page.getByRole("link", { name: "Solicitar novo link" }),
  ).toBeVisible();
});
