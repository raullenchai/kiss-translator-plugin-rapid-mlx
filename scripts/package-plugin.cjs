const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const MAX_PACKAGE_BYTES = 2 * 1024 * 1024;
const repoRoot = join(__dirname, "..");
const manifestBytes = readFileSync(join(repoRoot, "manifest.json"));
const manifest = JSON.parse(manifestBytes.toString("utf8"));

const { id, version, apiVersion, icon, services } = manifest;
if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  throw new Error("Expected a valid plugin id");
}
if (
  typeof version !== "string" ||
  !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
) {
  throw new Error("Expected a three-part plugin version");
}
if (apiVersion !== 3) {
  throw new Error(`Expected apiVersion 3, got ${apiVersion}`);
}
if (
  !icon ||
  typeof icon !== "object" ||
  typeof icon.mimeType !== "string" ||
  typeof icon.data !== "string" ||
  !/^[A-Za-z0-9+/=\s]+$/.test(icon.data)
) {
  throw new Error("Expected inline Base64 icon object in manifest.json");
}
if (!Array.isArray(services) || services.length === 0) {
  throw new Error("Expected at least one service in manifest.json");
}
for (const service of services) {
  if (service?.implementation?.kind !== "declarative") {
    throw new Error(
      `Only declarative services are supported: ${service?.id || "unknown"}`,
    );
  }
  if (
    !service.implementation.rules ||
    typeof service.implementation.rules !== "object" ||
    service.implementation.entry !== undefined
  ) {
    throw new Error(
      `Service must inline declarative rules without external entry: ${service.id}`,
    );
  }
}

const serialized = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8");
if (serialized.length > MAX_PACKAGE_BYTES) {
  throw new Error("Package exceeds 2 MiB");
}

const outputDir = process.argv[2] || "dist";
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, `${id}-${version}.json`), serialized);
console.log(version);
