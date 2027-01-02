# 변경 로그

- [English / 中文](./CHANGELOG.md)
- [日本語](./CHANGELOG.ja.md)
- [한국어](./CHANGELOG.ko.md)

`@hytime/dsh-thinking-effort`의 각 공개 버전에 포함된 기능, 수정 사항 및 사용자 영향을 기록합니다.

버전 번호는 [Semantic Versioning](https://semver.org/)을 따릅니다.

## [Unreleased]

### 호환성 / Compatibility

- 호환성 검증 기준을 `0.4.1-alpha.2`로 올렸습니다: 배포 매트릭스의 `compatibility-latest` 호스트를 `dsh-v0.4.1-alpha.2`로 바꾸고, 4개 언어 README/INSTALL의 "검증" 표기를 맞추고, `tests/compat.test.ts`와 `tests/client-registration.test.ts`에 해당 버전 케이스를 추가했습니다. `0.4.1-alpha.2`는 기존 `0.4.1` 윈도우(`0.4.1-0` ~ `<0.4.2-0`)에 속하므로 새 윈도우가 필요 없고, peer 범위 `>=4.3.1-alpha.1 <4.3.2-0`도 cordis `4.3.1-alpha.3`을 이미 포함합니다.
- 업스트림 확인: `0.4.1-alpha.2`는 `alpha.1` 대비 380개 커밋이며 vendored cordis가 `4.3.1-alpha.1`에서 `4.3.1-alpha.3`으로 올라가 `RegistryService` → `ComponentRegistry`, `ReflectService` → `ServiceRegistry`로 이름을 바꾸고, `ctx.get()`의 `strict` 인자를 제거했습니다(미준비 제공자의 값은 호출자가 해당 서비스를 주입한 경우에만 반환). `fiber.inject`는 읽기 전용 getter가 되었고 `fiber.setInject()`가 새로 생겼습니다. 이 플러그인의 `ctx.get()`는 모두 단일 인자이고 `fiber.inject`를 쓰지 않으며, `ctx.on()`의 반환값은 여전히 호출 가능한 `Disposable`이고 `std:timer` 키도 변하지 않았습니다. 새 업그레이드 가이드는 `cordis-fiber-inject` 하나뿐이며 이 플러그인에는 해당하지 않습니다. DSH 쪽에서 읽는 면은 `boot/app-boot`만 변경(루트 종료 시 `NOT_LIVE` 처리와 `ctx.reflect.store`의 내부 접근)되었고, 나머지 10개 의존 패키지와 `plugin-compatibility`는 `alpha.1`과 바이트 단위로 동일합니다.

## [0.4.8] - 2027-01-01

### 호환성 및 수정 / Compatibility and fixes

- 모델 편집기의 OpenCode 세션 Header 스위치는 실행 중인 DSH/pi-ai가 아직 네이티브로 지원하지 않는 경우에만 표시합니다. DSH `0.2.0-rc.2`부터 pi-ai가 `x-opencode-session`을 직접 보내므로 설정 페이지에서 이 스위치를 숨기고, 구 호스트나 `__DSH_BOOT__.release` 메타데이터가 없는 호스트는 기능을 잃지 않도록 계속 표시합니다.

## [0.4.7] - 2027-01-01

### 호환성 및 수정 / Compatibility and fixes

- `configForms` 저장 시 첫 `form.mutate`에 편집기가 읽은 revision을 전달합니다. 오래된 모델 배열은 호스트가 거부하고 최신 재읽기로 다시 구성해 재시도하므로, 폼 미러의 더 새로운 revision으로 동시 편집을 조용히 덮어쓰지 않습니다.
- 게이트웨이 compat 매핑에 `google-generative-ai`, `google-vertex`, `mistral-conversations`를 추가하고 DSH 0.4.1 프로토콜 게이트에 맞춰 Anthropic에 `supportsStrictMode`를 제공합니다. 알 수 없는 비어 있지 않은 프로토콜은 18개 필드 전체로 폴백하지 않고 `api`가 누락된 경우에만 기존 동작을 유지합니다.
- 압축 범위 선택을 DSH 0.4.1에 동기화했습니다. 읽지 않은 도구 결과와 이를 호출한 assistant는 보존 예산을 넘어도 범위 뒤에 남기며, 응답이 끝났고 도구 짝이 균형인 끝점에서만 자릅니다. pre-step은 `modelSelection`으로 모델 전환을 가격 평가하고, 라우팅된 요청 헤더가 없는 첫 단계는 더 이상 `agent.options`로 추측하지 않습니다.
- 서브에이전트 기본값은 DSH가 이미 명시적으로 선택하지 않은 경우에만 적용합니다. tool-subagent의 `provider`/`model`/`reasoning_effort`, 네이티브 `subagentModelSelection.defaultModel`, 경로 변경, 명시적 추론 강도 표시가 우선하며 부모를 단순히 상속한 자식에는 플러그인 기본값을 적용합니다.
- 슬라이더는 `deepseek-account` / `deepseek-official`에서 `Off`를 숨기는 네이티브 메뉴 규칙을 따르고(모델 기본값이 `Off`인 경우 제외), 현재 강도가 더 이상 제공되지 않으면 원래 값을 표시하는 알 수 없는 위치를 맨 앞에 유지합니다. `composer`는 이제 루트 행에 의존합니다. DSH는 패키지의 단일 브라우저 bundle을 루트 행에서 로드하므로 루트 행을 끄면 슬라이더도 함께 사라집니다.
- 기본 강도 보완은 DSH 0.4.x에서 `llm.resolveModelInfo`를 먼저 확인합니다. 카탈로그 추론 정보가 이미 해석되는 모델은 카탈로그 상속을 유지하고, 조회 실패 항목(pi-ai 1.12에서 삭제된 모델 포함)은 전체 batch 거부를 피하기 위해 건너뜁니다. `llm`이 없는 구 호스트는 기존 동작을 유지합니다.
- 언어 선택기는 호스트 locale snapshot에 등록된 모든 언어를 표시합니다(0.4.1의 `es`/`fr`/`de`/`ru`/`pt` 포함). 호스트가 제공하면 설정 화면은 `configForms.whileServed`를 통해 `llm-pi-ai` 서비스 상태를 따릅니다.
- `opencode`, `compaction`, `subagent`, `migration` 하위 진입점의 중복 `Config` 재수출을 제거했습니다. 6개 컴포넌트 하위 경로에 `./<subpath>/icon`을 추가하고 Cordis peer 범위를 4.2/4.3 프리릴리스 라인까지 확장했으며, `hasSessionRemote()`는 `modelCatalog`가 없는 최신 `remote.session`도 인식합니다.
- 레거시 마이그레이션 모달에 초기 포커스, Tab 트랩, Escape를 Later로 처리, 닫기/언마운트 시 포커스 복원, 열려 있는 동안 배경 `inert`/`aria-hidden`을 구현했습니다. 릴리스 CI에 Node 24 `compatibility-latest` job을 추가하여 공식 `dsh plugin`으로 DSH `0.4.1-alpha.1`에 설치하고 생성된 7개 항목을 검증합니다. 문서도 검증 범위, 프로토콜 게이트, 향후 버전 정책을 갱신했습니다.

## [0.4.6] - 2026-12-31

### 변경 / Changed

- Composer 추론 강도 슬라이더가 활성화되면 범위가 제한된 DOM/CSS로 기본 '추론 강도' 행을 숨기고 비활성화하여 같은 이름의 플러그인 항목만 남깁니다. 숨겨진 행은 기본 메뉴의 방향키 탐색에서도 제외되며, 구성 요소를 끄거나 플러그인을 제거하면 복원됩니다. 고정 기본 추론 강도가 없는 모델에서는 슬라이더 범위 맨 앞에 '기본값' 위치가 추가되어 덮어쓰기를 지우고 모델 기본값을 따르도록 되돌릴 수 있습니다.
- 설정 페이지의 '모델 기능 및 추론 강도' 편집기가 공식 `plugins.bundle.settings` 슬롯을 통해 플러그인 상세 페이지의 설정 탭에도 표시됩니다. 두 위치는 같은 설정 브리지, 데이터 및 저장 동작을 공유합니다.

## [0.4.5] - 2026-12-31

### 수정 / Fixed

- #84 수정: Composer 사고 강도 슬라이더는 더 이상 `conversation.input.model`을 점유하거나 자식 슬롯을 다시 선언하지 않습니다. DSH 기본 모델 메뉴의 `conversation.input.model.options` / `conversation.input.model.pane` 자식 슬롯만 통해 슬라이더 항목과 패널을 추가합니다. 기본 모델 선택기, Agent Team, 다른 플러그인의 메뉴 옵션이 다시 표시됩니다. 플러그인의 추가 항목과 패널은 기본 행과 같은 '추론 강도' 이름을 사용하며, 기존 Composer 컴포넌트 스위치로 제어하고 끄면 기본 행만 남습니다. 슬라이더는 연속 드래그와 방향키 조절을 지원하고 기본 메뉴 안에서 포커스를 유지하며, 닫힌 뒤에는 기본 포커스 복귀 규칙을 따릅니다.

## [0.4.4] - 2026-12-30

### 의존성 및 빌드 / Dependencies and build

- CI의 `pnpm audit --audit-level=high` 게이트를 통과하도록 pnpm 의존성 오버라이드를 올렸습니다: `vite`를 `7.3.7`에서 `7.3.8`로(GHSA-p4f5-76q4-ffq7, critical: 개발 서버를 통한 원격 코드 실행 수정), 새로 `parse5`를 `8.1.1`로 고정(GHSA-wp8c-jm64-5g84, high: 잘못된 하위 서로게이트 쌍으로 인한 서비스 거부 수정). 둘 다 개발 의존성 트리(`vitest` → `vite`, `jsdom` → `parse5`)에만 존재하며 공개 패키지의 런타임 의존성에는 영향을 주지 않습니다. `pnpm audit --audit-level=high`는 이제 0건을 보고합니다.
- `dev`의 CI는 이 audit 게이트에서만 실패했습니다(다른 검사는 모두 통과). 동일한 audit 단계를 포함하는 `main`의 게시 워크플로가 통과할 수 있도록 이번 릴리스에 수정을 포함합니다.


### 호환성 / Compatibility

- 버전 맵에 `0.4.1` 윈도우(`0.4.1-0` ~ `<0.4.2-0`)를 추가하여 `0.4.1-alpha.1`을 포함했습니다. 마이너 버전이며 vendored cordis가 `4.3.0`에서 `4.3.1-alpha.1`로 올라가면서 파이버 아이덴티티와 생존 판정을 이름 바꿨습니다(`fiber.uid` → `fiber.id`, `state === ACTIVE` → `isReady`, `isDisposed` 신설). 또한 `ctx.plugin()`이 하던 역할을 맡는 `ctx.use()`가 추가됐습니다(옛 이름은 폐기 예정 별칭으로 남음). 이 플러그인이 호출하는 `ctx.get`, `ctx.inject`, `ctx.effect`, `ctx.on`, `ctx.timeout`의 형태와 의미는 변하지 않았고 `std:timer` 키도 다시 이동하지 않았습니다. DSH 측 읽기 면은 변경 없거나 cordis 내부의 이름 변경뿐입니다: `plugin-compatibility`(설치 게이트)는 `0.4.0-rc.2`와 바이트 단위로 동일하고, `settings`의 8줄은 `fiber.state → !fiber.isReady` 및 `fiber.uid → fiber.id`(이 플러그인은 읽지 않음), `llm-pi-ai`의 `catalog.ts` / `index.ts`는 미변경(`compatProfile`과 모든 `COMPAT_GATE`가 같은 18개 필드를 제공), `client/ui-slots`·`client/store`는 바이트 단위로 동일하며, `api/settings-controller`·`api/remotes`·`client/connection`·`client/locale`·`client/ui-model-selection`·`boot/app-boot`의 변경은 같은 cordis 생존·플러그인 이름 변경입니다. `0.4.1-alpha.1`에서 추가된 17개 업그레이드 가이드 중 이 플러그인이 쓰는 인터페이스를 건드리는 것은 없습니다.

- **수정: cordis 4.3.0은 내장 timer 서비스를 `std` 네임스페이스로 이동했습니다(키 `timer` → `std:timer`).** 공식 `0.4.0-alpha.2` 업그레이드 가이드 `cordis-std-timer`는 `timer`를 주입하는 플러그인이 더 이상 활성화되지 않는다고 명시합니다(`root.get('timer')`는 `undefined`). 이 플러그인의 `src/index.ts`, `src/entries/migration.ts`, `src/entries/compaction.ts`는 정적 `inject: [..., 'timer']`를 가지고 있어서, DSH 0.4.0-alpha.2 이후(4.2.2-alpha.4 / 4.3.0)에서 cordis가 해당 엔트리를 영원히 대기 상태로 두고 플러그인 전체가 조용히 활성화되지 않았습니다. 이제 `withTimerService(ctx, scope => ...)`를 사용합니다: 정적 `inject`는 `settings`(와 `llm`)만 남기고, `apply` 안에서 `std:timer`와 `timer` 각각에 대해 동적 `ctx.inject`를 한 번씩 발행하며, **먼저 도착한 쪽이 승리**합니다(첫 콜백이 `started` 플래그를 세우고 다른 하나는 no-op). cordis는 서비스가 늦게 도착해도 대기 중인 동적 `ctx.inject`를 깨우므로 로드 순서에 의존하지 않습니다. 두 키 모두 없는 호스트에서는 동작이 그대로입니다. `settings`, `llm` 키는 변하지 않았고 `plugin-compatibility`는 `0.4.0-alpha.1`과 바이트 단위로 동일합니다.

- 버전 맵에 `0.4.0` 윈도우(`0.4.0-0` ~ `<0.4.1-0`)를 추가하여 `0.4.0-alpha.1`을 포함했습니다. 마이너 버전이며 vendored cordis가 `4.2.1`에서 `4.2.2-alpha.3`으로 올라갑니다: Cordis는 연결 서비스 키를 `.`에서 `:`로 변경하고(`remote.session` → `remote:session`, `connection.authentication` → `connection:authentication`, `uiSession.sessionStatus` → `uiSession:sessionStatus`), 임시 호환 레이어(patch P19)로 `inject`, `ctx.get()`, `ctx.set()`, `ctx.provide()`, `ctx.isolate()`, `ctx.intercept()` 등 모든 서비스 키 표면에서 `.`을 `:`로 조용히 정규화하므로 이 플러그인의 점 표기 읽기는 계속 해석됩니다. **다만 `internal/service` 이벤트의 `serviceName`은 `ReflectService.notify`가 발화 전에 정규화하여 콜론 형식이 되므로**, 이 플러그인의 두 곳 점 비교(`settings-ui`의 설정 슬롯 마운트, `composer`의 지연 서비스 도착 시 seat 등록)를 두 표기법 모두를 받아들이도록(`remote.settings` / `remote:settings`, `remote.session` / `remote:session`) 수정했습니다. 그 외 읽기 면은 변경 없거나 추가만입니다: `plugin-compatibility`(설치 게이트)와 `settings`, `client/store`, `client/ui-slots`는 `0.3.0-rc.4`와 바이트 단위로 동일하고, `api/settings-controller`는 모델 카탈로그에 선택적 `auxiliarySlots`/`auxiliaryAutomatic`을 추가하며, `client/ui-settings` 슬롯 계약은 주석만 변경, `llm-pi-ai`의 `index.ts`는 주석만 변경이고 `COMPLETIONS` 게이트는 동일한 18개 필드를 계속 제공합니다(이 플러그인이 매핑하지 않는 `thinkingConfig`, `requiresToolCallId`만 추가). `boot/app-boot`는 `credentials`를 필수 서비스로 추가하고 telemetry 헬퍼를 추가하지만 이 플러그인은 읽지 않습니다.

## [0.4.3] - 2026-12-12

- 버전 맵에 `0.3.0` 윈도우(`0.3.0-0` ~ `<0.3.1-0`)를 추가하여 `0.3.0-alpha.1`을 포함했습니다. 마이너 버전이지만 이 플러그인이 읽는 면은 움직이지 않았습니다: `plugin-compatibility`(`engines.dsh` 설치 게이트)는 `0.2.3-alpha.4`와 바이트 단위로 동일하고, vendored cordis는 `4.2.0-alpha.3`에서 `4.2.0-alpha.4`로 올라가지만 **소스 변경 없음**(매니페스트 버전만), `settings`는 JSDoc 주석 한 곳만 변경, `llm-pi-ai`의 `index.ts`는 미변경이므로 `compatProfile`과 모든 `COMPAT_GATE`가 이 플러그인이 매핑하는 18개 필드를 계속 제공합니다. `client/store`, `client/ui-slots`, `client/ui-settings`, `boot/app-boot`, `api/settings-controller`는 모두 바이트 단위로 동일합니다. pi-ai catalog 변경 한 가지를 언급합니다: `supportsMidConvoSystemMessages`와 `supportsMidConvoToolChanges`의 기본 정책이 `withhold`에서 `offer`로 바뀝니다. 둘 다 이 플러그인의 편집 가능 집합에 없어 18개 필드에는 영향이 없지만, 향후 노출하려면 명시적으로 추가해야 합니다.

### 호환성 / Compatibility

- 已在运行中的 `0.3.0-rc.1` 宿主上实测，不只依据 alpha：设置面板正常渲染，供应商下 12 个模型可展开，模型卡片内的 7 档思考档位与按模型压缩阈值均可编辑并显示「已保存」，控制台没有本插件的报错。该版本线唯一的破坏项是 `@deepseek-ai/dsh-client-ui-rewind` 移除，与本插件无关。一处需要记录的差异：`0.3.0` 的客户端服务目录只剩 `layout`、`locale`、`sessions`、`slots`、`theme`、`timer`、`uiWorkspace`、`workspaces`，本插件可选探测的 `ctx.configForms` 已不再提供——这是设计内的降级，`formFor` 不挂载后每次保存都走 `remote.settings`，即 0.1.7 之前的老宿主路径，功能不减。
- Verified on a live `0.3.0-rc.1` Host rather than only against the alpha: the settings panel renders, the 12 models under the provider expand, the seven effort levels and the per-model compaction ratios inside a model card are editable and report "saved", and the console carries no error from this plugin. The only break on that line is the removal of `@deepseek-ai/dsh-client-ui-rewind`, which this plugin does not touch. One difference worth recording: the `0.3.0` Client Service catalogue is down to `layout`, `locale`, `sessions`, `slots`, `theme`, `timer`, `uiWorkspace` and `workspaces`, so the optional `ctx.configForms` this plugin probes is no longer provided — a designed degradation, where an absent face leaves `formFor` off and every save goes through `remote.settings`, the path a pre-0.1.7 host already used, with no loss of function.

- 버전 맵에 `0.2.3` 윈도우(`0.2.3-0` ~ `<0.2.4-0`)를 추가하여 `0.2.3-alpha.1` / `0.2.3-alpha.2`를 포함했습니다. 이 라인은 vendored cordis를 `4.1.0`에서 `4.2.0-alpha.1`로 올립니다: `ctx.root`가 심볼 키 `ctx[Context.root]`로 바뀌고, `Fiber`는 더 이상 `Context.intercept`를 직접 시딩하지 않으며, `EventsService`는 오류 메시지에 이벤트 이름을 붙입니다. 이 플러그인은 그중 어느 것도 사용하지 않습니다 — apply된 context에서 `settings`, `fiber`, `get`, `inject`, `timeout`, `on`, `effect`만 읽고, `inject`는 문자열 배열로 선언합니다. DSH 측에서 이 플러그인이 읽는 면은 변경되지 않았거나 추가만 되었습니다: `plugin-compatibility`는 `0.2.2-rc.5`와 바이트 단위로 동일(설치 게이트 불변), `settings`는 내부 한 줄만 변경, `client/ui-slots`는 선택적 `module` 필드 추가, `client/ui-settings`는 선택적 owner props 타입 추가, `client/store`는 catch 바인딩 하나를 이름만 변경했습니다. pi-ai의 `compatProfile`과 모든 `COMPAT_GATE`는 변경되지 않아 편집 가능한 18개 필드는 그대로입니다.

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

### 추가

- 플러그인 아이콘을 추가했습니다. `package.json`이 `icon: "./icon.svg"`를 선언하며, 플러그인 카드, 상세 페이지, 컴포넌트 행에 이 아이콘이 표시되고 기본 도형으로 대체되지 않습니다. 아이콘은 36×36 자체 포함 SVG(그라디언트 트랙과 링 모양 손잡이, 플러그인의 사고 강도 단계에 대응)로, `rect`와 `circle` 도형만으로 구성하며 스크립트, 외부 참조, 폰트, 애니메이션이 없어 `<img>` 안에서 렌더링되고 밝은/어두운 테마 모두에서 잘 보입니다.
- Added a plugin icon: `package.json` declares `icon: "./icon.svg"`, and the Plugins page shows it on the bundle card, its detail page, and its component rows instead of falling back to the default artwork. The image is a self-contained 36×36 SVG (a gradient track with a ring thumb, matching the plugin's thinking-effort levels) built from `rect` and `circle` geometry alone, with no scripts, external references, fonts, or animation, so it renders inside an `<img>` and reads in both themes.
- 문서에 실측 스크린샷을 추가했습니다. DSH `0.2.2-rc.1` Web 인스턴스에서 `sub2api` 공급자(15개 모델)를 선언한 실제 `llm-pi-ai` 라우트로 플러그인 아이콘과 "모델 능력 및 사고 강도" 페이지를 촬영했습니다. `docs/SCREENSHOTS.md`를 참고하세요.
- Documentation gained screenshots taken from a live DSH `0.2.2-rc.1` Web instance whose `llm-pi-ai` route declares a `sub2api` provider with 15 models: the plugin icon on the Plugins page and the Model capabilities and effort page, collected in `docs/SCREENSHOTS.md`.

### 修复 / Fixed

- 컨텍스트 압축의 "사용" 스위치를 제거했습니다. 비율 자체가 설정이며, 비워 두면 전역 비율(기본 60%)을 따릅니다. 기존 스위치는 "끄면 컨텍스트 압축이 중지된다"로 읽혔지만, DSH 공식 자동 압축은 이 플러그인의 영향을 받지 않고 자체 임계값으로 동작합니다. 이 플러그인이 제공하는 것은 "더 이른 압축" 한 겹뿐이며 "압축하지 않음"이 아닙니다. `compaction.enabled`를 저장한 문서는 그대로 로드되며 이 필드는 무시됩니다.
- Removed the Context compaction on/off switch: the percentages ARE the configuration, and empty fields follow the global ratio (60% by default). The old switch read as "turn context compaction off", but DSH's own automatic compaction is unaffected by this plugin and keeps running at its own threshold — this plugin only offers an EARLIER pass, never "no compaction". Documents that already stored `compaction.enabled` still load; the field is ignored.
- 압축 임계값과 유지 비율, 서브에이전트 기본 모델을 입력 시 자동 저장으로 변경하고 각각의 저장 버튼을 제거했습니다. 두 비율은 입력이 멈춘 시점에 한 번의 쓰기로 전송되며, 잘못된 조합(유지 비율이 임계값 이상, 숫자로 해석할 수 없는 값)은 입력을 유지한 채 이유를 그 자리에 표시하고 기록한 뒤 되돌리지 않습니다. 서브에이전트 공급자와 모델은 짝이 완성되면 한 번 기록하며, "상위 세션 상속"을 선택하면 unset으로 지웁니다.
- The compaction ratios and the subagent default model now save as you type, and their Save buttons are gone. The two percentages commit as one write once typing pauses; an invalid pair keeps its text and explains itself in place rather than being written and rolled back. The subagent provider/model pair commits once complete, and choosing **Inherit parent session** clears it with an unset.
- 컴포넌트 스위치가 이제 설정 페이지를 실제로 제어합니다. 7개 컴포넌트는 하나의 클라이언트 번들을 공유하므로 비활성화해도 설정 카드가 계속 렌더링되고 변경도 반영되지 않았습니다. 클라이언트는 호스트가 보고하는 활성 상태에 따라 각 면을 렌더링하고 호스트의 `plugin-manager/changed`를 구독하므로, 플러그인 페이지에서 스위치를 전환하면 페이지를 새로고침하지 않고도 카드가 나타나거나 사라집니다. 의존 관계도 반영됩니다. 루트를 끄면 의존하는 모든 컴포넌트가 함께 꺼지고, 설정 패널을 끄면 그것이 제공하는 OpenCode·압축·서브에이전트·마이그레이션 설정이 함께 꺼집니다. Composer 시트는 이 플러그인의 호스트 측에 의존하지 않으므로 독립적으로 유지됩니다.
- Component switches now actually control the settings page: the seven components share one client bundle, so a disabled component used to keep rendering its card while its settings did nothing. The client now renders each surface from the enablement the Host reports and subscribes to `plugin-manager/changed`, so toggling a row in the plugin page adds or removes its card without a page refresh. Dependencies apply too: turning off the root component takes every component that depends on it, and turning off the settings panel takes the OpenCode, compaction, subagent and migration configuration it hosts; the Composer seat stays independent because it does not depend on this plugin's host half.
- 게시 패키지에 이전 빌드의 잔여물이 섞이지 않습니다. 빌드 전에 `lib/`를 비우므로 오래된 공유 청크가 `files`의 glob으로 tarball에 포함되지 않습니다. CI의 구문 검사는 두 개의 옛 경로만이 아니라 `package.json`의 `exports`가 선언한 모든 엔트리를 대상으로 합니다.
- The published package no longer carries leftovers from a previous build: `lib/` is cleared before compiling, so a stale shared chunk cannot be swept into the tarball by the `files` glob. The CI syntax check now covers every entry the manifest's `exports` declares instead of the two legacy paths only.

### 变更 / Changed

- 지원하는 최소 DSH 버전을 `0.1.0-rc.7`에서 `0.1.7-alpha.1`로 올리고 `engines.dsh`와 `@deepseek-ai/dsh` peer 범위도 함께 좁혔습니다. `0.1.7`은 entry-config 설정 모델의 시작이며 이 플러그인이 현재 지원하는 가장 오래된 호스트입니다.
- Raised the minimum supported DSH version from `0.1.0-rc.7` to `0.1.7-alpha.1`, tightening both `engines.dsh` and the `@deepseek-ai/dsh` peer range. `0.1.7` is where the entry-config settings model begins and is now the oldest host this plugin supports.
- 구버전만을 위한 호환 레이어를 제거했습니다. 버전 대응표의 rc.7 / rc.8 / 0.1.2 / 0.1.3 / 0.1.6 다섯 개 기능 윈도를 하나로 통합하고, `namespace` 설정 모델(`register` / `installSection` / `get` / `settings/updated` 이벤트)을 코드에서 삭제했으며, `readSettingsSection`은 `describe()`에서만 투영합니다. 릴리스 workflow의 호환 매트릭스도 다섯 개 공식 대표에서 하나(`0.1.7-alpha.1`)로 축소했습니다.
- Removed the compatibility layer that only served the older releases: the version map's five capability windows (rc.7, rc.8, 0.1.2, 0.1.3, 0.1.6) collapsed into one, the `namespace` settings model (`register` / `installSection` / `get` and the `settings/updated` event) is gone from the code, and `readSettingsSection` projects from `describe()` alone. The release workflow's compatibility matrix shrank from five official representatives to one (`0.1.7-alpha.1`).

## [0.4.0] - 2026-11-07

### 추가

- 설정 페이지에 **기본 추론 강도 자동 보완** 스위치를 추가했습니다. 기본적으로 켜져 있습니다. 끄면 시작 및 설정 변경 시 자동 검사와 쓰기를 중단하지만 기존 값은 삭제하지 않으며, 다시 켜면 즉시 검사합니다.
- 모델별 컨텍스트 압축 임계값을 추가했습니다. 설정 페이지에서 각 모델에 "압축 임계값"과 "최근 컨텍스트 유지" 두 가지 비율을 설정할 수 있습니다. 플러그인은 각 단계 시작 전에 `ctx.tokenMeter`로 압력을 측정하고 `ctx.llm.resolveModelInfo()`로 모델 용량을 조회하며, 임계값을 넘으면 도구 호출 짝이 맞는 표면 범위를 선택해 공식 `compactRegion()`을 호출합니다. 재정의가 없는 모델은 전역 비율(기본 60%)을 따릅니다. 플러그인은 자체 압축 백엔드를 마운트하지 않고 `compaction-basic`의 `modelPolicies`도 쓰지 않습니다. Web 프로필에서 이 백엔드는 각 agent preset의 isolate 렐름 안에 있으므로 호스트 측은 `ctx.get('agentPresets').serviceFor(agent, 'compaction')`을 통해서만 실제 인스턴스에 접근할 수 있습니다. 기본 60%는 공식 80%보다 낮아 둘이 경쟁하지 않고 중첩됩니다. 플러그인이 먼저 압축하고, 공식 자동 정책이 그다음 측정하는 표면은 이미 자체 임계값 아래입니다.
- 서브에이전트 기본 모델을 추가했습니다. "서브에이전트" 카드에서 provider/model을 선택하면 플러그인이 `agent/created` 단계에서 공식 `agent.model.select()`를 통해 적용하며, 이때 `reasoningEffort`를 전달하지 않아 선택한 모델이 자체 기본 사고 강도를 사용합니다. 이어서 기존 `subagentEffort` 로직이 새 라우트에 대해 사용자 정의 와이어 값 매핑을 다시 해석합니다. 선택하지 않으면 부모 세션의 라우트를 계속 상속합니다. `agent/request` 단계에서는 provider/model을 변경하지 않으며(공식 계약이 금지합니다), 설정된 라우트가 적용되지 않은 경우 에이전트당 한 번만 경고를 기록합니다.

### 참고 / Notes

- 두 기능 모두 `@deepseek-ai/dsh-*` 패키지에 대한 정적 의존성을 추가하지 않습니다. 이 플러그인의 워크스페이스에서는 해당 패키지를 해석할 수 없으며, 타입 전용 import도 `pnpm run build`를 실패시킵니다. 압축 서비스, 토큰 미터, LLM 용량 조회, 도구 페어링 균형 검사는 모두 `ctx.get()` 덕 타이핑으로 읽거나 이 저장소 안에서 다시 구현했습니다.

## [0.3.12] - 2026-10-31

### 호환성

- 최신 버전 맵 상한을 `0.2.3-0`으로 확장했습니다. `0.2.1-rc.5`의 플러그인 사용 API는 `0.2.1-rc.4`와 같으며, Chat 추론 본문 Slot에 추가된 `rawText`는 이 플러그인이 사용하지 않습니다. `0.2.2-alpha.2`에서도 설정 컨트롤러, `configForms`, `plugin-compatibility`는 호환됩니다. 플러그인이 사용하는 모델 디렉터리 면(`directoryFor`, store, `load`, `select`, `{ lastUsed, next }` projection)은 유지되고 추가된 badge/`resolveText`는 공식 선택기 UI에만 사용됩니다. pi-ai의 `supportsMidConvoEffort: 'withhold'`는 설정 가능한 필드를 늘리지 않아 각 gate offer 집합은 19/4/7/1/0이며 플러그인의 18개 필드도 계속 사용할 수 있습니다. 로케일에는 ja/es/fr/de/ru/pt가 추가되며 플러그인은 이미 등록된 ja를 중복 등록하지 않습니다.
- DSH 0.2.2-alpha.2의 모델 선택 계약에 맞췄습니다. `agent/request`에서 추론 강도를 바꿀 수 없으므로 `agent.model.select()`를 제공하는 Host에서는 `agent/created` 중 Subagent 기본 강도를 기록하고, 이전 Host에서는 `agent/request`를 fallback으로 사용합니다. Cordis peer 범위에 DSH 0.2.2-alpha.2가 사용하는 `4.0.6-alpha.1`도 포함했습니다.
- pi-ai route-level 기본값은 `defaultContextWindow`가 262144에서 1000000으로, `defaultMaxTokens`가 32768에서 128000으로 변경되었습니다. 이 플러그인은 모델에 명시된 `contextWindow`만 편집하며 route 기본값을 설정에 기록하지 않습니다.
- cordis peer의 전체 커버리지와 `engines.dsh` 값의 이유를 명시했습니다. DSH `0.1.7`부터 `0.2.1-rc.5`는 cordis 4.0.5, `0.2.2-alpha.2`/`0.2.2-alpha.3`은 4.0.6 프리릴리스, `0.2.2-rc.1` 이후는 4.1.0으로 빌드됩니다. peer 범위 `^4.0.1 || ^4.0.6-alpha.1`가 모두를 포괄하므로 패키지는 이 호스트들에 설치할 수 있습니다. 이 플러그인은 cordis를 직접 import하지 않고 자체 선언한 최소 `HostContext`를 통해서만 런타임에 접근하므로, 이 peer는 설치 시점 범위이며 런타임 능력 요구 사항이 아닙니다. `engines.dsh`는 의도적으로 넓은 `>=0.1.0-rc.7` 하한을 유지합니다. DSH 호환성 검사는 이 필드만 읽고 cordis peer를 무시하므로, 좁히면 `0.2.2-alpha.2` 이전의 모든 호스트가 비호환으로 판정되지만 플러그인은 그곳에서도 동작합니다.

## [0.3.11] - 2026-10-20

### 수정

- 부모 세션에서 상속한 단계가 이미 포함된 요청에서 Subagent 기본 단계가 무시되던 문제를 수정했습니다. 기존 로직은 이미 존재하는 단계를 모두 명시적 지정으로 간주해 그대로 반환했기 때문에, 부모 세션에서 단계가 선택되고 같은 라우트를 쓰는 Subagent는 설정값을 사용하지 않았습니다. 기본 단계를 설정하지 않은 경우에는 계속해서 요청을 건드리지 않습니다.

### 문서

- "제한 사항"에 단계가 보내는 값이 반드시 토큰 예산을 뜻하지는 않는다는 설명을 추가했습니다. 일부 게이트웨이는 이를 프롬프트 지시로 취급하여 `high` / `max` / `xhigh`를 같은 동작으로 접고, `medium`을 아무것도 말하지 않는 것으로 해석하며, 매개변수가 없을 때 자체 기본값으로 되돌립니다. 이런 게이트웨이에서는 `off` 값을 `none`으로 지정해야 실제로 사고가 비활성화됩니다.

## [0.3.10] - 2026-10-14

### 수정

- 공개 세션 투영을 제공하는 호스트에서는 모델 선택 투영이 잠시 비어도 확인된 선택을 유지합니다. Composer가 전역 기본 모델로 돌아가 추론 단계가 바뀌고 단계 조작이 다른 모델로 전송되는 문제를 수정했습니다. 명시적인 모델 전환은 즉시 반영됩니다.

## [0.3.9] - 2026-10-09

### 변경

- 「모델 능력과 단계」 패널은 저장 후 페이지 맨 위로 강제 스크롤하지 않습니다. 저장이 촉발하는 다시 읽기가 현재 모델 목록을 마운트된 상태로 유지하기 때문에(로딩 자리 표시자는 처음 읽을 때, 아직 아무것도 로드되지 않은 경우에만 표시), 스크롤 위치와 방금 편집한 행이 제자리에 남습니다.
- 성공 알림은 페이지 제목 줄에 인라인으로 들어가는 방식에서 설정 패널 우측 상단에 고정되는 배지로 바뀌었습니다. `position: sticky`를 사용해 수평 방향은 패널 안에 머무르며 수직 방향은 뷰포트 상단에 고정되어, 패널 안에서 어디까지 스크롤해도 계속 보입니다. 약 3초 후 자동으로 사라지며(임의의 항목을 편집하면 알림이 지워지므로 다시 저장하면 다시 표시되고 카운트다운이 리셋됩니다), 콘텐츠 레이아웃 밀림은 없습니다.
- 컨텍스트 길이 입력란에서 `k`(대소문자 구분 없음)를 1024 배로 사용할 수 있게 되었습니다. 예를 들어 `64k`는 `65536`입니다. 저장되는 값은 여전히 정수이며, 검증 메시지에도 이 내용을 반영했습니다.

### 수정

- 모델 선택 패널을 처음 열 때 위치가 잘못 그려지며 깜빡이던 문제를 수정했습니다. 패널을 열면 레이아웃에 참여하던 트리거가 절대 위치 패널로 교체되는데, 위치 지정 effect가 `useEffect`여서 브라우저가 초기 `left: 0` 프레임을 그린 뒤에 측정과 보정 오프셋 기록이 이루어졌습니다. `useLayoutEffect`로 바꿔 그리기 전에 측정합니다. 두 번째 열 때는 측정 결과가 이미 있어 이전에도 보통 재현되지 않았습니다.
- 좁은 화면(휴대폰 세로)에서 설정 카드가 경계를 넘어 가로로 끌어야 전체를 읽을 수 있던 문제를 수정했습니다. 레이아웃이 전부 인라인 `style`로 작성되어 있었고 인라인 스타일은 미디어 쿼리를 가질 수 없어, 고정 너비와 다중 열 그리드가 좁은 화면에서 재배치되지 않았습니다. 설정 페이지 레이아웃을 `settings.module.css`로 옮기고 `dsh-web-mobile`과 같은 브레이크포인트로 재배치합니다. ≤1023px에서 배지 영역의 고정 트랙을 해제하고, ≤767px에서 짝지은 필드를 1열로 만들고 1M 스위치를 별도 행으로 내리며, ≤480px에서 라벨과 컨트롤을 모두 세로로 쌓고 136/140/180px 하한과 154px 배지 트랙을 해제합니다. 카드를 280px 너비로 고정해 실측하면 이전에 넘치던 컨텍스트 길이 행과 입력 능력 행이 더 이상 넘치지 않고, 320px 이상은 변경 전과 같습니다. 이 플러그인 자체 클래스에만 적용되며 `!important`를 쓰지 않아, 코어 UI를 다시 쓰는 `dsh-web-mobile` 등과 충돌하지 않습니다.

## [0.3.8] - 2026-10-07

### 호환성

- 버전 맵 최신 윈도의 상한을 `0.2.1-0`에서 `0.2.2-0`으로 넓혀, DSH `0.1.7`부터 `0.2.1`까지가 검증된 동일 윈도에 들어가도록 했습니다. `0.2.1-alpha.1`은 `0.2.0-rc.2` 대비 이 플러그인이 읽는 모든 API를 파일 단위로 대조했습니다. 설정 컨트롤러, `configForms`, `plugin-compatibility`, 로케일 팩, 모델 디렉터리, `conversation.input.model` 시트 계약(여전히 `{ locked }`), `modelDirectories` / `remote.session` 두 면 모두 바이트 단위로 동일하며, pi-ai는 0.87.1 그대로이고 각 게이트의 offer 집합도 바뀌지 않았습니다(completions 19 / responses 4 / anthropic 7 / bedrock 1, 추가된 `mistral-conversations`는 여전히 0개 필드). 이 릴리스의 파괴적 변경도 이 플러그인에는 닿지 않습니다. `./invariant` 엔트리를 전혀 임포트하지 않고 입력 영역 통계 확장도 등록하지 않으며, 하위 경로 지정자가 아닌 패키지 루트 지정자로 구성되어 있기 때문입니다(새 규칙에서 `package.json`을 읽는 것은 패키지 루트 지정자뿐입니다). 이전에는 `0.2.1`이 어떤 윈도에도 속하지 않아(미매핑) 플러그인은 계속 동작하되 실행 중인 호스트가 보고하는 능력을 따르는 형태로 축소되었습니다. 이제 `0.1.7`과 동일한 검증된 경로를 사용합니다.

### 변경

- 저장소 도구 체인을 npm에서 pnpm으로 이전했습니다. `package-lock.json`을 삭제하고 `pnpm-lock.yaml`과 `pnpm-workspace.yaml`을 커밋 대상으로 바꿨습니다. CI와 게시 workflow는 `pnpm install --frozen-lockfile`, `pnpm run ...`, `pnpm pack`, `pnpm audit`을 사용하며, `setup-node` 캐시는 `pnpm`으로 전환했습니다. lockfile 캐시와 감사 게이트는 그대로 유지합니다. workflow 가드 `test:release`도 Pull Request 단계 CI에 추가되어, 게시 workflow의 구조 검증이 병합 전에 검사됩니다.

### 보안

- 이전 후 pnpm에서 감사를 다시 실행해 `source-map-js`를 1.2.1에서 1.2.2로 올리고(개발 의존성 `jsdom`이 전이적으로 가져옵니다) `vitest`를 3.2.7에서 4.1.11로 올렸습니다. 후자는 `tinypool`에 의존하지 않게 되어 critical 2건을 해소합니다. `pnpm audit --audit-level high`는 현재 0건입니다. `undici`는 이전 전부터 7.30.0이었고 이번에 변경하지 않았습니다. 모두 devDependencies이며 게시 패키지의 런타임 의존성 그래프(`schemastery`와 `yaml`뿐)에는 들어가지 않습니다. 선택적인 `--provenance`와 OIDC 게시 경로는 pnpm 11이 네이티브로 구현하며 workflow에서도 유지합니다.

## [0.3.7] - 2026-10-01

### 수정

- 좁은 화면에서 Composer 생각 패널이 화면 밖에 위치하던 문제를 수정했습니다. 패널은 트리거의 오른쪽 가장자리에 고정되어 왼쪽으로 336px 펼쳐지므로, 휴대폰에서 모델 버튼이 화면 왼쪽 가장자리에 붙어 있으면 패널 대부분이 화면 밖으로 나가 슬라이더를 사실상 누를 수 없었습니다. CSS의 `min(336px, 100vw - 32px)`는 너비만 제한할 뿐 시작 위치는 제한하지 못합니다. 이제 패널을 열 때 트리거의 실제 위치를 한 번 측정합니다. 원래 앵커 위치가 화면에 들어가면 그대로 유지하고(데스크톱 동작은 완전히 동일), 들어가지 않을 때만 패널을 `[16px, 뷰포트 너비 - 16px]` 범위로 클램프하며, 창 크기 조절과 페이지 스크롤 시 다시 계산합니다.

### 보안

- 개발 의존성 `jsdom`이 전이적으로 끌어오는 `undici`를 7.29.0에서 7.30.0으로 올려, `npm audit`이 보고하던 고위험 항목(TLS 인증서 검증 우회 GHSA-w293-vg96-wgc3 등 2026-09-29 자문 묶음)을 해소했습니다. 이들은 devDependencies이며 게시 패키지의 런타임 의존성 그래프(`schemastery`와 `yaml`뿐)에는 들어가지 않으므로 플러그인 사용자에게 노출되지 않습니다. 다만 CI의 `npm audit --audit-level=high`는 `quality` 잡 안에 있고 `publish`가 이에 의존하므로, 수정하지 않으면 다음 릴리스가 차단됩니다. `@vitest/mocker`의 moderate 2건은 남아 있으나 수정에 `vitest@5`(파괴적 변경)가 필요해 이번 범위에서 제외했습니다.

### 호환성

- 버전 맵 최신 윈도의 상한을 `0.1.8-0`에서 `0.2.1-0`으로 넓혀, DSH `0.1.7`부터 `0.2.0`까지가 검증된 동일 윈도에 들어가도록 했습니다. `0.2.0-rc.2`는 `0.2.0-rc.1` 대비 이 플러그인이 의존하는 API를 파일 단위로 대조했습니다. 설정 컨트롤러, `configForms`, `plugin-compatibility`, 로케일 팩, 모델 디렉터리는 바이트 단위로 동일하고 pi-ai의 `compatProfile`도 바뀌지 않았습니다. 해당 릴리스가 추가한 `mistral-conversations` 프로토콜은 `COMPAT_GATES`에서 필드를 0개만 제공하고 `llm-pi-ai`의 `PROTOCOLS`에도 없어, 설정된 라우트가 이를 지정할 수 없으므로 플러그인의 18개 필드 집합은 영향을 받지 않습니다. 이전에는 `0.2.0`이 어떤 윈도에도 속하지 않아(미매핑) 플러그인은 계속 동작하되 실행 중인 호스트가 보고하는 능력을 따르는 형태로 축소되었습니다. 이제 `0.1.7`과 동일한 검증된 경로를 사용합니다.

## [0.3.6] - 2026-09-29

### 추가

- DSH `0.1.3-alpha.2`는 세 가지 게이트웨이 호환 필드——`thinkingTokenBudgetField`(completions), 숫자형 `vllmPriority`(completions), `supportsMaxOutputTokens`(Responses)——를 추가했습니다. 플러그인은 다른 compat 필드와 마찬가지로 이를 노출하고 기록하므로, `0.1.3-alpha.2` 이상에서 설정할 수 있는 스칼라 필드가 15개에서 18개로 늘었습니다. `supportsMaxOutputTokens`는 Responses 프로토콜에서만 제공되므로 `openai-completions`는 더 이상 모든 필드를 제공하지 않습니다(해당 필드를 제외한 17개를 제공합니다).
- 설정 페이지의 쓰기는 DSH `0.1.7` 이상에서 `ctx.configForms`의 공식 직렬화 쓰기 큐와 revision 펜스를 거칩니다. 이전에는 패널이 "충돌 후 다시 읽고 한 번만 재시도"하는 로직을 직접 들고 있었지만, 공식 폼 서비스 자체가 직렬 큐, 버전 펜스, 거부 후 다시 읽기를 갖추고 있으므로 첫 쓰기는 더 이상 패널이 마운트 시 읽은 revision으로 스스로 펜스를 걸지 않습니다(폼이 자체적으로 추적하는 revision으로 펜스를 겁니다). 다만 재구성에는 폼 스냅샷이 갖지 않은 완전한 설명자(인벤터리의 `value.providers`, 편집 가능한 compat 필드의 `schema`)가 필요하므로 쓰기가 거부되면 여전히 다시 읽어 한 번만 재구성합니다. `0.1.0-rc.7`부터 `0.1.6`까지의 이전 호스트에는 이 서비스가 없어 기존 `describe` / `mutate` 경로를 그대로 유지하며 동작은 전혀 바뀌지 않습니다(기존 충돌 재시도 포함). 새 경로에서 쓰기가 거부되면 UI에는 일반적인 "저장 실패" 문구가 표시됩니다. 폼의 `mutate`는 불리언만 반환해 그대로 보여줄 호스트 메시지가 없기 때문입니다. 이유를 지어내거나 성공한 척하는 것보다 실패를 그대로 보고하는 편이 정직합니다.


### 호환성

- `peerDependencies`에 `@deepseek-ai/dsh >=0.1.0-rc.7`(기존 `engines.dsh`와 동일한 범위)을 `optional`로 선언했습니다. 이것이 DSH 런타임이 읽는 유일한 버전 호환 선언입니다. `dsh-app-boot`의 `evaluatePluginCompatibility`는 `@deepseek-ai/dsh` / `@deepseek-ai/dsh-*` 형식의 peer만 검사하며, 호환되지 않으면 시작 경로에서 예외를 던집니다. 이전에는 이 플러그인에 해당 peer가 없어 이 검사가 `undefined`를 반환했습니다(즉 버전 선언이 사실상 없는 상태). `optional`은 이 판정을 약화시키지 않습니다(판정 함수는 `peerDependenciesMeta`를 읽지 않습니다). 다만 이것이 없으면 npm이 DSH CLI 의존성 트리 전체를 해석하려 시도하며, 실측에서 300초를 넘겨 멈췄습니다.

### 문서

- 컴포저 좌석 우선순위 설명을 수정했습니다. `conversation.input.model`은 단일 슬롯이며 승자는 우선순위 **오름차순**의 첫 번째 항목입니다. 따라서 `priority: -10`은 공식 모델 선택기를 **의도적으로 덮어쓰는** 것이지 양보하는 것이 아닙니다. 기존 주석과 README는 반대 방향으로 서술하고 있었고 동작은 항상 올바랐으므로, 잘못된 주석에 따라 우선순위가 변경되지 않도록 문구만 수정했습니다.

## [0.3.5] - 2026-09-27

### 수정

- 추론 등급 슬라이더가 한 번의 드래그로 한 단계만 이동하던 문제를 수정했습니다. 공식 모델 디렉터리의 `select()`는 `async` 함수여서 첫 `await` 이전에 동기적으로 상태를 `selecting`으로 만듭니다. 패널은 이를 「처리 중」으로 판단해 네이티브 range를 비활성화했고, 그 이후 브라우저는 같은 드래그의 나머지 입력을 보고하지 않았습니다. 서비스는 연속 선택을 위해 설계되어 있습니다(각 `select()`가 generation을 얻고 최신 응답만 적용되며, 성공과 실패 경로 모두 `pending`을 정리합니다). 따라서 연속控件을 비활성화한 것은 UI 계층의 의미 불일치였습니다. 이제 슬라이더는 패널이 잠겼거나 `select`가 아예 없을 때만 비활성화되고, 이산적인控件(모델 행과 그 선택지)은 기존 처리 중 상태를 유지합니다. 슬라이더는 제어 입력이라 위치는 디렉터리 저장소의 `pending`을 읽습니다. 이는 `select()`가 동기적으로 기록하는, 호스트가 받아들였지만 아직 확인하지 않은 선택이며, 해당 필드가 없는 이전 디렉터리에서는 `current`로 대체됩니다. 앞 절반만 고치면 드래그 도중 슬라이더가 호스트의 낡은 값으로 되돌아가므로 둘 다 필요합니다. 패널은 `pending`을 읽기만 하고 쓰지 않으며, 호스트 저장소의 뷰로 남습니다.

## [0.3.4] - 2026-09-26

### 수정

- 이전 버전에서 도입한 저장 재시도가 동시 변경을 버리는 문제를 수정했습니다. issue #16을 위해 추가한 "충돌 후 재시도"는 쓰기 작업을 그대로 재전송했지만, 모델 추론 강도·능력 쓰기는 패널을 열 때의 스냅샷에서 재구성한 `models` 배열 전체를 담습니다. 충돌 중 다른 쓰기가 같은 배열을 변경한 경우(호스트의 기본 강도 채우기가 모델을 추가했거나, 다른 창이 같은 라우트의 형제 모델을 편집한 경우), 재시도는 오래된 배열로 문서를 덮어써 상대의 결과를 조용히 삭제하거나 되돌렸습니다——원래의 "쓰기 거부"보다 나쁜 결과입니다. 이제 재시도는 단일 경로 쓰기(provider / 모델 compat 단일 필드, OpenCode 세션 스위치, `subagentEffort`)만 그대로 재전송하고, 컨테이너 전체를 담는 쓰기는 재시도 시 다시 읽은 섹션에서 재구성해야 합니다. 재구성 후 대상 모델이 없으면 성공한 척하지 않고 충돌로 보고합니다.

### 수정

- 설정 페이지 저장이 오래된 revision 때문에 영구히 막히는 문제를 수정했습니다(issue #16). 패널은 마운트할 때 revision을 한 번만 읽고 자신의 쓰기가 성공했을 때만 갱신했습니다. 외부 쓰기(기본 모델 전환, 호스트의 기본 강도 채우기, 다른 창)는 동기화되지 않으므로, 패널을 연 뒤 어디선가 한 번 쓰기가 발생하면 이후의 모든 "변경 사항 저장"이 `dsh-settings`에 의해 버전 충돌로 거부되었고 패널은 다시 읽지 않았습니다. 사용자에게는 "설정을 다시는 저장할 수 없다"로 보입니다. 충돌로 판정된 쓰기는 해당 섹션을 다시 읽고 한 번만 재시도하도록 했습니다. 단일 경로 쓰기(provider / 모델 compat 단일 필드, OpenCode 세션 스위치, `subagentEffort`)는 그대로 재전송하고, `models` 배열 전체를 담는 쓰기는 재시도 시 다시 읽은 섹션에서 재구성하므로 동시 변경이 덮어써지지 않습니다. 두 번째도 충돌하면 그대로 보고하여 충돌이 계속될 때 무한히 재시도하지 않습니다.
- 추론 강도를 `off`만 선택했을 때 "변경 사항 저장"을 눌러도 아무 반응이 없는 문제를 수정했습니다(issue #15). 이 구성은 `validateLevels()`가 거부하며(호스트도 `off`만 선언한 모델을 거부합니다), 거부는 페이지 제목 바로 아래, 즉 페이지 맨 위에만 배너를 그려서 아래 모델 카드에서 작업하는 사용자에게는 보이지 않았습니다. 버튼 상태도 바뀌지 않고 진행 표시도 없으며 요청도 전송되지 않아 "버튼이 작동하지 않는다"고 판단할 수밖에 없었습니다. 저장 버튼은 검증에 실패하면 비활성화되고, 이유("추론 강도를 하나 이상 선택하세요" 등)를 버튼 바로 아래에 표시합니다. 쓰기 경로와 버튼 표시 여부는 동일한 검증 함수를 공유하므로 "저장 가능 여부"에 대해 서로 어긋나지 않습니다.
- 중국어 UI에서 모델 메뉴의 공급자 제목이 영어로 표시되는 문제를 수정했습니다(issue #17). 제목은 공급자가 등록한 `displayName`을 그대로 렌더링했고, `deepseek-account`는 영어 `DeepSeek Account`를 등록하므로 플러그인이 DSH 대신 영어화하고 있었습니다. 로그인한 계정 경로는 공급자 id로 현지화 이름에 대응시킵니다(zh `DeepSeek 账号`, en `DeepSeek Account`, ja `DeepSeek アカウント`, ko `DeepSeek 계정`). DSH 기본 모델 메뉴와 같은 규칙입니다. 그 밖의 공급자(사용자가 선언한 게이트웨이 포함)는 등록된 이름을 그대로 유지합니다.
- 모델 좌석 패널과 모델 메뉴가 반투명하여 뒤의 텍스트가 그대로 비치는 문제를 수정했습니다(issue #14). 둘 다 `--dsw-specific-menu`를 사용했지만, 이 토큰은 DSH 코어의 58% 반투명 메뉴 재질이며 코어는 항상 `--dsw-menu-backdrop-filter`와 함께 사용합니다. 단독으로 쓰면 배경이 없어 패널 뒤의 강도 라벨이 그대로 비쳐 보였습니다. 불투명하고 테마를 따르는 표면 토큰 `--dsw-alias-bg-layer-1`(패널)과 `--dsw-alias-bg-layer-2`(그 위에 뜨는 메뉴)로 변경했습니다. 두 토큰 모두 지원되는 모든 DSH 릴리스(0.1.0-rc.7 이상)에서 `body`에 선언되므로 흐림 효과나 코어 내부 속성에 의존하지 않습니다.
- 추론 등급 눈금자가 슬라이더와 일치하지 않고 슬라이더가 양 끝까지 도달하지 못하는 문제를 수정했습니다. 눈금자 행은 flex로 균등 분배되었고 점(pip)은 `i/(n-1)` 기준으로 배치되어, 첫눈과 마지막 눈금자가 각각 반 칸 안쪽으로 어긋나 있었습니다. 이제 두 행이 같은 분수를 읽고 절대 위치로 배치됩니다. 더 근본적으로, 네이티브 range의 thumb는 트랙 안에 통째로 있어야 하므로 중심이 thumb 절반 폭에서 전체 폭을 뺀 thumb 절반 폭 사이에서만 움직일 수 있고, 따라서 양 끝에 도달하지 못했습니다(실측 중심 오차 −3.5~−21.5px). 이제 트랙, 채움, 눈금자 행을 모두 thumb의 절반만큼 안쪽으로 물려 오차가 1px 이내가 되었습니다. 안쪽으로 물리는 것은 padding이 아니라 margin입니다. 절대 위치 자식의 `left: N%` 기준은 포함 블록의 padding box이므로 부모의 padding으로는 전혀 움직이지 않으며, padding을 쓰면 각 눈금자가 여전히 자기 점에서 2~3px 어긋나 있었습니다. 양 끝 눈금자는 각자 바깥쪽 변으로 자신이 속한 점의 바깥쪽 경계에 붙이고 텍스트는 안쪽으로 펼칩니다. 끝의 점은 9px(18px thumb의 절반, 브라우저의 하한)만 안쪽에 있는데 "Max"의 반폭은 12.2px라서 가운데 정렬하면 콘텐츠 영역을 3.2px 넘고, 패널의 여백은 이 비교에서 상쇄되며 글자를 줄여도 9.6px가 필요해 호스트가 정의한 최소 단계보다 작아집니다.
- 모델 메뉴의 그룹 제목이 붙어 있을 때 반투명해지고 그룹을 펼칠 때 행 끝 셰브론이 어긋나는 문제를 수정했습니다. 제목은 애초에 붙어 있지 않아 긴 목록을 스크롤하면 프로바이더 이름이 사라졌고, `background` 단축 속성이 불투명한 배경을 흰색 8% 토큰(`#ffffff14`)으로 대체해 아래 옵션이 비쳐 있었습니다. 이제 제목은 메뉴 자체 여백만큼 오프셋해 붙습니다(`top: 0`은 스크롤포트, 즉 메뉴의 padding box에 고정되므로 메뉴 자신의 여백이 덮이지 않은 채 남습니다), hover 색은 배경을 대체하지 않고 `background-image`로 그 위에 얹습니다. 그룹을 펼치면 목록이 길어지고 Windows의 클래식 스크롤바가 레이아웃 폭을 차지해 콘텐츠 박스가 좁아지며 모든 행의 끝 셰브론이 왼쪽으로 어긋났지만, `scrollbar-gutter: stable`로 폭을 고정했습니다. 메뉴는 호스트의 스크롤바 토큰도 채택해 스크롤바가 페이지가 아니라 메뉴의 일부로 읽히게 했습니다.
- 컴포저 좌석 패널과 모델 메뉴를 DSH 전체 디자인에 맞춥니다. 패널 여백은 공식 컴포저 부동면과 같은 12px가 되고, 두 부동면 모두 `--dsw-radius-lg`로 둥글게 만듭니다(이전에 8px와 6px였고 6px는 호스트의 모서리 단계에 없습니다). 메뉴와 패널은 같은 여백 토큰을 읽습니다. 절대 위치 자식의 inset은 부모의 padding box 기준으로 해석되므로, 하드코딩된 16px는 메뉴를 콘텐츠 가장자리보다 4px 안쪽에 가두었습니다. 패널은 호스트의 콘텐츠 스케일(`dsh-client-ui-theme`이 `body`에 선언)에서 글자 크기를 읽으므로 설정의 글자 크기 설정을 따릅니다. 메뉴 셀은 34px 가운데 정렬 행, 그룹 제목은 16px 행 높이에 11px·굵기 500으로 공식 모델 메뉴에 맞춥니다. 모델 행의 포커스 테두리는 `:focus-within`에서 버튼 자체의 `:focus-visible`로 좁혔습니다(전자는 마우스 입력에서도 발생해 행 전체에 테두리가 생겨 입력창처럼 보였습니다). 모델 행의 셰브론은 두 번째 단계 메뉴가 열려 있는 동안 위로 뒤집힙니다.

## [0.3.3] - 2026-09-23

### 수정

- 새 기능의 버튼 스타일을 수정했습니다. 시작 시 확인 창의 버튼 세 개와 설정 페이지의 「이전 데이터 다시 검사」가 테마가 적용되지 않은 기본 버튼으로 렌더링되어 옆의 동등한 버튼과 뚜렷이 달랐습니다. 이제 이 플러그인 자체의 버튼 프리미티브(높이 28px, 모서리 반경 8px, 중요도에 따른 구분: 마이그레이션이 채워진 기본 동작, 「다시 묻지 않기」가 일반, 「나중에」가 테두리 없음)를 사용하며, 확인 창은 DSH 자체의 대화 상자 표현(반경 24px, 흐림 마스크, 동일한 제목 위계)에 맞추고 후보 행은 고정폭 글꼴로 출처 라벨을 함께 표시합니다.

## [0.3.2] - 2026-09-23

### 변경

- 게시 전 호환성 매트릭스에 `dsh-v0.1.7-alpha.1`(entry-config 설정 모델)을 다섯 번째 공식 capability representative로 추가했습니다. 0.1.7 루트에서는 플러그인이 실제로 로드되는지, 설정 섹션이 게시되는지, 그리고 호스트의 세 가지 동작(`llm-pi-ai`의 `providers`가 volatile로 유지되는지, 경로 쓰기가 사용자 원본 레이어에서 파생되는지, 기본값 보완 자체의 쓰기가 디스크에 반영되는지)을 검증합니다.
- 0.1.7에서 기본값 보완이 다시 쓸 수 없던 문제를 수정했습니다. 이 릴리스는 설정 변경 이벤트를 쓰기 트랜잭션 내부에서 발생시키므로 리스너에서 쓰기를 시작하면 Host가 `HMR transactions cannot be nested`로 거부하고, 그 트랜잭션 컨텍스트는 `AsyncLocalStorage`를 통해 지연 실행으로도 전파됩니다. 이제 보완은 플러그인 적용 시점에 만든 실행 컨텍스트에서 쓰기를 시작하므로, 모델을 추가해도 재시작 없이 기본 추론 강도가 채워집니다.
- 기본값 보완은 이제 사용자 레이어에만 씁니다. 컴포지션 베이스나 스키마 기본값만 제공하는 모델은 보완하지 않습니다(0.1.7의 entry-config 설정 서비스는 해석된 하위 트리를 그대로 디스크에 기록하므로, 그런 모델을 보완하면 `input`, `compat`, `headers`, `thinkingBudgets`, `defaultContextWindow` 같은 스키마 기본값이 설정 문서에 고정됩니다). 건너뛴 개수는 Host 로그에 남습니다.

### 추가

- 설정 페이지에 「세션 값 생성기」 카드를 추가했습니다. UI에서 `opencodeSession.format`의 모든 필드(생성 모드, 타임스탬프 원본, 템플릿 / 표현식 / 스크립트 경로, 검증 정규식, 검증 실패 시 동작)를 읽고 쓸 수 있으므로 설정 문서를 직접 편집할 필요가 없습니다. 카드는 현재 모드에서 쓰는 필드만 표시하고 쓰기 전에 검증합니다. 잘못된 정규식, 빈 템플릿 / 표현식 / 스크립트, 상대 스크립트 경로, 해석할 수 없거나 존재하지 않는 이름을 참조하는 표현식은 이유와 함께 거부됩니다. 이런 값은 호스트 쪽에서 조용히 폴백하므로(정규식은 '검증 없음', 나머지는 파생 값) UI에서 보이지 않으면 오해를 부릅니다. 표현식 검증은 호스트와 같은 파서를 공유합니다. 쓰기는 필드 단위로 이루어지므로 같은 namespace의 다른 설정을 덮어쓰지 않습니다.

- DSH 0.1.7의 entry-config 설정 모델을 지원합니다. 플러그인이 루트 `.volatile()` `Config`를 내보내면서 해당 릴리스에서 설정 폼이 표시됩니다(이전에는 0.1.7에서 `register is missing`으로 로드에 실패했습니다). `0.1.7` 이상의 설정 섹션은 Loader 항목 ID `thinking-effort`이고, `0.1.0-rc.7`부터 `0.1.6`까지는 등록된 namespace `dsh-thinking-effort`를 그대로 사용하며, Client는 실행 중인 Host가 게시한 쪽을 해석합니다. `subagentEffort`는 이 플러그인 자체 설정 섹션으로 옮겨졌습니다. 0.1.7에서는 이전 `llm-pi-ai` 위치를 읽을 수도 쓸 수도 없습니다(그 schema는 `providers`만 선언하므로 다른 경로 쓰기는 배치 전체가 거부되고, 사용자 계층에서도 선언되지 않은 키가 제거됩니다). 따라서 업그레이드 전에 저장한 기본값은 설정되지 않은 것으로 표시되며 플러그인 설정 카드에서 다시 선택해야 합니다. 이전 스냅샷을 가져오면 이 키가 `llm-pi-ai`에서 플러그인 자체 섹션으로 마이그레이션되어, 같은 배치의 providers까지 함께 가져올 수 있습니다. 설정은 `~/.dsh/settings.yaml`이 아니라 현재 profile의 `cordis.patch.yml`에 저장됩니다(`0.1.7`은 이전 파일의 이름을 바꾸고 가져오기를 시도하지만, 이 섹션에서는 그 가져오기가 경고만 남기고 거부되어 값은 `settings.yaml.imported`에만 남습니다).

- 이전 데이터 자동 감지 및 마이그레이션을 추가했습니다. DSH 0.1.7은 `settings.yaml`의 이름을 바꾸고 한 번만 가져오는데, 이전 버전의 플러그인은 그 릴리스에서 로드에 실패했기 때문에 그동안 설정한 사고 강도와 모델 스위치는 `settings.yaml.imported`에만 남아 있습니다. 이제 플러그인은 시작할 때 이 파일(아직 이름이 바뀌지 않은 `settings.yaml`과 실행 중인 `llm-pi-ai` 사용자 레이어 포함)을 검사하고, 마이그레이션할 항목을 찾으면 설정 페이지 위에서 확인을 요청하며, 사용자가 승인한 뒤에만 이전 데이터 값을 플러그인 자체 설정 섹션에 기록합니다. 마이그레이션은 아직 설정하지 않은 값만 채우고 절대 덮어쓰지 않습니다. 기록하기 전에 그 시점의 설정을 「설정 백업 및 프로필」의 롤백 슬롯(`autoBackup`, `sourceProfile: migration`)에 저장하며, 스냅샷과 마이그레이션 값은 같은 쓰기 배치로 기록되므로 '스냅샷만 있고 마이그레이션은 없는' 중간 상태가 생기지 않습니다. 「다시 묻지 않기」를 선택한 뒤에는 이전 데이터가 바뀔 때만 다시 묻습니다.

### 수정

- 실제 호스트에서만 드러나는 두 가지 문제를 수정했습니다. 마이그레이션 성공 후 확인 창이 닫히지 않는 문제(호스트가 반영하기 전의 읽기가 확인을 다시 열었고, 다시 열린 뒤에는 폴링하지 않아 오래된 후보와 활성 버튼이 화면에 남았습니다), 그리고 재시작 시 이미 마이그레이션된 값을 다시 제안하는 문제(플러그인 자체 섹션이 게시되기 전에 검사하여 `declared()`가 보는 사용자 레이어가 비어 있었고, 전체가 미이행으로 간주되었습니다).
## [0.3.1] - 2026-09-19

### 추가

- 설정 가능한 OpenCode 세션 Header 생성기(`opencodeSession.format`)를 추가했습니다. 스위치를 켜고 `format`을 설정하지 않으면 Host는 OpenCode Zen 정규 형태의 결정적 `ses_` 값을 보냅니다: `ses_` + 16진수 12자리(세션마다 한 번 주조되는 48비트 밀리초 타임스탬프) + Base62 14자리(정규화한 DSH 세션 ID의 80비트 SHA-256 다이제스트). 같은 DSH 세션 내에서 값이 일정하고, 다른 세션(각 subagent 실행 포함)마다 다르며, 14자리 접미사는 DSH 재시작 후에도 안정적입니다. 상류 형식 변경에 대응하기 위해 `ses-derive` / `passthrough` / `template` / `expression` / `script` 4가지 모드, `time: firstUse | hash` 타임스탬프 출처, `validate` / `onInvalid` 검증을 설정 문서만으로 변경할 수 있으며 코드 수정이나 재빌드가 필요 없습니다.
- provider/model 단위 `user-agent` 재정의(`opencodeSession.userAgent`)를 추가했습니다. `llm-pi-ai` adapter가 attribution `user-agent`를 강제하고 provider 설정 값을 제거하므로, 이 플러그인은 전송 직전 마지막 레이어에서 헤더를 다시 씁니다. route 단위 `enabled`, 모델 단위 토글, 선택적 route별 `value`(마스터 값보다 우선)를 지원하며 기본값은 꺼져 있고 일치하지 않는 요청은 DSH attribution 헤더를 유지합니다.

### 변경

- `x-opencode-session`의 기본값이 「원시 DSH 세션 ID」에서 「상류 준수 파생 `ses_` 값」으로 바뀌었습니다. 이전 동작이 필요하면 `format: { mode: passthrough }`를 명시적으로 설정하세요.

### 보안

- 설정 스냅샷을 가져올 때 provider의 `baseURL`, `apiKeyEnv`, `headers` 및 `opencodeSession.format.script`를 기본으로 적용하지 않도록 변경했습니다. 이 값들은 로컬 배포 연결 설정이므로 다른 사람이 만든 파일을 가져와도 요청 목적지를 바꾸거나 Host가 실행할 로컬 모듈을 지정할 수 없습니다. 미리보기에는 건너뛴 항목 수가 표시되며, 기본적으로 꺼져 있고 가져올 때마다 초기화되는 opt-in 스위치를 제공합니다(issue #11).

## [0.3.0] - 2026-09-16

### 추가

- 「설정 백업 및 프로필」을 추가했습니다. `llm-pi-ai`와 `dsh-thinking-effort` 두 namespace의 사용자 레이어를 JSON 파일로 내보내 다른 머신이나 재설치 후 가져와 복원할 수 있습니다. 설정 페이지에서 이름 있는 프로필을 여러 개 저장하고 전환할 수도 있습니다. 가져오기는 추가 / 덮어쓰기 / 삭제 건수 미리보기를 표시하며, 기본값은 「병합」(파일에 없는 provider 유지)이고 미리보기에서 「교체」(파일 내용 기준)로 바꿀 수 있습니다. 첫 쓰기 전에는 롤백용 가져오기 전 스냅샷을 자동으로 저장하고, 재시작이 필요한 적용은 대상 namespace를 표시합니다. 기존 Settings 채널을 재사용하므로 최신 Remote Settings와 이전 `connection.api.settings`에서 모두 동작하며 새로운 의존성이 없습니다.

### 변경

- 호환 계층의 버전 상한을 `<0.1.6-0`에서 `<0.1.7-0`으로 올렸습니다. 공개된 DSH `0.1.6-alpha.1`을 항목별로 확인한 결과 기존 modern 능력 범위(modern Settings transport, `describe()`가 반환하는 `user` 원본 레이어, 15개 게이트웨이 호환 필드, 외부 language pack, 선택적 takeover)에 속하므로 더 이상 매핑되지 않은 버전으로 취급되지 않습니다.
- 게시 전 호환 매트릭스는 최신 capability representative를 `dsh-v0.1.5-rc.2`에서 `dsh-v0.1.6-alpha.1`로 올리고, `dsh-v0.1.0-rc.7`, `dsh-v0.1.1-rc.2`, `dsh-v0.1.3-alpha.2`와 함께 빌드하여 공식 설치와 실제 호환성 검사를 수행합니다. 실제 브라우저 DOM 프로브는 이제 `0.1.6-alpha.1`에서 실행됩니다.

## [0.2.4] - 2026-09-11

### 수정

- 공급자를 접었을 때 「모델 능력 및 단계」 페이지에서 해당 공급자의 게이트웨이 호환성 세부 패널과 저장 버튼이 계속 표시되던 문제를 수정했습니다. 호환 패널도 모델 행과 동일한 `providerOpen` 게이트를 따르므로 공급자를 접으면 패널 전체가 숨겨집니다. 저장되지 않은 호환성 초안은 다시 펼치면 복원되며 손실되지 않습니다 ([#7](https://github.com/hytime/dsh-thinking-effort/issues/7)).
- 호환 계층의 버전 매핑이 공개된 DSH `0.1.5`를 포함합니다. `0.1.5-rc.1` / `0.1.5-rc.2`는 기존 modern 능력 범위(modern Settings transport, 15개 게이트웨이 호환 필드, 외부 language pack, 선택적 takeover)에 속하며 더 이상 알 수 없는 버전으로 취급되지 않습니다. 최신 범위보다 새로운 릴리스는 매핑되지 않은 상태로 유지되어 호스트가 실제로 노출하는 능력을 따르고 런타임 능력 감지로 폴백하므로 takeover가 조용히 비활성화되지 않습니다.
- 게시 전 호환 매트릭스에 네 번째 공식 representative `dsh-v0.1.5-rc.2`를 추가하여 `dsh-v0.1.0-rc.7`, `dsh-v0.1.1-rc.2`, `dsh-v0.1.3-alpha.2`와 함께 빌드하고 공식 설치와 실제 호환성 검사를 수행합니다. 실제 브라우저 DOM 프로브는 최신 representative에서 실행하며, 새 호스트의 온보딩(작업 공간 대화상자가 나타나지 않을 수 있음)에도 적응시켰습니다 ([#9](https://github.com/hytime/dsh-thinking-effort/issues/9)).

## [0.2.3] - 2026-09-09

### 변경

- OpenCode 세션 Header 스위치가 토글 즉시 저장되도록 변경했습니다. 스위치를 켜거나 끄면 바로 `dsh-thinking-effort` Settings namespace에 기록되며 별도의 저장 버튼이 필요 없습니다. 저장 버튼과 저장되지 않음 표시는 UI에서 제거되었고, 모델을 다시 열면 저장된 값이 표시됩니다.

## [0.2.2] - 2026-09-09

### 추가

- 모델별 OpenCode 세션 Header 스위치를 추가했습니다. 기본값은 꺼져 있으며 정확한 `provider/model`에만 현재 DSH `sessionId`를 `x-opencode-session`으로 동적으로 전송합니다. 고정 값은 저장하지 않고 같은 route의 GPT 등 다른 모델에도 상속하지 않습니다. 기존 `x-opencode-session`은 유지하며 덮어쓰지 않습니다. 이 설정은 최신 Remote Settings와 이전 `connection.api.settings` Settings transport를 모두 지원합니다.
- Sub2API/CPA 전달, 정적 route Header의 제한, `api` 프로토콜을 변경하지 않는 동작, Host 재시작 및 Web 새로 고침 요구 사항을 문서화했습니다.

### 수정

- 배포 패키지는 런타임에 `@deepseek-ai/dsh-settings`에 의존하지 않습니다. Host는 호스트가 제공하는 Settings `installSection` 또는 이전 `register`를 직접 사용합니다. 이로써 `autoInstallPeers: false` DSH profile에서 Cordis 런타임이 중복 설치되고 peer 해석에 실패하는 문제를 방지합니다.

## [0.2.1] - 2026-09-08

### 추가

- Web runtime이 `modelDirectories`를 제공하면 Composer에 선택적 `seat`를 등록하고 현재 `provider/model`의 Host 해석 `reasoning.efforts`를 이산 추론 강도로 표시합니다. `defaultEffort`가 없는 모델은 「모델 기본값 따르기」를 선택할 수 있으며 Host light/dark theme token을 따릅니다.
- 중국어, 영어, 일본어, 한국어 Settings, Composer, 모델 그룹 접기, 모델 검색 화면의 스크린샷 갤러리를 추가했습니다.

### 호환성 및 UI

- 공식 DSH 최신 호환성 대표를 `dsh-v0.1.3-alpha.2`로 업데이트하고 modern capability 범위를 `<0.1.4-0`까지 확장했습니다.
- Settings switch, 모델 편집 행, light/dark theme, 선택되지 않은 추론 마커와 기본값 따르기 상태를 개선했습니다.

## [0.2.0] - 2026-09-04

### 추가

- `supportsStore`, `thinkingFormat`, `supportsThinkingTokenBudget` 등 일반적인 스칼라 게이트웨이 호환 필드를 개별적으로 설정하고 자동 상속할 수 있으며, 의미별로 그룹화하고 기본으로 접어 둡니다.

## [0.1.14] - 게이트웨이 capability mapping 및 optional takeover

### 게시 호환성 매트릭스

| 순서 | 공식 DSH representative | 버전 |
| --- | --- | --- |
| 1 | `dsh-v0.1.0-rc.7` | `0.1.0-rc.7` |
| 2 | `dsh-v0.1.1-rc.2` | `0.1.1-rc.2` |
| 3 | `dsh-v0.1.2-alpha.3` | `0.1.2-alpha.3` |

### 변경

- `version-map.ts`에서 DSH Runtime transport, Gateway compat 필드 및 takeover transport의 capability mapping을 통일하고, rc7은 `supportsDeveloperRole`/`maxTokensField`를 지원하지 않으며 rc8+는 지원함을 명시했습니다.
- rc7, rc2 및 alpha3 세 capability composition representative를 각각 로드하고 실제 호환성을 검증하는 테스트를 추가했습니다.
- 선택 사항인 `dsh-llm-openai-completions` takeover를 지원합니다. Gateway compat을 지원하는 runtime에서 대상이 사용자 지정 OpenAI 호환 사고 게이트웨이이고 transport가 활성화된 경우에만 적용됩니다.
- provider 전역 `compat` 기본값과 단일 모델 override를 추가했습니다. catalog 모델은 `modelOverrides.<model>.compat`, `models[]` 항목은 `models[].compat`을 사용합니다. 모델 수준은 작성된 필드만 provider 기본값에 대해 덮어쓰며 `Auto`는 현재 계층의 필드를 삭제하고 provider 상속으로 복원합니다. 같은 라우트(provider)에 비어 있지 않은 `models[]`와 비어 있지 않은 `modelOverrides`가 동시에 존재하면 잘못된 구성입니다. 공식 schema는 이 잘못된 구성을 거부하며 플러그인은 비정상 데이터에서 fail closed로 동작합니다. catalog/modelOverrides와 `models[]` 두 모델 형식 모두 Settings의 단일 모델 편집을 지원하며, `models[]` 저장은 배열 인덱스 path op 대신 다른 모델, 알 수 없는 필드 및 다른 compat 필드를 보존하는 `providers.<route>.models` 전체 배열 set 하나를 사용합니다.
- 이 compat 값은 제어면 설정만 담당하며 외부 transport를 구현하지 않습니다.

## [0.1.13] - 호환성 범위 기반 검증

### 변경

- 호환성 어댑터의 버전 진단을 릴리스별 열거에서 범위 판정으로 변경하고, 게시 전 workflow가 각 범위에서 공식 대표 버전 하나만 선택하도록 했습니다.

## [0.1.12] - 공식 alpha.3 호환성 검증

### 변경

- 공식 DSH 호환성 검증 기준을 `dsh-v0.1.2-alpha.3`로 업데이트하고 이전 rc7 tag를 공식 `dsh-v0.1.0-rc.7`로 수정했습니다. Host/Client 런타임 동작은 변경되지 않았습니다.

## [0.1.11] - TypeScript 빌드 마이그레이션 및 버전 호환성

### 변경

- Host와 Client 런타임 코드를 TypeScript로 마이그레이션하고 빌드된 `lib/index.js`, `lib/client.js` 및 선언 파일을 게시합니다. 동작과 Settings 데이터 형식은 호환됩니다.
- 호환성 어댑터는 명시적인 버전 metadata 또는 테스트 입력을 지원하지만, 현재 DSH에는 공개된 semver metadata 계약이 없으므로 런타임 capability detection이 권위 있는 출처입니다. 알 수 없는 유효한 버전은 감지된 capability에 따라 실행하며 최신 및 이전 Settings API를 지원합니다.
- 알 수 없는 버전도 필요한 capability가 있으면 계속 실행합니다. capability가 부족하면 관련 기능을 사용할 수 없는 상태로 두며 지원되지 않는 `ja/ko` locale 항목도 숨깁니다.


### 수정

- 클라이언트 최상위에는 버전 간 안정적인 서비스(`slots`, `connection`, `locale`)만 하드 주입하고, 새 DSH에서는 `ctx.get`과 `internal/service`를 사용해 선택적인 Remote Settings service를 검색하며, 이전 버전에서는 계속 `connection.api.settings`로 fallback합니다.
- Remote provider가 없는 이전 버전도 선택적인 Remote 검색 때문에 pending 상태에 들어가지 않습니다.
- 외부 locale catalog가 없는 이전 DSH에서는 미등록 오류를 피하기 위해 설정 페이지에서 사용할 수 없는 `ja/ko` 항목을 숨깁니다.

## [0.1.9] - 새 DSH Remote 호환성 대응

### 수정

- DSH `0.1.2-alpha.1`의 `ctx.remote.settings`에 대응하고 이전 `connection.api.settings`도 fallback으로 유지합니다.
- 새 직접 `ClientResult`와 이전 RPC 래퍼 응답의 Settings 읽기 및 쓰기를 통합합니다.
- DSH language-pack 동적 등록에 맞춰 일본어 및 한국어 지원 설명을 갱신합니다.

## [0.1.8] - Subagent 추론 강도 주입 수정

### 수정

- `agent/request`를 전역 리스너로 등록하여 Subagent 요청을 확실히 처리하도록 수정했습니다.
- `llm-pi-ai` 설정 namespace가 늦게 등록될 때 `subagentEffort`가 오래된 캐시로 남는 문제를 수정하고 요청마다 현재 값을 읽도록 변경했습니다.
- 전역 이벤트 등록과 설정 실시간 읽기를 검증하는 Host 회귀 테스트를 추가했습니다.

## [0.1.7] - 일본어 및 한국어 현지화

### 추가

- 설정 페이지에 `日本語`와 `한국어`를 추가하고 中文과 English도 계속 지원합니다.
- 4개 locale 사전을 빌드 스크립트로 검증하고 클라이언트 bundle로 생성합니다.
- 일본어와 한국어 README, INSTALL, CHANGELOG를 추가하고 4개 언어 간 상호 링크를 제공합니다.


### 호환성

- 패키지 및 설정 페이지 버전을 `0.1.7`로 업데이트했습니다.
- Host 동작, `thinking-effort` Cordis composition 및 설정 Slot ID, 런타임 ID는 변경하지 않았습니다.
- 일본어와 한국어 전환에는 DSH 코어의 전역 locale ID가 필요합니다. 현재 기본 DSH에서는 이 두 선택 항목을 사용할 수 없습니다.

## [0.1.6] - English 문서를 기본 입구로 변경

- `README.md`와 `INSTALL.md`를 기본 English 문서 입구로 변경했습니다.
- 중국어 문서를 `README.zh.md`와 `INSTALL.zh.md`로 분리하고 명시적인 링크로 전환합니다.
- npm 패키지 파일 목록을 새 문서 이름에 맞게 업데이트했습니다.

## [0.1.5] - 설정 페이지 버전 표시 및 중영 UI

### 추가

- 설정 페이지 오른쪽 아래에 낮은 대비의 버전 표시를 추가했습니다.
- 저장된 DSH locale, 브라우저 언어 및 중국어 fallback을 사용하는 中文과 English 설정 페이지를 추가했습니다.
- locale 사전을 `src/locales/zh.json`과 `src/locales/en.json`으로 분리하고 게시 전에 bundle로 생성합니다.

### 수정

- settings schema 검증에 실패할 수 있던 배열 인덱스 모델 설정 쓰기를 수정했습니다.
- 라우트별로 `models`와 `modelOverrides`를 업데이트할 때 편집하지 않은 모델 필드를 보존합니다.
- 여러 라우트에서 일괄 프리셋이 값을 덮어쓰던 문제를 수정했습니다.
- 설정 페이지 새로 고침 후 Subagent 사용자 지정 전송 값이 사라지는 문제를 수정했습니다.
- 사용자 지정 값을 대상 모델이 지원하는 DSH 표준 단계로 매핑합니다.


### 호환성

- npm, 브라우저 loader, Host 및 Client ID를 `@hytime/dsh-thinking-effort`로 통일했습니다.
- Cordis composition 및 설정 Slot ID는 `thinking-effort`로 유지합니다.

### 문서

- 공식 DSH CLI 설치, 업데이트, 제거, 이전 패키지 마이그레이션 및 검증 절차를 추가했습니다.

## [0.1.4] - 런타임 ID 통일 및 설정 수정

- 모델 단계 쓰기, 프리셋 및 Subagent 사용자 지정 매핑 문제를 수정했습니다.
- scoped Client bundle과 DSH loader 등록 ID 불일치를 수정했습니다.
- 공식 플러그인 수명 주기와 이전 패키지 마이그레이션을 문서화했습니다.

## [0.1.3] - scoped 브라우저 bundle 등록 수정

- `__ModuleLoader__.load` 등록 ID를 `dsh-thinking-effort`에서 `@hytime/dsh-thinking-effort`로 변경했습니다.
- scoped npm 패키지 설치 후 Web 페이지가 플러그인을 로드하지 못하던 문제를 수정했습니다.
- 브라우저 bundle 등록 ID 회귀 테스트를 추가했습니다.

## [0.1.2] - scoped npm 패키지로 전환

- npm 패키지 이름을 `@hytime/dsh-thinking-effort`로 변경했습니다.
- `cordis.patch.yml`의 bundle 이름을 scoped 패키지 이름으로 업데이트했습니다.
- README와 INSTALL의 설치, mount 및 제거 명령을 업데이트했습니다.

## [0.1.1] - 첫 공개 릴리스 준비

- repository, homepage, bugs 및 public access를 포함한 npm 메타데이터를 정리했습니다.
- 사용 사례, 빠른 시작, 제한 사항 및 문제 해결을 포함하도록 README를 개선했습니다.
- GitHub와 npm 설치 경로를 추가했습니다.

## [0.1.0] - 최초 릴리스

- `reasoningEfforts`가 없는 타사 모델에 `off`, `high`, `max`를 추가했습니다.
- 모델별 단계와 게이트웨이 전송 값을 편집하는 설정 페이지를 추가했습니다.
- `high`를 `ultra`와 같은 게이트웨이 전용 값으로 매핑합니다.
- 일괄 추론 강도 프리셋을 추가했습니다.
- Subagent 기본 추론 강도를 설정할 수 있습니다.
