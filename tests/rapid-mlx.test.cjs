const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const repoRoot = path.join(__dirname, "..");
const manifestBytes = fs.readFileSync(path.join(repoRoot, "manifest.json"));
const manifest = JSON.parse(manifestBytes.toString("utf8"));

test("manifest uses single-file declarative API 3 format without legacy scripts", () => {
  assert.equal(manifest.id, "rapid-mlx");
  assert.equal(manifest.apiVersion, 3);
  assert.match(manifest.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  assert.ok(manifestBytes.length <= 2 * 1024 * 1024);
  assert.equal(fs.existsSync(path.join(repoRoot, "services", "chat.js")), false);
});

test("inline PNG icon is valid base64 and matches assets/logo.png", () => {
  assert.equal(typeof manifest.icon, "object");
  assert.equal(manifest.icon.mimeType, "image/png");
  assert.match(manifest.icon.data, /^[A-Za-z0-9+/=]+$/);

  const decoded = Buffer.from(manifest.icon.data, "base64");
  assert.deepEqual(
    [...decoded.subarray(0, 8)],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  );
  const logoBytes = fs.readFileSync(path.join(repoRoot, "assets", "logo.png"));
  assert.deepEqual(decoded, logoBytes);
});

test("declarative handlers disable thinking and bind translationTemperature only on translate", () => {
  assert.equal(manifest.services.length, 1);
  const [service] = manifest.services;
  assert.equal(service.id, "chat-completions");
  assert.equal(service.implementation.kind, "declarative");
  assert.equal(service.implementation.entry, undefined);

  const { rules } = service.implementation;
  assert.equal(rules.format, "protocol");

  for (const task of ["chat", "translate", "dictionary", "segmentSubtitle"]) {
    const handler = rules.handlers[task];
    assert.ok(handler, `Missing handler for ${task}`);
    assert.equal(handler.protocol, "openai-chat-completions");
    assert.equal(handler.task, task);
    assert.deepEqual(handler.request.baseUrl, { $ref: "config.baseUrl" });
    assert.deepEqual(handler.request.model, { $ref: "config.model" });
    assert.deepEqual(handler.request.auth, {
      type: "bearer",
      secret: { $secret: "apiKey" },
    });
    assert.equal(handler.request.parameters.enable_thinking, false);
    assert.deepEqual(handler.request.parameters.chat_template_kwargs, {
      enable_thinking: false,
    });
    assert.deepEqual(handler.request.parameters.max_tokens, {
      $ref: "config.maxTokens",
      omitIfEmpty: true,
    });

    if (task === "translate") {
      assert.deepEqual(handler.request.parameters.temperature, {
        $ref: "config.translationTemperature",
        omitIfEmpty: true,
      });
    } else {
      assert.equal(handler.request.parameters.temperature, undefined);
    }
  }
});

test("settings require explicit model ID while keeping apiKey optional", () => {
  const sharedByKey = new Map(manifest.sharedSettings.map((s) => [s.key, s]));
  assert.equal(sharedByKey.get("baseUrl").defaultValue, "http://127.0.0.1:8000/v1");
  assert.equal(sharedByKey.get("apiKey").isSecret, true);
  assert.equal(sharedByKey.get("apiKey").required, false);

  const [service] = manifest.services;
  const byKey = new Map(service.settings.map((s) => [s.key, s]));
  assert.equal(byKey.get("model").required, true);
  assert.equal(byKey.get("model").defaultValue, "qwen3.5-4b-4bit");
  assert.deepEqual(byKey.get("translationTemperature").visibleForCapabilities, [
    "translate",
  ]);
  assert.equal(byKey.get("maxTokens").defaultValue, 4096);
});

test("package-plugin.cjs validates and outputs a single-file JSON package", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rapid-mlx-pkg-"));
  try {
    const out = execFileSync(
      process.execPath,
      [path.join(repoRoot, "scripts", "package-plugin.cjs"), tmpDir],
      { encoding: "utf8" },
    ).trim();
    assert.equal(out, manifest.version);

    const builtPath = path.join(tmpDir, `${manifest.id}-${manifest.version}.json`);
    assert.ok(fs.existsSync(builtPath));
    const built = JSON.parse(fs.readFileSync(builtPath, "utf8"));
    assert.deepEqual(built, manifest);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
