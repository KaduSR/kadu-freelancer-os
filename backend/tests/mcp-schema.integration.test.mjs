import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";

const port = "3090";
const baseUrl = `http://127.0.0.1:${port}`;
const token = "ci-mcp-schema-token";

async function rpc(method, params = {}) {
  const response = await fetch(baseUrl + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const text = await response.text();
  return JSON.parse(text.match(/^data: (.*)$/m)?.[1] ?? text);
}

test("MCP publishes input schemas and rejects invalid input", { timeout: 60_000 }, async () => {
  const env = { ...process.env, PORT: port, MCP_API_TOKEN: token };
  const server = spawn(process.execPath, ["dist/index.js"], { cwd: process.cwd(), env, stdio: "ignore" });
  try {
    let healthy = false;
    for (let attempt = 0; attempt < 80 && !healthy; attempt += 1) {
      healthy = await fetch(baseUrl + "/healthz").then(response => response.ok, () => false);
      if (!healthy) await delay(250);
    }
    assert.ok(healthy, "API did not become healthy");
    const list = (await rpc("tools/list")).result.tools.find(tool => tool.name === "list_opportunities");
    assert.equal(list.inputSchema.properties.limit.maximum, 100);
    const call = limit => rpc("tools/call", { name: "list_opportunities", arguments: { limit } });
    assert.ok(!(await call(1)).result.isError);
    const invalid = await call(0);
    assert.ok(invalid.error || invalid.result.isError, "limit 0 must be rejected");
  } finally {
    if (server.exitCode === null) {
      server.kill();
      await once(server, "exit");
    }
  }
});
