# Rapid-MLX for KISS Translator

Local translation and AI text tasks on Apple Silicon, using Rapid-MLX's OpenAI-compatible API. Plugin contract: `apiVersion: 1`.

## Install

In KISS Translator → **Service Plugins**, enter:

https://github.com/raullenchai/kiss-translator-plugin-rapid-mlx

Choose **Download and Install**. Alternatively, import the plugin ZIP or select the folder containing `manifest.json`. Add a **Chat and translation** instance in **Service configuration**, save its settings, then assign it to your translation/chat/dictionary/subtitle scenario.

## Server

```sh
pip install rapid-mlx
rapid-mlx serve qwen3.5-4b-4bit --host 127.0.0.1 --port 8000 --cors-origins 'chrome-extension://*'
```

The quoted wildcard allows Chromium extension origins on builds whose `rapid-mlx serve --help` advertises pattern support. For a narrower permission, or a release without wildcard support, replace it with `--cors-origins chrome-extension://<YOUR_EXTENSION_ID>` using the ID from `chrome://extensions`. Firefox needs its actual `moz-extension://<UUID>` origin. Check your installed CLI's help; the tested CLI advertises all three extension wildcard schemes.

## Settings and capabilities

- **API base URL:** `http://127.0.0.1:8000/v1`. Keep `/v1`; change the port if needed.
- **API key:** leave blank. Only fill this secret field if the server uses `--api-key`.
- **Model:** `qwen3.5-4b-4bit` by default. Enter any compatible server model ID, or clear it to use the first `/v1/models` entry on each task. API 1 has a static recommended catalog, not a dynamic model-list UI. You can inspect `curl http://127.0.0.1:8000/v1/models`.
- **Translation temperature:** 0 by default. **Maximum output tokens:** 4096; increase for long batches.

Supports single and batch translation (complete/stream), text chat (complete/stream), AI dictionary (complete/stream), and subtitle segmentation (complete). Uses the host's prompt templates, glossary/context expansion, SSE parser, and ID validation. Thinking is disabled with `enable_thinking: false` and `chat_template_kwargs.enable_thinking: false`. Model quality and structured output reliability depend on the selected model. Audio and image capabilities are not declared.

## Troubleshooting

A browser request rejected with 403 or a CORS error usually means the server does not allow the extension origin. Restart **your server** with the exact `--cors-origins` flag above, or the actual extension origin; changing plugin settings cannot grant server CORS permission. Also check that the base URL includes `/v1`, the server is running, and your model ID exists. For a truncated or invalid batch response, reduce the batch size or raise the output token limit. LAN access requires a reachable server host and its authentication/CORS configuration.

## Develop and publish

Node.js 22: `npm ci`, `npm test`, `npm run build`. The ZIP is `dist/rapid-mlx-1.0.0.zip`; its root contains the manifest, service, icon and license. No plugin build is needed for folder/repository installation.

Publish this repository publicly with default branch **main**, keep `manifest.json` at its root, and add topic **kiss-translator-plugin** for discovery. Increment the manifest version for each published change; rebuild and optionally attach the ZIP to a GitHub release. Repository URL installation can only be verified after the repository exists publicly.

MIT licensed; the original demo copyright and permission notice are preserved in [LICENSE](LICENSE). The neutral interface icon and its provenance are retained in `assets/`.
