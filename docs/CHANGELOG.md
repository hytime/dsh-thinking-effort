# 更新日志 / Changelog

- [English / 中文](./CHANGELOG.md)
- [日本語](./CHANGELOG.ja.md)
- [한국어](./CHANGELOG.ko.md)

本文件记录 `@hytime/dsh-thinking-effort` 每个已发布版本的功能、修复和使用影响。

This file records the features, fixes, and user-facing impact of every published version of `@hytime/dsh-thinking-effort`.

版本号遵循 [Semantic Versioning](https://semver.org/)。

Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### 兼容性 / Compatibility

- 兼容性验证基线上移至 `0.4.1-alpha.2`：发布矩阵的 `compatibility-latest` 宿主改为 `dsh-v0.4.1-alpha.2`，四语言 README/INSTALL 的“已验证至”同步，`tests/compat.test.ts` 与 `tests/client-registration.test.ts` 补充该版本用例。`0.4.1-alpha.2` 仍落在既有 `0.4.1` 窗口（`0.4.1-0` 至 `<0.4.2-0`）内，无需新增窗口，peer 范围 `>=4.3.1-alpha.1 <4.3.2-0` 也已覆盖其 cordis `4.3.1-alpha.3`。
- 上游核对：`0.4.1-alpha.2` 相对 `alpha.1` 有 380 个提交，vendored cordis 从 `4.3.1-alpha.1` 升到 `4.3.1-alpha.3`，重命名 `RegistryService` → `ComponentRegistry`、`ReflectService` → `ServiceRegistry`，`ctx.get()` 移除 `strict` 参数（未就绪的提供者值仅在调用方已注入该服务时返回），`fiber.inject` 改为只读 getter 并新增 `fiber.setInject()`。本插件 `ctx.get()` 全部为单参数调用、从不写入 `fiber.inject`，`ctx.on()` 的返回值仍是可调用的 `Disposable`，`std:timer` 键未变；`cordis-fiber-inject` 是唯一新增升级指南且不涉及本插件。DSH 读取面中仅 `boot/app-boot` 有改动（根卸载期的 `NOT_LIVE` 处理与 `ctx.reflect.store` 的内部访问），其余 10 个依赖包与 `alpha.1` 逐字节相同，`plugin-compatibility` 亦逐字节相同。
- Moved the compatibility verification baseline to `0.4.1-alpha.2`: the publish matrix's `compatibility-latest` host is now `dsh-v0.4.1-alpha.2`, the four-language README/INSTALL "verified through" lines match, and `tests/compat.test.ts` plus `tests/client-registration.test.ts` gained cases for that version. `0.4.1-alpha.2` still falls in the existing `0.4.1` window (`0.4.1-0` to `<0.4.2-0`), so no new window is needed, and the peer range `>=4.3.1-alpha.1 <4.3.2-0` already covers its cordis `4.3.1-alpha.3`.
- Upstream check: `0.4.1-alpha.2` has 380 commits over `alpha.1`; vendored cordis moves from `4.3.1-alpha.1` to `4.3.1-alpha.3`, renaming `RegistryService` → `ComponentRegistry` and `ReflectService` → `ServiceRegistry`, dropping the `ctx.get()` `strict` argument (a not-ready provider's value is returned only when the caller has that service injected) and turning `fiber.inject` into a read-only getter with a new `fiber.setInject()`. This plugin calls `ctx.get()` with one argument only, never writes `fiber.inject`, still gets a callable `Disposable` from `ctx.on()`, and the `std:timer` key did not move; `cordis-fiber-inject` is the only new upgrade guide and does not apply to this plugin. Among the DSH surfaces read here only `boot/app-boot` changed (root-teardown `NOT_LIVE` handling and internal `ctx.reflect.store` access); the other 10 dependency packages are byte-identical to `alpha.1`, and so is `plugin-compatibility`.

## [0.4.8] - 2027-01-01

### 兼容性与修复 / Compatibility and fixes

- 模型编辑器的 OpenCode 会话 Header 开关现在仅在运行中的 DSH/pi-ai 尚未原生支持时显示：DSH `0.2.0-rc.2` 起 pi-ai 原生发送 `x-opencode-session`，设置页会隐藏该开关；旧版或缺少 `__DSH_BOOT__.release` 版本的宿主保持显示，避免丢失该能力。
- The model editor's OpenCode session Header switch is now shown only when the running DSH/pi-ai does not already supply it natively: from DSH `0.2.0-rc.2` onward pi-ai sends `x-opencode-session` itself, so Settings hides the switch; older hosts and hosts without `__DSH_BOOT__.release` metadata keep it so the capability is not lost.

## [0.4.7] - 2027-01-01

### 兼容性与修复 / Compatibility and fixes

- `configForms` 保存现在把编辑器读到的 revision 作为首次写入的期望 revision 传给 `form.mutate`，过期模型数组会被宿主拒绝并按最新文档重建重试，不再以表单镜像的新 revision 静默覆盖并发配置修改。
- 网关 compat 映射补充 `google-generative-ai`、`google-vertex`、`mistral-conversations`，并按 DSH 0.4.1 协议门控为 Anthropic 开放 `supportsStrictMode`；未知非空协议不再回退为全部 18 字段，只有缺失 `api` 保留旧回退。版本映射注释明确本插件只映射这 18 个字段，DSH 0.4.1 的额外字段不在当前子集内。
- 压缩范围选择同步 DSH 0.4.1 语义：未读工具结果及其 assistant 调用在超出保留预算时仍留在压缩范围之后，只在已应答且工具配对平衡的端点切分；预步骤按 `modelSelection` 为模型切换计价，没有已路由请求头的首步不再用 `agent.options` 推断路由。
- 子 agent 默认值仅在 DSH 未显式选择时应用：工具委派显式 `provider`/`model`/`reasoning_effort`、原生 `subagentModelSelection.defaultModel`、路由变化或显式档位标签均优先，普通继承父会话的子 agent 仍应用插件默认值。
- 滑块复刻原生菜单对 `deepseek-account` / `deepseek-official` 隐藏 `Off` 的规则（模型默认 `Off` 时例外）；当前档位已不在可选列表时保留显示原始值的未知位置，使滑块、活动刻度和标签一致。`composer` 纳入根行依赖并更新说明：DSH 只从包根行加载浏览器 bundle，关闭根行也会卸载滑块。
- 默认档位补齐在 DSH 0.4.x 先通过 `llm.resolveModelInfo` 检查当前模型：目录已提供推理档位的条目保持继承，查询失败（包括 pi-ai 1.12 已删除模型）的条目跳过，避免整批写入被拒绝；无 `llm` 的旧宿主保持旧行为。
- 设置语言下拉改为使用宿主 locale 快照注册的全部语言（覆盖 0.4.1 的 `es`/`fr`/`de`/`ru`/`pt`）；设置页在宿主提供 `configForms.whileServed` 时跟随 `llm-pi-ai` 服务状态撤下/恢复。
- `opencode`、`compaction`、`subagent`、`migration` 子入口不再重复导出根 `Config`，避免重复设置分区；为 6 个组件子路径导出 `./<subpath>/icon`，Cordis peer 范围覆盖 4.2/4.3 预发布线，`hasSessionRemote()` 兼容不再提供 `modelCatalog` 的新版 `remote.session`。
- 迁移弹窗补齐初始焦点、Tab 焦点陷阱、Escape 等同 Later、关闭/卸载恢复焦点及打开期间背景 `inert`/`aria-hidden`。发布 CI 新增 Node 24 的 `compatibility-latest` job，用官方 `dsh plugin` 将包安装进 DSH `0.4.1-alpha.1` 并验证生成的组合树；文档同步已验证范围、协议门控和未来版本策略。
- `configForms` saves now fence the first `form.mutate` call with the revision the editor read; a stale model array is rejected and rebuilt from a fresh read instead of silently overwriting concurrent edits with the form mirror's newer revision.
- Gateway compat mapping now includes `google-generative-ai`, `google-vertex`, and `mistral-conversations`, and follows DSH 0.4.1 protocol gates by offering `supportsStrictMode` to Anthropic. Unknown non-empty protocols no longer fall back to all 18 fields; only a missing `api` keeps the legacy fallback. Version-map comments now state that this plugin maps only its 18-field subset and that newer DSH fields are outside it.
- Compaction range selection follows DSH 0.4.1: unread tool results and their assistant call stay behind the range even above the retention budget, cuts occur at answered and tool-pairing-balanced endpoints, pre-step pricing uses the payload `modelSelection`, and a first step without a routed request header no longer guesses from `agent.options`.
- Subagent defaults now apply only when DSH has not already chosen: explicit tool-subagent `provider`/`model`/`reasoning_effort`, native `subagentModelSelection.defaultModel`, route changes, and explicit effort markers all win. Ordinary children that merely inherit the parent still receive the plugin defaults.
- The slider mirrors the native menu's `Off` withholding for `deepseek-account` / `deepseek-official` (unless `Off` is the model default) and keeps a raw-value unknown position when the current effort is no longer offered, keeping the knob, active tick, and label aligned. `composer` is now dependent on the root row: DSH loads the package's single browser bundle from the bare root row, so switching the root row off withdraws the slider too.
- Default-level fill asks `llm.resolveModelInfo` first on DSH 0.4.x: catalog models that already resolve reasoning keep their catalog inheritance, and failed lookups (including models removed by pi-ai 1.12) are skipped so one stale entry cannot reject the whole mutate. Hosts without `llm` keep the previous behavior.
- The settings language selector now lists every locale registered by the host snapshot (covering `es`/`fr`/`de`/`ru`/`pt` in 0.4.1), and the settings surfaces follow `llm-pi-ai` through `configForms.whileServed` when the host exposes it.
- The `opencode`, `compaction`, `subagent`, and `migration` entries no longer re-export the root `Config`, removing duplicate settings sections. All six component subpaths export `./<subpath>/icon`; the Cordis peer range covers the 4.2/4.3 prerelease lines; and `hasSessionRemote()` recognizes current `remote.session` services without the retired `modelCatalog` method.
- The legacy migration modal now manages initial focus, traps Tab, treats Escape as Later, restores focus on close/unmount, and marks background siblings `inert`/`aria-hidden` while open. Release CI adds a Node 24 `compatibility-latest` job that installs the package into DSH `0.4.1-alpha.1` through the official `dsh plugin` command and verifies the composed entries; docs now state the verified range, protocol gates, and future-version policy.

## [0.4.6] - 2026-12-31

### 变更 / Changed

- Composer 思考滑块启用时，用限定作用域的 DOM/CSS 标记隐藏并禁用原生「推理等级」行，只保留插件的同名滑块入口，原生菜单方向键也会跳过被隐藏的行；关闭组件或卸载插件时恢复原生行。对未声明固定默认档位的模型，滑块范围增加的「默认」位置可清除覆盖并恢复跟随模型默认。
- 设置页的「模型能力与档位」编辑器现在也通过官方 `plugins.bundle.settings` 槽显示在插件详情页的设置标签中，两处共享同一设置桥接、数据和保存行为。
- When the Composer effort slider is active, it marks the native Effort row as hidden and disabled through scoped DOM/CSS and scoped cleanup, leaving only the plugin's same-named slider entry and removing the hidden row from the native keyboard sequence; turning the component off or uninstalling restores the native row. Models without a fixed default effort gain a leading **Default** range position that clears the override and follows the model default again.
- The settings-page model editor now also appears in the plugin detail page's Settings tab through the official `plugins.bundle.settings` slot; both surfaces share the same settings bridge, data, and save behavior.

## [0.4.5] - 2026-12-31

### 修复 / Fixed

- 修复 #84：Composer 思考滑块不再接管或重声明 `conversation.input.model`，改为只通过原生模型菜单的 `conversation.input.model.options` / `conversation.input.model.pane` 子槽增加滑块入口与面板。原生模型选择器、Agent Team 及其他插件的模型菜单选项恢复显示；插件的额外入口与面板沿用原生「推理等级」名称，并由现有 Composer 组件开关控制，关闭后只保留原生行。滑块可连续拖动或使用方向键调档，焦点在原生菜单内保持并在关闭后按原生规则返回。
- Fix #84: the Composer effort slider no longer takes over or re-declares `conversation.input.model`. It only adds a slider entry and pane through the native model menu's `conversation.input.model.options` and `conversation.input.model.pane` child slots. The native model selector, Agent Team, and other plugins' model-menu options are shown again; the plugin's extra row and pane use the native Effort label and are controlled by the existing Composer component switch, which leaves only the native row when off. The slider supports continuous drag and arrow-key changes, keeps focus inside the native menu, and follows the native focus-return rules when closed.

## [0.4.4] - 2026-12-30

### 依赖与构建 / Dependencies and build

- 升级 pnpm 依赖覆盖版本以通过 CI 的 `pnpm audit --audit-level=high` 门禁：`vite` 由 `7.3.7` 升至 `7.3.8`（修复 GHSA-p4f5-76q4-ffq7，critical：开发服务器可被远程代码执行），新增 `parse5` 覆盖 `8.1.1`（修复 GHSA-wp8c-jm64-5g84，high：解析异常低代理对导致拒绝服务）。两者都只存在于开发依赖树（`vitest` → `vite`，`jsdom` → `parse5`），不影响发布包的运行时依赖；`pnpm audit --audit-level=high` 现报告 0 个漏洞。
- 上一版 `dev` 上的 CI 因该 audit 门禁失败（其余检查均通过）；本版同步补齐，使 `main` 上的发布工作流（含同一 audit 步骤）可以通过。
- Raised the pnpm dependency overrides so CI's `pnpm audit --audit-level=high` gate passes: `vite` moves from `7.3.7` to `7.3.8` (fixes GHSA-p4f5-76q4-ffq7, critical: remote code execution through the dev server) and a new `parse5` override pins `8.1.1` (fixes GHSA-wp8c-jm64-5g84, high: denial of service through malformed low surrogate pairs). Both live only in the development dependency tree (`vitest` → `vite`, `jsdom` → `parse5`) and do not affect the published package's runtime dependencies; `pnpm audit --audit-level=high` now reports 0 vulnerabilities.
- CI on `dev` had been failing on that audit gate while every other check passed; this release carries the fix so the publish workflow on `main` (which runs the same audit step) can pass.


### 兼容性 / Compatibility

- 版本映射新增 `0.4.1` 窗口（`0.4.1-0` 至 `<0.4.2-0`），覆盖 `0.4.1-alpha.1`。这是 minor 版本，vendored cordis 从 `4.3.0` 升到 `4.3.1-alpha.1`，重命名了 fiber 身份与存活判定（`fiber.uid` → `fiber.id`，`state === ACTIVE` → `isReady`，新增 `isDisposed`），并新增 `ctx.use()` 承接原 `ctx.plugin()` 的职责；旧名仍以弃用别名保留。本插件调用的 `ctx.get`、`ctx.inject`、`ctx.effect`、`ctx.on`、`ctx.timeout` 形状与语义未变，`std:timer` 键也未再迁移。DSH 侧读取面未变或仅是 cordis 内部改名：`plugin-compatibility`（安装门禁）与 `0.4.0-rc.2` 逐字节相同；`settings` 的 8 行改动是 `fiber.state → !fiber.isReady` 与 `fiber.uid → fiber.id`（本插件不读这些字段）；`llm-pi-ai` 的 `catalog.ts` / `index.ts` 未变（`compatProfile` 与全部 `COMPAT_GATE` 不变，18 个字段不变）；`client/ui-slots`、`client/store` 逐字节相同；`api/settings-controller`、`api/remotes`、`client/connection`、`client/locale`、`client/ui-model-selection`、`boot/app-boot` 的改动为 `fiber.uid`/`ctx.plugin` → 对应的新名字。`0.4.1-alpha.1` 新增的 17 份升级指南均未触及本插件使用的接口。

- **修复：cordis 4.3.0 把内置 timer 服务移入 `std` 命名空间（键由 `timer` 改为 `std:timer`）。** 官方 0.4.0-alpha.2 升级指南 `cordis-std-timer` 明确：注入 `timer` 的插件不再激活（`root.get('timer')` 为 `undefined`）。本插件 `src/index.ts`、`src/entries/migration.ts`、`src/entries/compaction.ts` 原先静态声明 `inject: [..., 'timer']`，在 DSH 0.4.0-alpha.2 及之后（4.2.2-alpha.4 / 4.3.0）会被 cordis 永久挂起而完全不激活。现改为 `withTimerService(ctx, scope => ...)`：入口静态 `inject` 只保留 `settings`（及 `llm`），在 `apply` 内对 `std:timer` 与 `timer` 各发起一次动态 `ctx.inject`，**先到先得**（第一个回调置 `started` 旗标，另一个成为 no-op）。Cordis 在服务晚到时也会唤醒对应的动态 `ctx.inject`，因此不依赖加载顺序；宿主两者皆无时行为不变。`settings`、`llm` 服务键未变，`plugin-compatibility` 与 `0.4.0-alpha.1` 逐字节相同。

- 版本映射新增 `0.4.0` 窗口（`0.4.0-0` 至 `<0.4.1-0`），覆盖 `0.4.0-alpha.1`。这是 minor 版本，vendored cordis 从 `4.2.1` 升到 `4.2.2-alpha.3`：Cordis 关联服务键名由 `.` 改为 `:`（`remote.session` → `remote:session`、`connection.authentication` → `connection:authentication`、`uiSession.sessionStatus` → `uiSession:sessionStatus`），并保留临时兼容层（patch P19），对 `inject`、`ctx.get()`、`ctx.set()`、`ctx.provide()`、`ctx.isolate()`、`ctx.intercept()` 等所有服务键表面静默把 `.` 规范化为 `:`，因此本插件用点号写法的读取继续生效。**但 `internal/service` 事件携带的 `serviceName` 会被 `ReflectService.notify` 规范化为冒号形式**，本插件两处点号比较（`settings-ui` 挂载设置槽、`composer` 注册 seat 时监听晚到的服务）已改为同时接受两种写法（`remote.settings` / `remote:settings`、`remote.session` / `remote:session`）。其余读取面未变或仅新增：`plugin-compatibility`（安装门禁）与 `0.3.0-rc.4` 逐字节相同；`settings`、`client/store`、`client/ui-slots` 逐字节相同；`api/settings-controller` 仅在模型目录上新增可选 `auxiliarySlots`/`auxiliaryAutomatic`；`client/ui-settings` 的槽契约仅改注释；`llm-pi-ai` 的 `index.ts` 仅改注释，`COMPLETIONS` 门控仍提供同样 18 个字段（只新增本插件不映射的 `thinkingConfig`、`requiresToolCallId`）；`boot/app-boot` 把 `credentials` 加入必需服务并新增 telemetry 辅助，本插件不读取。
- Added a `0.4.0` window (`0.4.0-0` to `<0.4.1-0`) covering `0.4.0-alpha.1`. That line is a minor bump whose vendored cordis moves `4.2.1` → `4.2.2-alpha.3`: cordis renames associated service keys from `.` to `:` (`remote.session` → `remote:session`, `connection.authentication` → `connection:authentication`, `uiSession.sessionStatus` → `uiSession:sessionStatus`) and keeps a temporary compatibility layer (patch P19) that silently normalizes `.` to `:` on every service-key surface this plugin uses — `inject`, `ctx.get()`, `ctx.set()`, `ctx.provide()`, `ctx.isolate()`, `ctx.intercept()` — so dot-form reads keep resolving. **What it does not normalize is the `serviceName` carried by the `internal/service` event**: `ReflectService.notify` maps names through `normalizeServiceName` before emitting, so the two dotted comparisons in this plugin (`settings-ui` mounting the settings slot, and `composer` registering the seat on late service arrival) now accept both spellings (`remote.settings` / `remote:settings`, `remote.session` / `remote:session`). Everything else read is unchanged or additive: `plugin-compatibility` (the install gate) and `settings`, `client/store`, `client/ui-slots` are byte-identical to `0.3.0-rc.4`; `api/settings-controller` adds optional `auxiliarySlots`/`auxiliaryAutomatic` to the model catalog; `client/ui-settings`'s slot contract changes comments only; `llm-pi-ai`'s `index.ts` changes comments only and the `COMPLETIONS` gate keeps offering the same 18 fields (adding only `thinkingConfig`, `requiresToolCallId`, which this plugin does not map); `boot/app-boot` adds `credentials` as a required service and a telemetry helper, neither read by this plugin.

## [0.4.3] - 2026-12-12

### 兼容性 / Compatibility

- 版本映射新增 `0.3.0` 窗口（`0.3.0-0` 至 `<0.3.1-0`），覆盖 `0.3.0-alpha.1`。这是 minor 版本，但本插件读取的接口面没有移动：`plugin-compatibility`（`engines.dsh` 安装门禁）与 `0.2.3-alpha.4` 逐字节相同；vendored cordis 从 `4.2.0-alpha.3` 升到 `4.2.0-alpha.4` 但**源码零变更**（仅清单版本号）；`settings` 只改了一处 JSDoc 注释；`llm-pi-ai` 的 `index.ts` 未变，因此 `compatProfile` 与全部 `COMPAT_GATE` 仍提供本插件映射的 18 个字段；`client/store`、`client/ui-slots`、`client/ui-settings`、`boot/app-boot`、`api/settings-controller` 均逐字节相同。一处值得说明的 pi-ai catalog 变更：`supportsMidConvoSystemMessages` 与 `supportsMidConvoToolChanges` 的默认策略由 `withhold` 改为 `offer`；这两个字段不在本插件的可编辑集合内，18 个字段不受影响，但未来若要暴露它们需显式加入。
- Added a `0.3.0` window (`0.3.0-0` to `<0.3.1-0`) to the version map, covering `0.3.0-alpha.1`. This is a minor bump, but the surfaces this plugin reads did not move: `plugin-compatibility` (the `engines.dsh` install gate) is byte-identical to `0.2.3-alpha.4`; vendored cordis bumps `4.2.0-alpha.3` → `4.2.0-alpha.4` with **no source change** (manifest version only); `settings` changes one JSDoc comment; `llm-pi-ai`'s `index.ts` is unchanged, so `compatProfile` and every `COMPAT_GATE` keep offering the 18 fields this plugin maps; `client/store`, `client/ui-slots`, `client/ui-settings`, `boot/app-boot` and `api/settings-controller` are byte-identical. One pi-ai catalog change is worth naming: `supportsMidConvoSystemMessages` and `supportsMidConvoToolChanges` flip their default from `withhold` to `offer`. Neither is in this plugin's editable set, so the 18 fields are unaffected — but exposing them later requires adding them explicitly.
- 已在运行中的 `0.3.0-rc.1` 宿主上实测，不只依据 alpha：设置面板正常渲染，供应商下 12 个模型可展开，模型卡片内的 7 档思考档位与按模型压缩阈值均可编辑并显示「已保存」，控制台没有本插件的报错。该版本线唯一的破坏项是 `@deepseek-ai/dsh-client-ui-rewind` 移除，与本插件无关。一处需要记录的差异：`0.3.0` 的客户端服务目录只剩 `layout`、`locale`、`sessions`、`slots`、`theme`、`timer`、`uiWorkspace`、`workspaces`，本插件可选探测的 `ctx.configForms` 已不再提供——这是设计内的降级，`formFor` 不挂载后每次保存都走 `remote.settings`，即 0.1.7 之前的老宿主路径，功能不减。

- Verified on a live `0.3.0-rc.1` Host rather than only against the alpha: the settings panel renders, the 12 models under the provider expand, the seven effort levels and the per-model compaction ratios inside a model card are editable and report "saved", and the console carries no error from this plugin. The only break on that line is the removal of `@deepseek-ai/dsh-client-ui-rewind`, which this plugin does not touch. One difference worth recording: the `0.3.0` Client Service catalogue is down to `layout`, `locale`, `sessions`, `slots`, `theme`, `timer`, `uiWorkspace` and `workspaces`, so the optional `ctx.configForms` this plugin probes is no longer provided — a designed degradation, where an absent face leaves `formFor` off and every save goes through `remote.settings`, the path a pre-0.1.7 host already used, with no loss of function.


- 版本映射新增 `0.2.3` 窗口（`0.2.3-0` 至 `<0.2.4-0`），覆盖 `0.2.3-alpha.1` / `0.2.3-alpha.2`。该版本线将 vendored cordis 从 `4.1.0` 升到 `4.2.0-alpha.1`：`ctx.root` 改为符号键 `ctx[Context.root]`、`Fiber` 不再自行播种 `Context.intercept`、`EventsService` 的错误消息增加事件名标注。本插件不使用上述任何一项——它只从被 apply 的 context 上取 `settings`、`fiber`、`get`、`inject`、`timeout`、`on`、`effect`，且只声明字符串数组形式的 `inject`。DSH 侧本插件读取的接口未变或仅做可选扩展：`plugin-compatibility` 与 `0.2.2-rc.5` 逐字节相同（安装门禁不变），`settings` 仅改内部一行（legacy 文档导入的 `ctx.root` 取法），`client/ui-slots` 新增可选 `module` 字段，`client/ui-settings` 新增可选 owner props 类型，`client/store` 重命名一个 catch 绑定。pi-ai 的 `compatProfile` 与全部 `COMPAT_GATE` 未变，18 个可编辑字段保持不变。
- Added a `0.2.3` window (`0.2.3-0` to `<0.2.4-0`) to the version map, covering `0.2.3-alpha.1` and `0.2.3-alpha.2`. That line vendors cordis `4.2.0-alpha.1` (from `4.1.0`): `ctx.root` became the symbol-keyed `ctx[Context.root]`, `Fiber` no longer seeds `Context.intercept` itself, and `EventsService` labels its error messages with the event name. This plugin uses none of them — it reads `settings`, `fiber`, `get`, `inject`, `timeout`, `on` and `effect` off the context it is applied with, and declares `inject` as a plain string array. On the DSH side every consumed surface is unchanged or additively extended: `plugin-compatibility` is byte-identical to `0.2.2-rc.5` (the install gate is unchanged), `settings` changes one internal line (how the legacy-document import reaches the root context), `client/ui-slots` adds an optional `module` field, `client/ui-settings` adds optional owner-prop types, and `client/store` renames one catch binding. pi-ai's `compatProfile` and every `COMPAT_GATE` are unchanged, so the 18 editable fields stay the same.

## [0.4.2] - 2026-11-11

### 新增 / Added

- 插件页的七个组件行现在各有本地化标题与说明，四种语言（中、英、日、韩）齐全。此前七行都回退到同一个包描述，无法从名称判断哪个开关控制什么；现在每条说明都写清了关闭后会发生什么，例如子 agent 行会说明子 agent 回到继承父会话、设置卡片一并消失。
- Added localized titles and descriptions to the seven component rows on the Plugins page, in all four languages the package ships (Chinese, English, Japanese, Korean). Previously every row fell back to the same bundle description, so there was no way to tell from the name what a switch controlled; each description now says what switching that row off stops — the subagent row, for instance, explains that subagents go back to inheriting the parent session and that its settings card disappears with it.

### 修复 / Fixed

- 设置面板现在受它自己那一行的开关控制。此前 `thinking-effort-settings` 关闭后，设置页仍会注册并出现「模型能力与档位」入口，点开是一个空页面。槽位一旦注册就无法撤销，因此在挂载时读取开关并直接跳过整个面板。同一改动也让组件开关真正生效：读取依赖随连接到达（本机实测约 160 毫秒），而旧的兜底在第一个微任务就返回了「未知」，`unknown` 被当作开启，所以无论配置如何面板都会挂载。
- The settings panel now honours its own component row. With `thinking-effort-settings` switched off, the section still registered and its "Model capabilities and effort" entry appeared, opening an empty page. A slot cannot be unregistered, so the switch is read at mount and the whole panel is skipped. The same fix made component switches work at all: the inventory dependency arrives with the connection (measured at ~160 ms locally) while the old fallback fired on the first microtask and reported "unknown", which renders as on — so the panel mounted regardless of the profile.
- 进入设置页时会重新读取组件开关，因此在插件页关闭某个组件后，它的卡片在下一次进入设置页时不再渲染。浏览器端只有这一处可以自行读取：行开关不会推送任何事件，而试图用写配置自行制造信号曾让插件页死锁，并把正在切换的行从配置里丢掉。
- Entering the settings page now re-reads the component switches, so a component switched off in the plugin page stops rendering its card on the next visit. That visit is the only moment the client can read for itself: a row toggle pushes no event, and an attempt to manufacture a signal by writing settings deadlocked the plugin page and dropped the row being toggled from the profile.
- 备份卡里的「重新扫描旧数据」按钮现在受迁移组件的开关控制：该组件关闭时宿主不再安装监听器，按钮原本会让用户触发一次没有东西会执行的扫描。
- The configuration backup card's legacy rescan button now follows the migration component's switch: with that component off the host installs no watcher, so the button offered a scan nothing would run.

## [0.4.1] - 2026-11-09

### 新增 / Added

- 新增插件图标：`package.json` 声明 `icon: "./icon.svg"`，插件页的插件卡片、详情页与组件行都显示这个图标，不再回退到默认图形。图标是 36×36 的自包含 SVG（渐变轨道加圆环滑块，对应插件的思考强度档位），几何只用 `rect` 与 `circle`，没有脚本、外链、字体或动画，因此在 `<img>` 里渲染即可，深浅两种主题都可见。
- Added a plugin icon: `package.json` declares `icon: "./icon.svg"`, and the Plugins page shows it on the bundle card, its detail page, and its component rows instead of falling back to the default artwork. The image is a self-contained 36×36 SVG (a gradient track with a ring thumb, matching the plugin's thinking-effort levels) built from `rect` and `circle` geometry alone, with no scripts, external references, fonts, or animation, so it renders inside an `<img>` and reads in both themes.
- 文档新增实测截图：在 DSH `0.2.2-rc.1` 的 Web 实例上，用声明了 `sub2api` 供应商（15 个模型）的真实 `llm-pi-ai` 路由截取插件页图标与「模型能力与档位」页面，见 `docs/SCREENSHOTS.md`。
- Documentation gained screenshots taken from a live DSH `0.2.2-rc.1` Web instance whose `llm-pi-ai` route declares a `sub2api` provider with 15 models: the plugin icon on the Plugins page and the Model capabilities and effort page, collected in `docs/SCREENSHOTS.md`.

### 修复 / Fixed

- 上下文压缩去掉「启用」开关：百分比本身就是配置，留空跟随全局比例（默认 60%）。原先的开关文案会被读成「关掉就关闭上下文压缩」，但 DSH 官方的自动压缩不受本插件影响，仍按它自己的阈值运行——本插件只提供「更早压缩」这一层，不提供「完全不压缩」。已写入 `compaction.enabled` 的旧文档照常加载，该字段被忽略。
- Removed the Context compaction on/off switch: the percentages ARE the configuration, and empty fields follow the global ratio (60% by default). The old switch read as "turn context compaction off", but DSH's own automatic compaction is unaffected by this plugin and keeps running at its own threshold — this plugin only offers an EARLIER pass, never "no compaction". Documents that already stored `compaction.enabled` still load; the field is ignored.
- 压缩阈值与保留比例、子 agent 默认模型改为输入即保存，去掉了各自的保存按钮。两个百分比在输入停顿后作为一次写入提交，非法组合（保留比例不小于阈值、无法解析的数字）保留输入内容并就地说明原因，不会写入后再回滚；子 agent 供应商与模型在配对完整后一次写入，选择「继承父会话」则以 unset 清空。
- The compaction ratios and the subagent default model now save as you type, and their Save buttons are gone. The two percentages commit as one write once typing pauses; an invalid pair (retain not below the threshold, an unparseable number) keeps its text and explains itself in place rather than being written and rolled back. The subagent provider/model pair commits once complete, and choosing **Inherit parent session** clears it with an unset.
- 组件开关现在真正控制设置页：此前七个组件共用一个客户端 bundle，关闭某个组件后它的设置卡片仍会渲染，改动也不会生效。现在客户端按宿主报告的启用状态逐项渲染，并订阅宿主的 `plugin-manager/changed` 事件，因此在插件页切换开关后无需刷新页面即可看到卡片出现或消失。依赖关系一并生效：根组件关闭会带走全部依赖它的组件，设置面板关闭会带走它承载的 OpenCode、压缩、子 agent 与迁移配置；Composer 滑块不依赖本插件的宿主侧，因此保持独立。
- Component switches now actually control the settings page: the seven components share one client bundle, so a disabled component used to keep rendering its card while its settings did nothing. The client now renders each surface from the enablement the Host reports and subscribes to `plugin-manager/changed`, so toggling a row in the plugin page adds or removes its card without a page refresh. Dependencies apply too: turning off the root component takes every component that depends on it, and turning off the settings panel takes the OpenCode, compaction, subagent and migration configuration it hosts; the Composer seat stays independent because it does not depend on this plugin's host half.
- 发布包不再夹带上一次构建的残留文件：构建前会清空 `lib/`，因此旧的共享 chunk 不会被 `files` 的 glob 打进 tarball。CI 的语法检查改为覆盖 `package.json` 的 `exports` 声明的全部入口，而不是只查两个旧路径。
- The published package no longer carries leftovers from a previous build: `lib/` is cleared before compiling, so a stale shared chunk cannot be swept into the tarball by the `files` glob. The CI syntax check now covers every entry the manifest's `exports` declares instead of the two legacy paths only.

### 变更 / Changed

- 最低支持的 DSH 版本从 `0.1.0-rc.7` 提高到 `0.1.7-alpha.1`，`engines.dsh` 与 `@deepseek-ai/dsh` peer 范围同步收紧。`0.1.7` 是 entry-config 设置模型的起点，也是本插件现在支持的最旧宿主。
- Raised the minimum supported DSH version from `0.1.0-rc.7` to `0.1.7-alpha.1`, tightening both `engines.dsh` and the `@deepseek-ai/dsh` peer range. `0.1.7` is where the entry-config settings model begins and is now the oldest host this plugin supports.
- 移除了只服务于旧版本的兼容层：版本映射表中 rc.7 / rc.8 / 0.1.2 / 0.1.3 / 0.1.6 五段能力窗口合并为一段，`namespace` 设置模型（`register` / `installSection` / `get` / `settings/updated` 事件）从代码中删除，`readSettingsSection` 只从 `describe()` 投影。发布 workflow 的兼容矩阵也由五个官方代表缩减为一个（`0.1.7-alpha.1`）。
- Removed the compatibility layer that only served the older releases: the version map's five capability windows (rc.7, rc.8, 0.1.2, 0.1.3, 0.1.6) collapsed into one, the `namespace` settings model (`register` / `installSection` / `get` and the `settings/updated` event) is gone from the code, and `readSettingsSection` projects from `describe()` alone. The release workflow's compatibility matrix shrank from five official representatives to one (`0.1.7-alpha.1`).

## [0.4.0] - 2026-11-07

### 新增 / Added

- 设置页新增「自动补齐默认档位」开关，默认开启；关闭后停止启动和设置变更时的自动扫描与写入，不删除已有档位，重新开启会立即扫描一次。
- Added an **Automatically fill default efforts** switch to the settings page, enabled by default. Disabling it stops automatic scans and writes on startup and settings changes without deleting existing values; re-enabling runs a scan immediately.
- 新增按模型的上下文压缩阈值：在设置页为每个模型设置「压缩阈值」与「保留最近上下文」两个百分比，插件在每步开始前用 `ctx.tokenMeter` 测量压力、用 `ctx.llm.resolveModelInfo()` 取模型容量，超过阈值时自行选一段工具调用配对的表面范围并调用官方 `compactRegion()`。未配置的模型跟随全局比例（默认 60%）。插件不挂载自己的压缩后端，也不写 `compaction-basic` 的 `modelPolicies`：Web profile 里该后端位于每个 agent preset 的隔离域内，宿主侧只能通过 `ctx.get('agentPresets').serviceFor(agent, 'compaction')` 取到实际实例。默认 60% 低于官方 80%，两者嵌套而非竞争——插件先压缩，官方自动策略随后测到的表面已低于其自身阈值。
- Added a per-model context-compaction threshold: the settings page now exposes a trigger percentage and a retained-context percentage for each model. Before every step the plugin measures pressure with `ctx.tokenMeter` and model capacity with `ctx.llm.resolveModelInfo()`, then above its threshold selects a tool-pairing-balanced surface range and calls the official `compactRegion()`. Models without an override follow the global ratio, 60% by default. The plugin mounts no backend of its own and does not write `compaction-basic`'s `modelPolicies`: in the Web profile that backend lives inside each agent preset's isolate realm, so the host plane can only reach the live instance through `ctx.get('agentPresets').serviceFor(agent, 'compaction')`. The default 60% sits below the official 80%, so the two nest instead of competing — the plugin condenses first, and the official automatic pass then measures a surface already under its own threshold.
- 新增子 agent 默认模型：在「子 agent」卡片里选择 provider/model，插件在 `agent/created` 阶段通过官方 `agent.model.select()` 应用，且不带 `reasoningEffort`，让所选模型使用自己的默认思考强度；随后既有的 `subagentEffort` 逻辑基于新路由重新解析自定义档位映射。未选择时继续继承父会话路由。`agent/request` 阶段不改 provider/model（官方契约禁止），只按 agent 去重地报告一次「配置的路由未生效」。
- Added a subagent default model: choose a provider/model in the Subagent card and the plugin applies it through the official `agent.model.select()` during `agent/created`, without a `reasoningEffort` so the chosen model uses its own default effort; the existing `subagentEffort` pass then re-resolves a custom wire mapping against the new route. With no selection the child keeps inheriting the parent session's route. The `agent/request` phase never changes provider/model (the official contract forbids it) and only reports a once-per-agent warning when the configured route did not take effect.

### 说明 / Notes

- 这两个功能都不引入对 `@deepseek-ai/dsh-*` 包的静态依赖：插件 workspace 里这些包无法解析，type-only import 同样会让 `pnpm run build` 失败。压缩服务、token meter、LLM 容量查询与工具配对平衡检查全部通过 `ctx.get()` 鸭子类型读取，或在本仓库内重新实现。
- Neither feature adds a static dependency on any `@deepseek-ai/dsh-*` package: those packages do not resolve inside this plugin's workspace, and a type-only import would break `pnpm run build` just the same. The compaction service, token meter, LLM capacity lookup, and tool-pairing balance check are all reached through `ctx.get()` duck typing or reimplemented in this repository.

## [0.3.12] - 2026-10-31

### 兼容性 / Compatibility

- 版本映射最新窗口的上界由 `0.2.2-0` 扩展到 `0.2.3-0`。`0.2.1-rc.5` 相对 `0.2.1-rc.4` 的插件依赖 API 面没有变化；唯一相关 UI 改动是 Chat 推理正文 Slot 新增 `rawText`，本插件不消费该 Slot。`0.2.2-alpha.2` 的设置控制器、`configForms` 与 `plugin-compatibility` 面保持兼容；模型目录仍提供本插件使用的 `directoryFor`、store、`load`、`select` 及 `{ lastUsed, next }` 投影视图，新增 badge/`resolveText` 仅影响官方选择器 UI。pi-ai 新增的 `supportsMidConvoEffort: 'withhold'` 不提供可配置字段，各 gate 的 offer 集合仍为 19/4/7/1/0，插件 18 个字段仍可编辑。该版本还新增 ja/es/fr/de/ru/pt 语言；本插件会跳过已注册的 ja，并继续为自身命名空间注册词典。
- The newest version-map window now ends at `0.2.3-0`. The plugin-facing API surfaces checked in `0.2.1-rc.5` are unchanged from `0.2.1-rc.4`; its relevant UI change adds `rawText` to Chat's reasoning-body Slot, which this plugin does not use. In `0.2.2-alpha.2`, the settings controller, `configForms`, and `plugin-compatibility` remain compatible. The model-directory face used here still provides `directoryFor`, store, `load`, `select`, and the `{ lastUsed, next }` projection view; the added badge/`resolveText` behavior is confined to the official selector UI. pi-ai adds `supportsMidConvoEffort: 'withhold'`, which offers no configurable field: gate offer counts remain 19/4/7/1/0 and this plugin's 18 fields remain available. The locale package also adds ja/es/fr/de/ru/pt; this plugin skips an already registered `ja` and still registers dictionaries for its own namespace.
- 兼容 DSH 0.2.2-alpha.2 的模型选择契约：该版本的 `agent/request` 不再允许改写推理强度。本插件在具备 `agent.model.select()` 的宿主上，会在 `agent/created` 阶段为子 agent 记录配置的默认强度；较早宿主继续使用 `agent/request` 回退路径。Cordis peer 范围也包含 DSH 0.2.2-alpha.2 使用的 `4.0.6-alpha.1`。
- Adapted to DSH 0.2.2-alpha.2's model-selection contract: `agent/request` can no longer replace reasoning effort. Hosts exposing `agent.model.select()` now record the configured default for subagents during `agent/created`; older hosts retain the `agent/request` fallback. The Cordis peer range also includes `4.0.6-alpha.1`, used by DSH 0.2.2-alpha.2.
- 说明 pi-ai 将 route-level `defaultContextWindow` 默认值从 262144 提高到 1000000、`defaultMaxTokens` 从 32768 提高到 128000；本插件只编辑模型显式声明的 `contextWindow`，不会把这些路由默认值写回配置。
- Documented pi-ai's route-level default changes (`defaultContextWindow` 262144 → 1000000 and `defaultMaxTokens` 32768 → 128000). The editor changes only an explicitly declared model `contextWindow`; it does not write these route defaults back to configuration.
- 说明 cordis peer 的完整覆盖与 `engines.dsh` 的取值理由。DSH `0.1.7` 至 `0.2.1-rc.5` 基于 cordis 4.0.5 构建，`0.2.2-alpha.2`/`0.2.2-alpha.3` 基于 4.0.6 预发布，`0.2.2-rc.1` 及以后基于 4.1.0；peer 范围 `^4.0.1 || ^4.0.6-alpha.1` 覆盖全部，因此包可在这些宿主上安装。本插件不直接 import cordis，只通过自声明的最小 `HostContext` 接触运行时，所以这条 peer 是安装期范围而非运行时能力要求。`engines.dsh` 有意保持 `>=0.1.0-rc.7` 的宽下界：DSH 的兼容性检查只读该字段并忽略 cordis peer，收紧它会把 `0.2.2-alpha.2` 之前的宿主全部判为不兼容，而插件在这些版本上可用。
- Documented the cordis peer's full coverage and why `engines.dsh` keeps its wide floor. DSH `0.1.7` through `0.2.1-rc.5` build against cordis 4.0.5, `0.2.2-alpha.2`/`0.2.2-alpha.3` against 4.0.6 prereleases, and `0.2.2-rc.1` and later against 4.1.0; the peer range `^4.0.1 || ^4.0.6-alpha.1` covers them all, so the package installs against each of these hosts. This plugin imports no cordis module directly — it reaches the runtime only through the minimal `HostContext` face it declares — so the peer is an install-time range, not a runtime capability requirement. `engines.dsh` deliberately keeps its wide `>=0.1.0-rc.7` floor: the DSH compatibility check reads only that field and ignores cordis peers, so narrowing it would mark every host before `0.2.2-alpha.2` incompatible even though the plugin works on them.

## [0.3.11] - 2026-10-20

### 修复 / Fixed

- 修复子 agent 默认档位在请求已带父会话继承档位时被忽略：旧逻辑把任何已存在的档位当作显式指定而直接返回，导致父会话已选定档位、沿用其路由的子 agent 不使用配置值。未配置默认档位时仍不改动请求。
- Apply the configured subagent default effort to subagent requests that already carry the parent session's effort by inheritance: the guard treated any present effort as an explicit user choice, so a child that inherited a named effort on the same route never used the setting. An unset default still leaves the request untouched.

### 文档 / Documentation

- 在「重要限制」补充说明：档位发送的值不一定代表 token 预算。部分网关把它当作提示词指令，会把 `high` / `max` / `xhigh` 折叠成同一行为、把 `medium` 当作不附加说明，或在参数缺失时回退到自己的默认值；这类网关通常要把 `off` 填成 `none` 才真正关闭思考。
- Document that a level's value is not necessarily a token budget: some gateways treat it as a prompt instruction, fold `high` / `max` / `xhigh` onto one behaviour, treat `medium` as saying nothing, or fall back to their own default when the parameter is absent. On those gateways an `off` value of `none` is usually what actually disables thinking.

## [0.3.10] - 2026-10-14

### 修复 / Fixed

- 修复 Composer 在会话模型投影暂缺时回退到全局默认模型、导致档位刻度跳变及档位操作提交错误模型的问题；支持公开会话投影的宿主会保留已确认选择，主动切换仍立即生效。
- Fix Composer falling back to the global default model during session-selection projection gaps, which changed the effort scale and could submit an effort change for the wrong model. Hosts exposing the public session projection retain the confirmed selection while explicit switches remain immediate.

## [0.3.9] - 2026-10-09

### 修复 / Fixed

- 修复首次展开模型选择面板时的定位闪现：面板打开时会用绝对定位元素替换原本参与布局的触发器，而定位 effect 原先用 `useEffect`，浏览器已经绘制了初始 `left: 0` 帧后才测量并写入补偿偏移，于是首帧会在触发器原来的右侧短暂闪现。改用 `useLayoutEffect`，在绘制前完成测量。第二次打开时测量结果已存在，所以此前通常不会再现。
- Fix the composer model panel flashing at the wrong position the first time it opens: opening replaces the laid-out trigger with an absolutely positioned panel, and the positioning effect ran in `useEffect`, so the browser had already painted an initial `left: 0` frame before the measurement and compensating offset were written. It now uses `useLayoutEffect`, which measures before paint. A second open rarely showed it because the measurement was already available.
- 设置卡片在窄屏（手机竖屏）下溢出卡片边界、需要横向拖动才能看全：版面原先全部写成内联 `style`，而内联样式无法携带媒体查询，固定宽度与多列网格在窄屏不会重排。现在设置页的布局改为 `settings.module.css`，按 `dsh-web-mobile` 使用的同一组断点重排：≤1023px 取消徽标区的固定轨道，≤767px 成对的字段降为单列、1M 开关移到字段下方独占一行，≤480px 标签与控件全部纵向堆叠、136/140/180px 的固定下限与 154px 徽标轨道一并释放。实测把卡片钉到 280px 宽时，原先越界的上下文长度行与输入能力行不再越界；320px 及以上与改动前一致。只作用于本插件自己的类，未使用 `!important`，以免与 `dsh-web-mobile` 等改动核心 UI 的插件互相干扰。
- Fix the settings card overflowing its bounds on narrow screens, which needed horizontal dragging to read: the layout was written entirely as inline `style` objects, and an inline style cannot carry a media query, so the fixed widths and multi-column grids never reflowed. The settings layout now lives in `settings.module.css` and reflows on the same breakpoints `dsh-web-mobile` uses: ≤1023px releases the badge cluster's fixed track, ≤767px collapses paired fields to one column and gives the 1M switch its own row, and ≤480px stacks every label above its control and drops the 136/140/180px floors and the 154px badge track. Pinned to a 280px card the context-length and input-capability rows — the two that used to stick out — now fit, and 320px and above are unchanged. The rules only ever touch this plugin's own classes and use no `!important`, so they cannot fight `dsh-web-mobile` or any other plugin that rewrites the core UI.

### 变更 / Changed

- 「模型能力与档位」面板保存后不再强制跳回页面顶部：保存触发的重新读取会保留当前模型列表（仅在首次读取、列表尚未加载时才显示加载占位），因此滚动位置和刚编辑的行保持不变。
- 成功提示改为钉在设置面板右上角的浮层，不再内联嵌在标题栏顶部；用 `position: sticky` 实现——横向锁在面板内、纵向钉在视口顶部，面板里滚到哪里都一直可见，并在约 3 秒后自动消失（任何字段编辑都会清掉提示，所以再次保存会重新显示并重新计时）。
- 上下文长度输入现在接受用 `k`（大小写均可）按 1024 倍换算，例如 `64k` 等于 `65536`；存储的仍是整数，错误提示已同步更新。
- The model capability panel (模型能力与档位) no longer jumps to the top after a save: the refresh a save triggers keeps the current model list mounted (the loading placeholder now appears only on the first read, before anything is loaded), so the scroll position and the row you just edited stay in place.
- The success notice is now a floating badge anchored to the settings panel's top-right corner instead of an inline pill in the page title. It uses `position: sticky` so it stays pinned to the panel's right edge and visible no matter how far you scroll within the panel, and it fades out on its own after about 3 seconds (any field edit clears it, so a later save re-shows it and restarts the countdown).
- The context length field now accepts `k` (any case) as a ×1024 multiplier, so `64k` means `65536`; the stored value is still an integer and the validation message was updated to match.

## [0.3.8] - 2026-10-07

### 兼容性 / Compatibility

- 版本映射最新窗口的上界由 `0.2.1-0` 扩展到 `0.2.2-0`，使 DSH `0.1.7` 至 `0.2.1` 落在同一个已验证窗口内。`0.2.1-alpha.1` 相对 `0.2.0-rc.2` 逐一核对过插件读取的每个 API：设置控制器、`configForms`、`plugin-compatibility`、语言包、模型目录、`conversation.input.model` 座位契约（仍是 `{ locked }`）以及 `modelDirectories` / `remote.session` 两个面均逐字节相同，pi-ai 仍为 0.87.1 且各 gate 的 offer 集合不变（completions 19 / responses 4 / anthropic 7 / bedrock 1，新增的 `mistral-conversations` 依旧 offer 0 个字段）。该版本的破坏性变更也不触及本插件：不导入任何 `./invariant` 入口、不注册输入区统计扩展，且以包根说明符而非子路径说明符被配置（新规则下只有包根说明符会读取其导出的 `package.json`）。此前 `0.2.1` 落在窗口之外（未映射），插件仍可工作但会退化为跟随运行时报告的能力；现在它与 `0.1.7` 走同一条已验证路径。
- Extended the newest version-map window's upper bound from `0.2.1-0` to `0.2.2-0`, so DSH `0.1.7` through `0.2.1` resolve inside one verified window. Every API this plugin reads was checked file by file against `0.2.0-rc.2`: the settings controller, `configForms`, `plugin-compatibility`, the locale pack, the model directory, the `conversation.input.model` seat contract (still `{ locked }`) and the `modelDirectories` / `remote.session` faces are byte-identical, pi-ai stays at 0.87.1 with identical per-gate offered field sets (completions 19, responses 4, anthropic 7, bedrock 1; the added `mistral-conversations` gate still offers none). The release's breaking changes also miss this plugin: it imports no `./invariant` entry, registers no input-stats extension, and is configured as a package-root specifier rather than a subpath specifier, which under the new rule is the only form that still reads its exported `package.json`. Previously `0.2.1` fell outside every window (unmapped): the plugin still worked, but degraded to following the capabilities the running host reports. It now takes the same verified path as `0.1.7`.

### 变更 / Changed

- 仓库工具链从 npm 迁移到 pnpm：`package-lock.json` 移除，改提交 `pnpm-lock.yaml` 与 `pnpm-workspace.yaml`，CI 与发布 workflow 改用 `pnpm install --frozen-lockfile`、`pnpm run ...`、`pnpm pack`、`pnpm audit`，`setup-node` 的缓存改为 `pnpm`，锁文件缓存与审计门禁保持不变。工作流守卫 `test:release` 也加入 PR 阶段的 CI，使发布 workflow 的结构断言在合并前就被检查。
- Migrated the repository toolchain from npm to pnpm: `package-lock.json` is removed in favour of committed `pnpm-lock.yaml` and `pnpm-workspace.yaml`, and CI and the publish workflow now use `pnpm install --frozen-lockfile`, `pnpm run ...`, `pnpm pack`, and `pnpm audit`, with `setup-node` caching switched to `pnpm`; the lockfile cache and the audit gate are unchanged. The `test:release` workflow guards now also run in pull-request CI, so the publish workflow's structural assertions are checked before merge.

### 安全 / Security

- 迁移后在 pnpm 下重跑审计，把 `source-map-js` 从 1.2.1 提升到 1.2.2（由开发依赖 `jsdom` 间接引入），并把 `vitest` 从 3.2.7 升到 4.1.11 —— 后者不再依赖 `tinypool`，消除 2 条 critical 公告；`pnpm audit --audit-level high` 现为 0 条。`undici` 在迁移前已是 7.30.0，本次没有改动它。这些都在 devDependencies 内，不进发布包的运行时依赖图（发布包只依赖 `schemastery` 与 `yaml`）。可选的 `--provenance` 与 OIDC 发布路径由 pnpm 11 原生实现并已在 workflow 中保留。
- After the migration, re-ran the audit under pnpm: raised `source-map-js` from 1.2.1 to 1.2.2 (pulled in transitively by the dev dependency `jsdom`) and `vitest` from 3.2.7 to 4.1.11, which no longer depends on `tinypool` and so removes the 2 critical advisories; `pnpm audit --audit-level high` now reports 0. `undici` was already 7.30.0 before the migration and is unchanged here. All of them sit in devDependencies and stay out of the published package's runtime dependency graph (which is only `schemastery` and `yaml`). The optional `--provenance` and OIDC publishing path is implemented natively by pnpm 11 and is preserved in the workflow.

## [0.3.7] - 2026-10-01

### 修复 / Fixed

- 修复 Composer 思考面板在窄屏上定位出界：面板锚定触发器右边缘向左展开 336px，手机上模型按钮贴着屏幕左边缘，面板大半被推出屏幕、滑杆基本点不到；CSS 的 `min(336px, 100vw - 32px)` 只限宽度、限不了起始位置。现在面板打开时量一次触发器实际位置：原锚点位置放得进屏幕就保持不动（桌面行为完全不变），放不下时才把面板 clamp 到 `[16px, 视口宽 - 16px]` 区间内，窗口 resize 与页面滚动时重算。
- Fix the composer thinking panel overflowing the viewport on narrow screens: the panel is anchored to the trigger's right edge and opens 336px leftward, so on phones — where the model button sits flush against the left edge of the screen — most of the panel lands off-screen and the slider is essentially untappable; the CSS `min(336px, 100vw - 32px)` bounds the width but not the starting position. The panel now measures the trigger's actual position on open: the original anchor is kept whenever it fits the viewport (desktop behavior is unchanged), and only when it overflows is the panel clamped into `[16px, viewport width - 16px]`, recomputed on window resize and page scroll.

### 安全 / Security

- 把开发依赖 `jsdom` 间接引入的 `undici` 从 7.29.0 提升到 7.30.0，修复 `npm audit` 报出的高危项（含 TLS 证书校验绕过 GHSA-w293-vg96-wgc3 等 2026-09-29 批次公告）。这些是 devDependencies，不进发布包的运行时依赖图（发布包只依赖 `schemastery` 与 `yaml`），因此对插件使用者没有暴露面；但 CI 的 `npm audit --audit-level=high` 在 `quality` job 内，`publish` 依赖它，不修会挡住下一次发布。`@vitest/mocker` 的 2 个 moderate 仍在，修复需要 `vitest@5`（破坏性变更），故不在本次范围内。
- Raised `undici` — pulled in transitively by the dev dependency `jsdom` — from 7.29.0 to 7.30.0, clearing the high-severity findings `npm audit` reported (including the TLS certificate-validation bypass GHSA-w293-vg96-wgc3, part of the 2026-09-29 advisory batch). These are devDependencies and do not enter the published package's runtime dependency graph (which is only `schemastery` and `yaml`), so there is no exposure for plugin users; but `npm audit --audit-level=high` runs inside CI's `quality` job, which `publish` depends on, so leaving it unfixed would block the next release. The two moderate `@vitest/mocker` findings remain, since fixing them requires `vitest@5`, a breaking change, and are out of scope here.

### 兼容性 / Compatibility

- 版本映射的最新窗口上界由 `0.1.8-0` 扩展到 `0.2.1-0`，使 DSH `0.1.7` 至 `0.2.0` 整段落在同一个已验证的窗口内。`0.2.0-rc.2` 相对 `0.2.0-rc.1` 逐一核对过插件依赖的 API：设置控制器、`configForms`、`plugin-compatibility`、语言包与模型目录等文件逐字节相同，pi-ai 的 `compatProfile` 亦未变；该版本新增的 `mistral-conversations` 协议在 `COMPAT_GATES` 中提供 0 个字段，且不在 `llm-pi-ai` 的 `PROTOCOLS` 里，用户路由无法声明它，因此不改动插件的 18 字段集合。此前 `0.2.0` 落在窗口之外（未映射），插件仍可工作但会退化为跟随运行时报告的能力；现在它与 `0.1.7` 走同一条已验证路径。
- Extended the newest version-map window's upper bound from `0.1.8-0` to `0.2.1-0`, so DSH `0.1.7` through `0.2.0` all resolve inside one verified window. Against `0.2.0-rc.1`, `0.2.0-rc.2` was checked file by file on every API this plugin depends on: the settings controller, `configForms`, `plugin-compatibility`, the locale pack and the model directory are byte-identical, and the pi-ai `compatProfile` is unchanged; the one protocol that release adds (`mistral-conversations`) offers no field in `COMPAT_GATES` and is absent from `llm-pi-ai`'s `PROTOCOLS`, so a configured route cannot name it and the plugin's 18-field set is untouched. Previously `0.2.0` fell outside every window (unmapped): the plugin still worked, but degraded to following the capabilities the running host reports. It now takes the same verified path as `0.1.7`.

## [0.3.6] - 2026-09-29

### 新增 / Added

- DSH `0.1.3-alpha.2` 新增三个网关兼容字段：`thinkingTokenBudgetField`（completions）、数值型 `vllmPriority`（completions）和 `supportsMaxOutputTokens`（Responses）。插件现在会像其它 compat 字段一样暴露并写入它们，因此 0.1.3-alpha.2 及更高版本可配置的标量字段由 15 个增加到 18 个。由于 `supportsMaxOutputTokens` 只在 Responses 协议下提供，`openai-completions` 不再提供全部字段：它支持除该字段以外的 17 个。
- DSH `0.1.3-alpha.2` added three gateway compat fields: `thinkingTokenBudgetField` (completions), the numeric `vllmPriority` (completions), and `supportsMaxOutputTokens` (Responses). The plugin now surfaces and writes them like every other compat field, which takes the configurable scalar fields from 15 to 18 on `0.1.3-alpha.2` and later. Because `supportsMaxOutputTokens` is offered only on the Responses protocols, `openai-completions` no longer offers every field: it supports the 17 others.
- 设置页的写入在 DSH `0.1.7` 及更高版本上改走 `ctx.configForms` 的官方串行化写入队列与 revision 护栏。此前面板自行维护「冲突后重读并重试一次」的逻辑；官方表单服务本身已带串行队列、版本护栏与拒绝后的重读，首次写入因此不再由面板用挂载时读到的 revision 自己围栏（表单按它自己跟踪的 revision 判断），但重建仍需要表单快照不具备的完整描述符（库存的 `value.providers`、可编辑 compat 字段的 `schema`），所以写入被拒绝后仍会重读并重建一次。`0.1.0-rc.7` 到 `0.1.6` 等更早的宿主没有该服务，仍走原来的 `describe` / `mutate` 路径，行为完全不变（含原有的冲突重试）。新路径上写入被拒绝时界面显示通用的「保存失败」文案：表单的 `mutate` 只返回一个布尔值，没有可原样呈现的宿主消息，编造原因或假装成功都不如实报告。
- Settings writes on DSH `0.1.7` and later now go through `ctx.configForms`'s official serialized write queue and its revision fence. The panel previously carried its own "re-read and retry once after a conflict" logic; the official form service already owns a serialized queue, a revision fence and a post-refusal re-read, so the first write is no longer fenced by the panel against the revision it read at mount (the form fences against the revision IT tracks); a rebuild still needs a full descriptor the form snapshot does not carry (`value.providers` for the inventory, `schema` for the editable compat fields), so a refused write is still re-read and rebuilt ONCE. Older hosts — `0.1.0-rc.7` through `0.1.6` — expose no such service and keep the original `describe` / `mutate` path with unchanged behaviour, retry included. On the new path a refused write surfaces the generic "save failed" text, because the form's `mutate` answers with a bare boolean: there is no host message to render verbatim, and inventing a reason or pretending success would be less honest than reporting the failure.


### 兼容性 / Compatibility

- 在 `peerDependencies` 声明 `@deepseek-ai/dsh >=0.1.0-rc.7`（与既有 `engines.dsh` 同范围）并标为 `optional`。这是唯一被 DSH 运行时读取的版本兼容声明：`dsh-app-boot` 的 `evaluatePluginCompatibility` 只检查 `@deepseek-ai/dsh` / `@deepseek-ai/dsh-*` 形式的 peer，且不兼容时会在启动路径上抛错。此前插件没有任何这类 peer，该检查直接返回 `undefined`，等于没有版本声明。标 `optional` 不影响该判定（判定函数不读 `peerDependenciesMeta`），但缺少它时 npm 会尝试解析整个 DSH CLI 依赖树，实测会挂起超过 300 秒。
- Declared `@deepseek-ai/dsh >=0.1.0-rc.7` (the same range as the existing `engines.dsh`) in `peerDependencies`, marked `optional`. This is the only version-compatibility declaration the DSH runtime reads: `dsh-app-boot`'s `evaluatePluginCompatibility` inspects only `@deepseek-ai/dsh` / `@deepseek-ai/dsh-*` peers and throws on the startup path when they are incompatible. The plugin previously declared no such peer, so that check returned `undefined` — no version declaration at all. The `optional` flag does not weaken that verdict (the check never reads `peerDependenciesMeta`), but without it npm tries to resolve the whole DSH CLI dependency tree, which was measured hanging beyond 300 seconds.

### 文档 / Documentation

- 修正 Composer 座位优先级的描述：`conversation.input.model` 是单占位槽，胜者按优先级**升序**取第一个，因此 `priority: -10` 是**有意压过**官方模型选择器，而非「让位」给后者。原注释与 README 的表述方向相反，代码行为一直正确，本次只改文字以免后人按错误注释改动优先级。
- Fix the composer seat's priority description: `conversation.input.model` is a single slot whose winner is the FIRST entry in ascending priority order, so `priority: -10` deliberately shadows the shipped model selector rather than yielding to it. The comment and README said the opposite; the behaviour was always correct, and only the wording changes so nobody "fixes" the priority into a behaviour change.

## [0.3.5] - 2026-09-27

### 修复 / Fixed

- 修复推理等级滑块一次只能拖动一格：官方模型目录的 `select()` 是 `async` 函数，在第一个 `await` 之前就同步把状态置为 `selecting`，面板把这个状态计入「忙」并禁用了原生 range，浏览器随即停止上报本次拖动的后续输入。服务本身是为连续选择设计的——每次 `select()` 取一个 generation，只有最新一次响应会生效，失败与成功两条路径都会清空 `pending`——所以禁用一个连续控件属于 UI 层的语义错配。现在只有面板被锁定或根本没有 `select` 时才会禁用滑块，离散控件（模型行与选项）保留原有的忙态。滑块是受控输入，因此位置改读目录 store 的 `pending`：那是 `select()` 同步写入的、宿主已接受但尚未确认的选择，在早于该字段的目录上回落到 `current`；只做前一步会让滑块在拖动中途弹回宿主的旧值。面板只读 `pending` 而从不写入它，仍是宿主 store 的一个视图。
- Fix the reasoning range allowing only one step per drag: the official model directory's `select()` is an `async` function, so it sets the status to `selecting` synchronously at the top, before the first `await`, and the seat counted that as busy and disabled the native range — at which point the browser stops reporting the rest of the drag. The service is built for continuous selection: every `select()` takes a generation, only the newest response is applied, and both the success and the failure path clear `pending`. Disabling a continuous control was therefore a UI-layer mismatch. The range is now disabled only when the seat is locked or has no `select` at all, while the discrete controls — the model row and its options — keep their busy state. The range is a controlled input, so its position now reads the directory store's `pending` selection: written synchronously by `select()`, holding what the Host has accepted but not yet confirmed, and falling back to `current` on directories that predate the field. Without that second half the thumb snaps back to the Host's stale answer mid-drag. The seat only reads `pending`, never writes it, and stays a view of the Host's store.

## [0.3.4] - 2026-09-26

### 修复 / Fixed

- 修复上一版引入的保存重试会丢弃并发改动的问题：为修复 issue #16 加入的「冲突后重试」会原样重放写入操作，而模型档位/能力写入携带的是按面板打开时快照重建的整个 `models` 数组。若冲突期间其他写入改动了同一数组（宿主的默认档位补齐新增了一个模型、另一个窗口编辑了同路由下的兄弟模型），重试会用自己的旧数组覆盖文档，静默删掉或回退对方的结果——比原来「拒绝写入」更糟。现在重试只对「叶子路径」写入直接重放（provider / 模型 compat 单字段、OpenCode 会话开关、`subagentEffort`），携带整个容器的写入必须用重试时重新读取的分区重建数组；重建后没有任何目标模型时如实报错而不是假装成功。
- Fix a save retry from the previous release discarding concurrent changes: the "retry after a conflict" added for issue #16 replayed the write's ops verbatim, and a model-levels/capability write carries a whole `models` array rebuilt from the inventory the panel read at mount. When another writer changed that same array during the conflict — the Host's default-levels fill adding a model, or another window editing a sibling model on the same route — the retry overwrote the document with its stale array, silently deleting or reverting the other writer's result, which is worse than the original refusal. A retry now replays only leaf-path writes directly (provider/model compat fields, the OpenCode session toggle, `subagentEffort`); a write carrying a whole container must rebuild it from the section re-read at retry time, and a rebuild that leaves no target model reports the conflict instead of claiming success.

- 修复设置页保存被过期 revision 永久卡死（issue #16）：面板挂载时读一次 revision 并在每次成功写入后更新，外部写入（切换默认模型、宿主的默认档位补齐、另一个窗口）不会同步，因此面板打开后只要别处写过一次，之后每次「保存更改」都会被 `dsh-settings` 以版本冲突拒绝，且面板不会重新读取，用户侧表现为「设置再也保存不了」。现在写入被判定为冲突时会重新读取该分区并重试一次：只写入单个路径的操作（provider / 模型 compat 单字段、OpenCode 会话开关、`subagentEffort`）直接重放，携带整个 `models` 数组的写入则按重试时重新读取的分区重建，因此并发改动不会被覆盖。第二次仍冲突则如实报错，避免持续争抢时无限重试。
- Fix settings saves being fenced forever by a stale revision (issue #16): the panel read the revision once at mount and updated it only after its own successful writes, so an external write (a default-model switch, the Host's own default-levels fill, another window) was never observed. Once anything else had written, every later Save was refused by `dsh-settings` as a version conflict and the panel never re-read, which the user experienced as "settings can no longer be saved". A write refused as a conflict now re-reads that section and retries once: a leaf-path write (a provider/model compat field, the OpenCode session toggle, `subagentEffort`) is replayed directly, while a write carrying a whole `models` array is rebuilt from the section re-read at retry time, so a concurrent change is never overwritten. A second conflict is reported as-is rather than retried again, so a persistently losing writer cannot spin.

- 修复思考档位只勾 `off` 时「保存更改」点击后毫无反馈（issue #15）：该配置被 `validateLevels()` 拒绝（宿主侧同样拒绝只声明 `off` 的模型），但拒绝只把错误横幅渲染在页面标题下方，即整页最顶部，用户在下方模型卡片处操作时完全看不到，且按钮状态不变、不转圈、不发请求，只能判定为「按钮失灵」。现在保存按钮在校验不通过时直接禁用，并把原因（如「至少需要一个思考档位」）就近显示在按钮下方；写入路径与按钮可见性共用同一个校验函数，两者不会对「能否保存」给出不同答案。
- Fix the Save button appearing dead when a model's thinking levels are reduced to `off` only (issue #15): that configuration is refused by `validateLevels()` (the Host likewise rejects a model declaring only `off`), but the refusal rendered its banner below the page title — the very top of the page — so a user working in a model card below never saw it, while the button neither changed state nor showed progress nor sent a request. The Save button is now disabled on exactly that validation failure and the reason ("Select at least one reasoning effort") is shown beside it. The write path and the button's affordance read one shared predicate, so they cannot disagree about what is savable.

- 修复中文界面下模型菜单把供应商分组标题显示成英文（issue #17）：分组标题此前直接渲染供应商注册的 `displayName`，而 `deepseek-account` 注册的是英文 `DeepSeek Account`，等于插件替 DSH 做了英文本地化。现在按 provider id 映射本地化名称（zh `DeepSeek 账号`、en `DeepSeek Account`、ja `DeepSeek アカウント`、ko `DeepSeek 계정`），与 DSH 自带模型菜单的规则一致；其他供应商（含用户自建的网关）继续使用其注册名，不被替换。
- Fix the model menu showing an English provider heading in a Chinese UI (issue #17): the heading rendered the provider's registered `displayName`, and `deepseek-account` registers the English `DeepSeek Account`, so the plugin effectively localized the name into English. The signed-in account route is now mapped by provider id (zh `DeepSeek 账号`, en `DeepSeek Account`, ja `DeepSeek アカウント`, ko `DeepSeek 계정`), matching DSH's own model menu. Every other provider — including a user-declared gateway — keeps its registered name.

- 修复模型座位面板与模型菜单半透明、下层文字直接透出（issue #14）：两者此前使用 `--dsw-specific-menu`，而该令牌是 DSH 核心的 58% 半透明菜单材质，核心只把它与 `--dsw-menu-backdrop-filter` 一起使用，单独使用等于没有底衬，面板后面的档位文字会 1:1 透上来。现在改用不透明且随主题切换的表面令牌 `--dsw-alias-bg-layer-1`（面板）与 `--dsw-alias-bg-layer-2`（浮在其上的菜单）；这两个令牌在全部受支持的 DSH 版本（0.1.0-rc.7 起）都声明在 `body` 上，因此不依赖任何模糊效果或核心内部属性。
- Fix the composer seat's panel and model menu being translucent with the page text readable through them (issue #14): both painted `--dsw-specific-menu`, which is DSH core's 58%-translucent menu material and is only ever used together with `--dsw-menu-backdrop-filter`. Painted bare it provides no backing, so the effort labels behind the panel showed through it one-to-one. They now use the opaque, theme-aware surface tokens `--dsw-alias-bg-layer-1` (panel) and `--dsw-alias-bg-layer-2` (the menu floating over it). Both tokens are declared on `body` by every supported DSH release (0.1.0-rc.7 and later), so the fix depends on neither a blur effect nor a core-internal attribute.
- 修复推理等级刻度与滑块始终对不齐、且滑块拖不到两端：刻度行此前用 flex 均分，而圆点按 `i/(n-1)` 定位，首尾两个刻度因此各自内缩半格；两行现在读同一分数并改为绝对定位。更关键的是原生 range 的 thumb 必须整体留在轨道内，其圆心只能到达 `[半个 thumb 宽, 宽度 - 半个 thumb 宽]`，所以 thumb 永远够不到轨道两端（实测圆心偏差 −3.5…−21.5px）；现在轨道、填充与刻度行都按半个 thumb 内缩，偏差收敛到 1px 以内。刻度行的内缩用 margin 而非 padding：绝对定位子元素的 `left: N%` 基准是包含块的 padding box，父元素上的 padding 对它完全不起作用，用 padding 时每个刻度仍会偏离自己的圆点 2-3px。首尾两个刻度改为按朝外的边锚定到各自圆点的外边缘、文字向内展开——端点圆点只内缩 9px（半个 18px thumb，浏览器硬下限）而 "Max" 半宽 12.2px，居中会超出内容区 3.2px，且面板内边距在这个比较中会相消（12/20/28px 实测外溢都是 3.18px）、缩字号要压到 9.6px 才装得下，低于宿主定义的最小档。
- 修复模型菜单分组标题吸顶时半透明、展开分组时行尾三角位移：标题此前不吸顶，滚动后 provider 名称直接丢失；且 `background` 简写把不透明底色替换成了 8% 白的半透明令牌（`#ffffff14`），吸顶时下方选项透出。现在标题吸顶并偏移一个自身内边距以覆盖菜单的 padding（`top: 0` 只钉在 scrollport 即菜单的 padding box，菜单自身的 padding 区仍会漏出下层），悬停色改用 `background-image` 叠加在不透明底色之上而非替换它。展开某个 provider 时列表变长，Windows 上经典滚动条占布局宽度导致内容变窄、每行尾部三角整体左移，现由 `scrollbar-gutter: stable` 固定内容宽度；菜单同时采用宿主自己的滚动条令牌（`--dsh-scrollbar-thumb` 指向 L2），使其读起来属于菜单而非页面。
- 推理面板与模型菜单对齐 DSH 整体设计：面板内边距改为 12px（与官方 composer 浮层一致），两个浮层圆角统一用 `--dsw-radius-lg`（此前是 8px 与 6px，而 6px 不在宿主的圆角阶梯上），菜单与面板共用同一个内边距令牌以保持与内容边缘齐平（绝对定位子元素的 inset 相对父元素 padding box 解析，之前的 16px 内缩使菜单比内容边缘还内缩 4px）。面板字号改读宿主内容级联 `--dsh-content-font-size-secondary`（由 `dsh-client-ui-theme` 定义在 `body` 上），因此跟随设置里的字号偏好；菜单项为 34px 居中行、分组标题为 11px/16px 字重 500，均对齐官方模型菜单。模型行的焦点框从 `:focus-within` 收窄到按钮自身的 `:focus-visible`（前者鼠标按下也触发，整行画框看起来像一个输入框），模型行的三角在二级菜单展开时翻转为向上。
- Fix the reasoning scale never lining up with its slider, and the slider not reaching either end: the labels were divided evenly across the row while the pips were positioned at `i/(n-1)`, so the first and last labels each sat half a step inside; both rows now read the same fraction and the labels are absolutely positioned against it. More fundamentally, a native range keeps the thumb's whole box inside the track, so the thumb's centre can only travel between half a thumb at each end and could never reach the track's ends (measured at −3.5 to −21.5px). The track, the fill and the scale row are now inset by half a thumb, bringing the error under a pixel. The scale row is inset with a margin, not a padding: an absolutely positioned child resolves `left: N%` against the containing block's padding box, so padding on the parent does not move it at all, and with a padding every label still sat 2-3px off its own pip. The two end labels are now anchored by their outward edge to the outer edge of their own pip, growing inward — an end pip only sits 9px in (half an 18px thumb, the browser's own limit) while "Max" is 12.2px half its width, so centring overran the content box by 3.2px, and the panel's padding cancels out of that comparison (12, 20 and 28px all leave the same 3.18px overrun) while shrinking the label to fit would mean 9.6px, below the smallest step the host defines.
- Fix the model menu's provider heading going see-through while stuck, and row chevrons shifting when a group is expanded: the heading did not stick at all, so scrolling a long list lost the provider name, and the `background` shorthand replaced its opaque fill with an 8% white token (`#ffffff14`), letting the options underneath show through. The heading now sticks, offset by one of the menu's own paddings so it covers the padding area (`top: 0` pins to the scrollport, which is the menu's padding box, leaving the padding itself uncovered), and the hover colour is layered on top of the fill with `background-image` instead of substituting for it. Expanding a provider grew the list, a classic scrollbar took layout width on Windows, the content box narrowed and every row's trailing chevron shifted left; `scrollbar-gutter: stable` now fixes the content width. The menu also adopts the host's own scrollbar tokens (`--dsh-scrollbar-thumb` pointed at L2) so its thumb reads as part of the menu rather than of the page.
- Bring the composer seat panel and model menu onto the host's own design: the panel pads by 12px like the official composer surface, both floating surfaces round with `--dsw-radius-lg` (they carried 8px and 6px, and 6px is not on the host's radius scale), and the menu and panel read one shared padding token so they stay flush with the content edges — an absolute child's insets resolve against the parent's padding box, so the old hardcoded 16px left the menu 4px inside the content edges. The panel takes its type from the host's content scale, `--dsh-content-font-size-secondary`, which `dsh-client-ui-theme` declares on `body`, so it moves with the Settings font-size preference; the menu's cells are 34px centred rows and its group headings run 11px on 16px at weight 500, both matching the official model menu. The model row's focus frame is narrowed from `:focus-within` to the button's own `:focus-visible` (the former also fires on a mouse press, framing the whole row so it read as a text input), and the model row's chevron turns up while its second-level menu is open.

## [0.3.3] - 2026-09-23

### 修复 / Fixed

- 修复新增功能的按钮样式：启动提示的三个按钮与设置页的「重新扫描旧数据」此前渲染成未主题化的默认按钮，与旁边同类的按钮明显不一致。它们现在统一使用插件自己的按钮原语（28px 高、8px 圆角、按主次分级：迁移为主按钮、不再询问为次按钮、稍后为无边框），启动提示还在视觉上对齐了 DSH 自己的弹窗（24px 圆角、模糊遮罩、同一标题层级），候选行改为等宽字体并保留来源标签。
- Fix the new feature's buttons: the startup prompt's three controls and the settings page's "Rescan legacy data" rendered as untinted default buttons, visibly unlike the equivalent buttons beside them. They now use the plugin's own button primitive (28px tall, 8px radius, ranked by weight: Migrate is the filled action, Don't ask again an ordinary one, Later borderless), and the prompt follows DSH's own dialog treatment (24px radius, blurred mask, same title scale), with candidate rows in a monospace face and the provenance label kept alongside.

## [0.3.2] - 2026-09-23

### 变更 / Changed

- 发布前的兼容矩阵新增 `dsh-v0.1.7-alpha.1`（entry-config 设置模型）作为第五个官方能力代表，0.1.7 根节点上会验证插件确实加载成功、其设置分区被发布，以及宿主的三条行为（`llm-pi-ai` 的 `providers` 仍为 volatile；路径写入仍基于用户原始层；默认档位补齐自己的写入能够落盘）。
- The pre-publish compatibility matrix adds `dsh-v0.1.7-alpha.1` (the entry-config settings model) as a fifth official capability representative; the 0.1.7 root verifies that the plugin loads, that its settings section is published, and that three host behaviours hold (`llm-pi-ai`'s `providers` stays volatile; a path write is still derived from the raw user layer; the provider-defaults fill's own write lands).
- 修复 0.1.7 上默认档位补齐无法写回的问题：该版本把设置变更事件放在写入事务内部触发，插件在事务里再发起写入会被宿主以 `HMR transactions cannot be nested` 拒绝，而事务上下文会随 `AsyncLocalStorage` 传播到任何延迟调用。补齐现在从一个在插件加载时创建的执行上下文中发起写入，因此新增模型时会正常补上默认档位，无需重启。
- Fix the provider-defaults fill being unable to write back on 0.1.7: that release raises the settings-change event from inside its own write transaction, so a write started from the listener is refused with `HMR transactions cannot be nested` — and the transaction context travels with `AsyncLocalStorage` into anything the listener defers. The fill now starts its write from an execution context created while the plugin is applied, so a newly added model gets its default levels without a restart.
- 默认档位补齐改为只写入用户层：由组合 base 或 schema 默认值提供的模型不会被补全（0.1.7 的 entry-config 设置服务会把整棵解析后的子树落盘，为它们补全会把 `input`、`compat`、`headers`、`thinkingBudgets`、`defaultContextWindow` 等 schema 默认值钉进你的设置文档）。跳过的模型会在宿主日志中报出数量。
- The provider-default fill now writes through the user layer only: a model a composition base or a schema default supplies is left unfilled (under the 0.1.7 entry-config settings service a resolved subtree lands on disk whole, so filling those models pinned `input`, `compat`, `headers`, `thinkingBudgets`, `defaultContextWindow` and other schema defaults into your settings document). The Host logs how many models it skipped.

### 新增 / Added

- 设置页新增「会话值生成器」卡片，可在 UI 中读写 `opencodeSession.format` 的全部字段（生成模式、时间戳来源、模板 / 表达式 / 脚本路径、校验正则与校验失败策略），无需再手写设置文档。卡片按当前模式只显示相关字段，并在写入前校验：非法正则、空模板 / 表达式 / 脚本、相对脚本路径，以及无法解析或引用了不存在名字的表达式，都会被拦下并给出原因——这些取值在宿主侧会静默退化（正则失效为「不校验」、其余回退为派生值），UI 里看不到就会误导。表达式校验与宿主共用同一份解析代码。写入按字段进行，不覆盖同命名空间的其他配置。
- Add a "Session value generator" card to the settings page that reads and writes every `opencodeSession.format` field (mode, timestamp source, template / expression / script path, validation regex, and the on-invalid policy), so the settings document no longer has to be edited by hand. The card shows only the fields the current mode uses and validates before writing: an invalid regex, an empty template / expression / script, a relative script path, and an expression that does not parse or names something that does not exist are refused with a reason — each of those silently degrades on the Host side (the regex to "no validation at all", the rest to the derived value), so leaving them invisible in the UI would mislead. Expression validation shares one parser with the Host. Writes are field-level, so nothing else in the namespace is overwritten.

- 支持 DSH 0.1.7 的 entry-config 设置模型：插件现在导出根节点 `.volatile()` 的 `Config`，设置页表单才能在该版本上出现（此前插件在 0.1.7 上会以 `register is missing` 加载失败）。`0.1.7` 及以后设置分区使用 Loader 条目 ID `thinking-effort`，`0.1.0-rc.7` 至 `0.1.6` 仍使用注册的 namespace `dsh-thinking-effort`，客户端按宿主实际发布的那一个解析。`subagentEffort` 随之迁入本插件自己的设置分区；在 0.1.7 上旧的 `llm-pi-ai` 位置既不可写也不可读（该 schema 只声明 `providers`，写入其他路径会被整批拒绝，用户层投影也会丢掉未声明的键），所以升级前设在那里的默认值会显示为未设置，需要在插件设置卡片里重新选择。导入旧快照时插件会把 `llm-pi-ai` 里的这个键迁移到自己的分区，同一批次的 providers 也才能被接受。`0.1.7` 及以后的设置保存在当前 profile 的 `cordis.patch.yml`，而不再是 `~/.dsh/settings.yaml`（`0.1.7` 会重命名旧文件并尝试导入；对这个分区而言该导入会被拒绝并只留下警告，旧值仅保留在 `settings.yaml.imported` 中）。
- Support the DSH 0.1.7 entry-config settings model: the plugin now exports a root-`.volatile()` `Config`, which is what makes its settings form appear on that release at all (before, the plugin failed to load there with `register is missing`). On `0.1.7`+ the settings section is the Loader entry id `thinking-effort`, while `0.1.0-rc.7` through `0.1.6` keep the registered namespace `dsh-thinking-effort`, and the Client resolves whichever the running host publishes. `subagentEffort` moves into this plugin's own settings section; on 0.1.7 the old `llm-pi-ai` location is neither writable nor readable (that schema declares only `providers`, so a write to any other path is refused for the whole batch and the user layer drops undeclared keys), which means a default set there before the upgrade reads as unset and has to be chosen again in the plugin's settings card. Importing an older snapshot migrates that key out of `llm-pi-ai` into the plugin's own section, which is also what lets its providers import. Settings are now stored in the active profile's `cordis.patch.yml` instead of `~/.dsh/settings.yaml`, which `0.1.7` renames and tries to import; for this section that import is refused with only a warning, so the old value survives in `settings.yaml.imported` alone.

- 新增旧数据自动检测与迁移：DSH 0.1.7 把 `settings.yaml` 重命名并只导入一次，而旧版本插件在该版本上加载失败，因此你此前的思考档位与模型开关只留在 `settings.yaml.imported` 里。插件现在会在启动时扫描该文件（以及尚未重命名的 `settings.yaml` 与活的 `llm-pi-ai` 用户层），发现可迁移项后在设置页上方弹出询问，你确认后才把这些旧数据值写入插件自己的设置分区。迁移只补齐你尚未设置的值，绝不覆盖；写入前会先把当时的设置存进「配置备份与方案」的回滚槽（`autoBackup`，来源标记为 `migration`），且快照与迁移值在同一批写入中落盘，因此不会出现「有快照却没有迁移」的中间状态。选择「不再询问」后，仅当旧数据发生变化才会再次提示。
- Add automatic detection and migration of stranded legacy data: DSH 0.1.7 renames and imports `settings.yaml` exactly once, and older plugin releases failed to load on that version, so a user's thinking levels and model toggles survive only inside `settings.yaml.imported`. On startup the plugin now scans that file (plus a not-yet-renamed `settings.yaml` and the live `llm-pi-ai` user layer) and, when it finds migratable values, asks above the settings page before writing any of those legacy values into its own settings section. The migration only fills in values you have not set and never overwrites; before writing it saves the then-current settings into the Backup and profiles rollback slot (`autoBackup`, marked `sourceProfile: migration`), and the snapshot rides the same write batch as the migrated values, so there is no state in which a rollback copy exists without the migration. After you choose not to be asked again, it re-prompts only when the legacy data changes.

### 修复 / Fixed

- 修复两处只有真实宿主才会暴露的问题：迁移成功后弹窗不关闭（宿主尚未落地时的一次读取把提示重新打开，而重新打开后就不再轮询，于是过期候选与可用按钮一直留在屏幕上）；以及重启后对已迁移的值重复提示（宿主自己的分区尚未发布时扫描，`declared()` 看到的用户层为空，于是整批又被当作未迁移）。
- Fix two problems only a real host exposed: the prompt not closing after a successful migration (a read taken before the host had acted reopened it, and a reopened prompt stops polling, so stale candidates and live buttons stayed on screen), and a restart re-offering values that were already migrated (a scan taken before the plugin's own section was published saw an empty user layer, so `declared()` treated the whole set as unmigrated).
## [0.3.1] - 2026-09-19

### 新增 / Added

- 新增可配置的 OpenCode 会话 Header 生成器（`opencodeSession.format`）。开关打开且未配置 `format` 时，默认按 OpenCode Zen 规范格式生成随 DSH 会话绑定的确定性 `ses_` 值：`ses_` + 12 位十六进制（48 位毫秒时间戳，会话内首次使用时铸造一次）+ 14 位 Base62（DSH 会话 ID 归一化后的 80 位 SHA-256 摘要）。同一 DSH 会话内值恒定，不同会话（含每次子 agent 运行）各不相同，14 位后缀在 DSH 重启后仍然稳定。为应对上游格式变化，提供 `ses-derive` / `passthrough` / `template` / `expression` / `script` 四档生成模式、`time: firstUse | hash` 时间戳来源、`validate` 正则与 `onInvalid: warn | drop | send` 校验策略，均可通过设置文档手写配置、无需改代码或重建插件。
- Add a configurable OpenCode session Header generator (`opencodeSession.format`). With the switch on and no `format` configured, the Host now sends a deterministic `ses_` value bound to the DSH session in the canonical OpenCode Zen shape: `ses_` + 12 hex characters (a 48-bit millisecond timestamp minted once per session) + 14 Base62 characters (an 80-bit SHA-256 digest of the normalized DSH session id). The value is stable within one DSH session, distinct per session (including each subagent run), and its 14-character suffix survives DSH restarts. To keep up with upstream format changes, the generator supports `ses-derive` / `passthrough` / `template` / `expression` / `script` modes, a `time: firstUse | hash` timestamp source, and `validate` / `onInvalid` checks — all configurable in the settings document without code changes.
- 新增按 provider/model 的 `user-agent` 覆盖（`opencodeSession.userAgent`）。`llm-pi-ai` 适配器会强制自己的归因 `user-agent` 并删除同名的 provider 配置，因此本插件在请求离开前的最后一层改写该 header：支持路由级 `enabled`、模型级开关与可选的路由级值（优先于总 `value`），默认关闭，未命中的请求保持 DSH 归因 UA 不变。
- Add a per-provider/model `user-agent` override under `opencodeSession.userAgent`. Because the `llm-pi-ai` adapter forces its attribution `user-agent` and strips provider-configured values, this plugin rewrites the header at the last layer before the request leaves: routes can enable the override wholesale (`enabled`), exact models can be toggled, and an optional per-route `value` wins over the master `value`. Off by default; unmatched requests keep DSH's attribution header.

### 变更 / Changed

- OpenCode 会话 Header 的默认发送值从「原始 DSH 会话 ID」改为「符合上游格式的派生 `ses_` 值」；需要旧行为的用户可显式配置 `format: { mode: passthrough }`。
- The default `x-opencode-session` value changes from the raw DSH session id to a derived upstream-compliant `ses_` value; users who need the old behavior can configure `format: { mode: passthrough }`.

### 安全 / Security

- 配置快照导入默认不再应用 provider 的 `baseURL`、`apiKeyEnv`、`headers` 与 `opencodeSession.format.script`：这些属于本机部署接线，导入他人文件不再能改写请求终点或指定本地可执行模块。预览会提示被跳过的项数，并提供默认关闭、不粘滞的高级开关（issue #11）。
- Config snapshot import no longer applies a provider's `baseURL`, `apiKeyEnv`, or `headers`, nor `opencodeSession.format.script`: these are local deployment wiring, so importing someone else's file can no longer redirect requests or name a local module to execute. The preview reports how many entries were skipped and offers a default-off, non-sticky advanced opt-in (issue #11).

## [0.3.0] - 2026-09-16

### 新增 / Added

- 新增「配置备份与方案」：可把 `llm-pi-ai` 与 `dsh-thinking-effort` 两个 namespace 的用户层导出成 JSON 文件，在另一台机器或重装后导入恢复；也可在设置页内保存多份命名方案并切回。导入会显示新增 / 覆盖 / 删除的条数预览，默认使用「合并」（保留文件里没有的 provider），并可在预览中改选「替换」（完全以文件为准）；第一次写入前会自动留存一份可回滚的导入前快照，写入结果需要重启时会列出对应 namespace。整个功能复用现有 Settings 通道，同时支持新版 Remote Settings 与旧版 `connection.api.settings`，不新增依赖。
- Add "Backup and profiles": export the user layer of the `llm-pi-ai` and `dsh-thinking-effort` namespaces as a JSON file and import it on another machine or after a reinstall; save named profiles in the settings page and switch back to them. An import shows an added / overwritten / removed preview, defaults to merge (keeps providers the file omits), and can switch to replace (the file wins) in that preview; a rollback snapshot is kept automatically before the first write, and an apply that needs a restart names the namespaces involved. The feature reuses the existing Settings transport for both modern Remote Settings and the legacy `connection.api.settings`, with no new dependencies.

### 变更 / Changed

- 兼容层的版本映射上界由 `<0.1.6-0` 提升到 `<0.1.7-0`：已发布的 DSH `0.1.6-alpha.1` 经逐项核对后归入既有 modern 能力区间（modern Settings transport、`describe()` 返回 `user` 原始层、全部 15 个网关兼容字段、外部语言包、可选 takeover），不再被判定为未映射版本。
- Map the newest compatibility window to `<0.1.7-0` (was `<0.1.6-0`): the released DSH `0.1.6-alpha.1` was verified field by field to stay inside the existing modern window (modern Settings transport, `user`-layer `describe()` reads, all 15 gateway compat fields, external language packs, optional takeover) instead of being treated as unmapped.
- 发布前的兼容矩阵把最新能力代表从 `dsh-v0.1.5-rc.2` 升级为 `dsh-v0.1.6-alpha.1`，与 `dsh-v0.1.0-rc.7`、`dsh-v0.1.1-rc.2`、`dsh-v0.1.3-alpha.2` 一起构建并执行真实安装与兼容检查；真实浏览器 DOM 探针改在 `0.1.6-alpha.1` 上执行。
- The pre-publish compatibility matrix upgrades its newest capability representative from `dsh-v0.1.5-rc.2` to `dsh-v0.1.6-alpha.1`, built and tested alongside `dsh-v0.1.0-rc.7`, `dsh-v0.1.1-rc.2`, and `dsh-v0.1.3-alpha.2` with the official install and real compatibility checks; the real-browser DOM probe now runs on `0.1.6-alpha.1`.

## [0.2.4] - 2026-09-11

### 修复 / Fixed

- 修复折叠供应商时「模型能力与档位」页面仍显示该供应商的网关兼容性详情面板和保存按钮的问题。现在兼容面板与模型行一样遵循 `providerOpen` 门控，折叠供应商会隐藏整个面板；未保存的兼容性草稿会在重新展开时恢复，不会丢失（[#7](https://github.com/hytime/dsh-thinking-effort/issues/7)）。
- Fix the provider gateway-compat details panel (and its save button) staying visible under a collapsed provider header on the model capabilities settings page. The panel now follows the same `providerOpen` gate as the model rows, so collapsing a provider hides the whole panel; unsaved compat drafts are restored on re-expand and never lost ([#7](https://github.com/hytime/dsh-thinking-effort/issues/7)).
- 兼容层的版本映射覆盖到已发布的 DSH `0.1.5`：`0.1.5-rc.1` / `0.1.5-rc.2` 现在归入既有的 modern 能力区间（modern Settings transport、全部 15 个网关兼容字段、外部语言包、可选 takeover），不再被判定为未知版本。比最新区间更新的版本保持未映射：此时按宿主实际暴露的能力工作，并回退到运行时能力探测，不再静默关闭 takeover。
- Map the released DSH `0.1.5` line in the compatibility layer: `0.1.5-rc.1` / `0.1.5-rc.2` now fall inside the existing modern window (modern Settings transport, all 15 gateway compat fields, external language packs, optional takeover) instead of being treated as unknown. Releases newer than the newest window stay unmapped: they follow the capabilities the host exposes and fall back to runtime capability detection, so takeover is no longer silently disabled.
- 发布前的兼容矩阵新增第四个官方代表版本 `dsh-v0.1.5-rc.2`，与 `dsh-v0.1.0-rc.7`、`dsh-v0.1.1-rc.2`、`dsh-v0.1.3-alpha.2` 一起构建并执行真实安装与兼容检查；真实浏览器 DOM 探针改在最新代表版本上执行。同时让探针适配新宿主的引导流程（工作区对话框可能不出现）（[#9](https://github.com/hytime/dsh-thinking-effort/issues/9)）。
- The pre-publish compatibility matrix builds and tests a fourth official representative, `dsh-v0.1.5-rc.2`, alongside `dsh-v0.1.0-rc.7`, `dsh-v0.1.1-rc.2`, and `dsh-v0.1.3-alpha.2`, using the official install and real compatibility checks; the real-browser DOM probe now runs on the newest representative. The probe also tolerates the newer host's onboarding flow, where the workspace dialog may not appear ([#9](https://github.com/hytime/dsh-thinking-effort/issues/9)).

## [0.2.3] - 2026-09-09

### 变更 / Changed

- OpenCode 会话 Header 开关改为拨动即保存：切换开关时立即写入 `dsh-thinking-effort` Settings namespace，不再需要单独点击保存按钮。界面移除了该保存按钮和未保存标记；打开模型后显示的是已持久化的值。
- The OpenCode session Header switch now saves immediately on toggle: flipping the switch writes the `dsh-thinking-effort` Settings namespace right away, with no separate save button. The save button and unsaved marker were removed from the UI; reopening a model shows the persisted value.

## [0.2.2] - 2026-09-09

### 新增 / Added

- 新增模型级 OpenCode 会话 Header 开关。它默认关闭，只对精确的 `provider/model` 动态发送当前 DSH `sessionId` 作为 `x-opencode-session`，不保存固定值，也不会继承到同一路由的 GPT 或其他模型。已有的 `x-opencode-session` 会被保留，不会被覆盖；该设置支持新版 Remote Settings 和旧版 `connection.api.settings` 两种 Settings transport。
- Add a model-level OpenCode session Header switch. It is off by default and sends the current DSH `sessionId` as `x-opencode-session` only for the exact `provider/model`; it stores no fixed value and does not inherit to GPT or other models on the same route. An existing `x-opencode-session` is preserved and never overwritten; the setting supports both modern Remote Settings and legacy `connection.api.settings` transports.
- 文档补充 Sub2API/CPA 转发、静态 route Header 限制、`api` 协议不变，以及 Host 重启和 Web 刷新要求。
- Document Sub2API/CPA forwarding, the limitation of static route Headers, unchanged `api` protocol selection, and Host restart/Web refresh requirements.

### 修复 / Fixed

- 发布包不再把 `@deepseek-ai/dsh-settings` 作为运行时依赖；Host 直接使用宿主提供的 Settings `installSection` 或旧版 `register` 路径。这样在 `autoInstallPeers: false` 的 DSH profile 中不会引入第二份 Cordis 运行时，也不会因缺失的 peer 解析失败。
- The published package no longer depends on `@deepseek-ai/dsh-settings` at runtime; the Host uses the host-provided Settings `installSection` or the legacy `register` path directly. This avoids introducing a second Cordis runtime and failing peer resolution in DSH profiles with `autoInstallPeers: false`.

## [0.2.1] - 2026-09-08

### 新增 / Added

- 新增：Web 运行时提供 `modelDirectories` 服务时，注册 Composer 的可选 `seat`，按当前 `provider/model` 的宿主已解析 `reasoning.efforts` 显示离散推理档位；模型未声明 `defaultEffort` 时可恢复为「跟随模型默认」。控件使用宿主深浅色主题 token，通过会话模型选择提交，不修改 Settings 文档。
- Add an optional Composer `seat` when the Web runtime exposes `modelDirectories`. It renders host-resolved reasoning efforts for the current `provider/model`, supports **Follow model default**, follows host light/dark theme tokens, and submits through session model selection without mutating the Settings document.
- 新增中英日韩四语设置页、Composer、模型分组折叠和搜索截图画廊。
- Add a four-language screenshot gallery covering Settings, Composer, grouped model selection, and model search.

### 兼容性与界面 / Compatibility and UI

- 将官方 DSH 最新兼容代表更新为 `dsh-v0.1.3-alpha.2`，并扩展现代能力范围至 `<0.1.4-0`。
- Update the official DSH compatibility representative to `dsh-v0.1.3-alpha.2` and extend the modern capability range to `<0.1.4-0`.
- 优化设置页开关、模型编辑行、浅色/深色主题、未选档位圆点和 Follow model default 状态。
- Refine settings switches, model editor rows, light/dark theme states, unselected effort markers, and the Follow model default state.

## [0.2.0] - 2026-09-04

### 新增 / Added

- 新增：网关兼容性支持常用标量字段（`supportsStore`、`thinkingFormat`、`supportsThinkingTokenBudget` 等）的独立配置与自动继承，并按语义分组默认收起。
- Add independent configuration and automatic inheritance for common scalar gateway compatibility fields such as `supportsStore`, `thinkingFormat`, and `supportsThinkingTokenBudget`, grouped by meaning and collapsed by default.

## [0.1.14] - 网关能力映射与可选 takeover / Gateway capability mapping and optional takeover

### 发布兼容矩阵 / Release compatibility matrix

| 顺序 / Order | 官方 DSH 代表 / Official representative | 版本 / Version |
| --- | --- | --- |
| 1 | `dsh-v0.1.0-rc.7` | `0.1.0-rc.7` |
| 2 | `dsh-v0.1.1-rc.2` | `0.1.1-rc.2` |
| 3 | `dsh-v0.1.2-alpha.3` | `0.1.2-alpha.3` |

### 变更 / Changed

- 统一 `version-map.ts` 对 DSH Runtime transport、Gateway compat 字段和 takeover transport 的能力映射，并明确 rc7 不支持 `supportsDeveloperRole`/`maxTokensField`、rc8+ 支持。
- Unify capability mapping for DSH Runtime transports, Gateway compat fields, and takeover transport in `version-map.ts`; rc7 does not support `supportsDeveloperRole`/`maxTokensField`, while rc8+ does.
- 新增 rc7、rc2 和 alpha3 三个能力组合代表的独立加载与真实兼容性验证。
- Add independent loading and real compatibility checks for the rc7, rc2, and alpha3 capability-composition representatives.
- 支持可选的 `dsh-llm-openai-completions` takeover：仅在运行时支持 Gateway compat、目标供应商为自定义 OpenAI 兼容思考网关且 transport 已启用时生效。
- Support optional `dsh-llm-openai-completions` takeover only when the runtime supports Gateway compat, the target provider is a custom OpenAI-compatible thinking gateway, and the transport is enabled.
- Runtime capability detection is authoritative; optional version metadata never overrides detected runtime capabilities.
- 新增 provider 全局 `compat` 默认值和单模型覆盖：catalog 模型使用 `modelOverrides.<model>.compat`，`models[]` 模型使用 `models[].compat`。模型层只覆盖写出的字段，`Auto` 删除当前层字段并恢复 provider 继承；对同一路由（provider）而言，只要同时存在非空的 `models[]` 和非空的 `modelOverrides`，配置就无效，官方 schema 会拒绝该配置，插件对异常数据 fail closed。catalog/modelOverrides 与 `models[]` 两种模型形式都支持设置页单模型编辑；`models[]` 保存使用一个完整的 `providers.<route>.models` 数组 set，保留其他模型、未知字段和其他 compat 字段，不使用数组索引 path op。
- Add provider-wide `compat` defaults and per-model overrides: catalog models use `modelOverrides.<model>.compat`, while `models[]` entries use `models[].compat`. Model fields override the provider field-by-field, and `Auto` deletes the current-layer field to restore provider inheritance; for a given route/provider, any non-empty `models[]` together with any non-empty `modelOverrides` is invalid. The official schema rejects this configuration, and the plugin fails closed for malformed data. Both catalog/modelOverrides and `models[]` models support single-model editing in Settings; `models[]` saves use one complete `providers.<route>.models` array set that preserves other models, unknown fields, and other compat fields instead of an array-index path operation.
- 这些 compat 值只负责控制面配置，不实现外部 transport。
- These compat values configure the control plane only; the plugin does not implement external transport.

## [0.1.13] - 按兼容范围验证 / Range-based compatibility verification

### 变更 / Changed

- 将兼容层的版本诊断从逐版本枚举改为范围判断，并让发布 workflow 每个兼容范围只选择一个官方代表版本。
- Replace per-release compatibility enumeration with range-based version diagnostics, and make the release workflow select one official representative per compatibility range.

## [0.1.12] - 官方 alpha.3 兼容验证 / Official alpha.3 compatibility verification

### 变更 / Changed

- 将官方 DSH 兼容验证基线更新至 `dsh-v0.1.2-alpha.3`，并修正旧版 rc7 标签为官方实际的 `dsh-v0.1.0-rc.7`；Host/Client 运行逻辑保持不变。
- Update the official DSH compatibility baseline to `dsh-v0.1.2-alpha.3` and correct the legacy rc7 tag to the actual official `dsh-v0.1.0-rc.7`; Host and Client runtime behavior is unchanged.

## [0.1.11] - TypeScript 构建迁移与跨版本兼容 / TypeScript build migration and cross-version compatibility

### 变更 / Changed

- 将 Host 和 Client 运行时代码迁移到 TypeScript，并发布构建后的 `lib/index.js`、`lib/client.js` 及声明文件；行为和设置数据格式保持兼容。
- Migrate Host and Client runtime code to TypeScript and publish the built `lib/index.js`, `lib/client.js`, and declaration files; behavior and settings data formats remain compatible.
- 兼容适配器支持显式版本 metadata 或测试输入，但当前 DSH 没有公开的 semver metadata 契约，运行时能力探测是权威来源；未知合法版本按实际能力继续运行。新版 `remote.settings` 和旧版 `connection.api.settings` 均受支持。
- Runtime capability detection is authoritative because current DSH does not expose a public semver metadata contract; an optional version is used only when explicit metadata or test input supplies it. Unknown valid versions use the detected capabilities, and both modern `remote.settings` and legacy `connection.api.settings` are supported.
- 未知版本在所需能力满足时继续运行；能力不足时保持不可用，并继续隐藏不受支持的 `ja/ko` locale 选项。
- Unknown versions continue when required capabilities are present; otherwise the related feature remains unavailable, including hiding unsupported `ja/ko` locale options.


### 修复 / Fixed

- 客户端顶层只硬注入跨版本稳定服务（`slots`、`connection`、`locale`）；新版通过可选 Remote 服务探测（使用 `ctx.get` 并监听 `internal/service`）获取 Settings service，旧版继续回退 `connection.api.settings`。
- The client hard-injects only cross-version stable services (`slots`, `connection`, and `locale`); newer DSH hosts discover the optional Remote Settings service through `ctx.get` and `internal/service`, while older hosts continue using the `connection.api.settings` fallback.
- 没有 Remote provider 的旧版不会因可选 Remote 探测进入 pending。
- Older profiles without a Remote provider do not enter pending because Remote discovery is optional.
- 旧版 DSH 没有外部 locale catalog 时，设置页现在隐藏不可用的 `ja/ko` 选项，避免点击后触发未注册错误。
- On older DSH builds without an external locale catalog, the settings page now hides unavailable `ja/ko` options instead of allowing an unregistered-locale error.

## [0.1.9] - 兼容新版 DSH Remote / Support current DSH Remotes

### 修复 / Fixed

- 适配 DSH `0.1.2-alpha.1` 的 `ctx.remote.settings`，并保留旧版 `connection.api.settings` 回退。
- Adapt to DSH `0.1.2-alpha.1` `ctx.remote.settings` while retaining a legacy `connection.api.settings` fallback.
- 统一新版直接 `ClientResult` 与旧版 RPC 包装响应的读取和写入处理。
- Normalize current direct `ClientResult` responses and legacy RPC-wrapped settings responses.
- 更新日语和韩语 locale 说明，反映 DSH language-pack 动态注册支持。
- Update Japanese and Korean locale documentation for DSH language-pack registration.

## [0.1.8] - 修复子 agent 默认档位注入 / Fix subagent default effort injection

### 修复 / Fixed

- 修复 `agent/request` 未使用全局监听，导致子 agent 请求无法被插件处理。
- Fix the missing global `agent/request` listener that prevented the plugin from handling subagent requests.
- 修复 `llm-pi-ai` 设置命名空间延迟注册时 `subagentEffort` 缓存为空的问题。
- Read the current `subagentEffort` at request time so delayed namespace registration and later settings changes take effect.
- 新增 Host 侧回归测试，覆盖全局监听和实时配置读取。
- Add Host regression tests for global event registration and live settings reads.

## [0.1.7] - 日语和韩语本地化 / Japanese and Korean localization

### 新增 / Added

- 设置页新增 `日本語` 和 `한국어`，并继续支持中文与 English。
- Add Japanese and Korean settings-page localization while retaining Chinese and English.
- 四份语言字典统一由构建脚本校验并生成到客户端 bundle。
- Validate and generate all four locale dictionaries into the client bundle.
- 新增日语和韩语 README、INSTALL、CHANGELOG 文档，并提供四语言互链。
- Add Japanese and Korean README, INSTALL, and CHANGELOG documents with links across all four languages.


### 兼容性 / Compatibility

- 版本升级到 `0.1.7`，设置页版本水印同步显示 `v0.1.7`。
- Bump the package to `0.1.7`; the settings-page watermark shows `v0.1.7`.
- Host 行为、Cordis 组合条目 `thinking-effort`、设置 Slot ID 和运行时 ID 保持不变。
- Host behavior, the `thinking-effort` Cordis composition and settings Slot IDs, and runtime IDs remain unchanged.
- 日语和韩语切换需要 DSH 核心支持全局 locale ID；当前原版 DSH 中这两个选择项暂不可用。
- Japanese and Korean switching requires DSH core global locale IDs; the two entries are not usable on current stock DSH.



### 变更 / Changed

- `README.md` 和 `INSTALL.md` 现在是默认英文文档入口。
- `README.md` and `INSTALL.md` are now the default English documentation entrypoints.
- 中文文档分别移动到 `README.zh.md` 和 `INSTALL.zh.md`，并通过链接手动切换。
- Chinese documentation is provided as `README.zh.md` and `INSTALL.zh.md`, with explicit links for manual switching.
- npm 包文件白名单同步新的文档文件名。
- Update the npm package file list for the renamed documentation files.

## [0.1.5] - 设置页版本信息与中英文支持 / Settings version and bilingual UI

### 新增 / Added

- 在插件设置页右下角增加低对比度版本水印，例如 `v0.1.5`。
- Add a low-contrast version watermark such as `v0.1.5` to the plugin settings page.
- 设置页支持中文和英文，默认优先使用 DSH 的持久化 locale，其次使用浏览器语言，最后回退中文；页面可以手动选择语言，选择会持久化。
- Add Chinese and English support with persisted DSH locale, browser-language detection, and Chinese fallback; the page provides a persistent language selector.
- 中英文语言文件分别维护在 `src/locales/zh.json` 和 `src/locales/en.json`，发布前生成到客户端 bundle。
- Maintain Chinese and English dictionaries separately in `src/locales/zh.json` and `src/locales/en.json`, then generate them into the client bundle before publishing.

### 修复 / Fixed

- 修复模型档位写入路径，避免使用数组下标路径导致 settings schema 校验失败。
- Fix model effort writes that used array-index paths and could fail settings schema validation.
- 按路由整体更新 `models` 和 `modelOverrides` 时保留未编辑的模型字段。
- Preserve untouched model fields when updating `models` and `modelOverrides` by route.
- 修复批量档位预设在多个路由之间互相覆盖的问题。
- Fix batch presets overwriting values across routes.
- 修复设置页刷新后子 agent 自定义线上值丢失的问题。
- Preserve custom subagent wire values after refreshing the settings page.
- 将子 agent 自定义线上值映射回当前模型支持的 DSH 标准档位。
- Map custom subagent wire values back to the DSH effort supported by the selected model.


### 兼容性 / Compatibility

- npm 包、浏览器 loader、宿主和客户端运行时 ID 统一为 `@hytime/dsh-thinking-effort`。
- The npm package, browser loader, host runtime, and client runtime use `@hytime/dsh-thinking-effort` consistently.
- Cordis 组合条目 ID 和设置页 Slot ID 继续使用 `thinking-effort`。
- The Cordis composition and settings Slot IDs remain `thinking-effort`.

### 文档 / Documentation

- README.md 和 INSTALL.md 现在作为英文主文档，中文版本分别为 `README.zh.md` 和 `INSTALL.zh.md`。
- `README.md` and `INSTALL.md` are now the primary English documents; Chinese versions are `README.zh.md` and `INSTALL.zh.md`.
- 补充官方 DSH CLI 的安装、升级、卸载、旧包迁移和验证流程。
- Document official DSH CLI installation, upgrade, removal, old-package migration, and verification.

## [0.1.4] - 运行时 ID 统一与配置修复 / Runtime identity and configuration fixes

### 修复 / Fixed

- 修复模型档位写入、批量预设和子 agent 自定义映射问题。
- Fix model effort writes, batch presets, and custom subagent effort mapping.
- 修复 scoped client bundle 与 DSH loader 注册 ID 不一致的问题。
- Fix the mismatch between the scoped client bundle and the DSH loader registration ID.

### 文档 / Documentation

- 增加官方插件生命周期和旧包迁移说明。
- Add official plugin lifecycle and old-package migration documentation.

## [0.1.3] - 修复 scoped 浏览器 bundle 注册 / Scoped browser bundle registration

### 修复 / Fixed

- 将 `__ModuleLoader__.load` 的注册 ID 从旧的 `dsh-thinking-effort` 改为 `@hytime/dsh-thinking-effort`。
- Change the `__ModuleLoader__.load` registration ID from `dsh-thinking-effort` to `@hytime/dsh-thinking-effort`.
- 修复 scoped npm 包安装后 Web 页面加载插件失败的问题。
- Fix Web plugin loading after installing the scoped npm package.

### 测试 / Tests

- 增加浏览器 bundle 注册 ID 回归测试。
- Add a regression test for browser bundle registration.

## [0.1.2] - 切换 scoped npm 包 / Switch to the scoped npm package

### 变更 / Changed

- npm 包名切换为 `@hytime/dsh-thinking-effort`。
- Rename the npm package to `@hytime/dsh-thinking-effort`.
- `cordis.patch.yml` 的 bundle name 切换为 scoped 包名。
- Update the bundle name in `cordis.patch.yml` to the scoped package name.
- README 和 INSTALL 同步 scoped npm 安装、挂载和卸载命令。
- Update README and INSTALL with scoped npm installation, mounting, and removal commands.

## [0.1.1] - 首次公开发布准备 / First public release preparation

### 变更 / Changed

- 完善 npm 发布元数据，包括 repository、homepage、bugs 和 public access 配置。
- Complete npm publication metadata, including repository, homepage, bugs, and public access settings.
- 重新编写 README，补充使用场景、快速开始、限制和排查说明。
- Rewrite the README with use cases, quick start, limitations, and troubleshooting.
- 补充 GitHub 和 npm 安装入口。
- Add GitHub and npm installation paths.

## [0.1.0] - 初始版本 / Initial release

### 新增 / Added

- 宿主侧自动为缺少 `reasoningEfforts` 的第三方模型补充 `off`、`high`、`max` 默认档位。
- Add host-side `off`, `high`, and `max` defaults to third-party models without `reasoningEfforts`.
- 浏览器设置页支持按模型勾选档位并填写发送给网关的线上值。
- Add a browser settings page for per-model levels and gateway wire values.
- 支持将 DSH 标准档位映射为网关自定义值，例如 `high → ultra`。
- Map DSH levels to gateway-specific values such as `high → ultra`.
- 支持通过快捷预设批量应用档位。
- Add batch effort presets.
- 支持配置子 agent 默认思考强度。
- Add configurable default reasoning effort for subagents.
