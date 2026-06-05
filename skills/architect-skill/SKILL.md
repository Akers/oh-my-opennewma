---
name: {{SENSITIVE:text.0}}
description: {{SENSITIVE:text.1}} - 集成架构设计、架构分析、架构评审三大工作流，提供从需求到文档的完整架构工作指引。当用户需要进行架构设计、架构分析、架构评审、架构文档编写、技术选型、绘制架构图、评审架构方案时触发此skill。
trigger: {{SENSITIVE:text.2}}
---

# Architect - 软件架构师工作台

一体化架构工作平台，覆盖架构设计、架构分析、架构评审全生命周期。

## 快速路由

当本skill被激活时，**立即阅读** `docs/workflow-routing.md` 并根据用户请求路由到对应子工作流：

| 用户意图 | 路由目标 | 文档索引 |
|---------|---------|---------|
| 设计新系统/新模块的架构 | → **sub-1 架构设计** | `docs/architecture-design-guide.md` |
| 分析已有项目的架构 | → **sub-2 架构分析** | `docs/architecture-analysis-guide.md` |
| 评审已有架构设计文档 | → **sub-3 架构评审** | `docs/architecture-review-guide.md` |

## 文档索引

```
skills/architect/
├── SKILL.md                              ← 你正在阅读的入口文件
├── docs/
│   ├── workflow-routing.md               ← 工作流决策树与路由规则
│   ├── architecture-design-guide.md      ← sub-1 架构设计工作流详细指引
│   ├── architecture-analysis-guide.md    ← sub-2 架构分析工作流详细指引
│   ├── architecture-review-guide.md      ← sub-3 架构评审工作流详细指引
│   ├── document-templates.md             ← 架构设计文档与评审文档的模板规范
│   └── sub-skills/
│       ├── svg-generator                 ← 集成的子skill能力名称
│       │   └── SKILL.md                  ← 集成的SVG格式画图能力子skill能力说明与调用指引
│       ├── xml-diagram                   ← 集成的子skill能力名称
│       │   └── SKILL.md                  ← 集成的XML格式画图能力子skill能力说明与调用指引
│       └── integrated-skills.md          ← 集成的子skill能力说明与调用指引
└── scripts/
    ├── doc_scaffold.py                   ← 生成架构文档目录骨架
    ├── diagram_helper.py                 ← Mermaid图表验证与渲染辅助
    ├── review_checklist.py               ← 生成架构评审检查清单
    └── tech_research.py                  ← 技术调研模板生成与结构化收集
```

## 核心原则

1. **最小实现优先** - 能用B/S就不用C/S，能用成熟跨平台方案就不依赖平台构建，能用单体就不用微服务
2. **图表辅助说明** - 简单图表用Mermaid（参考Mermaid语法），复杂架构图用drawio-designer子skill
3. **交互式确认** - 关键决策点必须与用户确认，不自行假设
4. **文档先行** - 所有架构产物最终输出为结构化Markdown文档

## 工具脚本使用指引

所有脚本位于 `scripts/` 目录，运行前请阅读脚本头部注释：

```bash
# 生成架构文档骨架
python3 scripts/doc_scaffold.py --type design --output ./docs/architecture/

# 验证并渲染Mermaid图表
python3 scripts/diagram_helper.py --validate diagram.mmd
python3 scripts/diagram_helper.py --render diagram.mmd --output diagram.svg

# 生成架构评审检查清单
python3 scripts/review_checklist.py --type full --output ./review-checklist.md

# 生成技术调研模板
python3 scripts/tech_research.py --topic "消息队列选型" --output ./tech-research.md
```

详细参数说明请查阅各脚本文件头部的使用指引注释。

## 激活流程

1. 阅读 `docs/workflow-routing.md` 确定子工作流
2. 阅读对应子工作流文档（design/analysis/review）
3. 按需加载 `docs/sub-skills/integrated-skills.md` 中描述的子skill能力
4. 按需使用 `scripts/` 中的工具脚本
5. 文档产出遵循 `docs/document-templates.md` 中的模板规范
