import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";

const baseUrl = `http://127.0.0.1:${process.env.PORT || "3088"}`;
const setupToken = process.env.OWNER_SETUP_TOKEN || "ci-owner-setup-token-long";
let server;
let cookie = "";

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server?.exitCode !== null && server?.exitCode !== undefined) {
      throw new Error("API process exited before becoming healthy.");
    }
    try {
      const response = await fetch(baseUrl + "/healthz");
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error("API did not become healthy in 20 seconds.");
}

test("CSV import preview, deduplication and commit are persistent and idempotent", { timeout: 90_000 }, async () => {
  server = spawn(process.execPath, ["dist/index.js"], {
    cwd: process.cwd(),
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  server.stdout.setEncoding("utf8").on("data", chunk => { logs += chunk; });
  server.stderr.setEncoding("utf8").on("data", chunk => { logs += chunk; });

  try {
    await waitForServer();
    const setup = await fetch(baseUrl + "/api/auth/setup", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: process.env.APP_ORIGIN || "https://test.example",
        "x-setup-token": setupToken,
      },
      body: JSON.stringify({ email: "ci-owner@example.test", password: "ci-password-strong-12345" }),
    });
    if (setup.status !== 201) throw new Error("Setup failed: " + await setup.text());
    const setCookie = setup.headers.get("set-cookie");
    assert.ok(setCookie, "setup must return a session cookie");
    cookie = setCookie.split(";")[0];

    const csv = [
      "title,company,budget,url,skills",
      'Integração Node.js,Cliente A,"R$ 2.000",https://example.test/job,Node.js;REST API',
      'Integração Node.js,Cliente A,"R$ 2.000",https://example.test/job?utm_source=ci,Node.js;REST API',
      ',Cliente B,"R$ 500",https://example.test/invalid,React',
    ].join("\n");

    const previewResponse = await fetch(baseUrl + "/api/imports/preview", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({ fileName: "opportunities.csv", content: csv, defaultPlatform: "Workana" }),
    });
    if (previewResponse.status !== 201) throw new Error("Import preview failed: " + await previewResponse.text());
    const preview = await previewResponse.json();
    assert.equal(preview.totalRows, 3);
    assert.equal(preview.validRows, 1);
    assert.equal(preview.duplicateRows, 1);
    assert.equal(preview.invalidRows, 1);

    const commitResponse = await fetch(baseUrl + "/api/imports/" + preview.id + "/commit", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: "{}",
    });
    if (commitResponse.status !== 200) throw new Error("Import commit failed: " + await commitResponse.text());
    const committed = await commitResponse.json();
    assert.equal(committed.importedRows, 1);
    assert.equal(committed.duplicateRows, 1);
    assert.equal(committed.invalidRows, 1);
    assert.equal(committed.alreadyCommitted, false);

    const secondCommit = await fetch(baseUrl + "/api/imports/" + preview.id + "/commit", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: "{}",
    });
    assert.equal(secondCommit.status, 200);
    const repeated = await secondCommit.json();
    assert.equal(repeated.alreadyCommitted, true);
    assert.equal(repeated.importedRows, 1);

    const opportunitiesResponse = await fetch(baseUrl + "/api/opportunities", { headers: { cookie } });
    assert.equal(opportunitiesResponse.status, 200);
    const opportunities = await opportunitiesResponse.json();
    assert.equal(opportunities.length, 1);
    assert.equal(opportunities[0].title, "Integração Node.js");

    const analysisResponse = await fetch(baseUrl + "/api/opportunities/" + opportunities[0].id + "/analyze", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: "{}",
    });
    if (analysisResponse.status !== 200) throw new Error("Opportunity analysis failed: " + await analysisResponse.text());
    const analysis = await analysisResponse.json();
    assert.ok(analysis.fit > 0 && analysis.fit <= 100);
    assert.ok(analysis.matchedSkills.includes("Node.js"));
    assert.ok(analysis.matchedSkills.includes("REST APIs"));
    assert.equal(analysis.confidence, 75, "confidence must reflect the four documented completeness signals");
    assert.match(analysis.reason, /Competências identificadas/);
    assert.ok(analysis.risk);
    assert.ok(analysis.history?.id);

    const initialRadarHistoryResponse = await fetch(baseUrl + "/api/opportunities/" + opportunities[0].id + "/history", {
      headers: { cookie },
    });
    assert.equal(initialRadarHistoryResponse.status, 200);
    const initialRadarHistory = await initialRadarHistoryResponse.json();
    assert.equal(initialRadarHistory.scores.length, 1);
    assert.equal(initialRadarHistory.statuses.length, 1);
    assert.equal(initialRadarHistory.statuses[0].fromStatus, null);
    assert.equal(initialRadarHistory.statuses[0].toStatus, "Nova");

    const profileResponse = await fetch(baseUrl + "/api/radar/scoring-profiles", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({
        version: "owner-profile-v1",
        name: "Perfil de validação Node.js",
        weights: {
          "Node.js": 5,
          "TypeScript": 0,
          "React": 0,
          "PostgreSQL": 0,
          "REST APIs": 0,
          "Gemini / LLM": 0
        }
      }),
    });
    assert.equal(profileResponse.status, 201);
    const profile = await profileResponse.json();
    assert.equal(profile.active, false, "new scoring profiles must not be active before owner approval");

    const profileApprovalResponse = await fetch(baseUrl + "/api/radar/scoring-profiles/" + profile.id + "/approve", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: "{}",
    });
    assert.equal(profileApprovalResponse.status, 200);
    const approvedProfile = await profileApprovalResponse.json();
    assert.equal(approvedProfile.active, true);
    assert.ok(approvedProfile.approvedAt);

    const profileAnalysisResponse = await fetch(baseUrl + "/api/opportunities/" + opportunities[0].id + "/analyze", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: "{}",
    });
    assert.equal(profileAnalysisResponse.status, 200);
    const profileAnalysis = await profileAnalysisResponse.json();
    assert.equal(profileAnalysis.algorithmVersion, "owner-profile-v1");
    assert.equal(profileAnalysis.fit, 100, "approved profile weights must drive the scorer");

    const proposalResponse = await fetch(baseUrl + "/api/proposals", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({
        title: "Proposta de integração Node.js",
        platform: "Workana",
        content: "Olá! Posso desenvolver a integração Node.js com endpoints REST, validação, tratamento de erros e documentação técnica. O escopo será alinhado antes do início.",
        budget: "R$ 2.000",
        estimatedDays: 7,
        opportunityId: opportunities[0].id
      }),
    });
    if (proposalResponse.status !== 201) throw new Error("Proposal creation failed: " + await proposalResponse.text());
    const proposal = await proposalResponse.json();
    assert.equal(proposal.status, "Pendente de revisão");
    assert.equal(proposal.origin, "MANUAL");

    const prematureSend = await fetch(baseUrl + "/api/proposals/" + proposal.id + "/mark-sent", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({ confirmManualSend: true }),
    });
    assert.equal(prematureSend.status, 409, "Proposal must not be marked sent before human approval.");

    const approvalResponse = await fetch(baseUrl + "/api/proposals/" + proposal.id + "/approve", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({ reviewNotes: "Texto revisado pelo proprietário." }),
    });
    if (approvalResponse.status !== 200) throw new Error("Proposal approval failed: " + await approvalResponse.text());
    const approved = await approvalResponse.json();
    assert.equal(approved.status, "Aprovada");
    assert.ok(approved.approvedAt);

    const editAfterApproval = await fetch(baseUrl + "/api/proposals/" + proposal.id, {
      method: "PATCH",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({ content: approved.content + " Prazo e entregáveis sujeitos à confirmação." }),
    });
    assert.equal(editAfterApproval.status, 200);
    const edited = await editAfterApproval.json();
    assert.equal(edited.status, "Pendente de revisão", "Editing an approved proposal must revoke the prior approval.");
    assert.equal(edited.approvedAt, null);

    const reapprovalResponse = await fetch(baseUrl + "/api/proposals/" + proposal.id + "/approve", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({}),
    });
    if (reapprovalResponse.status !== 200) throw new Error("Reapproval failed: " + await reapprovalResponse.text());

    const sendWithoutConfirmation = await fetch(baseUrl + "/api/proposals/" + proposal.id + "/mark-sent", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({}),
    });
    assert.equal(sendWithoutConfirmation.status, 400);

    const sentResponse = await fetch(baseUrl + "/api/proposals/" + proposal.id + "/mark-sent", {
      method: "POST",
      headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "https://test.example", cookie },
      body: JSON.stringify({ confirmManualSend: true }),
    });
    if (sentResponse.status !== 200) throw new Error("Manual send registration failed: " + await sentResponse.text());
    const sent = await sentResponse.json();
    assert.equal(sent.status, "Enviada manualmente");
    assert.ok(sent.sentAt);
    assert.equal(sent.manualSendConfirmed, true);

    const updatedOpportunitiesResponse = await fetch(baseUrl + "/api/opportunities", { headers: { cookie } });
    assert.equal(updatedOpportunitiesResponse.status, 200);
    const updatedOpportunities = await updatedOpportunitiesResponse.json();
    const updatedOpportunity = updatedOpportunities.find(item => item.id === opportunities[0].id);
    assert.ok(updatedOpportunity);
    assert.equal(updatedOpportunity.status, "Proposta enviada");

    const finalRadarHistoryResponse = await fetch(baseUrl + "/api/opportunities/" + opportunities[0].id + "/history", {
      headers: { cookie },
    });
    assert.equal(finalRadarHistoryResponse.status, 200);
    const finalRadarHistory = await finalRadarHistoryResponse.json();
    assert.equal(finalRadarHistory.scores.length, 2, "each scoring execution must be preserved");
    assert.ok(finalRadarHistory.statuses.some(entry => entry.fromStatus === null && entry.toStatus === "Nova"));
    assert.ok(finalRadarHistory.statuses.some(entry => entry.fromStatus === "Nova" && entry.toStatus === "Proposta enviada"));
    assert.ok(finalRadarHistory.scores.some(entry => entry.scoringVersion === "owner-profile-v1"));

    const historyResponse = await fetch(baseUrl + "/api/imports", { headers: { cookie } });
    assert.equal(historyResponse.status, 200);
    const history = await historyResponse.json();
    assert.equal(history[0].status, "COMMITTED");
    assert.equal(history[0].importedRows, 1);
  } catch (error) {
    throw new Error((error instanceof Error ? error.message : String(error)) + "\nAPI logs:\n" + logs);
  } finally {
    if (server && server.exitCode === null) {
      server.kill("SIGTERM");
      await Promise.race([
        new Promise(resolve => server.once("exit", resolve)),
        delay(5000),
      ]);
      if (server.exitCode === null) server.kill("SIGKILL");
    }
  }
});
