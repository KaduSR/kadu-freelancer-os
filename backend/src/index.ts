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


type NormalizedOpportunity = {
  title: string; company: string; platform: string; budget: string; skills: string[];
  posted: string; level: string; url: string | null; description: string | null; dedupeKey: string;
};
type PreviewRow = {
  rowNumber: number; state: "READY" | "DUPLICATE" | "INVALID";
  data?: NormalizedOpportunity; reason?: string;
};
const IMPORT_PLATFORMS = ["Workana", "99Freelas", "Upwork", "Fiverr", "Direto", "Outro"] as const;
const MAX_IMPORT_ROWS = 500;
const MAX_IMPORT_BYTES = 1_500_000;

function normalizeImportKey(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseCsv(content: string): string[][] {
  const firstLine = content.split(/\r?\n/, 1)[0] ?? "";
  let commas = 0, semicolons = 0, quoted = false;
  for (let i = 0; i < firstLine.length; i += 1) {
    if (firstLine[i] === '"' && firstLine[i + 1] === '"') { i += 1; continue; }
    if (firstLine[i] === '"') quoted = !quoted;
    else if (!quoted && firstLine[i] === ",") commas += 1;
    else if (!quoted && firstLine[i] === ";") semicolons += 1;
  }
  const delimiter = semicolons > commas ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", inQuotes = false;
  const input = content.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (char === '"' && inQuotes && input[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"' && (inQuotes || cell.length === 0)) inQuotes = !inQuotes;
    else if (!inQuotes && char === delimiter) { row.push(cell.trim()); cell = ""; }
    else if (!inQuotes && (char === "\n" || char === "\r")) {
      if (char === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some(value => value.length > 0)) rows.push(row);
      row = []; cell = "";
    } else cell += char;
  }
  if (inQuotes) throw new Error("O CSV contém um campo com aspas não finalizadas.");
  row.push(cell.trim());
  if (row.some(value => value.length > 0)) rows.push(row);
  return rows;
}

function objectRowsFromFile(fileName: string, content: string): Array<Record<string, unknown>> {
  const extension = path.extname(fileName).toLowerCase();
  if (extension === ".json") {
    let parsed: unknown;
    try { parsed = JSON.parse(content); } catch { throw new Error("O arquivo JSON não é válido."); }
    const values = Array.isArray(parsed) ? parsed :
      (parsed && typeof parsed === "object" && Array.isArray((parsed as { opportunities?: unknown }).opportunities)
        ? (parsed as { opportunities: unknown[] }).opportunities : null);
    if (!values) throw new Error("O JSON deve conter uma lista de oportunidades ou uma propriedade opportunities.");
    if (!values.every(value => value && typeof value === "object" && !Array.isArray(value))) {
      throw new Error("Cada item do JSON deve ser um objeto.");
    }
    return values as Array<Record<string, unknown>>;
  }
  if (extension !== ".csv") throw new Error("Formato não suportado. Envie um arquivo .csv ou .json.");
  const rows = parseCsv(content);
  if (rows.length < 2) throw new Error("O CSV precisa conter cabeçalho e pelo menos uma linha de dados.");
  const headers = rows[0].map(value => value.trim());
  if (headers.every(value => !value)) throw new Error("O CSV não possui cabeçalhos válidos.");
  return rows.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
}

function readImportField(row: Record<string, unknown>, aliases: string[]): unknown {
  const values = new Map(Object.entries(row).map(([key, value]) => [normalizeImportKey(key), value]));
  for (const alias of aliases) {
    const value = values.get(normalizeImportKey(alias));
    if (value !== undefined && value !== null && String(value).trim() !== "") return value;
  }
  return undefined;
}

function makeDedupeKey(platform: string, title: string, company: string, url: string | null): string {
  if (url) {
    try {
      const parsed = new URL(url);
      if (["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password) {
        parsed.hash = "";
        for (const key of [...parsed.searchParams.keys()]) {
          if (/^(utm_|gclid$|fbclid$|ref$)/i.test(key)) parsed.searchParams.delete(key);
        }
        const sortedParams = [...parsed.searchParams.entries()].sort(([keyA, valueA], [keyB, valueB]) =>
          keyA.localeCompare(keyB) || valueA.localeCompare(valueB)
        );
        parsed.search = "";
        for (const [key, value] of sortedParams) parsed.searchParams.append(key, value);
        // URL normalizes scheme/host while preserving case-sensitive path segments.
        return sha256(platform.toLowerCase() + "|" + parsed.toString());
      }
    } catch {
      // Legacy records may contain malformed URLs; fall back to stable text fields.
    }
  }
  return sha256([platform, title, company].map(normalizeImportKey).join("|"));
}

function normalizeImportRow(row: Record<string, unknown>, defaultPlatform: string): { data?: NormalizedOpportunity; reason?: string } {
  const title = String(readImportField(row, ["title", "titulo", "projeto", "project", "name"]) ?? "").trim().slice(0, 240);
  if (!title) return { reason: "Título não informado." };
  const rawPlatform = String(readImportField(row, ["platform", "plataforma", "source", "origem"]) ?? defaultPlatform).trim();
  const platform = IMPORT_PLATFORMS.find(value => value.toLowerCase() === rawPlatform.toLowerCase());
  if (!platform) return { reason: "Plataforma inválida. Selecione uma das fontes aceitas." };
  const company = String(readImportField(row, ["company", "empresa", "cliente", "client"]) ?? "Não informado").trim().slice(0, 160) || "Não informado";
  const budget = String(readImportField(row, ["budget", "orcamento", "valor", "price", "preco"]) ?? "A definir").trim().slice(0, 120) || "A definir";
  const descriptionValue = readImportField(row, ["description", "descricao", "detalhes", "resumo"]);
  const description = descriptionValue === undefined ? null : String(descriptionValue).trim().slice(0, 10000);
  const skillsValue = readImportField(row, ["skills", "habilidades", "competencias", "tags"]);
  const skills = (Array.isArray(skillsValue) ? skillsValue.map(String) : String(skillsValue ?? "").split(/[;,|]/))
    .map(value => value.trim().slice(0, 40)).filter(Boolean).slice(0, 20);
  const urlValue = readImportField(row, ["url", "link", "urloriginal", "linkprojeto"]);
  let url: string | null = null;
  if (urlValue !== undefined) {
    try {
      const parsed = new URL(String(urlValue).trim());
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
        return { reason: "URL inválida. Use um endereço HTTP ou HTTPS." };
      }
      url = parsed.toString().slice(0, 2048);
    } catch { return { reason: "URL inválida." }; }
  }
  const posted = String(readImportField(row, ["posted", "publicado", "datapublicacao", "publicationdate"]) ?? "importado").trim().slice(0, 80);
  const level = String(readImportField(row, ["level", "senioridade", "nivel", "seniority"]) ?? "A avaliar").trim().slice(0, 80);
  return { data: { title, company, platform, budget, skills, posted, level, url, description,
    dedupeKey: makeDedupeKey(platform, title, company, url) } };
}


type MatchSkill = { name: string; weight: number; aliases: string[] };
const OWNER_MATCH_SKILLS: MatchSkill[] = [
  { name: "Node.js", weight: 1.25, aliases: ["node.js", "nodejs"] },
  { name: "TypeScript", weight: 1.2, aliases: ["typescript"] },
  { name: "React", weight: 1.1, aliases: ["react"] },
  { name: "PostgreSQL", weight: 1.1, aliases: ["postgresql", "postgres"] },
  { name: "REST APIs", weight: 1.15, aliases: ["rest api", "rest apis", "api rest"] },
  { name: "Gemini / LLM", weight: 1.0, aliases: ["gemini", "llm", "large language model"] },
];
function normalizeSkillText(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
type ActiveScoringProfile = { version: string; weights: Record<string, number> };

async function getActiveScoringProfile(): Promise<ActiveScoringProfile | null> {
  const profile = await prisma.scoringProfile.findFirst({
    where: { active: true, approvedAt: { not: null } },
    orderBy: { approvedAt: "desc" }
  });
  if (!profile) return null;
  const rawWeights = profile.weights as unknown as Record<string, unknown>;
  const weights: Record<string, number> = {};
  for (const skill of OWNER_MATCH_SKILLS) {
    const value = rawWeights?.[skill.name];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 5) {
      throw new Error("O perfil de scoring ativo possui pesos inválidos.");
    }
    weights[skill.name] = value;
  }
  if (Object.values(weights).every(value => value === 0)) {
    throw new Error("O perfil de scoring ativo precisa ter pelo menos um peso positivo.");
  }
  return { version: profile.version, weights };
}

function calculateOpportunityMatch(opportunity: {
  title: string; company?: string; description: string | null; skills: string[]; url?: string | null;
}, profile: ActiveScoringProfile | null = null): {
  fit: number; matchedSkills: string[]; missingSkills: string[]; algorithmVersion: string;
  confidence: number; reason: string; risk: string; tags: string[]; inputHash: string;
} {
  const corpus = normalizeSkillText([opportunity.title, opportunity.description || "", ...opportunity.skills].join(" "));
  const weightedSkills = OWNER_MATCH_SKILLS.map(skill => ({
    ...skill,
    weight: profile?.weights[skill.name] ?? skill.weight
  }));
  const matchedSkills = weightedSkills.filter(skill =>
    skill.aliases.some(alias => (" " + corpus + " ").includes(" " + normalizeSkillText(alias) + " "))
  );
  const matchedWeight = matchedSkills.reduce((sum, skill) => sum + skill.weight, 0);
  const totalWeight = weightedSkills.reduce((sum, skill) => sum + skill.weight, 0);
  const missingSkills = weightedSkills.filter(skill => !matchedSkills.includes(skill)).map(skill => skill.name);
  const evidence = [
    opportunity.skills.length > 0,
    (opportunity.description || "").trim().length >= 80,
    Boolean(opportunity.url),
    Boolean(opportunity.company && !["não informado", "nao informado", "cadastro manual"].includes(normalizeSkillText(opportunity.company)))
  ];
  const confidence = evidence.filter(Boolean).length * 25;
  const reason = matchedSkills.length
    ? "Competências identificadas: " + matchedSkills.map(skill => skill.name).join(", ") +
      (missingSkills.length ? ". Não identificadas no conteúdo: " + missingSkills.join(", ") + "." : ". Todas as competências avaliadas foram identificadas.")
    : "Nenhuma das competências do perfil foi identificada no título, descrição ou lista de habilidades.";
  const risk = confidence < 50
    ? "Dados insuficientes para uma avaliação confiável"
    : missingSkills.length >= 4
      ? "Lacunas relevantes em competências"
      : missingSkills.length > 0
        ? "Revisar competências não identificadas"
        : "Sem lacunas nas competências avaliadas";
  const tags = [
    ...matchedSkills.map(skill => "match:" + skill.name),
    ...missingSkills.map(name => "gap:" + name),
    "evidence:" + confidence
  ];
  const inputHash = sha256(JSON.stringify({
    title: opportunity.title,
    company: opportunity.company || null,
    description: opportunity.description || null,
    skills: [...opportunity.skills].sort(),
    url: opportunity.url || null
  }));
  return {
    fit: totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 0,
    matchedSkills: matchedSkills.map(skill => skill.name),
    missingSkills,
    algorithmVersion: profile?.version || "profile-match-v1",
    confidence,
    reason,
    risk,
    tags,
    inputHash
  };
}

async function persistOpportunityScoring(opportunityId: string, opportunity: {
  title: string; company?: string; description: string | null; skills: string[]; url?: string | null;
}) {
  const profile = await getActiveScoringProfile();
  const analysis = calculateOpportunityMatch(opportunity, profile);
  return prisma.$transaction(async tx => {
    const scoredAt = new Date();
    const updated = await tx.opportunity.update({
      where: { id: opportunityId },
      data: {
        fit: analysis.fit,
        scoringConfidence: analysis.confidence,
        scoringVersion: analysis.algorithmVersion,
        scoreReason: analysis.reason,
        scoreRisk: analysis.risk,
        scoreTags: analysis.tags,
        lastScoredAt: scoredAt
      }
    });
    const history = await tx.opportunityScoreHistory.create({
      data: {
        opportunityId,
        fitScore: analysis.fit,
        confidence: analysis.confidence,
        reason: analysis.reason,
        risk: analysis.risk,
        tags: analysis.tags as Prisma.InputJsonValue,
        scoringVersion: analysis.algorithmVersion,
        model: "deterministic-rules",
        inputHash: analysis.inputHash,
        createdAt: scoredAt
      }
    });
    await tx.agentEvent.create({
      data: {
        source: "match-engine",
        event: "opportunity.scored",
        payload: {
          opportunityId, fit: analysis.fit, confidence: analysis.confidence,
          matchedSkills: analysis.matchedSkills, missingSkills: analysis.missingSkills,
          algorithmVersion: analysis.algorithmVersion, inputHash: analysis.inputHash
        }
      }
    });
    return { opportunity: updated, history, ...analysis };
  });
}

async function recordOpportunityStatus(
  tx: Prisma.TransactionClient,
  opportunityId: string,
  fromStatus: string | null,
  toStatus: string,
  reason: string,
  actor: string
): Promise<void> {
  if (fromStatus === toStatus) return;
  await tx.opportunityStatusHistory.create({
    data: { opportunityId, fromStatus, toStatus, reason: reason.slice(0, 500), actor: actor.slice(0, 120) }
  });
}

function safeEqual(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}


type ProspectInput = {
  companyName: string; website?: string; domain?: string; country?: string; city?: string;
  segment?: string; contactName?: string; contactEmail?: string; contactPhone?: string;
  source?: string; sourceExternalId?: string; recommendedService?: string; problemDetected?: string;
  qualificationReason?: string; score?: number; temperature?: string; status?: string; rawData?: unknown;
};
const PROSPECT_SOURCES = ["MANUAL", "GOOGLE_PLACES", "APIFY", "REFERRAL", "WEBSITE", "OTHER"] as const;
const PROSPECT_STATUSES = ["NEW", "QUALIFIED", "CONTACTED", "REPLIED", "MEETING", "CONVERTED", "LOST", "DO_NOT_CONTACT"] as const;
const PROSPECT_TEMPERATURES = ["COLD", "WARM", "HOT"] as const;

function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().slice(0, max);
  return normalized || undefined;
}
function normalizeWebsite(value: unknown): { website?: string; domain?: string } {
  if (typeof value !== "string" || !value.trim()) return {};
  try {
    const parsed = new URL(value.trim());
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) return {};
    parsed.hash = "";
    return { website: parsed.toString().slice(0, 2048), domain: parsed.hostname.toLowerCase().replace(/^www\./, "").slice(0, 255) };
  } catch { return {}; }
}
type NormalizedProspectInput = {
  companyName: string; website?: string; domain?: string; country: string; city?: string; segment?: string;
  contactName?: string; contactEmail?: string; contactPhone?: string;
  source: typeof PROSPECT_SOURCES[number]; sourceExternalId?: string;
  recommendedService?: string; problemDetected?: string; qualificationReason?: string;
  score: number; status: typeof PROSPECT_STATUSES[number];
  temperature: typeof PROSPECT_TEMPERATURES[number]; dedupeKey: string; rawData?: unknown;
};
function normalizeProspectInput(input: unknown): { data?: NormalizedProspectInput; error?: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Envie um objeto de lead válido." };
  const raw = input as Record<string, unknown>;
  const companyName = cleanText(raw.companyName ?? raw.name ?? raw.businessName, 200);
  if (!companyName) return { error: "Nome da empresa é obrigatório." };
  const website = normalizeWebsite(raw.website ?? raw.websiteUri);
  const suppliedDomain = cleanText(raw.domain, 255)?.toLowerCase().replace(/^www\./, "");
  const domain = website.domain || suppliedDomain;
  const countryValue = cleanText(raw.country, 2)?.toUpperCase();
  const country = countryValue && /^[A-Z]{2}$/.test(countryValue) ? countryValue : "BR";
  const city = cleanText(raw.city, 120);
  const segment = cleanText(raw.segment, 100);
  const contactName = cleanText(raw.contactName ?? raw.contact_name, 160);
  const emailRaw = cleanText(raw.contactEmail ?? raw.email, 255)?.toLowerCase();
  const contactEmail = emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw : undefined;
  const contactPhone = cleanText(raw.contactPhone ?? raw.phone, 40);
  const sourceRaw = cleanText(raw.source, 40)?.toUpperCase() || "MANUAL";
  const source = (PROSPECT_SOURCES as readonly string[]).includes(sourceRaw) ? sourceRaw as typeof PROSPECT_SOURCES[number] : "OTHER";
  const sourceExternalId = cleanText(raw.sourceExternalId ?? raw.source_external_id, 200);
  const statusRaw = cleanText(raw.status, 40)?.toUpperCase() || "NEW";
  const status = (PROSPECT_STATUSES as readonly string[]).includes(statusRaw) ? statusRaw as typeof PROSPECT_STATUSES[number] : "NEW";
  const temperatureRaw = cleanText(raw.temperature, 20)?.toUpperCase() || "COLD";
  const temperature = (PROSPECT_TEMPERATURES as readonly string[]).includes(temperatureRaw) ? temperatureRaw as typeof PROSPECT_TEMPERATURES[number] : "COLD";
  const scoreRaw = Number(raw.score ?? 0);
  const score = Number.isFinite(scoreRaw) ? Math.max(0, Math.min(100, Math.round(scoreRaw))) : 0;
  const recommendedService = cleanText(raw.recommendedService ?? raw.proposedSolution, 500);
  const problemDetected = cleanText(raw.problemDetected, 1200);
  const qualificationReason = cleanText(raw.qualificationReason, 1200);
  const dedupeBasis = domain ? "domain|" + domain
    : sourceExternalId ? source + "|external|" + sourceExternalId
    : [country, city || "", segment || "", normalizeImportKey(companyName)].join("|");
  const dedupeKey = sha256(dedupeBasis.toLowerCase());
  let rawData: unknown;
  if (raw.rawData && typeof raw.rawData === "object" && !Array.isArray(raw.rawData)) {
    try {
      const serialized = JSON.stringify(raw.rawData);
      rawData = serialized && serialized.length <= 20000 ? JSON.parse(serialized) : undefined;
    } catch { rawData = undefined; }
  }
  return { data: { companyName, website: website.website, domain, country, city, segment, contactName, contactEmail, contactPhone, source, sourceExternalId, recommendedService, problemDetected, qualificationReason, score, status, temperature, dedupeKey, rawData } };
}
async function saveProspect(input: unknown) {
  const normalized = normalizeProspectInput(input);
  if (!normalized.data) throw new Error(normalized.error || "Dados do lead inválidos.");
  const data = normalized.data;
  return prisma.$transaction(async tx => {
    const existing = await tx.prospect.findUnique({ where: { dedupeKey: data.dedupeKey }, include: { company: true, contact: true } });
    if (existing) return { duplicate: true, prospect: existing };

    const companyDedupeKey = sha256((data.domain ? "domain|" + data.domain : "company|" + data.country + "|" + (data.city || "") + "|" + normalizeImportKey(data.companyName)).toLowerCase());
    const company = await tx.company.upsert({
      where: { dedupeKey: companyDedupeKey },
      create: { name: data.companyName, website: data.website, domain: data.domain, country: data.country, city: data.city, segment: data.segment, source: data.source, dedupeKey: companyDedupeKey },
      update: { name: data.companyName, ...(data.website ? { website: data.website } : {}), ...(data.domain ? { domain: data.domain } : {}), ...(data.country ? { country: data.country } : {}), ...(data.city ? { city: data.city } : {}), ...(data.segment ? { segment: data.segment } : {}) }
    });

    let contact: { id: string; doNotContact: boolean } | null = null;
    if (data.contactEmail || data.contactPhone || data.contactName) {
      const or = [
        ...(data.contactEmail ? [{ email: data.contactEmail }] : []),
        ...(data.contactPhone ? [{ phone: data.contactPhone }] : [])
      ];
      contact = or.length ? await tx.contact.findFirst({ where: { companyId: company.id, OR: or }, select: { id: true, doNotContact: true } }) : null;
      if (!contact) {
        contact = await tx.contact.create({ data: { companyId: company.id, name: data.contactName, email: data.contactEmail, phone: data.contactPhone }, select: { id: true, doNotContact: true } });
      }
    }

    const prospect = await tx.prospect.create({
      data: {
        companyId: company.id, contactId: contact?.id, source: data.source, sourceExternalId: data.sourceExternalId,
        dedupeKey: data.dedupeKey, status: contact?.doNotContact ? "DO_NOT_CONTACT" : data.status,
        score: data.score, temperature: data.temperature, country: data.country, city: data.city, segment: data.segment,
        problemDetected: data.problemDetected, recommendedService: data.recommendedService,
        qualificationReason: data.qualificationReason, doNotContact: Boolean(contact?.doNotContact),
        ...(data.rawData ? { rawData: data.rawData as Prisma.InputJsonValue } : {})
      },
      include: { company: true, contact: true }
    });
    await tx.prospectActivity.create({ data: { prospectId: prospect.id, type: "CAPTURED", description: "Lead capturado via " + data.source } });
    return { duplicate: false, prospect };
  });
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
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

// Block cross-site browser mutations. MCP is separately protected by a service token.
app.use("/api", (req, res, next) => {
  if (req.path.startsWith("/integrations/n8n/")) return next();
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

function requireN8nIntegration(req: Request, res: Response, next: NextFunction) {
  const expected = process.env.N8N_API_TOKEN;
  const authorization = req.get("authorization") || "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!safeEqual(expected, supplied)) {
    res.status(401).json({ error: "Credencial de integração inválida." });
    return;
  }
  next();
}

const n8nIngestLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false });

app.get("/api/integrations/n8n/prospects", n8nIngestLimiter, requireN8nIntegration, async (req, res, next) => {
  try {
    const requestedStatus = String(req.query.status || "NEW").toUpperCase();
    if (!(PROSPECT_STATUSES as readonly string[]).includes(requestedStatus)) {
      res.status(400).json({ error: "Status de lead inválido." });
      return;
    }
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 30));
    const rows = await prisma.prospect.findMany({
      where: { status: requestedStatus, doNotContact: false },
      include: {
        company: { select: { name: true, website: true, domain: true, city: true, country: true, segment: true } },
        contact: { select: { name: true, email: true, phone: true, doNotContact: true } }
      },
      orderBy: [{ createdAt: "asc" }],
      take: limit
    });
    res.json(rows);
  } catch (error) { next(error); }
});

app.post("/api/integrations/n8n/prospects", n8nIngestLimiter, requireN8nIntegration, async (req, res, next) => {
  try {
    const result = await saveProspect(req.body);
    res.status(result.duplicate ? 200 : 201).json({ duplicate: result.duplicate, id: result.prospect.id, status: result.prospect.status, doNotContact: result.prospect.doNotContact });
  } catch (error) {
    if (error instanceof Error && /Nome da empresa|objeto de lead/.test(error.message)) {
      res.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.post("/api/integrations/n8n/prospects/:id/qualification", n8nIngestLimiter, requireN8nIntegration, async (req, res, next) => {
  try {
    const scoreRaw = Number(req.body?.score);
    if (!Number.isFinite(scoreRaw) || scoreRaw < 0 || scoreRaw > 100) {
      res.status(400).json({ error: "Score deve estar entre 0 e 100." });
      return;
    }
    const temperatureRaw = String(req.body?.temperature || (scoreRaw >= 75 ? "HOT" : scoreRaw >= 45 ? "WARM" : "COLD")).toUpperCase();
    if (!(PROSPECT_TEMPERATURES as readonly string[]).includes(temperatureRaw)) {
      res.status(400).json({ error: "Temperatura de lead inválida." });
      return;
    }
    const prospectId = String(req.params.id);
    const current = await prisma.prospect.findUnique({ where: { id: prospectId } });
    if (!current) { res.status(404).json({ error: "Lead não encontrado." }); return; }
    if (current.doNotContact) { res.status(409).json({ error: "Lead bloqueado por opt-out; qualificação não pode reativá-lo." }); return; }

    const problemDetected = cleanText(req.body?.problemDetected, 1200);
    const recommendedService = cleanText(req.body?.recommendedService, 500);
    const qualificationReason = cleanText(req.body?.qualificationReason, 1200);
    const nextStatus = req.body?.qualified === true ? "QUALIFIED" : current.status;
    const row = await prisma.$transaction(async tx => {
      const updated = await tx.prospect.update({
        where: { id: prospectId },
        data: {
          score: Math.round(scoreRaw),
          temperature: temperatureRaw,
          status: nextStatus,
          problemDetected,
          recommendedService,
          qualificationReason
        },
        include: {
          company: { select: { id: true, name: true, website: true, domain: true } },
          contact: { select: { id: true, name: true, email: true, phone: true, doNotContact: true } }
        }
      });
      await tx.prospectActivity.create({
        data: { prospectId: current.id, type: "AI_QUALIFIED", description: "Qualificação registrada pelo n8n (score " + Math.round(scoreRaw) + ")." }
      });
      return updated;
    });
    res.json(row);
  } catch (error) { next(error); }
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

app.get("/api/radar/scoring-profiles", async (_req, res, next) => {
  try {
    const rows = await prisma.scoringProfile.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, version: true, name: true, weights: true, active: true, approvedAt: true, createdAt: true }
    });
    res.json(rows);
  } catch (error) { next(error); }
});

app.post("/api/radar/scoring-profiles", async (req, res, next) => {
  try {
    const version = typeof req.body?.version === "string" ? req.body.version.trim() : "";
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const weights = req.body?.weights;
    if (!/^[a-z0-9][a-z0-9._-]{1,39}$/i.test(version) || name.length < 3 || name.length > 120 ||
        !weights || typeof weights !== "object" || Array.isArray(weights)) {
      res.status(400).json({ error: "Informe versão, nome e pesos válidos para o perfil." });
      return;
    }
    const normalizedWeights: Record<string, number> = {};
    for (const skill of OWNER_MATCH_SKILLS) {
      const value = (weights as Record<string, unknown>)[skill.name];
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 5) {
        res.status(400).json({ error: "Cada competência deve possuir peso numérico entre 0 e 5: " + skill.name });
        return;
      }
      normalizedWeights[skill.name] = value;
    }
    if (Object.values(normalizedWeights).every(value => value === 0)) {
      res.status(400).json({ error: "Pelo menos uma competência precisa ter peso positivo." });
      return;
    }
    const row = await prisma.scoringProfile.create({
      data: {
        version, name,
        weights: normalizedWeights as Prisma.InputJsonObject,
        active: false,
        approvedAt: null
      },
      select: { id: true, version: true, name: true, weights: true, active: true, approvedAt: true, createdAt: true }
    });
    res.status(201).json(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      res.status(409).json({ error: "A versão informada já existe." });
      return;
    }
    next(error);
  }
});

app.post("/api/radar/scoring-profiles/:id/approve", async (req, res, next) => {
  try {
    const row = await prisma.$transaction(async tx => {
      const candidate = await tx.scoringProfile.findUnique({ where: { id: req.params.id } });
      if (!candidate) return null;
      await tx.scoringProfile.updateMany({ where: { active: true }, data: { active: false } });
      const approved = await tx.scoringProfile.update({
        where: { id: candidate.id },
        data: { active: true, approvedAt: new Date() },
        select: { id: true, version: true, name: true, weights: true, active: true, approvedAt: true, createdAt: true }
      });
      await tx.agentEvent.create({
        data: {
          source: "owner",
          event: "radar.scoring-profile.approved",
          payload: { profileId: approved.id, version: approved.version }
        }
      });
      return approved;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!row) { res.status(404).json({ error: "Perfil de scoring não encontrado." }); return; }
    res.json(row);
  } catch (error) { next(error); }
});

app.get("/api/dashboard", async (_req, res, next) => {
  try {
    const [opportunities, prospects, proposals, won, notifications] = await Promise.all([
      prisma.opportunity.count({ where: { status: { notIn: ["Ganho", "Perdido"] } } }),
      prisma.prospect.count(),
      prisma.proposal.count(),
      prisma.opportunity.count({ where: { status: "Ganho" } }),
      prisma.notification.count({ where: { readAt: null } })
    ]);
    res.json({ activeOpportunities: opportunities, prospects, proposals, won, unreadNotifications: notifications });
  } catch (error) {
    next(error);
  }
});


app.get("/api/prospects", async (_req, res, next) => {
  try {
    const rows = await prisma.prospect.findMany({
      include: {
        company: { select: { id: true, name: true, website: true, domain: true } },
        contact: { select: { id: true, name: true, email: true, phone: true, doNotContact: true } }
      },
      orderBy: [{ score: "desc" }, { createdAt: "desc" }],
      take: 500
    });
    res.json(rows);
  } catch (error) { next(error); }
});

app.post("/api/prospects", async (req, res, next) => {
  try {
    const result = await saveProspect({ ...req.body, source: req.body?.source || "MANUAL" });
    res.status(result.duplicate ? 200 : 201).json({ ...result.prospect, duplicate: result.duplicate });
  } catch (error) {
    if (error instanceof Error && /Nome da empresa|objeto de lead/.test(error.message)) {
      res.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.patch("/api/prospects/:id", async (req, res, next) => {
  try {
    const status = typeof req.body?.status === "string" ? req.body.status.toUpperCase() : undefined;
    if (!status || !(PROSPECT_STATUSES as readonly string[]).includes(status)) {
      res.status(400).json({ error: "Etapa de lead inválida." });
      return;
    }
    const current = await prisma.prospect.findUnique({ where: { id: req.params.id } });
    if (!current) { res.status(404).json({ error: "Lead não encontrado." }); return; }
    if (current.doNotContact && status !== "DO_NOT_CONTACT") {
      res.status(409).json({ error: "Este contato possui opt-out e não pode voltar ao funil de contato." });
      return;
    }
    const row = await prisma.$transaction(async tx => {
      const updated = await tx.prospect.update({
        where: { id: current.id },
        data: { status, ...(status === "DO_NOT_CONTACT" ? { doNotContact: true } : {}) },
        include: {
          company: { select: { id: true, name: true, website: true, domain: true } },
          contact: { select: { id: true, name: true, email: true, phone: true, doNotContact: true } }
        }
      });
      if (status === "DO_NOT_CONTACT" && current.contactId) {
        await tx.contact.update({ where: { id: current.contactId }, data: { doNotContact: true } });
      }
      await tx.prospectActivity.create({ data: { prospectId: current.id, type: "STATUS_CHANGED", description: "Etapa alterada para " + status } });
      return updated;
    });
    res.json(row);
  } catch (error) { next(error); }
});

app.post("/api/prospects/:id/opt-out", async (req, res, next) => {
  try {
    const current = await prisma.prospect.findUnique({ where: { id: req.params.id } });
    if (!current) { res.status(404).json({ error: "Lead não encontrado." }); return; }
    const row = await prisma.$transaction(async tx => {
      const updated = await tx.prospect.update({
        where: { id: current.id },
        data: { doNotContact: true, status: "DO_NOT_CONTACT" },
        include: {
          company: { select: { id: true, name: true, website: true, domain: true } },
          contact: { select: { id: true, name: true, email: true, phone: true, doNotContact: true } }
        }
      });
      if (current.contactId) await tx.contact.update({ where: { id: current.contactId }, data: { doNotContact: true } });
      await tx.prospectActivity.create({ data: { prospectId: current.id, type: "OPT_OUT", description: "Contato bloqueado para futuras abordagens." } });
      return updated;
    });
    res.json(row);
  } catch (error) { next(error); }
});

app.get("/api/opportunities", async (_req, res, next) => {
  try {
    const rows = await prisma.opportunity.findMany({
      include: { scoreHistory: { orderBy: { createdAt: "desc" }, take: 1 } },
      orderBy: { createdAt: "desc" },
      take: 500
    });
    res.json(rows.map(({ scoreHistory, ...row }) => ({ ...row, latestScore: scoreHistory[0] || null })));
  } catch (error) {
    next(error);
  }
});

app.get("/api/opportunities/:id/history", async (req, res, next) => {
  try {
    const exists = await prisma.opportunity.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!exists) { res.status(404).json({ error: "Oportunidade não encontrada." }); return; }
    const [scores, statuses] = await Promise.all([
      prisma.opportunityScoreHistory.findMany({
        where: { opportunityId: req.params.id }, orderBy: { createdAt: "desc" }, take: 30
      }),
      prisma.opportunityStatusHistory.findMany({
        where: { opportunityId: req.params.id }, orderBy: { createdAt: "desc" }, take: 50
      })
    ]);
    res.json({ scores, statuses });
  } catch (error) { next(error); }
});

app.post("/api/opportunities", async (req, res, next) => {
  try {
    const title = String(req.body?.title || "").trim();
    const platform = String(req.body?.platform || "").trim();
    if (!title || title.length > 240 || !["Workana", "99Freelas", "Upwork", "Fiverr", "Direto", "Outro"].includes(platform)) {
      res.status(400).json({ error: "Título ou plataforma inválidos." });
      return;
    }
    const company = String(req.body?.company || "Cadastro manual").trim().slice(0, 160);
    const budget = String(req.body?.budget || "A definir").slice(0, 120);
    let url: string | null = null;
    if (req.body?.url) {
      try {
        const parsed = new URL(String(req.body.url));
        if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error("invalid");
        url = parsed.toString().slice(0, 2048);
      } catch {
        res.status(400).json({ error: "Informe uma URL HTTP ou HTTPS válida." });
        return;
      }
    }
    const dedupeKey = makeDedupeKey(platform, title, company, url);
    const duplicate = await prisma.opportunity.findFirst({
      where: {
        platform,
        OR: [
          { dedupeKey },
          ...(url ? [{ url }] : []),
          { title: { equals: title, mode: "insensitive" }, company: { equals: company, mode: "insensitive" } }
        ]
      },
      select: { id: true, title: true }
    });
    if (duplicate) {
      res.status(409).json({ error: "Esta oportunidade já está cadastrada.", duplicateId: duplicate.id });
      return;
    }
    const row = await prisma.$transaction(async tx => {
      const created = await tx.opportunity.create({
        data: {
          title, platform, company, budget, url,
          dedupeKey,
          description: req.body?.description ? String(req.body.description).slice(0, 10000) : null,
          skills: Array.isArray(req.body?.skills) ? req.body.skills.map((x: unknown) => String(x).slice(0, 40)).slice(0, 20) : [],
          status: "Nova", posted: "agora", level: "A avaliar"
        }
      });
      await recordOpportunityStatus(tx, created.id, null, "Nova", "Oportunidade cadastrada manualmente.", "OWNER");
      return created;
    });
    res.status(201).json(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      res.status(409).json({ error: "Esta oportunidade já está cadastrada." });
      return;
    }
    next(error);
  }
});


app.post("/api/opportunities/:id/analyze", async (req, res, next) => {
  try {
    const opportunity = await prisma.opportunity.findUnique({ where: { id: req.params.id } });
    if (!opportunity) { res.status(404).json({ error: "Oportunidade não encontrada." }); return; }
    const result = await persistOpportunityScoring(opportunity.id, opportunity);
    res.json(result);
  } catch (error) { next(error); }
});

app.patch("/api/opportunities/:id", async (req, res, next) => {
  try {
    const allowedStatuses = ["Nova", "Em análise", "Proposta enviada", "Negociação", "Ganho", "Perdido"];
    if (req.body?.status !== undefined && (typeof req.body.status !== "string" || !allowedStatuses.includes(req.body.status))) {
      res.status(400).json({ error: "Status de oportunidade inválido." });
      return;
    }
    if (req.body?.fit !== undefined && (typeof req.body.fit !== "number" || !Number.isFinite(req.body.fit) || req.body.fit < 0 || req.body.fit > 100)) {
      res.status(400).json({ error: "Fit deve estar entre 0 e 100." });
      return;
    }
    const data: Prisma.OpportunityUpdateInput = {};
    if (typeof req.body?.status === "string") data.status = req.body.status;
    if (typeof req.body?.fit === "number") data.fit = Math.round(req.body.fit);
    if (typeof req.body?.budget === "string") data.budget = req.body.budget.slice(0, 120);
    const row = await prisma.$transaction(async tx => {
      const current = await tx.opportunity.findUnique({ where: { id: req.params.id }, select: { status: true } });
      if (!current) return null;
      const updated = await tx.opportunity.update({ where: { id: req.params.id }, data });
      if (typeof req.body?.status === "string" && current.status !== req.body.status) {
        const actor = (req as AuthRequest).user?.id || "OWNER";
        const reason = typeof req.body?.reason === "string" && req.body.reason.trim()
          ? req.body.reason.trim().slice(0, 500)
          : "Etapa alterada pelo proprietário.";
        await recordOpportunityStatus(tx, req.params.id, current.status, req.body.status, reason, actor);
      }
      return updated;
    });
    if (!row) { res.status(404).json({ error: "Oportunidade não encontrada." }); return; }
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


// Owner-only CSV/JSON import. Previews are temporary persisted batches, so
// confirmation remains safe across server restarts and can be made idempotent.
app.get("/api/imports", async (_req, res, next) => {
  try {
    const rows = await prisma.importBatch.findMany({
      orderBy: { createdAt: "desc" }, take: 30,
      select: { id: true, fileName: true, fileType: true, status: true, totalRows: true,
        validRows: true, invalidRows: true, duplicateRows: true, importedRows: true,
        skippedDuplicates: true, createdAt: true, committedAt: true, expiresAt: true }
    });
    res.json(rows);
  } catch (error) { next(error); }
});

app.post("/api/imports/preview", async (req, res, next) => {
  try {
    const fileName = path.basename(String(req.body?.fileName || "").replace(/\\/g, "/")).slice(0, 180);
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    const defaultPlatform = String(req.body?.defaultPlatform || "Outro");
    if (!fileName || !content) { res.status(400).json({ error: "Selecione um arquivo CSV ou JSON." }); return; }
    if (Buffer.byteLength(content, "utf8") > MAX_IMPORT_BYTES) { res.status(413).json({ error: "O arquivo excede o limite de 1,5 MB." }); return; }
    if (!(IMPORT_PLATFORMS as readonly string[]).includes(defaultPlatform)) { res.status(400).json({ error: "Plataforma padrão inválida." }); return; }
    const sourceRows = objectRowsFromFile(fileName, content);
    if (sourceRows.length > MAX_IMPORT_ROWS) { res.status(413).json({ error: "O limite é de 500 oportunidades por arquivo." }); return; }
    await prisma.importBatch.deleteMany({ where: { status: "PREVIEW", expiresAt: { lt: new Date() } } });

    const previewRows: PreviewRow[] = [];
    const errors: Array<{ rowNumber: number; reason: string }> = [];
    const candidates: Array<{ rowNumber: number; data: NormalizedOpportunity }> = [];
    sourceRows.forEach((row, index) => {
      const normalized = normalizeImportRow(row, defaultPlatform);
      if (!normalized.data) {
        const reason = normalized.reason || "Registro inválido.";
        previewRows.push({ rowNumber: index + 2, state: "INVALID", reason });
        errors.push({ rowNumber: index + 2, reason });
      } else candidates.push({ rowNumber: index + 2, data: normalized.data });
    });
    const keys = [...new Set(candidates.map(item => item.data.dedupeKey))];
    const platforms = [...new Set(candidates.map(item => item.data.platform))];
    const existingRows = platforms.length ? await prisma.opportunity.findMany({
      where: { platform: { in: platforms } },
      select: { id: true, title: true, company: true, platform: true, url: true },
      take: 10000
    }) : [];
    const existingKeySet = new Set(existingRows.map(item =>
      makeDedupeKey(item.platform, item.title, item.company, item.url)
    ));
    const existingKeys = existingKeySet;
    const seen = new Set<string>();
    for (const candidate of candidates) {
      if (existingKeys.has(candidate.data.dedupeKey)) {
        previewRows.push({ rowNumber: candidate.rowNumber, state: "DUPLICATE", data: candidate.data, reason: "Já existe no Workspace." });
      } else if (seen.has(candidate.data.dedupeKey)) {
        previewRows.push({ rowNumber: candidate.rowNumber, state: "DUPLICATE", data: candidate.data, reason: "Registro repetido no mesmo arquivo." });
      } else {
        seen.add(candidate.data.dedupeKey);
        previewRows.push({ rowNumber: candidate.rowNumber, state: "READY", data: candidate.data });
      }
    }
    previewRows.sort((a, b) => a.rowNumber - b.rowNumber);
    const validRows = previewRows.filter(row => row.state === "READY").length;
    const duplicateRows = previewRows.filter(row => row.state === "DUPLICATE").length;
    const invalidRows = previewRows.filter(row => row.state === "INVALID").length;
    const batch = await prisma.importBatch.create({
      data: {
        fileName, fileType: path.extname(fileName).slice(1).toLowerCase(), status: "PREVIEW",
        totalRows: sourceRows.length, validRows, invalidRows, duplicateRows,
        previewData: previewRows as unknown as Prisma.InputJsonValue,
        errors: errors as unknown as Prisma.InputJsonValue,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      }
    });
    res.status(201).json({
      id: batch.id, fileName: batch.fileName, status: batch.status,
      totalRows: batch.totalRows, validRows, invalidRows, duplicateRows,
      preview: previewRows.slice(0, 30)
    });
  } catch (error) {
    if (error instanceof Error && /CSV|JSON|arquivo|cabeçalho|formato/i.test(error.message)) {
      res.status(400).json({ error: error.message }); return;
    }
    next(error);
  }
});

app.post("/api/imports/:id/commit", async (req, res, next) => {
  try {
    const result = await prisma.$transaction(async tx => {
      const batch = await tx.importBatch.findUnique({ where: { id: req.params.id } });
      if (!batch) return { status: "NOT_FOUND" as const };
      if (batch.status === "COMMITTED") return {
        status: "COMMITTED" as const, alreadyCommitted: true, importedRows: batch.importedRows,
        duplicateRows: batch.duplicateRows + batch.skippedDuplicates, invalidRows: batch.invalidRows
      };
      if (batch.status !== "PREVIEW" || batch.expiresAt <= new Date()) return { status: "EXPIRED" as const };
      const claim = await tx.importBatch.updateMany({
        where: { id: batch.id, status: "PREVIEW" }, data: { status: "PROCESSING" }
      });
      if (claim.count !== 1) return { status: "CONFLICT" as const };
      const rows = Array.isArray(batch.previewData) ? batch.previewData as unknown as PreviewRow[] : [];
      const ready = rows.filter(row => row.state === "READY" && row.data);
      const inserted = ready.length ? await tx.opportunity.createMany({
        data: ready.map(row => ({ ...row.data!, status: "Nova", importBatchId: batch.id })),
        skipDuplicates: true
      }) : { count: 0 };
      if (inserted.count > 0) {
        const imported = await tx.opportunity.findMany({
          where: { importBatchId: batch.id },
          select: { id: true, status: true }
        });
        await tx.opportunityStatusHistory.createMany({
          data: imported.map(row => ({
            opportunityId: row.id, fromStatus: null, toStatus: row.status,
            reason: "Oportunidade criada por importação confirmada.", actor: "OWNER"
          }))
        });
      }
      const skipped = Math.max(0, ready.length - inserted.count);
      await tx.importBatch.update({
        where: { id: batch.id }, data: {
          status: "COMMITTED", importedRows: inserted.count, skippedDuplicates: skipped, committedAt: new Date()
        }
      });
      await tx.notification.create({
        data: {
          title: "Importação de oportunidades concluída",
          body: batch.fileName + ": " + inserted.count + " importadas, " +
            (batch.duplicateRows + skipped) + " duplicadas e " + batch.invalidRows + " inválidas."
        }
      });
      return {
        status: "COMMITTED" as const, alreadyCommitted: false, importedRows: inserted.count,
        duplicateRows: batch.duplicateRows + skipped, invalidRows: batch.invalidRows
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result.status === "NOT_FOUND") { res.status(404).json({ error: "Lote de importação não encontrado." }); return; }
    if (result.status === "EXPIRED") { res.status(409).json({ error: "A prévia expirou. Envie o arquivo novamente." }); return; }
    if (result.status === "CONFLICT") { res.status(409).json({ error: "Este lote já está sendo processado." }); return; }
    res.json(result);
  } catch (error) { next(error); }
});


const PROPOSAL_PLATFORMS = ["Workana", "99Freelas", "Upwork", "Fiverr"] as const;

app.get("/api/proposals", async (_req, res, next) => {
  try {
    const rows = await prisma.proposal.findMany({
      include: { opportunity: { select: { id: true, title: true, url: true, company: true, status: true } } },
      orderBy: { createdAt: "desc" },
      take: 300
    });
    res.json(rows);
  } catch (error) { next(error); }
});

app.post("/api/proposals", async (req, res, next) => {
  try {
    const title = String(req.body?.title || "").trim();
    const platform = String(req.body?.platform || "").trim();
    const content = String(req.body?.content || "").trim();
    const budget = req.body?.budget ? String(req.body.budget).trim().slice(0, 120) : null;
    const opportunityId = req.body?.opportunityId ? String(req.body.opportunityId) : null;
    const estimatedDays = Number.isInteger(req.body?.estimatedDays) && req.body.estimatedDays > 0
      ? Math.min(Number(req.body.estimatedDays), 365) : null;
    if (!title || title.length > 240 || !(PROPOSAL_PLATFORMS as readonly string[]).includes(platform)) {
      res.status(400).json({ error: "Informe um título e uma plataforma válida." }); return;
    }
    if (content.length > 20000) {
      res.status(400).json({ error: "A proposta excede o limite de 20.000 caracteres." }); return;
    }
    if (opportunityId) {
      const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId } });
      if (!opportunity) { res.status(404).json({ error: "Oportunidade vinculada não encontrada." }); return; }
      if (opportunity.platform !== platform) {
        res.status(400).json({ error: "A plataforma da proposta precisa corresponder à oportunidade." }); return;
      }
    }
    const row = await prisma.proposal.create({
      data: {
        title, platform, budget, content, opportunityId, estimatedDays,
        status: content.length >= 30 ? "Pendente de revisão" : "Rascunho",
        origin: "MANUAL"
      },
      include: { opportunity: { select: { id: true, title: true, url: true, company: true, status: true } } }
    });
    await prisma.notification.create({
      data: { title: "Proposta preparada para revisão", body: row.title + " · " + row.platform }
    });
    res.status(201).json(row);
  } catch (error) { next(error); }
});

app.patch("/api/proposals/:id", async (req, res, next) => {
  try {
    const current = await prisma.proposal.findUnique({ where: { id: req.params.id } });
    if (!current) { res.status(404).json({ error: "Proposta não encontrada." }); return; }
    if (["Enviada manualmente", "Rejeitada"].includes(current.status)) {
      res.status(409).json({ error: "Esta proposta não pode mais ser editada neste estado." }); return;
    }
    const data: Prisma.ProposalUpdateInput = {};
    if (typeof req.body?.title === "string") {
      const title = req.body.title.trim();
      if (!title || title.length > 240) { res.status(400).json({ error: "Título inválido." }); return; }
      data.title = title;
    }
    if (typeof req.body?.content === "string") {
      if (req.body.content.length > 20000) { res.status(400).json({ error: "Conteúdo excede 20.000 caracteres." }); return; }
      data.content = req.body.content;
    }
    if (typeof req.body?.budget === "string") data.budget = req.body.budget.slice(0, 120);
    if (req.body?.estimatedDays === null) data.estimatedDays = null;
    else if (Number.isInteger(req.body?.estimatedDays) && req.body.estimatedDays > 0 && req.body.estimatedDays <= 365) data.estimatedDays = req.body.estimatedDays;
    if (typeof req.body?.reviewNotes === "string") data.reviewNotes = req.body.reviewNotes.slice(0, 2000);
    const changesContent = typeof req.body?.content === "string" || typeof req.body?.title === "string" || typeof req.body?.budget === "string" || req.body?.estimatedDays !== undefined;
    if (changesContent && current.status === "Aprovada") {
      data.status = "Pendente de revisão";
      data.approvedAt = null;
      data.manualSendConfirmed = false;
    }
    const row = await prisma.proposal.update({
      where: { id: current.id }, data,
      include: { opportunity: { select: { id: true, title: true, url: true, company: true, status: true } } }
    });
    res.json(row);
  } catch (error) { next(error); }
});

app.post("/api/proposals/:id/approve", async (req, res, next) => {
  try {
    const current = await prisma.proposal.findUnique({ where: { id: req.params.id } });
    if (!current) { res.status(404).json({ error: "Proposta não encontrada." }); return; }
    if (!["Rascunho", "Pendente de revisão"].includes(current.status)) {
      res.status(409).json({ error: "Somente propostas em revisão podem ser aprovadas." }); return;
    }
    if (current.content.trim().length < 30) {
      res.status(400).json({ error: "Revise o conteúdo: a proposta precisa ter pelo menos 30 caracteres." }); return;
    }
    const row = await prisma.proposal.update({
      where: { id: current.id },
      data: { status: "Aprovada", approvedAt: new Date(), reviewNotes: typeof req.body?.reviewNotes === "string" ? req.body.reviewNotes.slice(0, 2000) : current.reviewNotes, rejectionReason: null, rejectedAt: null },
      include: { opportunity: { select: { id: true, title: true, url: true, company: true, status: true } } }
    });
    await prisma.notification.create({
      data: { title: "Proposta aprovada por você", body: row.title + " · " + row.platform + ". O envio ainda é manual." }
    });
    res.json(row);
  } catch (error) { next(error); }
});

app.post("/api/proposals/:id/reject", async (req, res, next) => {
  try {
    const current = await prisma.proposal.findUnique({ where: { id: req.params.id } });
    if (!current) { res.status(404).json({ error: "Proposta não encontrada." }); return; }
    if (["Enviada manualmente", "Rejeitada"].includes(current.status)) {
      res.status(409).json({ error: "Esta proposta não pode ser rejeitada neste estado." }); return;
    }
    const reason = String(req.body?.reason || "").trim().slice(0, 1000);
    const row = await prisma.proposal.update({
      where: { id: current.id },
      data: { status: "Rejeitada", rejectedAt: new Date(), rejectionReason: reason || null }
    });
    res.json(row);
  } catch (error) { next(error); }
});

app.post("/api/proposals/:id/mark-sent", async (req, res, next) => {
  try {
    if (req.body?.confirmManualSend !== true) {
      res.status(400).json({ error: "Confirme que você enviou a proposta manualmente na plataforma." }); return;
    }
    const current = await prisma.proposal.findUnique({ where: { id: req.params.id } });
    if (!current) { res.status(404).json({ error: "Proposta não encontrada." }); return; }
    if (current.status !== "Aprovada" || !current.approvedAt) {
      res.status(409).json({ error: "A proposta precisa ser aprovada antes de registrar o envio manual." }); return;
    }
    const result = await prisma.$transaction(async tx => {
      const claimed = await tx.proposal.updateMany({
        where: { id: current.id, status: "Aprovada", approvedAt: { not: null } },
        data: { status: "Enviada manualmente", sentAt: new Date(), manualSendConfirmed: true }
      });
      if (claimed.count !== 1) return null;
      const updated = await tx.proposal.findUnique({ where: { id: current.id }, include: { opportunity: true } });
      if (!updated) throw new Error("Proposal disappeared during manual-send registration.");
      if (updated.opportunityId) {
        const opportunity = await tx.opportunity.findUnique({
          where: { id: updated.opportunityId }, select: { status: true }
        });
        if (opportunity && opportunity.status !== "Proposta enviada") {
          await tx.opportunity.update({ where: { id: updated.opportunityId }, data: { status: "Proposta enviada" } });
          await recordOpportunityStatus(
            tx, updated.opportunityId, opportunity.status, "Proposta enviada",
            "Envio manual da proposta registrado pelo proprietário.", "OWNER"
          );
        }
      }
      await tx.notification.create({
        data: { title: "Envio manual registrado", body: updated.title + " · " + updated.platform }
      });
      return updated;
    });
    if (!result) { res.status(409).json({ error: "A aprovação foi alterada. Revise a proposta novamente." }); return; }
    res.json(result);
  } catch (error) { next(error); }
});

app.get("/api/notifications", async (_req, res, next) => {
  try {
    res.json(await prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 100 }));
  } catch (error) {
    next(error);
  }
});

// Authenticated MCP interface for Hermes Agent. Use a dedicated bearer token, never the browser session.
// Each token carries its own scopes. A tool outside them is never registered, so it cannot be listed or called.
const MCP_SCOPES = ["read", "analyze", "proposal:draft", "pipeline:write", "notify"] as const;
type McpScope = typeof MCP_SCOPES[number];

function parseMcpScopes(variable: string): Set<McpScope> {
  const values = (process.env[variable] || "read").split(",").map(value => value.trim()).filter(Boolean);
  if (values.some(value => !(MCP_SCOPES as readonly string[]).includes(value))) {
    throw new Error(variable + " has an unknown MCP scope. Allowed: " + MCP_SCOPES.join(", "));
  }
  return new Set(values as McpScope[]);
}

const mcpClients = [
  { token: process.env.MCP_API_TOKEN, scopes: parseMcpScopes("MCP_API_TOKEN_SCOPES") },
  { token: process.env.MCP_OPERATOR_TOKEN, scopes: parseMcpScopes("MCP_OPERATOR_TOKEN_SCOPES") }
];

if (mcpClients[0].token && mcpClients[0].token === mcpClients[1].token) {
  throw new Error("MCP_OPERATOR_TOKEN must differ from MCP_API_TOKEN.");
}

function createMcpServer(scopes: Set<McpScope>): McpServer {
  const server = new McpServer({ name: "kadu-freelancer-workspace", version: "1.0.0" });

  if (scopes.has("read")) {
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

    server.registerTool("list_opportunities_for_proposal", {
      description: "List open workspace opportunities that do not yet have an active proposal draft. Read-only; does not access external marketplaces.",
      inputSchema: { limit: z.number().int().min(1).max(100).optional() }
    }, async ({ limit }) => {
      const rows = await prisma.opportunity.findMany({
        where: {
          status: { notIn: ["Proposta enviada", "Ganho", "Perdido"] },
          proposals: {
            none: { status: { in: ["Rascunho", "Pendente de revisão", "Aprovada", "Enviada manualmente"] } }
          }
        },
        orderBy: [{ fit: "desc" }, { createdAt: "desc" }],
        take: limit ?? 30,
        select: {
          id: true, title: true, company: true, platform: true, budget: true,
          fit: true, status: true, skills: true, url: true, description: true, createdAt: true
        }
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
  }

  if (scopes.has("analyze")) {
    server.registerTool("analyze_opportunity_fit", {
      description: "Calculate and persist the deterministic skill-match score for an opportunity. This does not contact external platforms.",
      inputSchema: { id: z.string().min(1) }
    }, async ({ id }) => {
      const opportunity = await prisma.opportunity.findUnique({ where: { id } });
      if (!opportunity) return { content: [{ type: "text", text: "Opportunity not found." }] };
      const result = await persistOpportunityScoring(id, opportunity);
      return { content: [{ type: "text", text: JSON.stringify({
        id: result.opportunity.id, fit: result.fit, confidence: result.confidence,
        reason: result.reason, risk: result.risk, tags: result.tags,
        matchedSkills: result.matchedSkills, missingSkills: result.missingSkills,
        algorithmVersion: result.algorithmVersion, historyId: result.history.id
      }) }] };
    });
  }

  if (scopes.has("proposal:draft")) {
    server.registerTool("create_proposal_draft", {
      description: "Create a tailored proposal draft for owner review using only verified freelancer-profile facts and the linked opportunity context. Never invent experience, certifications, portfolio items, budget or delivery dates. This tool never approves or sends a proposal to a marketplace.",
      inputSchema: {
        title: z.string().min(1).max(240),
        platform: z.enum(["Workana", "99Freelas", "Upwork", "Fiverr"]),
        content: z.string().max(20000),
        budget: z.string().max(120).optional(),
        opportunityId: z.string().optional(),
        estimatedDays: z.number().int().min(1).max(365).optional()
      }
    }, async ({ title, platform, content, budget, opportunityId, estimatedDays }) => {
      if (opportunityId) {
        const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId } });
        if (!opportunity) {
          return { content: [{ type: "text", text: "Opportunity not found." }] };
        }
        if (opportunity.platform !== platform) {
          return { content: [{ type: "text", text: "Proposal platform must match the linked opportunity." }] };
        }
        const existing = await prisma.proposal.findFirst({
          where: {
            opportunityId,
            status: { in: ["Rascunho", "Pendente de revisão", "Aprovada", "Enviada manualmente"] }
          },
          orderBy: { createdAt: "desc" },
          select: { id: true, title: true, status: true, platform: true }
        });
        if (existing) {
          return { content: [{ type: "text", text: JSON.stringify({ ...existing, alreadyExists: true }) }] };
        }
      }
      const row = await prisma.proposal.create({
        data: {
          title, platform, content, budget, opportunityId, estimatedDays,
          origin: "HERMES",
          status: content.trim().length >= 30 ? "Pendente de revisão" : "Rascunho"
        }
      });
      await prisma.notification.create({
        data: { title: "Novo rascunho criado pelo Hermes", body: row.title }
      });
      return { content: [{ type: "text", text: JSON.stringify({ id: row.id, status: row.status, title: row.title }) }] };
    });
  }

  if (scopes.has("pipeline:write")) {
    server.registerTool("update_pipeline_status", {
      description: "Update an opportunity pipeline status. Does not contact a client or marketplace.",
      inputSchema: {
        id: z.string().min(1),
        status: z.enum(["Nova", "Em análise", "Negociação", "Ganho", "Perdido"])
      }
    }, async ({ id, status }) => {
      const row = await prisma.$transaction(async tx => {
        const current = await tx.opportunity.findUnique({ where: { id }, select: { status: true } });
        if (!current) return null;
        const updated = await tx.opportunity.update({ where: { id }, data: { status } });
        await recordOpportunityStatus(tx, id, current.status, status, "Etapa atualizada pelo Hermes via MCP.", "HERMES");
        await tx.notification.create({
          data: { title: "Pipeline atualizado pelo Hermes", body: updated.title + " → " + status }
        });
        return updated;
      });
      if (!row) return { content: [{ type: "text", text: "Opportunity not found." }] };
      return { content: [{ type: "text", text: JSON.stringify({ id: row.id, status: row.status }) }] };
    });
  }

  if (scopes.has("notify")) {
    server.registerTool("notify_workspace", {
      description: "Create an internal notification in the Kadu Freelancer OS dashboard.",
      inputSchema: { title: z.string().min(1).max(160), body: z.string().min(1).max(2000) }
    }, async ({ title, body }) => {
      const row = await prisma.notification.create({ data: { title, body } });
      return { content: [{ type: "text", text: JSON.stringify({ id: row.id, createdAt: row.createdAt }) }] };
    });
  }

  return server;
}

const mcpLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false });
app.post("/mcp", mcpLimiter, async (req, res) => {
  const auth = req.get("authorization") || "";
  const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const client = mcpClients.find(candidate => safeEqual(candidate.token, supplied));
  if (!client) {
    res.status(401).json({ error: "Unauthorized MCP client." });
    return;
  }

  const server = createMcpServer(client.scopes);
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
