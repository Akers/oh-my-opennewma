# 中国神话意象 Agent 介绍索引

本文档集为 `docs/designs/agents/china-localized-agent-role-design.md` 中定义的 16 个 Agent 编写面向团队使用的介绍文档。它参考 `docs/examples/oh-my-opencode-slim/README.zh-CN.md` 中“认识众神殿”的表达方式：每个 Agent 都有清晰职责，也有便于记忆的角色意象。

这里的神话命名只作为文化化介绍名，不改变工程内部名。配置、权限、路由和测试仍应使用稳定的英文 `name`。

## 命名原则

- 正面形象优先：选取中国神话、传说和民间故事中具有建设、守护、智慧、探索、修复或秩序含义的形象。
- 职责映射优先：神话意象必须服务 Agent 职责，不能为了好听而制造误导。
- 工程名稳定：`orchestrator`、`fixer`、`tester` 等内部名保持不变。
- 权限边界清楚：介绍文档可以有叙事感，但不能模糊“能做什么”和“不能做什么”。
- 本土化但不玄学化：这些名字是团队记忆工具，不是决策依据。实际路由仍以证据、风险、成本和验证为准。

## Agent 总览

| 内部名 | 介绍名 | 神话意象 | 核心定位 | 介绍文档 |
| --- | --- | --- | --- | --- |
| `orchestrator` | 伏羲·总调度 | 伏羲定序 | 编排、分派、收敛、验证 | [orchestrator-fuxi.md](cards/orchestrator-fuxi.md) |
| `field-researcher` | 神农·现场调研 | 神农尝百草 | 真实样本、现场事实、反馈归纳 | [field-researcher-shennong.md](cards/field-researcher-shennong.md) |
| `requirement-analyst` | 女娲·产品需求 | 女娲补天 | 需求澄清、边界修补、验收标准 | [requirement-analyst-nuwa.md](cards/requirement-analyst-nuwa.md) |
| `ontology-steward` | 仓颉·领域本体 | 仓颉造字 | 术语、实体、关系、语义一致性 | [ontology-steward-cangjie.md](cards/ontology-steward-cangjie.md) |
| `explorer` | 千里眼·代码侦察 | 千里眼远观 | 代码定位、文件搜索、实现地图 | [explorer-qianliyan.md](cards/explorer-qianliyan.md) |
| `librarian` | 文曲星·资料研究 | 文曲掌文 | 官方文档、知识库、版本依据 | [librarian-wenquxing.md](cards/librarian-wenquxing.md) |
| `architect` | 风后·架构参谋 | 风后献策 | 架构取舍、风险判断、复杂调试 | [architect-fenghou.md](cards/architect-fenghou.md) |
| `designer` | 织女·体验设计 | 织女织锦 | UI/UX、交互、信息层级、视觉一致性 | [designer-zhinu.md](cards/designer-zhinu.md) |
| `fixer` | 大禹·研发执行 | 大禹治水 | 明确范围内的实现、修复和验证 | [fixer-dayu.md](cards/fixer-dayu.md) |
| `tester` | 后羿·测试验收 | 后羿除患 | 测试策略、缺陷复现、回归验证 | [tester-houyi.md](cards/tester-houyi.md) |
| `security-compliance` | 钟馗·安全合规 | 钟馗守正 | 权限、数据、安全、审计和合规风险 | [security-compliance-zhongkui.md](cards/security-compliance-zhongkui.md) |
| `release-sre` | 哪吒·发布运维 | 哪吒护行 | 发布、灰度、回滚、告警和故障响应 | [release-sre-nezha.md](cards/release-sre-nezha.md) |
| `data-observer` | 羲和·数据观测 | 羲和定时 | 指标、趋势、瓶颈、成本和质量观察 | [data-observer-xihe.md](cards/data-observer-xihe.md) |
| `knowledge-curator` | 魁星·知识沉淀 | 魁星点斗 | 经验、模板、复盘和评测样本沉淀 | [knowledge-curator-kuixing.md](cards/knowledge-curator-kuixing.md) |
| `council` | 三皇·专家会审 | 三皇议事 | 多视角决策、分歧分析、共识收敛 | [council-sanhuang.md](cards/council-sanhuang.md) |
| `observer` | 杨戬·视觉观察 | 杨戬天眼 | 截图、PDF、原型、报表和视觉证据 | [observer-yangjian.md](cards/observer-yangjian.md) |

## 使用方式

日常委派时，建议同时保留工程名和介绍名：

```text
请让 @explorer（千里眼·代码侦察）先定位订单导出逻辑和相关测试。
```

对业务团队说明时，可使用介绍名：

```text
这类需求先交给“神农·现场调研”收集真实样本，再由“女娲·产品需求”整理验收标准。
```

对平台配置、prompt、权限和日志，必须使用内部名：

```jsonc
{
  "agents": {
    "security-compliance": {
      "model": "provider/model"
    }
  }
}
```

## 与职责设计文档的关系

- 本目录负责“介绍”和“记忆”：让团队知道每个 Agent 的气质、场景和边界。
- `docs/designs/agents/china-localized-agent-role-design.md` 负责“制度”和“契约”：定义权限、输入输出、评测和落地路线。
- 后续如果要真正生成 agent prompt 或配置，应以职责设计文档为准，再引用本目录中的介绍名和背景文案。
