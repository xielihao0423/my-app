# 验证记录：税款计算器 Web 系统

- 日期：2026-12-22
- 工作分支：`feat/5e4e3d67-41rv`
- TEST_STATUS：**PASS**

## AC dry-run 与用例映射

以下验收项均可转化为可执行断言或真实浏览器检查，无「AC 不可执行」阻塞。`App.test.tsx`、`validation.test.ts`、`tax.test.ts`、`money.test.ts` 内的注释回指对应 REQ。

| 验收项 | dry-run 判定 | 用例 / 检查 | 结果 |
|---|---|---|---|
| REQ-001.1 | 可断言适用范围及排除文案 | App「初始不展示结果…」 | PASS |
| REQ-001.2 | 可断言版本、S1～S6 链接、安全打开和估算边界 | App「初始不展示结果…」 | PASS |
| REQ-001.3 | 可断言未确认时拒绝并聚焦 | App「未确认场景时…」；validation「要求主动确认…」 | PASS |
| REQ-001.4 | 可注入缺档/冲突规则并断言 fail-closed | tax「固定计税规则」；App「规则不完整时…」 | PASS |
| REQ-002.1 | 可遍历 8 个字段构造空值 | validation「要求 %s 必填」 | PASS |
| REQ-002.2 | 可遍历负数、科学计数、千分位、符号及多余小数 | money「金额解析」；validation 非法格式；App「非法金额…」 | PASS |
| REQ-002.3 | 可断言月份边界、非法格式及 D=5000×M | validation 月份用例；tax 样例；App 自动减除费用/结果明细 | PASS |
| REQ-002.4 | 可构造 E>I 及其他扣除>I | validation 两个交叉规则用例；App 双字段错误 | PASS |
| REQ-002.5 | 可断言错误定位、原文保留、无结果 | App「非法金额保留全部输入…」 | PASS |
| REQ-002.6 | 可构造大数及规则/计算异常 | validation/tax 大数用例；App「计算异常…」 | PASS |
| REQ-003.1 | 可精确断言六步计算顺序 | tax「REQ-003 验收样例」「先得到 C 再依次减 R 和 P」 | PASS |
| REQ-003.2 | 可对每档上限及上限+0.01 元断言税率 | tax「税率档边界与计算顺序」 | PASS |
| REQ-003.3 | 可构造扣除后负数并断言 T=0、r=3% | tax「扣除合计大于收入时…」 | PASS |
| REQ-003.4 | 可构造 B<0 并断言 W=0 及说明 | tax 负差额金样；App「负差额展示 B…」 | PASS |
| REQ-003.5 | 可对 7 个金样精确比较 T/档/C/B/W | tax「REQ-003 验收样例」 | PASS |
| REQ-004.1 | 可断言 W 与 C/T/D/r/Q/R/P 来自同一快照 | App「成功展示本期税额…」 | PASS |
| REQ-004.2 | 可断言非年度汇算及估算边界 | App「成功展示本期税额…」 | PASS |
| REQ-004.3 | 可断言负 B 和暂不退税说明可见 | App「负差额展示 B…」 | PASS |
| REQ-004.4 | 可遍历全部 8 字段及确认变化 | App「修改 %s 后立即隐藏旧结果」 | PASS |
| REQ-004.5 | 可注入计算异常并断言通用错误、无部分结果 | App「计算异常保留输入…」 | PASS |
| REQ-005.1 | 可检查无登录按钮和身份字段 | App「初始不展示结果…」 | PASS |
| REQ-005.2 | 可断言重置后全部初始值与反馈清除 | App「重置恢复初始值…」 | PASS |
| REQ-005.3 | 可在真实浏览器计算后刷新并检查输入/结果/存储 | 浏览器 smoke：收入/月份为空、确认未选、结果不存在、Storage 为空 | PASS |
| REQ-005.4 | 可静态检索 URL/日志/存储/分析调用并检查刷新后 URL | 运行时触点检索无命中；URL 始终为 `/`，无查询参数 | PASS |
| UX §5.4 | 可检查标签、焦点、live region 和页面横向尺寸 | App 组件测试；360/768/1440px 浏览器检查 | PASS |
| NFR §7.1 | 可断言 half-up、大数与重复计算一致性 | money/tax 精度与大数用例 | PASS |
| NFR §7.2 | 可检查敏感数据边界、原始异常与依赖漏洞 | 静态扫描、浏览器检查、`npm audit` | PASS |
| NFR §7.3 | 可验证可复现构建、固定版本及无数据回滚 | `npm run build`；design.md §4；无数据库/迁移 | PASS |

## NFR A0 裁定与留痕

组织未提供 `tiers.yaml` / `touchpoints.yaml`，Spec 也未声明数字档位；本轮按代码触点和 Spec §7 执行语义门禁，不虚构覆盖率百分比或灰度流量阈值。

| 维度 | 裁定 | 证据与处理 |
|---|---|---|
| nfr-unit-test | 启用 | 新增全部代码路径；上表逐条 AC 映射、反例拒绝与金样测试 |
| nfr-integration-test | `skip-verified-no-touchpoint` | 无对外 API、SDK、DB、消息或跨仓契约 |
| nfr-observability | 启用（隐私评审） | Spec 明确禁止金额日志/指标；不新增日志，用户可见通用错误，静态确认无 console/遥测 |
| nfr-reliability | `skip-verified-no-touchpoint` | 无服务端、RPC、MQ、缓存或自动外部请求，无重试/超时切面 |
| nfr-performance | `skip-verified-no-touchpoint` | 单次用户触发的同步计算、七档常量查找，无高频/批量/循环 IO；另有大数精度测试 |
| nfr-release | 启用 | lockfile、可复现构建、规则版本单一来源、静态版本回滚；无数据变更 |
| nfr-security | 启用 | 金额输入与税务结果属敏感财务信息，仅保存在当前内存；校验、无注入/鉴权面、依赖审计 |
| nfr-agent-quality | N/A | 交付物为普通 Web 应用，不包含 AI Agent、工具调用或 eval 回路 |

执行顺序：`nfr-unit-test → nfr-security → nfr-observability → nfr-release`。未新增指标清单，因为 Spec 明确禁止埋点；发布观察采用不记录金额的验收样例 smoke test。

## 实际执行结果

| 命令 / 检查 | 结果 |
|---|---|
| `npm run typecheck` | PASS，TypeScript 无错误 |
| `npm run test` | PASS，4 个测试文件、112 项测试全部通过（Vitest 5.1.2） |
| `npm run build` | PASS，Vite 6.4.6 生成 `dist/` |
| `npm audit --omit=dev --json` | PASS，生产依赖 0 个已知漏洞 |
| `npm audit --json` | PASS，升级 Vitest/jsdom 后全部依赖 0 个已知漏洞 |
| 运行时敏感触点检索 | PASS，无 fetch/XHR/sendBeacon、Storage、Cookie、console、危险 HTML/eval、I18n.t |
| 浏览器首月样例 | PASS，I=10000.00、M=1，W=150.00、T=5000.00、C=150.00 |
| 360px 响应式 | PASS，`clientWidth=scrollWidth=360`，无页面级横向滚动 |
| 768px 响应式 | PASS，`clientWidth=scrollWidth=753`（15px 滚动条），无页面级横向滚动 |
| 1440px 响应式 | PASS，`clientWidth=scrollWidth=1425`（15px 滚动条），无页面级横向滚动 |
| 刷新与隐私 | PASS，金额和结果不恢复，localStorage/sessionStorage 为空，URL 无金额参数 |

## 数据分级与发布回滚

- 固定税率、法规标题和官方 URL：公开数据，可打包展示。
- 累计收入、扣除、减免、已预扣税额及计算结果：敏感财务信息；仅存在于当前页面内存，不进入日志、遥测、URL 或持久化。
- 身份、账号、凭据：不收集、不创建。
- 发布产物：`dist/` 静态文件，由 Git commit 和 lockfile 追溯；部署交由 DevOps。
- 回滚：恢复上一正确静态应用版本，无数据库或配置回滚；发现规则错误时停止结果输出，不切换其他税率。

## 未达成项与残余边界

- 无未达成 Spec 验收项。
- 未声明组织量化覆盖率/变异分数门槛，因此不声称达到特定百分比；本轮以逐条 AC 映射和 112 项具体断言作为可核验证据。
- 本节点执行的是定向单元/组件测试和真实浏览器 smoke，不冒充完整跨浏览器 E2E 套件；后续测试节点可继续扩展浏览器兼容性测试。
