import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { PrismaClient } from "@prisma/client";

const port = "3089";
const baseUrl = `http://127.0.0.1:${port}`;
const readToken = "ci-mcp-read-token";
const operatorToken = "ci-mcp-operator-token";
const readTools = ["get_opportunity", "list_opportunities", "list_opportunities_for_proposal"];

function start(extra) {
  const env = { ...process.env, PORT: port, MCP_API_TOKEN: readToken, ...extra };
  return spawn(process.execPath, ["dist/index.js"], { cwd: process.cwd(), env, stdio: "ignore" });
}

async function stop(server) {
  if (server.exitCode !== null) return;
  server.kill();
  await once(server, "exit");
}

async function waitForServer(server) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode !== null) throw new Error("API exited before becoming healthy.");
    try {
      if ((await fetch(baseUrl + "/healthz")).ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error("API did not become healthy in 20 seconds.");
}

async function rpc(token, method, params = {}) {
  const response = await fetch(baseUrl + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const text = await response.text();
  if (!response.ok) return { status: response.status };
  return { status: response.status, ...JSON.parse(text.match(/^data: (.*)$/m)?.[1] ?? text) };
}

const toolNames = async token => (await rpc(token, "tools/list")).result.tools.map(tool => tool.name).sort();

test("MCP tools are authorized per token on the server", { timeout: 60_000 }, async () => {
  const prisma = new PrismaClient();
  const title = `scope-test-${Date.now()}`;
  const notify = token => rpc(token, "tools/call", { name: "notify_workspace", arguments: { title, body: "x" } });
  const server = start({ MCP_OPERATOR_TOKEN: operatorToken, MCP_OPERATOR_TOKEN_SCOPES: "read,notify" });
  try {
    await waitForServer(server);
    // No scopes configured means read only.
    assert.deepEqual(await toolNames(readToken), readTools);
    assert.deepEqual(await toolNames(operatorToken), [...readTools, "notify_workspace"].sort());
    assert.equal((await rpc("wrong-token", "tools/list")).status, 401);
    assert.equal((await rpc("", "tools/list")).status, 401);

    // Calling a hidden tool by name is refused and writes nothing.
    const denied = await notify(readToken);
    assert.ok(denied.error || denied.result.isError, "call outside the scope must fail");
    assert.equal(await prisma.notification.count({ where: { title } }), 0);

    assert.ok(!(await notify(operatorToken)).result.isError);
    assert.equal(await prisma.notification.count({ where: { title } }), 1);
  } finally {
    await stop(server);
    await prisma.notification.deleteMany({ where: { title } });
    await prisma.$disconnect();
  }
});

async function startupError(extra) {
  const env = { ...process.env, PORT: port, MCP_API_TOKEN: readToken, ...extra };
  const server = spawn(process.execPath, ["dist/index.js"], { cwd: process.cwd(), env, stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  server.stderr.on("data", chunk => { stderr += chunk; });
  const [code] = await once(server, "close");
  assert.notEqual(code, 0);
  return stderr;
}

test("the API refuses to start with an unknown scope or a repeated token", { timeout: 30_000 }, async () => {
  assert.match(await startupError({ MCP_API_TOKEN_SCOPES: "read,everything" }), /unknown MCP scope/);
  assert.match(await startupError({ MCP_OPERATOR_TOKEN: readToken }), /must differ/);
});

test("each scope unlocks only its own tool", { timeout: 60_000 }, async () => {
  const extras = { analyze: "analyze_opportunity_fit", "proposal:draft": "create_proposal_draft", "pipeline:write": "update_pipeline_status", notify: "notify_workspace" };
  for (const [scope, tool] of Object.entries(extras)) {
    const server = start({ MCP_OPERATOR_TOKEN: operatorToken, MCP_OPERATOR_TOKEN_SCOPES: scope });
    try {
      await waitForServer(server);
      assert.deepEqual(await toolNames(operatorToken), [tool]);
    } finally {
      await stop(server);
    }
  }
});
