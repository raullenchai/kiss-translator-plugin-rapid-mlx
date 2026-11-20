const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(
  path.join(__dirname, "../services/chat.js"),
  "utf8",
);
function fixture(streaming = false) {
  const sandbox = { exports: {} };
  vm.runInNewContext(source, sandbox);
  const requests = [],
    events = [];
  const config = {
    baseUrl: "http://127.0.0.1:8000/v1/",
    model: "",
    translationTemperature: 0,
  };
  const ctx = {
    options: { streaming },
    secrets: { ref: (key) => ({ key }) },
    emit: async (e) => events.push(e),
    http: {
      request: async (r) => {
        requests.push(r);
        return r.method === "GET"
          ? { body: JSON.stringify({ data: [{ id: "first-server-model" }] }) }
          : { text: "translated" };
      },
      stream: async function* (r) {
        requests.push(r);
        yield { type: "sse", data: "chunk" };
        yield { type: "sse", data: "[DONE]" };
      },
    },
    helpers: {
      openai: {
        chatCompletions: {
          buildRequest: (x) => x,
          parseResponse: (x) => x,
          createStreamParser: () => ({
            push: (data) =>
              data === "[DONE]"
                ? []
                : [{ type: "text.delta", text: "translated" }],
            finish: () => ({ text: "translated" }),
          }),
        },
      },
      translation: {
        buildMessages: (x) => x.messages,
        parseResult: (text) => ({ items: [{ id: "a", text }] }),
        createStreamParser: async () => ({
          push: (text) => [{ type: "item.delta", id: "a", text }],
          finish: () => ({ items: [{ id: "a", text: "translated" }] }),
        }),
      },
      textTasks: {
        buildMessages: (_, x) => x.messages,
        parseResult: (_, text) => ({ text }),
      },
    },
  };
  return { api: sandbox.exports, config, ctx, requests, events };
}
test("discovers first model, binds optional secret by reference, disables thinking", async () => {
  const f = fixture();
  await f.api.chat(
    { messages: [{ role: "user", content: "Hello" }] },
    f.config,
    f.ctx,
  );
  assert.equal(f.requests[0].url, "http://127.0.0.1:8000/v1/models");
  const r = f.requests[1];
  assert.equal(r.model, "first-server-model");
  assert.equal(r.auth.secret.key, "apiKey");
  assert.equal(r.enable_thinking, false);
  assert.equal(r.chat_template_kwargs.enable_thinking, false);
  assert.equal(r.max_tokens, 4096);
});
test("explicit model skips discovery and honors limits and translation temperature", async () => {
  const f = fixture();
  Object.assign(f.config, { model: "custom", maxTokens: 512 });
  const result = await f.api.translate({ messages: [] }, f.config, f.ctx);
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0].model, "custom");
  assert.equal(f.requests[0].temperature, 0);
  assert.equal(f.requests[0].max_tokens, 512);
  assert.equal(result.items[0].text, "translated");
});
test("streaming translation emits items and returns the complete result", async () => {
  const f = fixture(true);
  const result = await f.api.translate({ messages: [] }, f.config, f.ctx);
  assert.equal(f.requests[1].stream, true);
  assert.equal(f.events[0].type, "item.delta");
  assert.equal(result.items[0].text, "translated");
});
test("chat and dictionary stream; subtitles require complete mode", async () => {
  const f = fixture(true);
  await f.api.chat({ messages: [] }, f.config, f.ctx);
  await f.api.dictionary({ messages: [] }, f.config, f.ctx);
  assert.equal(f.events.length, 2);
  await assert.rejects(
    f.api.segmentSubtitle({ messages: [] }, f.config, f.ctx),
    /complete response/,
  );
});
test("empty server catalog fails before completion", async () => {
  const f = fixture();
  f.ctx.http.request = async () => ({ body: '{"data":[]}' });
  await assert.rejects(
    f.api.chat({ messages: [] }, f.config, f.ctx),
    /No models/,
  );
});
