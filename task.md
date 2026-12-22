---
spec_id: task-yf27p0mjgggbcyhszehe
title: 税款计算器 Web 系统
status: in_progress
template_id: kb-yf24kk6tq8gbcyht92wn
schema_version: 1
created_at: 2026-12-22
updated_at: 2026-12-22
---

# 任务清单: 税款计算器 Web 系统

## 1. 工程准备

- [x] 1.1 按 design.md §1、§2.1 新建 Vite + React + TypeScript 静态应用、严格类型配置、测试配置和 `.gitignore`。
- [x] 1.2 按 design.md §2.8 安装并锁定最小必要依赖，确认 `dev/build/typecheck/test` 脚本可用。

## 2. 核心实现

- [x] 2.1 按 design.md §1.2、§2.2、§2.5 实现固定规则单一来源、规则完整性校验、BigInt 金额工具及 REQ-003 六步计算。
- [x] 2.2 按 design.md §2.5 实现 8 项输入、适用确认、逐字段/交叉校验、首个错误定位和精确结果快照。
- [x] 2.3 按 design.md §2.6、§2.10、§2.11 实现结果明细、负差额、输入变更失效、重置、规则/计算异常、响应式与 a11y，不引入 i18n 调用、埋点或持久化。
- [x] 2.4 按 design.md §6 添加金额、规则、全部税率边界、七个验收样例和关键页面交互单元测试。

## 3. 验证与收尾

- [x] 3.1 更新 README 与 TEST_SUMMARY 的规则、隐私、AC 映射及验证说明，执行 typecheck、单元测试、构建及可用的页面 smoke test。
- [x] 3.2 按 design.md §5 复核精确性、隐私、异常关闭和响应式风险，检查完整 diff 并勾选全部已完成任务。
- [ ] 3.3 提交并推送 `feat/5e4e3d67-41rv`，回读确认远端可见；若受阻，明确记录本地提交与阻塞原因。
