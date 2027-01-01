# dsh-thinking-effort

为手写声明的 `llm-pi-ai` 模型补充可配置的思考档位，并提供子 agent 默认值、上下文压缩策略与 Composer 滑块。适用于 DSH（[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)）。

[![npm version](https://img.shields.io/npm/v/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![npm downloads](https://img.shields.io/npm/dm/@hytime/dsh-thinking-effort)](https://www.npmjs.com/package/@hytime/dsh-thinking-effort)
[![GitHub license](https://img.shields.io/github/license/hytime/dsh-thinking-effort)](https://github.com/hytime/dsh-thinking-effort/blob/main/LICENSE)

[English](./README.md) · [日本語](./README.ja.md) · [한국어](./README.ko.md)

## 功能

- **默认档位**：为自有 profile 中缺少 `reasoningEfforts` 的模型补上 `off`、`high`、`max`；目录已提供推理信息的模型保持继承，查询失败的条目跳过。
- **模型编辑**：在设置页编辑档位与网关线上值、上下文长度和输入能力。
- **网关兼容**：按 provider 或模型编辑 18 个标量 `compat` 字段，按协议显示可用项，`Auto` 恢复继承。
- **OpenCode 请求头**：在 pi-ai 尚未原生支持的旧版 DSH 上，可按模型生成 `x-opencode-session` 并覆盖 `user-agent`；新版 DSH 会原生处理会话 Header，隐藏对应开关。
- **上下文压缩**：按模型设置触发比例与保留比例，保留未读工具结果，并跟随模型切换。
- **子 agent 默认值**：仅当 DSH 尚未显式委派或使用原生默认模型时应用默认档位与路由。
- **Composer 滑块**：同时开启根组件行与 Composer 组件行，且宿主提供原生 options/pane 子槽时，替换原生模型菜单的推理等级行；模型选择与其他插件菜单项仍由 DSH 管理。
- **备份与方案**：导出/导入配置，并在本机保存命名方案。
- **多语言设置**：内置中文、English、日本語、한국어词典；语言选择器列出宿主实际提供的全部语言。

## 安装

请使用 DSH 官方 CLI；普通 `pnpm install` 不会注册 profile bundle。

```bash
# 安装最新版
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort

# 安装指定版本
dsh plugin --profile <profile> add @hytime/dsh-thinking-effort@0.4.8

# 升级
dsh plugin --profile <profile> update @hytime/dsh-thinking-effort

# 卸载
dsh plugin --profile <profile> remove @hytime/dsh-thinking-effort
rm -f "${DSH_HOME:-$HOME/.dsh}/thinking-effort-loaded.json"
```

profile 确认、旧包迁移、安装验证与排查见[安装指南](./docs/INSTALL.zh.md)。

## 快速使用

1. 打开 DSH **设置 → 模型能力与档位**；同一编辑器也位于 **插件 → @hytime/dsh-thinking-effort → 设置**。
2. 展开 provider 或模型，编辑推理档位、DSH 档位对应的网关值（例如 `high` → `ultra`）、上下文长度与输入能力。
3. 在 pi-ai 尚未原生支持 OpenCode 的旧版 DSH 上，可按需为需要 `x-opencode-session` 的精确模型开启 **OpenCode 会话 Header**；新版 DSH 原生处理该请求头，会隐藏此开关。
4. 用**一键设置**应用预设，或在**配置备份与方案**中导出、导入和保存方案。
5. 回到 Composer 选择模型，使用推理等级控件。

## 兼容性

**DSH Runtime compatibility：** 受支持宿主（`0.1.7-alpha.1` 至 `<0.4.2-0`，已验证至 `0.4.1-alpha.1`）通过 `remote.settings` 使用 entry-config 模型；旧版 `connection.api.settings` 回退仍为旧 profile 保留且可选。包根 Loader 条目导出 `Config` 并拥有 `thinking-effort` 分区，设置保存在当前 profile 的 `cordis.patch.yml`。更新但未映射的版本通过运行时能力探测继续运行，`engines.dsh` 不设人为上界。

**Gateway Protocol compatibility：** DSH schema、运行时与路由协议共同暴露时，插件映射 18 个标量 `llm-pi-ai.compat` 字段。安装并启用可选的 `dsh-llm-openai-completions` transport 后，可以接管符合条件的自定义 OpenAI 兼容思考模型供应商。

<details>
<summary>网关兼容细节</summary>

provider 默认值使用 DSH 官方 YAML 结构；provider 级和模型级 compat 均可在设置页编辑：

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

逐字段独立按 model → provider → base/catalog → protocol 取值，不使用 URL/hostname 探测。`Auto` 会取消当前层字段并恢复 provider 继承，让继承链中的下一层生效。对同一路由（provider），非空的 `models[]` 和非空的 `modelOverrides` 互斥；官方 schema 会拒绝该无效配置，插件遇到异常数据时 fail closed。

catalog/modelOverrides 模型只把目标字段写入 `modelOverrides.<model>.compat`；`models[]` 模型通过一个完整的 `providers.<route>.models` 数组 set 写回，同时保留其他模型和字段。这些 compat 值属于控制面配置。它们不实现或替代网关传输；网络请求仍由外部传输负责。

协议门控：`openai-completions` 提供除 `supportsMaxOutputTokens` 外的全部字段；三个 responses 协议提供 `supportsDeveloperRole`、`supportsStrictMode`、`supportsLongCacheRetention` 和 `supportsMaxOutputTokens`；`anthropic-messages` 提供 `supportsStrictMode` 与 `supportsLongCacheRetention`；`bedrock-converse-stream`、`google-generative-ai`、`google-vertex` 和 `mistral-conversations` 只提供 `supportsStrictMode`。已识别协议若没有匹配字段，或 `api` 非空但未知，会隐藏全部字段；只有缺少 `api` 时保留旧的全字段回退。

</details>

## 注意事项

- `llm-pi-ai` 提供 `off`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max` 七档。非 `off` 档需要网关值；该值不一定是 token 预算，请查看网关文档。
- 滑块同时要求根组件行与 Composer 组件行开启：DSH 从根行加载包级唯一浏览器 bundle；还要求宿主提供 `modelDirectories` 和原生菜单两个子槽。
- 宿主变更需重启 DSH；设置、语言和客户端变更需刷新 Web 页面。命名方案与导入前备份保存在插件设置分区，不会随导出文件迁移。

## 更多

- [安装指南](./docs/INSTALL.zh.md) · [English](./docs/INSTALL.md) · [日本語](./docs/INSTALL.ja.md) · [한국어](./docs/INSTALL.ko.md)
- [更新日志](./docs/CHANGELOG.md) · [日本語](./docs/CHANGELOG.ja.md) · [한국어](./docs/CHANGELOG.ko.md)
- [界面截图](./docs/SCREENSHOTS.md)

## 许可证

[MIT](./LICENSE)
