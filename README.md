# dsh-thinking-effort

A [DSH (DeepSeek Harness)](https://github.com/deepseek-ai/deepseek-harness) plugin that adds configurable reasoning effort levels to hand-declared `llm-pi-ai` models and sets a default reasoning effort for subagents.

[![npm version](https://img.shields.io/npm/v/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![npm downloads](https://img.shields.io/npm/dm/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![GitHub license](https://img.shields.io/github/license/hytime/dsh-thinking-effort)](https://github.com/hytime/dsh-thinking-effort/blob/main/LICENSE)

- [中文 README](./README.zh.md)
- [日本語 README](./README.ja.md)
- [한국어 README](./README.ko.md)
- [Installation guide](./docs/INSTALL.md)
- [中文安装指南](./docs/INSTALL.zh.md)
- [日本語インストールガイド](./docs/INSTALL.ja.md)
- [한국어 설치 안내](./docs/INSTALL.ko.md)
- [Changelog](./docs/CHANGELOG.md)
- [日本語 changelog](./docs/CHANGELOG.ja.md)
- [한국어 changelog](./docs/CHANGELOG.ko.md)

> **Compatibility boundaries:** DSH Runtime compatibility covers the Settings transport only: modern DSH exposes `remote.settings`, while legacy DSH exposes `connection.api.settings`. The plugin detects the available runtime capability and keeps the legacy fallback optional, so the settings page does not require a Remote provider on older DSH builds.
>
> Gateway Protocol compatibility is a separate layer. When the DSH schema exposes them, the plugin supports 18 common scalar `llm-pi-ai.compat` fields, grouped into role/reasoning, format/output, streaming/tools, and storage/cache. Boolean fields offer `Auto`, supported, and unsupported; enum fields offer `Auto` and their concrete values; number fields take `Auto` or an integer. Every supported DSH release — `0.1.7-alpha.1` through `0.2.2` — exposes all 18 of them when the schema supports them. The optional `dsh-llm-openai-completions` transport can take over eligible custom OpenAI-compatible thinking providers when it is installed and enabled. `Auto` unsets the current-layer override and restores the next value in the inheritance chain.
>
> DSH `0.1.2-alpha.1` and later accept language-pack locale IDs through `LocaleRuntime`. This plugin registers `ja` and `ko` dynamically, so no DSH core fork is required. Older DSH builds that only expose built-in locale IDs support `zh` and `en` only.
>
> The published runtime entries are `lib/index.js` (Host) and `lib/client.js` (Client). After changing TypeScript or locale sources, run `pnpm run build` before running DSH or packing the plugin. Current DSH does not expose a public semver metadata contract, so runtime capability detection is authoritative. An optional version is used only when explicit metadata or test input supplies it; unknown valid versions still use the detected capabilities. The plugin supports both modern `remote.settings` and legacy `connection.api.settings`.
>
> The Host registers its `dsh-thinking-effort` Settings namespace through the host-provided Settings `installSection` when available, and falls back to the legacy `register` path otherwise. Under the `0.1.7`+ entry-config model neither path exists, and the section comes from the exported `Config` instead. It does not depend on `@deepseek-ai/dsh-settings` at runtime, so the package installs cleanly into DSH profiles configured with `autoInstallPeers: false` without introducing a second Cordis runtime.

## DSH compatibility

| DSH range | Gateway compatibility settings |
| --- | --- |
| `0.1.7-alpha.1` to `<0.4.2-0` | All 18 fields when exposed by the DSH schema. This spans the `0.1.7` settings rewrite and the `0.2.0` through `0.4.1` lines, all verified to keep the same editable field set. Releases below that floor are no longer supported; releases at or beyond the newest bound are unmapped, and the plugin keeps working and follows the capabilities the running host reports instead |

From `0.1.7-alpha.1` onward, field availability follows the runtime schema. The table shows the maximum field set for the supported range; the route protocol can further reduce it.

The `@deepseek-ai/cordis` peer accepts `^4.0.1 || ^4.0.6-alpha.1`. DSH releases through `0.2.1-rc.5` build against cordis 4.0.5, `0.2.2-alpha.2` and `0.2.2-alpha.3` against 4.0.6 prereleases, and `0.2.2-rc.1` and later against 4.1.0; the union covers all of them so the package installs against any of these hosts. This plugin imports no cordis module directly — it reaches the runtime only through the minimal `HostContext` face it declares — so the peer is an install-time range, not a runtime capability requirement. `engines.dsh` is now `>=0.1.7-alpha.1`: that is where the entry-config settings model begins and the oldest host this plugin supports. Releases below it use the namespace model that has been removed from the code and are no longer supported.

A gateway compat field can be configured only when the DSH version, runtime schema, and route's `api` protocol all support it. Unsupported fields stay hidden and are not written to Settings. Among these 18 fields, `openai-completions` supports all but `supportsMaxOutputTokens`, while `openai-responses`, `azure-openai-responses`, and `openai-codex-responses` support only `supportsDeveloperRole`, `supportsStrictMode`, `supportsLongCacheRetention`, and `supportsMaxOutputTokens`. If `api` is missing or unrecognized, the runtime schema and DSH validation remain the final authority.

DSH `0.1.7` and later derive each settings form from the Loader entry's own `Config` schema (the entry-config model); a plugin that exports none gets no form at all. This plugin exports that schema, so its section is the Loader entry id `thinking-effort`. `subagentEffort` and the subagent default route live in that section, and the `llm-pi-ai` location is not a fallback: that section's schema declares only `providers`, so the Host refuses a write to any other path and drops undeclared keys from the user layer it reports. Settings are stored in the active profile's `cordis.patch.yml`, not `~/.dsh/settings.yaml`.

## Why use it?

The `llm-pi-ai` adapter supports hand-declared third-party models, but those entries often do not declare `reasoningEfforts`. As a result, Composer does not show a reasoning effort selector, and gateway-specific values such as `ultra` cannot be mapped to DSH's standard levels.

This plugin provides the configuration layer needed to:

- Add default `off`, `high`, and `max` options to models your own profile declares without a declaration; a model that only a composition base or a schema default supplies is left unfilled and counted in the Host log;
- Configure reasoning levels per model from the DSH settings page;
- Map a DSH level such as `high` to a gateway value such as `ultra`;
- Apply a default reasoning effort to subagent requests, overriding the effort the child inherits from the parent session (including a level you picked in the Composer for the parent session);
- Pick a default model for subagents, leaving the parent session's route in force when none is chosen;
- Set a context-compaction threshold per model as a percentage of that model's window, so a long session condenses earlier than the official default rather than only near the ceiling;
- Keep existing user-defined model declarations unchanged.

The plugin is usually unnecessary when you only use built-in DSH models and their reasoning controls already work.

## Identifiers

These identifiers have different responsibilities:

| Identifier | Purpose |
| --- | --- |
| `@hytime/dsh-thinking-effort` | npm package, browser bundle path, loader ID, and host/client runtime ID |
| `thinking-effort` | Cordis composition entry ID and settings Slot ID |

## Features

| Feature | Description |
| --- | --- |
| Default levels | Adds `off`, `high`, and `max` without overwriting custom values, for the models your user layer declares; a model only a composition base or a schema default supplies is left unfilled and counted in the Host log |
| Per-model editor | Select levels and configure gateway values for both catalog/modelOverrides and `models[]` entries in Settings |
| Gateway compatibility | Configure 18 common scalar fields globally per provider or separately per model, grouped by role/reasoning, format/output, streaming/tools, and storage/cache; groups are collapsed by default |
| OpenCode session Header | Enable a dynamic `x-opencode-session` per exact model. By default a deterministic `ses_…` generator bound to the DSH session (with template / expression / script modes to survive upstream format changes), without storing a fixed Header value |
| OpenCode user-agent override | Rewrite the `user-agent` header per provider/model (custom routes included) to mimic an upstream client, with optional per-route values; off by default |
| Gateway mapping | Send `ultra` when the user selects DSH `high` |
| Backup and profiles | Export the current configuration as a JSON file for migration; save named profiles locally and switch between them; choose merge or replace before importing, with an impact preview |
| Composer effort slider | When its plugin component row is enabled and the runtime exposes `modelDirectories` with the native menu's options/pane child slots, replaces the native **Effort** row in that menu with a same-named slider entry and detail pane. The native row is hidden and removed from keyboard navigation while active, and restored when the component is off; native model selection, Agent Team, and other plugins' menu options remain owned by DSH |
| Subagent default | Apply the configured effort to subagent requests, overriding the inherited parent-session effort; with no default set the request is left untouched and the child keeps inheriting |
| Subagent default model | Pick the provider/model a subagent starts on, applied through the official `agent.model.select()` during `agent/created`; with none configured the child keeps inheriting the parent session's route |
| Compaction threshold | Set the trigger percentage and retained ratio per model; the plugin measures before each step and calls the official `compactRegion()` above its own threshold. Empty fields follow the global ratio, 60% by default. There is no on/off switch: the percentages are the configuration, and DSH's own compaction always runs at its own threshold |
| Multilingual settings | Includes Chinese, English, Japanese, and Korean dictionaries; Japanese/Korean switching uses DSH language-pack support |
| Plugin icon | Declares `icon: "./icon.svg"`, so the Plugins page shows this package's own artwork on its card, detail page, and component rows instead of the default glyph |
| Version watermark | Show the installed plugin version in the bottom-right corner |

## Install, upgrade, and remove

Use the official DSH CLI to manage the plugin profile. A plain `pnpm install` does not register a DSH profile bundle.

```bash
# Install the latest version
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort

# Install a specific version
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort@0.4.6

# Upgrade
dsh plugin --profile <profile> update @hytime/dsh-thinking-effort

# Remove
dsh plugin --profile <profile> remove @hytime/dsh-thinking-effort
rm -f "${DSH_HOME:-$HOME/.dsh}/thinking-effort-loaded.json"
```

See [INSTALL.md](./docs/INSTALL.md) for profile discovery, migration, validation, and troubleshooting.

## Quick use

1. Open DSH **Settings → Model capabilities and effort**.
2. Use the **Page language** selector at the top to choose `中文`, `English`, `日本語`, or `한국어`. DSH uses the persisted locale first, then the browser language, then English as the fallback.
3. Choose a subagent default from the **Subagent default effort** card, then click **Apply**.
4. Use **Quick settings** to apply the official DeepSeek or generic preset to all models, or expand a provider and model for detailed configuration.
5. Use the search field to filter models by name or ID. Model rows show text/image input capability badges, a context-window badge when declared, and a settings button for per-model editing.
6. Select a reasoning level and enter the exact gateway value. For example:

   | DSH level | Gateway value |
   | --- | --- |
   | `off` | Leave empty to omit the parameter |
   | `high` | `ultra` |
   | `max` | `max` |

7. In the model editor, optionally enable **OpenCode session Header** for the exact model that needs `x-opencode-session`. It is off by default, sends a deterministic `ses_…` value generated from the current DSH session, does not inherit across models or providers, and saves immediately when toggled — there is no separate save button. See the [generator section](#opencode-session-header-generator) when the upstream changes its expected format.
8. Return to Composer, choose the configured model, then use its reasoning-effort slider.

### Composer reasoning-effort slider

When the DSH Web runtime exposes `modelDirectories` and the native model menu declares its `conversation.input.model.options` and `conversation.input.model.pane` child slots, the client adds its **Effort** row and plugin-owned pane, and hides the native Effort row in that same menu so only one reasoning control is visible and reachable by keyboard. The native row is marked with `data-te-native-effort-hidden`, disabled, and hidden with scoped CSS; selecting the plugin row opens the slider pane. The plugin never registers `conversation.input.model` or `conversation.input.activity`, and it does not replace or re-declare the native selector's slots. Model selection, Agent Team, and other plugins' menu options remain owned by DSH. The pane reads the host-resolved `reasoning.efforts` array for the current exact `provider/model`, so it only shows tiers currently effective for that model. Changing a level submits the ordinary session model selection and does not mutate the plugin Settings document. The native menu owns opening, closing, dismissal, focus return, and the lock state.

The plugin's **Composer effort slider** component row is the switch. When it is on, the plugin registers its Effort row and pane and marks the native Effort row hidden; when it is off or the plugin is uninstalled, cleanup removes the marker/`disabled`/`aria-hidden` state and restores the native row. Because DSH exposes no public hook to hide its own row, the hiding is a scoped DOM/CSS adaptation to the native menu layout (model row, native Effort row, then slot options); DSH upgrades that change that layout require updating the adapter.

The model's `defaultEffort` is shown through the matching tier. If the host model has no `defaultEffort`, the range starts with a **Default** position; selecting it submits a selection without a reasoning override and the caption reads **Follow model default**. Choosing a level sets an explicit override. The slider uses the host `--dsw-*` semantic tokens and therefore follows the active light or dark theme without its own theme preference.

The slider contribution is not registered when the runtime lacks `modelDirectories` or does not declare both native menu child slots; older DSH releases without the pane slot simply have no plugin slider row. The Settings page and its legacy Settings transport behavior continue to work, and the native model selector remains available. This plugin does not modify the DSH Composer, `ui-conversation`, or `ui-model-selection` packages.

The settings page shows the installed version as a small watermark such as `v0.1.14` in the bottom-right corner.

### Gateway compatibility configuration

The provider `compat` block is the global default for every model under that provider. The Settings page groups the 18 fields into four sections that are collapsed by default. Configure provider defaults with the official DSH YAML shape:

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

Field-by-field, each value resolves independently in this order: model → provider → base/catalog → protocol. URL/hostname detection is not used as a compat source. A model value overrides only that field. `Auto` removes the current-layer value, restores provider inheritance when applicable, and lets the next value in the chain take effect. Provider defaults apply to every model on the route; a model edit changes only the current model. For a route/provider, non-empty `models[]` and non-empty `modelOverrides` are mutually exclusive; the official schema rejects this invalid configuration, and the plugin fails closed for malformed data.

The provider area in Settings edits defaults for all models. Both catalog models and custom YAML `models[]` entries expose a single-model compat editor: catalog models write only the target fields with field-level `set`/`unset` operations under `modelOverrides.<model>.compat`, while `models[]` models write one complete `providers.<route>.models` array set while preserving other entries and fields. A model edit does not change other models.

These compat values are control plane configuration. They do not implement or replace the gateway transport; an external transport remains responsible for network requests.

### OpenCode session Header generator

The model editor has a separate **OpenCode session Header** switch, stored in the plugin's own settings section, not in `llm-pi-ai.compat`. Enable it only for the exact `provider/model` that requires `x-opencode-session`; another model on the same route, including a GPT model, does not inherit it. Flipping the switch saves immediately — there is no separate save button — and reopening the model shows the persisted value.

When enabled and no `format` is configured, the Host sends a deterministic value in the canonical `ses_` shape derived from the current DSH session: `ses_` + 12 hex characters (a 48-bit millisecond timestamp minted once per session) + 14 Base62 characters (an 80-bit digest of the normalized DSH session id). The same DSH session always sends the same value: the value is stickied per session, and eviction from the bounded value cache drops only the cached value — never the first-use mint — so an evicted session keeps its value when revisited. Only a DSH restart re-mints the hex timestamp, and only in `firstUse` mode (`time: hash` needs no state at all). The 14-character suffix is stable across DSH restarts because it is derived, not stored. Different sessions — including each subagent run — derive distinct values.

The generator is configurable either from the **Session value generator** card on the settings page or by hand in the settings document: it is the `opencodeSession.format` section of the active profile's `cordis.patch.yml`, addressed by the Loader entry id `thinking-effort`. Four modes cover upstream format changes without rebuilding the plugin:

- `ses-derive` (default) — the canonical generator above. `time: firstUse` mints the hex block once per session; `time: hash` derives it from the session digest so the whole value is identical on every machine.
- `passthrough` — the previous behavior: send the raw DSH session id.
- `template` — a string with `{hex12}`, `{tail62}`, `{sessionId}`, `{rawSessionId}`, `{sha256}`, `{now}`, `{provider}`, `{model}` placeholders.
- `expression` — a safe additive expression with the same context plus `sha256`, `slice`, `lower`, `upper` helpers, e.g. `'ses_' + hex12 + tail62`.
- `script` — an absolute path to a JS file exporting `format(context)`, hot-reloaded on file change; on load or evaluation errors it falls back to `ses-derive`.

An optional `validate` regex plus `onInvalid: warn | drop | send` checks the produced value against the latest upstream expectation (`warn` is the default). An `x-opencode-session` already supplied by the adapter or caller is always preserved and never overwritten. The setting does not choose or change `openai-completions`, `openai-responses`, or `anthropic-messages`. See [INSTALL.md](./docs/INSTALL.md) for the full configuration reference.

Sub2API, CPA, and other forwarding gateways must preserve and forward `x-opencode-session` to the OpenCode upstream. A static route setting such as `llm-pi-ai.providers.<route>.headers.x-opencode-session` is not an equivalent replacement: it uses one value for every conversation and cannot provide per-conversation routing or prompt-cache affinity. Restart DSH after Host changes and refresh the Web page after Settings or Client changes.

### OpenCode user-agent override

Some upstreams also fingerprint the `user-agent` header. The `llm-pi-ai` adapter forces its attribution `user-agent` (`deepseek-harness/…`) on every provider request and strips any provider-configured value, so the header cannot be changed through DSH itself. This plugin rewrites it at the last layer before the request leaves — scoped per provider/model and off by default. The YAML below shows the namespace shape the releases before `0.1.7` read:

```yaml
dsh-thinking-effort:
  opencodeSession:
    userAgent:
      value: "opencode/1.18.31 ai-sdk/provider-utils/4.0.23 runtime/bun/1.3.14"
      providers:
        opencode-go:
          enabled: true              # whole route
        sundrawnewapi-private:
          value: "opencode/1.18.31"  # optional per-route value
          models:
            mimo-v2.5-free: true     # exact model
```

- `value` is the master switch: empty or absent disables the override everywhere.
- A route matches when its `enabled` flag is true (all models) or the exact model is toggled on; custom routes work by their provider name.
- A route's own `value` wins over the master `value`.
- Unmatched requests keep DSH's attribution `user-agent` untouched.

It composes with the session Header above (same request layer), so enabling both fully mimics an upstream client. See [INSTALL.md](./docs/INSTALL.md) for the reference; restart DSH after Host changes.

### Backup and profiles

The **Backup and profiles** card, below the language selector and the Subagent default effort card, exports the current configuration, keeps named profiles on this machine, and imports a file exported earlier.

1. **Export current config** downloads `dsh-config-<timestamp>.json`. The file holds the `llm-pi-ai` user layer and this plugin's own settings section as written, keyed by the Loader entry id `thinking-effort`. No credential value is exported — a provider keeps only the name of the environment variable holding its key (`apiKeyEnv`) — but every value stored in those layers is copied verbatim, and a plaintext token kept in provider `headers` is one of them. Keep it safe.
2. Under **Profile library**, enter a name and click **Save current config** to store the current configuration as a named profile; **Export** writes it to a file and **Delete** removes it. At most 20 profiles are kept. **Apply** switches back to a profile through the same preview an import uses, so the default **Merge** keeps providers the profile omits — an exact restore means choosing **Replace** there.
3. **Import config → Choose file…** parses the file and shows an **Import preview** with the added / overwritten / removed counts; nothing is written before you confirm.
4. Imports default to **Merge** (keep what the file omits); **Replace** must be chosen explicitly and deletes providers the file does not contain. **Confirm import** first saves the configuration that stands right now under **Pre-import backup**, then writes the changes — restoring that copy goes through this same preview.

Export and import reuse the existing Settings channel, so the card works with both modern Remote Settings and the legacy `connection.api.settings`. When the result reports a namespace that takes effect on restart, restart DSH.

When importing a snapshot, only capability configuration is migrated by default. A provider's `baseURL`, `apiKeyEnv`, and `headers`, along with `opencodeSession.format.script`, are local deployment wiring and take effect only when you explicitly select **Also import endpoints and credentials (advanced)** in the preview.

### Legacy settings migration

DSH `0.1.7` renames `settings.yaml` and imports it exactly once, and plugin releases before this one failed to load on that version, so a thinking level or a model toggle you configured earlier can survive only inside `settings.yaml.imported`. On startup the plugin scans that document, a not-yet-renamed `settings.yaml`, and the live `llm-pi-ai` user layer. When it finds values this plugin owns that your own settings section does not already declare, it asks in a dialog above the settings page: **Migrate** writes them into this plugin's settings section, **Later** postpones the question for this page load, and **Don't ask again** records that exact offer, which returns only if the legacy data later changes. No legacy values are written before you choose **Migrate**, and the migration only fills in values you have not set, so it never overwrites one. The settings that stand right now are saved into the **Backup and profiles** rollback slot (`autoBackup`, marked `sourceProfile: migration`) in the same write batch as the migrated values. To look for legacy items on demand, use **Rescan legacy data** in the **Backup and profiles** card.

### Settings page layout

The page header contains the language selector. Below it, the Subagent default effort card sets the effort applied to subagent requests, overriding the effort the child inherits from its parent session. The Quick settings controls apply a preset across models. Provider sections can be expanded or collapsed; each model row exposes input capabilities, context length, and gateway compatibility controls in its settings area. `models[]` saves use one complete array set rather than an array-index path operation. The context length field also accepts `k` (any case) as a ×1024 multiplier, so `64k` means `65536`. The page reflows for narrow screens on the same breakpoints as `dsh-web-mobile` (1023px / 767px / 480px): paired fields become a single column, labels stack above their controls, and the fixed control widths are released, so the card stays usable on a phone without horizontal scrolling.

![English Model capabilities and effort settings page](https://raw.githubusercontent.com/hytime/dsh-thinking-effort/main/docs/assets/screenshots/plugin-en-settings-expanded.png)

See the complete Chinese, English, Japanese, and Korean screenshot gallery in [`docs/SCREENSHOTS.md`](./docs/SCREENSHOTS.md).

The same editor is embedded in the plugin detail page under **Plugins → @hytime/dsh-thinking-effort → Settings** through the official `plugins.bundle.settings` slot. Both locations share the same settings bridge, data, and save behavior.


## How it works

- **Host:** Scans `llm-pi-ai` `models` and `modelOverrides` on startup and settings changes, adding defaults only where `reasoningEfforts` is missing. **Automatically fill default efforts** is enabled by default and takes effect immediately; disabling it stops automatic scans and writes without deleting existing values, and re-enabling it runs a scan immediately. It writes through the user layer only, so it covers the models your own profile declares: a model a composition base or a schema default supplies has no entry in that layer to write into, so it is left alone and the Host logs how many were skipped. It also observes the model-level OpenCode session setting and injects the generated `x-opencode-session` (default `ses-derive`, configurable per `opencodeSession.format`) only into matching `llm/stream` requests, and rewrites `user-agent` for models opted into `opencodeSession.userAgent` (otherwise forced by the `llm-pi-ai` adapter's attribution header).
- **Client:** Registers the Settings page through the DSH Settings Remote (`ctx.remote.settings`) and also contributes the same editor to the plugin detail page's Settings tab through the official `plugins.bundle.settings` list slot. When the runtime exposes `modelDirectories` and the native model menu declares both child slots, contributes one menu option and one keyed pane through `conversation.input.model.options` and `conversation.input.model.pane`, hiding and disabling the native Effort row while the plugin entry is mounted. The native model selector remains the sole owner of `conversation.input.model`; the plugin does not register it, re-declare its children, or register a composer activity. The menu owns lock state, dismissal, and focus return while the pane only edits the current model's effort. The model editor stores OpenCode session Header settings in the plugin namespace, separately from `llm-pi-ai.compat`. Chinese, English, Japanese, and Korean dictionaries are maintained separately in `src/locales/zh.json`, `src/locales/en.json`, `src/locales/ja.json`, and `src/locales/ko.json`, then generated into the client bundle before publishing.
- **Subagents:** Stores the default as `subagentEffort` in the plugin's own settings section, and the same section holds the default route. On hosts exposing `agent.model.current()` and `agent.model.select()`, the Host applies both during `agent/created`, before the child's first model step; a host that does not expose them uses the `agent/request` waterfall fallback for the effort alone. An unset default — or a custom wire value the child's model cannot map — leaves the selection untouched, so the child keeps inheriting.
- **Context compaction:** The plugin mounts no backend of its own and holds only a percentage policy. In the Web profile the official `compaction-basic` lives inside each agent preset's isolate realm, so host-side `ctx.get('compaction')` is `undefined`; the plugin reaches the instance an agent actually uses through `ctx.get('agentPresets').serviceFor(agent, 'compaction')`. An `agent/pre-step` listener measures pressure with `ctx.tokenMeter`, reads model capacity through `ctx.llm.resolveModelInfo()`, and above the policy threshold selects a tool-pairing-balanced surface range and calls the official `compactRegion()`. The default 60% sits below the official 80%, so the two nest instead of competing: the plugin condenses first, and the official automatic pass then measures a surface already under its own threshold. The pass ships disabled and only runs after **Enable context compaction** is switched on in the panel. Raising the ratio above the official one requires disabling that backend's `auto` flag, because otherwise its pass fires first and this policy never sees pressure.
- **No configured default:** The plugin does not automatically choose `off`, `high`, or `max`; it applies only the effort you configure and never invents a level.

## Limitations

- `llm-pi-ai` exposes seven standard levels: `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, and `max`.
- Non-`off` levels require a gateway value. An empty `off` value means that the parameter is omitted.
- The selected subagent level must be supported by the target model, or the gateway may return `UNSUPPORTED_REASONING_EFFORT`.
- `off` and an unset effort may both omit `reasoning`; whether this disables thinking depends on the gateway protocol.
- The value a level sends is not necessarily a token budget. Some gateways treat it as a prompt instruction, fold several levels onto the same behaviour (for example rewriting `high` to `xhigh`), treat `medium` as "say nothing", or fall back to their own default when the parameter is absent. Check the gateway's chat template or documentation before assuming that a level changes the thinking length; in such gateways an `off` value of `none` is usually what actually disables thinking.
- The Composer slider is available only when its plugin component row is on and the Web runtime provides the optional `modelDirectories` service with both native menu child slots. Turning the component row off unregisters the plugin row and pane, leaving the native Effort row; the native model selector is otherwise left unchanged.
- Host changes require a DSH restart. Settings, locale, and Client bundle changes take effect after a Web page refresh.
- The profile library and the pre-import backup live in the plugin's own settings section and are not carried by an export. To move named profiles to another machine, export each profile and import it there.

## CI and release maintenance

- Pull requests and pushes to `main` run the quality matrix on Node `22.19.0` and `24.x`.
- The workflow uses `pnpm install --frozen-lockfile`; maintainers must commit `pnpm-lock.yaml` when dependencies change.
- The ordinary CI workflow does not publish to npm. Publishing is triggered only by a `v<version>` tag through `publish.yml`.
- Before creating a release tag, update `package.json` version and `CHANGELOG.md` files, commit those changes, and create the matching `v<version>` tag. The tag must point to a commit in the `main` history.
- npm Trusted Publishing must be configured for repository `hytime/dsh-thinking-effort` and workflow `publish.yml`. The workflow publishes provenance through GitHub OIDC and does not require `NPM_TOKEN`.
- Before publishing, the workflow builds and tests the official DSH capability representative `dsh-v0.1.7-alpha.1` (`0.1.7-alpha.1`, the oldest supported host and where the entry-config model begins), using the official `dsh plugin` command and real compatibility checks, and runs the real-browser DOM probe against it.
- The workflow never changes the package version or any `CHANGELOG` file automatically; an existing npm version also blocks publishing.

## License

[MIT](./LICENSE)
