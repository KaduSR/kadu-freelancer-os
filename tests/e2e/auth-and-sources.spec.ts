import { expect, test } from "@playwright/test";

const jsonResponse = (body: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

async function mockSetupStatus(page: import("@playwright/test").Page, setupRequired = false) {
  await page.route("**/api/auth/setup-status", route =>
    route.fulfill(jsonResponse({ setupRequired })),
  );
}

async function mockWorkspace(page: import("@playwright/test").Page) {
  await page.route("**/api/auth/me", route =>
    route.fulfill(jsonResponse({ user: { email: "kadu@example.test" } })),
  );
  await page.route("**/api/opportunities", route =>
    route.fulfill(jsonResponse([])),
  );
  await page.route("**/api/dashboard", route =>
    route.fulfill(jsonResponse({
      activeOpportunities: 0, proposals: 0, won: 0, unreadNotifications: 0,
    })),
  );
}

async function enterWorkspace(page: import("@playwright/test").Page) {
  await mockSetupStatus(page);
  await page.route("**/api/auth/login", route =>
    route.fulfill(jsonResponse({ ok: true })),
  );
  await mockWorkspace(page);
  await page.goto("/login");
  await page.getByLabel("E-mail").fill("kadu@example.test");
  await page.getByLabel("Senha", { exact: true }).fill("senha-de-teste-segura");
  await page.getByRole("button", { name: /Entrar no Workspace/ }).click();
  await expect(page.getByRole("heading", { name: "Seu próximo projeto começa aqui." })).toBeVisible();
}

test.describe("Autenticação", () => {
  test("exibe o formulário de login", async ({ page }) => {
    await mockSetupStatus(page);
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Bem-vindo de volta." })).toBeVisible();
    await expect(page.getByLabel("E-mail")).toBeVisible();
    await expect(page.getByLabel("Senha", { exact: true })).toBeVisible();
  });

  test("mantém o usuário no login quando as credenciais são recusadas", async ({ page }) => {
    await mockSetupStatus(page);
    await page.route("**/api/auth/login", route =>
      route.fulfill(jsonResponse({ error: "Credenciais inválidas." }, 401)),
    );
    await page.goto("/login");
    await page.getByLabel("E-mail").fill("kadu@example.test");
    await page.getByLabel("Senha", { exact: true }).fill("senha-invalida");
    await page.getByRole("button", { name: /Entrar no Workspace/ }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("status")).toContainText("Credenciais inválidas.");
  });

  test("redireciona para o Workspace após login aprovado", async ({ page }) => {
    await enterWorkspace(page);
    await expect(page).toHaveURL(/\/$/);
  });

  test("redireciona sessões não autenticadas para login", async ({ page }) => {
    await mockSetupStatus(page);
    await page.route("**/api/auth/me", route =>
      route.fulfill(jsonResponse({ error: "Não autenticado." }, 401)),
    );
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("exibe o formulário de provisionamento quando setup está pendente", async ({ page }) => {
    await mockSetupStatus(page, true);
    await page.goto("/setup");
    await expect(page.getByRole("heading", { name: "Criar conta proprietária." })).toBeVisible();
    await expect(page.getByLabel("Código inicial de configuração")).toBeVisible();
  });
});

test.describe("Central de Fontes", () => {
  test("exibe fontes, estados e filtros", async ({ page }) => {
    await enterWorkspace(page);
    await page.getByRole("button", { name: "Central de Fontes" }).click();
    await expect(page.getByTestId("source-center")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fontes cadastradas" })).toBeVisible();
    await page.getByRole("button", { name: "APIs oficiais" }).click();
    await expect(page.getByRole("heading", { name: "Upwork API" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fiverr API" })).toBeVisible();
  });
});
