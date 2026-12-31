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

test.describe("Importação CSV/JSON", () => {
  test("gera prévia e confirma somente os registros válidos", async ({ page }) => {
    await enterWorkspace(page);
    await page.route("**/api/imports", route =>
      route.fulfill(jsonResponse([])),
    );
    await page.route("**/api/imports/preview", async route => {
      const body = route.request().postDataJSON();
      expect(body.fileName).toBe("oportunidades.csv");
      expect(body.defaultPlatform).toBe("Workana");
      await route.fulfill(jsonResponse({
        id: "batch-test-1",
        fileName: "oportunidades.csv",
        status: "PREVIEW",
        totalRows: 2,
        validRows: 1,
        invalidRows: 0,
        duplicateRows: 1,
        preview: [
          { rowNumber: 2, state: "READY", data: { title: "Integração Node.js", platform: "Workana", company: "Cliente A", budget: "R$ 2.000" } },
          { rowNumber: 3, state: "DUPLICATE", data: { title: "Integração Node.js", platform: "Workana", company: "Cliente A", budget: "R$ 2.000" }, reason: "Já existe no Workspace." }
        ]
      }));
    });
    await page.route("**/api/imports/batch-test-1/commit", route =>
      route.fulfill(jsonResponse({ status: "COMMITTED", importedRows: 1, duplicateRows: 1, invalidRows: 0 })),
    );

    await page.getByRole("button", { name: "Central de Fontes" }).click();
    await page.getByLabel("Arquivo CSV ou JSON").setInputFiles({
      name: "oportunidades.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("title,company,budget\nIntegração Node.js,Cliente A,R$ 2.000\n")
    });
    await page.getByRole("button", { name: /Gerar prévia/ }).click();

    await expect(page.getByTestId("import-preview")).toBeVisible();
    await expect(page.getByText("1", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Já existe no Workspace.")).toBeVisible();

    await page.getByRole("button", { name: /Confirmar importação/ }).click();
    await expect(page.getByRole("status")).toContainText("1 oportunidades importadas");
  });
});

test.describe("Central de Propostas com aprovação humana", () => {
  test("aprova uma proposta e registra o envio somente após confirmação", async ({ page }) => {
    await enterWorkspace(page);
    let currentStatus = "Pendente de revisão";
    const proposal = {
      id: "proposal-e2e-1",
      title: "Integração Node.js",
      platform: "Workana",
      status: currentStatus,
      budget: "R$ 2.000",
      content: "Olá! Posso desenvolver a integração Node.js com API REST, validação, tratamento de erros e documentação técnica.",
      origin: "HERMES",
      estimatedDays: 7,
      createdAt: "2026-12-20T12:00:00.000Z",
      approvedAt: null,
      sentAt: null,
      manualSendConfirmed: false,
      opportunity: { id: "opportunity-e2e-1", title: "Integração Node.js", url: "https://example.test/job", company: "Cliente A" }
    };

    await page.route("**/api/proposals", async route => {
      if (route.request().method() === "GET") {
        await route.fulfill(jsonResponse([{ ...proposal, status: currentStatus }]));
      } else {
        await route.fulfill(jsonResponse({ error: "Method not allowed" }, 405));
      }
    });
    await page.route("**/api/proposals/proposal-e2e-1/approve", async route => {
      currentStatus = "Aprovada";
      await route.fulfill(jsonResponse({ ...proposal, status: currentStatus, approvedAt: "2026-12-20T12:10:00.000Z" }));
    });
    await page.route("**/api/proposals/proposal-e2e-1/mark-sent", async route => {
      const body = route.request().postDataJSON();
      expect(body.confirmManualSend).toBe(true);
      currentStatus = "Enviada manualmente";
      await route.fulfill(jsonResponse({ ...proposal, status: currentStatus, sentAt: "2026-12-20T12:20:00.000Z", manualSendConfirmed: true }));
    });

    await page.getByRole("button", { name: "Propostas" }).click();
    await expect(page.getByRole("heading", { name: "Central de Propostas" })).toBeVisible();
    await expect(page.locator(".proposal-item").getByText("Pendente de revisão")).toBeVisible();

    await page.getByRole("button", { name: /Aprovar conteúdo/ }).click();
    await expect(page.locator(".proposal-item").getByText("Aprovada", { exact: true })).toBeVisible();

    page.on("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: /Registrar envio manual/ }).click();
    await expect(page.locator(".proposal-item").getByText("Enviada manualmente", { exact: true })).toBeVisible();
    await expect(page.getByText(/Envio manual registrado no histórico/)).toBeVisible();
  });
});

test.describe("Captura manual detalhada", () => {
  test("salva descrição, cliente e competências da oportunidade", async ({ page }) => {
    await enterWorkspace(page);
    await page.route("**/api/opportunities", async route => {
      if (route.request().method() === "POST") {
        const body = route.request().postDataJSON();
        expect(body.title).toBe("API de pagamentos Node.js");
        expect(body.platform).toBe("Workana");
        expect(body.company).toBe("Cliente A");
        expect(body.description).toContain("gateway de pagamentos");
        expect(body.skills).toEqual(["Node.js", "REST API", "PostgreSQL"]);
        await route.fulfill(jsonResponse({
          id: "manual-opportunity-1",
          title: body.title,
          platform: body.platform,
          company: body.company,
          budget: body.budget,
          url: body.url,
          description: body.description,
          skills: body.skills,
          status: "Nova",
          fit: null,
          posted: "agora",
          level: "A avaliar"
        }, 201));
      } else {
        await route.fulfill(jsonResponse([]));
      }
    });

    await page.getByRole("button", { name: "Oportunidades" }).click();
    await page.getByRole("button", { name: "Adicionar" }).click();
    await page.getByLabel("Título do projeto").fill("API de pagamentos Node.js");
    await page.getByLabel("Cliente / empresa").fill("Cliente A");
    await page.getByLabel("Orçamento informado").fill("R$ 2.000");
    await page.getByLabel("URL da oportunidade").fill("https://example.test/payments");
    await page.getByLabel("Descrição e requisitos").fill("Integrar gateway de pagamentos com webhook, conciliação e logs.");
    await page.getByLabel("Competências exigidas").fill("Node.js, REST API, PostgreSQL");
    await page.getByRole("button", { name: "Salvar oportunidade" }).click();

    await expect(page.getByRole("heading", { name: "API de pagamentos Node.js" })).toBeVisible();
    await expect(page.getByText("Integrar gateway de pagamentos com webhook, conciliação e logs.")).toBeVisible();
  });
});


test.describe("Kadu Radar — scoring e histórico", () => {
  test("exibe a explicação do score, filtra oportunidades e consulta o histórico", async ({ page }) => {
    await mockSetupStatus(page);
    await page.route("**/api/auth/login", route => route.fulfill(jsonResponse({ ok: true })));
    await page.route("**/api/auth/me", route =>
      route.fulfill(jsonResponse({ user: { email: "kadu@example.test" } })),
    );
    await page.route("**/api/opportunities", route =>
      route.fulfill(jsonResponse([{
        id: "radar-opportunity-1",
        title: "API Node.js com React",
        company: "Cliente A",
        platform: "Workana",
        budget: "€ 1.200",
        fit: 67,
        skills: ["Node.js", "React"],
        status: "Em análise",
        posted: "hoje",
        level: "Intermediário",
        description: "Desenvolvimento de API e interface web.",
        createdAt: "2026-12-30T12:00:00.000Z",
        latestScore: {
          id: "score-1",
          fitScore: 67,
          confidence: 75,
          reason: "Competências identificadas: Node.js, React.",
          risk: "Revisar competências não identificadas",
          scoringVersion: "profile-match-v1",
          createdAt: "2026-12-30T12:10:00.000Z"
        }
      }])),
    );
    await page.route("**/api/dashboard", route =>
      route.fulfill(jsonResponse({
        activeOpportunities: 1, prospects: 0, proposals: 0, won: 0, unreadNotifications: 0
      })),
    );
    await page.route("**/api/opportunities/radar-opportunity-1/history", route =>
      route.fulfill(jsonResponse({
        scores: [{
          id: "score-1", fitScore: 67, confidence: 75,
          reason: "Competências identificadas: Node.js, React.",
          risk: "Revisar competências não identificadas",
          scoringVersion: "profile-match-v1",
          createdAt: "2026-12-30T12:10:00.000Z"
        }],
        statuses: [{
          id: "status-1", fromStatus: null, toStatus: "Nova",
          reason: "Oportunidade cadastrada manualmente.",
          actor: "OWNER", createdAt: "2026-12-30T12:00:00.000Z"
        }]
      })),
    );

    await page.goto("/login");
    await page.getByLabel("E-mail").fill("kadu@example.test");
    await page.getByLabel("Senha", { exact: true }).fill("senha-de-teste-segura");
    await page.getByRole("button", { name: /Entrar no Workspace/ }).click();

    await page.getByRole("button", { name: "Oportunidades" }).click();
    await expect(page.getByRole("heading", { name: "API Node.js com React" })).toBeVisible();
    await expect(page.getByText("COMPLETUDE DOS DADOS")).toBeVisible();
    await expect(page.getByText("Competências identificadas: Node.js, React.")).toBeVisible();

    await page.getByLabel("Filtrar status").selectOption("Ganho");
    await expect(page.getByText("Nenhuma oportunidade encontrada para os filtros selecionados.")).toBeVisible();
    await page.getByLabel("Filtrar status").selectOption("Todas");
    await expect(page.getByRole("heading", { name: "API Node.js com React" })).toBeVisible();

    await page.getByRole("button", { name: "Histórico" }).click();
    await expect(page.getByText("HISTÓRICO DE DECISÕES")).toBeVisible();
    await expect(page.getByText("profile-match-v1", { exact: true })).toBeVisible();
    await expect(page.getByText("Oportunidade cadastrada manualmente.")).toBeVisible();
  });
});
