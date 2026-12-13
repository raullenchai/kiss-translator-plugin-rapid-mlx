# Rapid-MLX for KISS Translator

Local translation and AI text tasks on Apple Silicon, using Rapid-MLX's OpenAI-compatible API. Pure declarative single-file JSON plugin contract: `apiVersion: 3` (requires KISS Translator `2.2.9` or later).

## Install

In KISS Translator → **Service Plugins**, enter:

https://github.com/raullenchai/kiss-translator-plugin-rapid-mlx

Choose **Download and Install**. Alternatively, import the single-file `manifest.json` (or the release `.json` artifact) directly. Add a **Chat and translation** instance in **Service configuration**, save its settings, then assign it to your translation/chat/dictionary/subtitle scenario.

## Server

```sh
pip install rapid-mlx
rapid-mlx serve qwen3.5-4b-4bit --host 127.0.0.1 --port 8000 --cors-origins 'chrome-extension://*'
```

The quoted wildcard (Rapid-MLX 1.0.5 or later) allows Chromium extension origins. On older releases, or for a narrower permission, use `--cors-origins chrome-extension://<YOUR_EXTENSION_ID>` with the ID from `chrome://extensions`; Firefox uses `moz-extension://*` or its exact `moz-extension://<UUID>` origin.

## Settings and capabilities

- **API base URL:** `http://127.0.0.1:8000/v1`. Keep `/v1`; change the port if needed.
- **API key:** leave blank. Only fill this secret field if the server uses `--api-key`.
- **Model:** `qwen3.5-4b-4bit` by default (required). Enter any compatible server model ID; you can inspect available IDs with `curl http://127.0.0.1:8000/v1/models`.
- **Translation temperature:** 0 by default (applied to translation requests only). **Maximum output tokens:** 4096; increase for long batches.

Supports single and batch translation (complete/stream), text chat (complete/stream), AI dictionary (complete/stream), and subtitle segmentation (complete). Uses the host's built-in `openai-chat-completions` declarative protocol, prompt templates, glossary/context expansion, SSE parser, and ID validation. Thinking is disabled with `enable_thinking: false` and `chat_template_kwargs.enable_thinking: false`. Model quality and structured output reliability depend on the selected model. Audio and image capabilities are not declared.

## Troubleshooting

A browser request rejected with 403 or a CORS error usually means the server does not allow the extension origin. Restart **your server** with the exact `--cors-origins` flag above, or the actual extension origin; changing plugin settings cannot grant server CORS permission. Also check that the base URL includes `/v1`, the server is running, and your model ID exists. For a truncated or invalid batch response, reduce the batch size or raise the output token limit. LAN access requires a reachable server host and its authentication/CORS configuration.

## Develop and publish

Node.js 22: `npm test`, `npm run build` (no external npm dependencies required). The built single-file plugin is `dist/rapid-mlx-2.0.0.json`. No plugin build is needed for GitHub repository URL installation because the root `manifest.json` is already self-contained with its inline Base64 icon.

Publish this repository publicly with default branch **main**, keep `manifest.json` at its root, and add topic **kiss-translator-plugin** for discovery. Increment the manifest version for each published change; rebuild and optionally attach the single-file `.json` artifact to a GitHub release. Repository URL installation can only be verified after the repository exists publicly.

MIT licensed; the original demo copyright and permission notice are preserved in [LICENSE](LICENSE). The neutral interface icon and its provenance are retained in `assets/`.
