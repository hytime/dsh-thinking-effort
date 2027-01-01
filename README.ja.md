# dsh-thinking-effort

手動で宣言した `llm-pi-ai` モデルに設定可能な推論強度を追加し、サブエージェントの既定値、コンテキスト圧縮ポリシー、Composer スライダーを提供する DSH（[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)）プラグインです。

[![npm version](https://img.shields.io/npm/v/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![npm downloads](https://img.shields.io/npm/dm/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![GitHub license](https://img.shields.io/github/license/hytime/dsh-thinking-effort)](https://github.com/hytime/dsh-thinking-effort/blob/main/LICENSE)

[English](./README.md) · [中文](./README.zh.md) · [한국어](./README.ko.md)

## 機能

- **既定レベル** — 自分の profile で宣言した `reasoningEfforts` 未設定のモデルに `off`、`high`、`max` を補完。カタログから継承できるモデルは変更せず、ルックアップ失敗はスキップします。
- **モデル編集** — 設定ページで推論レベル、ゲートウェイ値、コンテキスト長、入力能力を編集。
- **ゲートウェイ互換** — provider 単位またはモデル単位で 18 個のスカラー `compat` フィールドを設定。プロトコルに応じて表示し、`Auto` は継承を復元。
- **OpenCode ヘッダー** — pi-ai がネイティブ対応していない古い DSH では、モデル単位で `x-opencode-session` を生成し `user-agent` を上書きできます。新しい DSH はセッション Header をネイティブに処理し、スイッチを非表示にします。
- **コンテキスト圧縮** — モデルごとのトリガー率と保持率。未読ツール結果を保護し、モデル切り替えにも追従。
- **サブエージェント既定値** — DSH が明示的な委譲やネイティブ既定モデルを選んでいない場合だけ、既定の強度とルートを適用。
- **Composer スライダー** — ルート行と Composer 行が有効で、標準メニューの options/pane 子スロットがあるとき、標準の推論強度行を置き換えます。モデル選択や他プラグインのメニュー項目は DSH が管理します。
- **バックアップとプロファイル** — 設定の書き出し・読み込みと、ローカルの名前付きプロファイル。
- **多言語設定** — 中文・English・日本語・한국어 の辞書を同梱。言語選択器はホストが公開するすべての locale を表示します。

## インストール

公式 DSH CLI を使用してください。通常の `pnpm install` は profile bundle を登録しません。

```bash
# 最新版をインストール
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort

# 特定バージョンをインストール
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort@0.4.8

# 更新
dsh plugin --profile <profile> update @hytime/dsh-thinking-effort

# 削除
dsh plugin --profile <profile> remove @hytime/dsh-thinking-effort
rm -f "${DSH_HOME:-$HOME/.dsh}/thinking-effort-loaded.json"
```

プロファイルの確認、旧パッケージからの移行、インストール検証、トラブルシューティングは[インストールガイド](./docs/INSTALL.ja.md)を参照してください。

## クイックスタート

1. DSH の **Settings → Model capabilities and effort** を開きます。同じエディターは **プラグイン → @hytime/dsh-thinking-effort → 設定** にも表示されます。
2. provider またはモデルを展開し、推論レベル、DSH のレベルに対応するゲートウェイ値（例: `high` → `ultra`）、コンテキスト長、入力能力を編集します。
3. pi-ai が OpenCode をネイティブ対応していない古い DSH では、`x-opencode-session` が必要な正確なモデルで **OpenCode セッション Header** を有効にします。新しい DSH はこの Header をネイティブに処理するため、このスイッチは表示されません。
4. **Quick settings** でプリセットを適用するか、**設定のバックアップとプロファイル** で設定を書き出し・読み込み・保存します。
5. Composer に戻り、モデルを選んで推論強度コントロールを使用します。

## 互換性

**DSH Runtime compatibility：** 対応ホスト（`0.1.7-alpha.1` から `<0.4.2-0`、`0.4.1-alpha.1` まで検証済み）は `remote.settings` の entry-config モデルを使います。旧 `connection.api.settings` フォールバックは古い profile 向けにオプションで残ります。パッケージのルート Loader エントリが `Config` と `thinking-effort` セクションを所有し、設定は現在の profile の `cordis.patch.yml` に保存されます。未マップの新しいバージョンは実行時 capability detection で動作し、`engines.dsh` に人為的な上限はありません。

**Gateway Protocol compatibility：** DSH schema、実行時、ルートプロトコルが公開する場合に、18 個のスカラー `llm-pi-ai.compat` フィールドをマップします。オプションの `dsh-llm-openai-completions` transport をインストールして有効にすると、条件を満たすカスタム OpenAI 互換の思考プロバイダーを takeover できます。

<details>
<summary>ゲートウェイ互換の詳細</summary>

provider 既定値は DSH 公式の YAML 構造を使います。provider 単位とモデル単位の compat は設定ページから編集できます：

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

フィールドごとに独立して、model → provider → base/catalog → protocol の順で解決されます。URL/hostname は使用しません。`Auto` は現在の層のフィールドを削除して provider の継承を復元し、継承チェーンの次の値を有効にします。同じルート（provider）では、非空の `models[]` と非空の `modelOverrides` は併用できません。公式 schema はこの無効な設定を拒否し、プラグインは異常なデータに対して fail closed します。

カタログ/modelOverrides モデルは対象フィールドだけを `modelOverrides.<model>.compat` に書き込みます。`models[]` モデルは `providers.<route>.models` 全体を 1 回の配列 set で書き戻し、他のモデルとフィールドを保持します。これらの compat 値はコントロールプレーンの設定です。ゲートウェイの transport を実装または置き換えるものではなく、ネットワーク要求は外部 transport が担当します。

プロトコルゲート：`openai-completions` は `supportsMaxOutputTokens` 以外の全フィールド、responses 系 3 プロトコルは `supportsDeveloperRole`・`supportsStrictMode`・`supportsLongCacheRetention`・`supportsMaxOutputTokens`、`anthropic-messages` は `supportsStrictMode` と `supportsLongCacheRetention`、`bedrock-converse-stream`・`google-generative-ai`・`google-vertex`・`mistral-conversations` は `supportsStrictMode` のみを提供します。既知プロトコルに一致するフィールドがない場合、または未知の空でない `api` はすべて非表示です。`api` が欠落している場合だけ従来の全フィールドフォールバックを使います。

</details>

## 注意事項

- `llm-pi-ai` の標準レベルは `off`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max` の 7 つです。非 `off` レベルにはゲートウェイ値が必要で、値はトークン予算とは限りません。ゲートウェイのドキュメントを確認してください。
- スライダーはルート行と Composer 行の両方がオンの場合だけ有効です。DSH はパッケージの単一ブラウザ bundle をルート行から読み込みます。さらに `modelDirectories` と標準メニューの両子スロットが必要です。
- Host の変更は DSH の再起動、設定・言語・クライアントの変更は Web ページの更新が必要です。名前付きプロファイルと読み込み前のバックアップはプラグインの設定セクションにローカル保存され、書き出しファイルには含まれません。

## その他

- [インストールガイド](./docs/INSTALL.ja.md) · [English](./docs/INSTALL.md) · [中文](./docs/INSTALL.zh.md) · [한국어](./docs/INSTALL.ko.md)
- [変更履歴](./docs/CHANGELOG.ja.md) · [English / 中文](./docs/CHANGELOG.md) · [한국어](./docs/CHANGELOG.ko.md)
- [スクリーンショット](./docs/SCREENSHOTS.md)

## ライセンス

[MIT](./LICENSE)
