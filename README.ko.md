# dsh-thinking-effort

직접 선언한 `llm-pi-ai` 모델에 설정 가능한 추론 강도를 추가하고, 서브에이전트 기본값·컨텍스트 압축 정책·Composer 슬라이더를 제공하는 DSH([DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)) 플러그인입니다.

[![npm version](https://img.shields.io/npm/v/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![npm downloads](https://img.shields.io/npm/dm/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![GitHub license](https://img.shields.io/github/license/hytime/dsh-thinking-effort)](https://github.com/hytime/dsh-thinking-effort/blob/main/LICENSE)

[English](./README.md) · [中文](./README.zh.md) · [日本語](./README.ja.md)

## 기능

- **기본 단계** — 사용자 profile에서 선언한 `reasoningEfforts` 없는 모델에 `off`, `high`, `max`를 채웁니다. 카탈로그에서 추론 정보를 상속하는 모델은 유지하고, 조회 실패 항목은 건너뜁니다.
- **모델 편집** — 설정 페이지에서 추론 단계, 게이트웨이 값, 컨텍스트 길이, 입력 기능을 편집합니다.
- **게이트웨이 호환** — provider 또는 모델별로 18개 스칼라 `compat` 필드를 설정합니다. 프로토콜에 따라 표시하며 `Auto`는 상속을 복원합니다.
- **OpenCode 헤더** — pi-ai가 기본 지원하지 않는 구 DSH에서는 모델별 `x-opencode-session` 생성과 `user-agent` 덮어쓰기를 제공합니다. 최신 DSH는 세션 Header를 네이티브로 처리하며 이 스위치를 숨깁니다.
- **컨텍스트 압축** — 모델별 트리거 비율과 보존 비율을 설정합니다. 읽지 않은 도구 결과를 보호하고 모델 전환을 따릅니다.
- **서브에이전트 기본값** — DSH가 명시적 위임이나 네이티브 기본 모델을 이미 선택하지 않은 경우에만 기본 추론 강도와 경로를 적용합니다.
- **Composer 슬라이더** — 루트 행과 Composer 행이 켜져 있고 기본 메뉴의 options/pane 자식 슬롯이 있을 때 기본 추론 강도 행을 대체합니다. 모델 선택과 다른 플러그인의 메뉴 항목은 DSH가 관리합니다.
- **백업 및 프로필** — 설정을 내보내고 가져오며, 이름 있는 프로필을 로컬에 저장합니다.
- **다국어 설정** — 中文·English·日本語·한국어 사전을 포함합니다. 언어 선택기는 호스트가 노출하는 모든 locale을 표시합니다.

## 설치

공식 DSH CLI를 사용하세요. 일반 `pnpm install`은 profile bundle을 등록하지 않습니다.

```bash
# 최신 버전 설치
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort

# 특정 버전 설치
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort@0.4.8

# 업데이트
dsh plugin --profile <profile> update @hytime/dsh-thinking-effort

# 제거
dsh plugin --profile <profile> remove @hytime/dsh-thinking-effort
rm -f "${DSH_HOME:-$HOME/.dsh}/thinking-effort-loaded.json"
```

profile 확인, 이전 패키지 마이그레이션, 설치 검증과 문제 해결은 [설치 안내](./docs/INSTALL.ko.md)를 참고하세요.

## 빠른 시작

1. DSH의 **Settings → Model capabilities and effort**를 엽니다. 같은 편집기는 **플러그인 → @hytime/dsh-thinking-effort → 설정**에도 있습니다.
2. provider 또는 모델을 펼쳐 추론 단계, DSH 단계에 대응하는 게이트웨이 값(예: `high` → `ultra`), 컨텍스트 길이, 입력 기능을 편집합니다.
3. pi-ai가 OpenCode를 기본 지원하지 않는 구 DSH에서는 `x-opencode-session`이 필요한 정확한 모델에 **OpenCode 세션 Header**를 켭니다. 최신 DSH는 이 Header를 네이티브로 처리하므로 해당 스위치를 표시하지 않습니다.
4. **Quick settings**로 프리셋을 적용하거나 **설정 백업 및 프로필**에서 내보내기·가져오기·저장을 수행합니다.
5. Composer로 돌아가 모델을 선택하고 추론 강도 컨트롤을 사용합니다.

## 호환성

**DSH Runtime compatibility:** 지원 호스트(`0.1.7-alpha.1`부터 `<0.4.2-0`까지, `0.4.1-alpha.1`까지 검증)는 `remote.settings`의 entry-config 모델을 사용합니다. 이전 `connection.api.settings` 폴백은 오래된 profile을 위해 선택 사항으로 남습니다. 패키지 루트 Loader 항목이 `Config`와 `thinking-effort` 섹션을 소유하고 설정은 현재 profile의 `cordis.patch.yml`에 저장됩니다. 매핑되지 않은 새 버전은 런타임 capability detection으로 동작하며 `engines.dsh`에 인위적인 상한이 없습니다.

**Gateway Protocol compatibility:** DSH schema, 런타임, 라우트 프로토콜이 노출하는 경우 18개 스칼라 `llm-pi-ai.compat` 필드를 매핑합니다. 선택 사항인 `dsh-llm-openai-completions` transport를 설치하고 활성화하면 조건을 충족하는 사용자 지정 OpenAI 호환 사고 provider를 takeover할 수 있습니다.

<details>
<summary>게이트웨이 호환성 세부 정보</summary>

provider 기본값은 DSH 공식 YAML 구조를 사용하며, provider 단위와 모델 단위 compat 모두 설정 페이지에서 편집할 수 있습니다:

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

필드별로 각 값은 model → provider → base/catalog → protocol 순서로 독립적으로 결정됩니다. URL/hostname은 사용하지 않습니다. `Auto`는 현재 계층의 필드를 삭제해 provider 상속을 복원하고 상속 체인의 다음 값을 사용합니다. 같은 라우트(provider)에서는 비어 있지 않은 `models[]`와 비어 있지 않은 `modelOverrides`를 함께 사용할 수 없습니다. 공식 schema는 이 잘못된 구성을 거부하며 플러그인은 비정상 데이터에서 fail closed로 동작합니다.

catalog/modelOverrides 모델은 대상 필드만 `modelOverrides.<model>.compat`에 기록합니다. `models[]` 모델은 `providers.<route>.models` 전체를 하나의 배열 set으로 저장하며 다른 모델과 필드를 보존합니다. 이 compat 값은 제어면 설정입니다. 게이트웨이 transport를 구현하거나 대체하지 않으며 네트워크 요청은 외부 transport가 담당합니다.

프로토콜 게이트: `openai-completions`는 `supportsMaxOutputTokens`를 제외한 모든 필드, responses 계열 3개 프로토콜은 `supportsDeveloperRole`, `supportsStrictMode`, `supportsLongCacheRetention`, `supportsMaxOutputTokens`, `anthropic-messages`는 `supportsStrictMode`와 `supportsLongCacheRetention`, `bedrock-converse-stream`·`google-generative-ai`·`google-vertex`·`mistral-conversations`는 `supportsStrictMode`만 제공합니다. 알려진 프로토콜에 매칭 필드가 없거나 비어 있지 않은 알 수 없는 `api`이면 모든 필드를 숨기고, `api`가 없을 때만 기존 전체 필드 폴백을 사용합니다.

</details>

## 참고

- `llm-pi-ai` 표준 단계는 `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` 7개입니다. `off`가 아닌 단계에는 게이트웨이 값이 필요하며, 그 값이 토큰 예산과 다를 수 있으므로 게이트웨이 문서를 확인하세요.
- 슬라이더는 루트 행과 Composer 행이 모두 켜져 있어야 동작합니다. DSH는 패키지의 단일 브라우저 bundle을 루트 행에서 로드합니다. 또한 `modelDirectories`와 기본 메뉴의 두 자식 슬롯이 필요합니다.
- Host 변경은 DSH 재시작, 설정·언어·클라이언트 변경은 Web 페이지 새로 고침이 필요합니다. 이름 있는 프로필과 가져오기 전 백업은 플러그인 설정 섹션에 로컬 저장되며 내보내기 파일에 포함되지 않습니다.

## 더 보기

- [설치 안내](./docs/INSTALL.ko.md) · [English](./docs/INSTALL.md) · [中文](./docs/INSTALL.zh.md) · [日本語](./docs/INSTALL.ja.md)
- [변경 로그](./docs/CHANGELOG.ko.md) · [English / 中文](./docs/CHANGELOG.md) · [日本語](./docs/CHANGELOG.ja.md)
- [스크린샷](./docs/SCREENSHOTS.md)

## 라이선스

[MIT](./LICENSE)
