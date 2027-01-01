# dsh-thinking-effort

A [DSH (DeepSeek Harness)](https://github.com/deepseek-ai/deepseek-harness) plugin that adds configurable reasoning effort levels to hand-declared `llm-pi-ai` models, plus subagent defaults, a context-compaction policy and a Composer effort slider.

[![npm version](https://img.shields.io/npm/v/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![npm downloads](https://img.shields.io/npm/dm/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![GitHub license](https://img.shields.io/github/license/hytime/dsh-thinking-effort)](https://github.com/hytime/dsh-thinking-effort/blob/main/LICENSE)

[中文](./README.zh.md) · [日本語](./README.ja.md) · [한국어](./README.ko.md)

## Features

- **Default levels** — fills `off`, `high`, `max` into models your own profile declares without `reasoningEfforts`; catalog-inherited models are left alone, and lookup failures are skipped.
- **Per-model editor** — edit levels, gateway wire values, context length and input capabilities in Settings.
- **Gateway compatibility** — 18 scalar `compat` fields per provider or model, with protocol-aware availability and `Auto` inheritance.
- **OpenCode headers** — older DSH hosts without native pi-ai support can generate `x-opencode-session` per model and override `user-agent`; newer DSH supplies the session Header natively and hides its switch.
- **Context compaction** — per-model trigger and retention percentages; preserves unread tool results and follows model switches.
- **Subagent defaults** — apply a default effort and route only when DSH has not already chosen an explicit delegation or native default model.
- **Composer slider** — replaces the native model-menu Effort row when the root and Composer rows are enabled and the host provides the native options/pane slots. Model selection and other plugins' menu items stay owned by DSH.
- **Backup and profiles** — export/import configuration and keep named profiles locally.
- **Multilingual settings** — Chinese, English, Japanese and Korean dictionaries; the language picker lists every locale the host exposes.

## Install

Use the official DSH CLI; a plain `pnpm install` does not register a profile bundle.

```bash
# Install the latest version
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort

# Install a specific version
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort@0.4.8

# Upgrade
dsh plugin --profile <profile> update @hytime/dsh-thinking-effort

# Remove
dsh plugin --profile <profile> remove @hytime/dsh-thinking-effort
rm -f "${DSH_HOME:-$HOME/.dsh}/thinking-effort-loaded.json"
```

See the [installation guide](./docs/INSTALL.md) for profile discovery, migration, validation and troubleshooting.

## Quick start

1. Open DSH **Settings → Model capabilities and effort**. The same editor also appears under **Plugins → @hytime/dsh-thinking-effort → Settings**.
2. Edit a provider or model: add or change reasoning levels, map a DSH level to the gateway value (for example `high` → `ultra`), or adjust context length and input capabilities.
3. On older DSH hosts without native pi-ai OpenCode support, optionally enable **OpenCode session Header** for the exact model that needs `x-opencode-session`; newer DSH hides this switch because it handles the Header itself.
4. Use **Quick settings** for a preset, or **Backup and profiles** to export/import configuration.
5. Return to Composer, choose the model and use its reasoning control.

## Compatibility

**DSH Runtime compatibility:** supported hosts (`0.1.7-alpha.1` to `<0.4.2-0`, verified through `0.4.1-alpha.1`) use `remote.settings` with the entry-config model; the older `connection.api.settings` fallback remains optional for legacy profiles. The root Loader entry owns `Config` and the `thinking-effort` section; settings live in the active profile's `cordis.patch.yml`. Newer unmapped versions run through runtime capability detection and are not blocked by an artificial `engines.dsh` upper bound.

**Gateway Protocol compatibility:** the plugin maps 18 scalar `llm-pi-ai.compat` fields when the DSH schema, runtime and route protocol expose them. The optional `dsh-llm-openai-completions` transport can take over eligible custom OpenAI-compatible thinking providers when installed and enabled.

<details>
<summary>Gateway compatibility details</summary>

Provider defaults use the official DSH YAML shape; both provider-level and model-level compat are editable in Settings:

```yaml
providers:
  qwen-gateway:
    compat:
      supportsDeveloperRole: false
      maxTokensField: max_tokens
    models:
      - id: qwen-plus
      - id: qwen-thinking
        compat:
          maxTokensField: max_completion_tokens
```

Field-by-field, each value resolves independently in this order: model → provider → base/catalog → protocol. URL/hostname detection is not used. `Auto` unsets the current-layer value and restores provider inheritance so the next value in the chain applies. For a route/provider, non-empty `models[]` and non-empty `modelOverrides` are mutually exclusive; the official schema rejects this invalid configuration, and the plugin fails closed for malformed data.

Catalog models write only target fields to `modelOverrides.<model>.compat`; `models[]` models write one complete `providers.<route>.models` array set while preserving other entries and fields. These compat values are control plane configuration. They do not implement or replace the gateway transport; network requests remain the external transport's responsibility.

Protocol gates: `openai-completions` offers every mapped field except `supportsMaxOutputTokens`; the three responses protocols offer `supportsDeveloperRole`, `supportsStrictMode`, `supportsLongCacheRetention` and `supportsMaxOutputTokens`; `anthropic-messages` offers `supportsStrictMode` and `supportsLongCacheRetention`; `bedrock-converse-stream`, `google-generative-ai`, `google-vertex` and `mistral-conversations` offer only `supportsStrictMode`. A known protocol with no mapped field, or an unknown non-empty `api`, hides all fields; only a missing `api` keeps the legacy full-field fallback.

</details>

## Notes

- `llm-pi-ai` exposes `off`, `minimal`, `low`, `medium`, `high`, `xhigh` and `max`. Non-`off` levels need a gateway value; the value may be a prompt instruction rather than a token budget, so check the gateway's documentation.
- The slider needs both the root component row and the Composer row on: DSH loads the package's single browser bundle from the root row. It also needs `modelDirectories` and both native menu child slots.
- Host changes need a DSH restart; Settings, locale and client changes need a Web page refresh. Named profiles and the pre-import backup are local to the plugin's settings section.

## More

- [Installation guide](./docs/INSTALL.md) · [中文安装指南](./docs/INSTALL.zh.md) · [日本語インストールガイド](./docs/INSTALL.ja.md) · [한국어 설치 안내](./docs/INSTALL.ko.md)
- [Changelog](./docs/CHANGELOG.md) · [日本語](./docs/CHANGELOG.ja.md) · [한국어](./docs/CHANGELOG.ko.md)
- [Screenshots](./docs/SCREENSHOTS.md)

## License

[MIT](./LICENSE)
