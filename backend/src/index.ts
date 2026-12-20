import express, { NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import argon2 from "argon2";
import { PrismaClient, Prisma } from "@prisma/client";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod/v4";

const prisma = new PrismaClient();
const app = express();
const PORT = Number(process.env.PORT || 3000);
const COOKIE_NAME = "__Host-kadu_session";
const APP_ORIGIN = process.env.APP_ORIGIN || "https://freelancer.kadudev.com";
const SESSION_TTL_HOURS = Math.min(Math.max(Number(process.env.SESSION_TTL_HOURS || 168), 1), 720);
const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(CURRENT_DIR, "../public");

type UserSafe = { id: string; email: string };
type AuthRequest = Request & { user?: UserSafe; sessionHash?: string };

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function safeEqual(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function publicUser(user: { id: string; email: string }): UserSafe {
  return { id: user.id, email: user.email };
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE !== "false",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_HOURS * 60 * 60 * 1000
  });
}

async function createSession(userId: string, res: Response): Promise<void> {
  const token = randomBytes(48).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);
  await prisma.session.create({
    data: { tokenHash: sha256(token), userId, expiresAt }
  });
  setSessionCookie(res, token);
}

const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const token = req.cookies?.[COOKIE_NAME] as string | undefined;
    if (!token) {
      res.status(401).json({ error: "Não autenticado." });
      return;
    }
    const tokenHash = sha256(token);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, email: true } } }
    });
    if (!session || session.expiresAt <= new Date()) {
      if (session) await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: process.env.COOKIE_SECURE !== "false", sameSite: "strict", path: "/" });
      res.status(401).json({ error: "Sessão expirada." });
      return;
    }
    req.user = publicUser(session.user);
    req.sessionHash = tokenHash;
    void prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    next();
  } catch (error) {
    next(error);
  }
};

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", "data:", "https:"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: []
    }
  }
}));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Block cross-site browser mutations. MCP is separately protected by a service token.
app.use("/api", (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const origin = req.get("origin");
    if (origin !== APP_ORIGIN) {
      res.status(403).json({ error: "Origem não autorizada." });
      return;
    }
  }
  next();
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Muitas tentativas. Aguarde 15 minutos." }
});

app.get("/healthz", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "degraded", database: "unavailable" });
  }
});

app.get("/api/auth/setup-status", async (_req, res, next) => {
  try {
    const ownerExists = (await prisma.user.count()) > 0;
    res.json({ setupRequired: !ownerExists });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/setup", loginLimiter, async (req, res, next) => {
  try {
    const configuredToken = process.env.OWNER_SETUP_TOKEN;
    const suppliedToken = req.get("x-setup-token");
    if (!safeEqual(configuredToken, suppliedToken)) {
      res.status(403).json({ error: "Código inicial inválido." });
      return;
    }
    const existing = await prisma.user.count();
    if (existing > 0) {
      res.status(409).json({ error: "O usuário proprietário já foi configurado." });
      return;
    }
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Informe um e-mail válido." });
      return;
    }
    if (password.length < 14 || password.length > 128) {
      res.status(400).json({ error: "A senha deve ter entre 14 e 128 caracteres." });
      return;
    }
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const user = await prisma.$transaction(async (tx) => {
      if ((await tx.user.count()) > 0) throw new Error("OWNER_ALREADY_EXISTS");
      return tx.user.create({ data: { email, passwordHash } });
    });
    await createSession(user.id, res);
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error instanceof Error && error.message === "OWNER_ALREADY_EXISTS") {
      res.status(409).json({ error: "O usuário proprietário já foi configurado." });
      return;
    }
    next(error);
  }
});

app.post("/api/auth/login", loginLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      res.status(401).json({ error: "E-mail ou senha inválidos." });
      return;
    }
    await createSession(user.id, res);
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

// All remaining /api routes require the owner's server-side session cookie.
app.use("/api", requireAuth);

app.get("/api/auth/me", (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

app.post("/api/auth/logout", async (req: AuthRequest, res, next) => {
  try {
    if (req.sessionHash) {
      await prisma.session.deleteMany({ where: { tokenHash: req.sessionHash } });
    }
    res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: process.env.COOKIE_SECURE !== "false", sameSite: "strict", path: "/" });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/change-password", async (req: AuthRequest, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) {
      res.status(400).json({ error: "Senha atual incorreta." });
      return;
    }
    if (newPassword.length < 14 || newPassword.length > 128) {
      res.status(400).json({ error: "A nova senha deve ter entre 14 e 128 caracteres." });
      return;
    }
    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    await prisma.session.deleteMany({ where: { userId: user.id } });
    res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: process.env.COOKIE_SECURE !== "false", sameSite: "strict", path: "/" });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get("/api/dashboard", async (_req, res, next) => {
  try {
    const [opportunities, proposals, won, notifications] = await Promise.all([
      prisma.opportunity.count({ where: { status: { notIn: ["Ganho", "Perdido"] } } }),
      prisma.proposal.count(),
      prisma.opportunity.count({ where: { status: "Ganho" } }),
      prisma.notification.count({ where: { readAt: null } })
    ]);
    res.json({ activeOpportunities: opportunities, proposals, won, unreadNotifications: notifications });
  } catch (error) {
    next(error);
  }
});

app.get("/api/opportunities", async (_req, res, next) => {
  try {
    const rows = await prisma.opportunity.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.post("/api/opportunities", async (req, res, next) => {
  try {
    const title = String(req.body?.title || "").trim();
    const platform = String(req.body?.platform || "").trim();
    if (!title || title.length > 240 || !["Workana", "99Freelas", "Upwork", "Fiverr", "Direto", "Outro"].includes(platform)) {
      res.status(400).json({ error: "Título ou plataforma inválidos." });
      return;
    }
    const row = await prisma.opportunity.create({
      data: {
        title,
        platform,
        company: String(req.body?.company || "Cadastro manual").slice(0, 160),
        budget: String(req.body?.budget || "A definir").slice(0, 120),
        url: req.body?.url ? String(req.body.url).slice(0, 2048) : null,
        description: req.body?.description ? String(req.body.description).slice(0, 10000) : null,
        skills: Array.isArray(req.body?.skills) ? req.body.skills.map((x: unknown) => String(x).slice(0, 40)).slice(0, 20) : [],
        status: "Nova",
        posted: "agora",
        level: "A avaliar"
      }
    });
    res.status(201).json(row);
  } catch (error) {
    next(error);
  }
});

app.patch("/api/opportunities/:id", async (req, res, next) => {
  try {
    const allowedStatuses = ["Nova", "Em análise", "Proposta enviada", "Negociação", "Ganho", "Perdido"];
    const data: Prisma.OpportunityUpdateInput = {};
    if (typeof req.body?.status === "string" && allowedStatuses.includes(req.body.status)) data.status = req.body.status;
    if (typeof req.body?.fit === "number" && req.body.fit >= 0 && req.body.fit <= 100) data.fit = Math.round(req.body.fit);
    if (typeof req.body?.budget === "string") data.budget = req.body.budget.slice(0, 120);
    const row = await prisma.opportunity.update({ where: { id: req.params.id }, data });
    res.json(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      res.status(404).json({ error: "Oportunidade não encontrada." });
      return;
    }
    next(error);
  }
});

app.delete("/api/opportunities/:id", async (req, res, next) => {
  try {
    await prisma.opportunity.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get("/api/proposals", async (_req, res, next) => {
  try {
    const rows = await prisma.proposal.findMany({ include: { opportunity: { select: { title: true } } }, orderBy: { createdAt: "desc" }, take: 300 });
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.post("/api/proposals", async (req, res, next) => {
  try {
    const title = String(req.body?.title || "").trim();
    const platform = String(req.body?.platform || "").trim();
    if (!title || !platform) {
      res.status(400).json({ error: "Informe título e plataforma." });
      return;
    }
    const row = await prisma.proposal.create({
      data: {
        title: title.slice(0, 240),
        platform: platform.slice(0, 50),
        budget: req.body?.budget ? String(req.body.budget).slice(0, 120) : null,
        content: String(req.body?.content || "").slice(0, 20000),
        opportunityId: req.body?.opportunityId ? String(req.body.opportunityId) : null
      }
    });
    res.status(201).json(row);
  } catch (error) {
    next(error);
  }
});

app.get("/api/notifications", async (_req, res, next) => {
  try {
    res.json(await prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 100 }));
  } catch (error) {
    next(error);
  }
});

// Authenticated MCP interface for Hermes Agent. Use a dedicated bearer token, never the browser session.
function createMcpServer(): McpServer {
  const server = new McpServer({ name: "kadu-freelancer-workspace", version: "1.0.0" });

  server.registerTool("list_opportunities", {
    description: "List opportunities stored in Kadu Freelancer OS. Read-only.",
    inputSchema: { limit: z.number().int().min(1).max(100).optional() }
  }, async ({ limit }) => {
    const rows = await prisma.opportunity.findMany({
      orderBy: { createdAt: "desc" },
      take: limit ?? 30,
      select: { id: true, title: true, company: true, platform: true, budget: true, fit: true, status: true, skills: true, url: true, description: true, createdAt: true }
    });
    return { content: [{ type: "text", text: JSON.stringify(rows) }] };
  });

  server.registerTool("get_opportunity", {
    description: "Read a single opportunity by its workspace ID.",
    inputSchema: { id: z.string().min(1) }
  }, async ({ id }) => {
    const row = await prisma.opportunity.findUnique({ where: { id } });
    return { content: [{ type: "text", text: row ? JSON.stringify(row) : "Opportunity not found." }] };
  });

  server.registerTool("create_proposal_draft", {
    description: "Create a proposal draft for owner review. This tool never sends a proposal to a marketplace.",
    inputSchema: {
      title: z.string().min(1).max(240),
      platform: z.enum(["Workana", "99Freelas", "Upwork", "Fiverr"]),
      content: z.string().max(20000),
      budget: z.string().max(120).optional(),
      opportunityId: z.string().optional()
    }
  }, async ({ title, platform, content, budget, opportunityId }) => {
    const row = await prisma.proposal.create({
      data: { title, platform, content, budget, opportunityId }
    });
    await prisma.notification.create({
      data: { title: "Novo rascunho criado pelo Hermes", body: row.title }
    });
    return { content: [{ type: "text", text: JSON.stringify({ id: row.id, status: row.status, title: row.title }) }] };
  });

  server.registerTool("update_pipeline_status", {
    description: "Update an opportunity pipeline status. Does not contact a client or marketplace.",
    inputSchema: {
      id: z.string().min(1),
      status: z.enum(["Nova", "Em análise", "Proposta enviada", "Negociação", "Ganho", "Perdido"])
    }
  }, async ({ id, status }) => {
    const row = await prisma.opportunity.update({ where: { id }, data: { status } });
    await prisma.notification.create({
      data: { title: "Pipeline atualizado pelo Hermes", body: row.title + " → " + status }
    });
    return { content: [{ type: "text", text: JSON.stringify({ id: row.id, status: row.status }) }] };
  });

  server.registerTool("notify_workspace", {
    description: "Create an internal notification in the Kadu Freelancer OS dashboard.",
    inputSchema: { title: z.string().min(1).max(160), body: z.string().min(1).max(2000) }
  }, async ({ title, body }) => {
    const row = await prisma.notification.create({ data: { title, body } });
    return { content: [{ type: "text", text: JSON.stringify({ id: row.id, createdAt: row.createdAt }) }] };
  });

  return server;
}

const mcpLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false });
app.post("/mcp", mcpLimiter, async (req, res) => {
  const expected = process.env.MCP_API_TOKEN;
  const auth = req.get("authorization") || "";
  const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!safeEqual(expected, supplied)) {
    res.status(401).json({ error: "Unauthorized MCP client." });
    return;
  }

  const server = createMcpServer();
  try {
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
  } catch (error) {
    console.error("MCP request failed:", error);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
    }
  }
});

app.get("/mcp", (_req, res) => res.status(405).json({ error: "Use MCP Streamable HTTP POST." }));
app.delete("/mcp", (_req, res) => res.status(405).json({ error: "Stateless MCP sessions do not use DELETE." }));

// Serve the production React build from the same origin as the API.
app.use(express.static(PUBLIC_DIR, { index: false, maxAge: "7d", setHeaders: (res, filePath) => {
  if (filePath.endsWith("index.html")) res.setHeader("Cache-Control", "no-store");
}}));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/mcp") || req.path === "/healthz") {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.sendFile(path.join(PUBLIC_DIR, "index.html"), (error) => error && next(error));
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("API error:", error);
  res.status(500).json({ error: "Erro interno. Consulte os logs do serviço." });
});

async function start(): Promise<void> {
  await prisma.$connect();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Kadu Freelancer OS API listening on :${PORT}`);
    console.log(`Frontend origin: ${APP_ORIGIN}`);
  });
}

start().catch((error) => {
  console.error("Startup failed:", error);
  process.exit(1);
});

process.on("SIGTERM", async () => {
  await prisma.$disconnect();
  process.exit(0);
});
