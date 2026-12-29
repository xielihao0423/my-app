# 验证记录：Web 计算器（基础版）

- 日期：2026-12-28（最近更新：2026-12-29，见第 7 节）
- 工作分支：`xlh1222`（基线 `main` @ `baea3ad`）
- 运行环境：Node `v26.15.1`、npm `11.21.3`、macOS（Apple Silicon）；浏览器验证使用 agent-browser `0.27.0` 驱动本机 Chrome（CDP，无头）
- TEST_STATUS：**PASS**

## 1. 标准命令结果（实际执行）

| 命令 | 结果 | 说明 |
| --- | --- | --- |
| `npm ci` | PASS | 依赖按 `package-lock.json` 安装（沙箱环境使用临时 `--cache /tmp/npm-cache-xlh1222`，不影响仓库与锁文件） |
| `npm run typecheck` | PASS | `tsc --noEmit` 无错误（strict、`noUnusedLocals`、`noUnusedParameters`） |
| `npm run test` | PASS | **5 个测试文件、162 个用例全部通过**：`calculator.test.ts` 35 个、`App.test.tsx` 33 个（含回滚重做新增 4 个）；基线保留的 `money/tax/validation` 三个套件 94 个同样通过 |
| `npm run build` | PASS | `tsc --noEmit && vite build` 成功：30 modules，`dist/index.html 1.39 kB`（含内联 favicon）、CSS `4.58 kB`（gzip 1.68 kB）、JS `232.25 kB`（gzip 72.50 kB） |

仓库无 lint / 格式化 / E2E 脚本，未虚构对应结果。

## 2. 验收标准映射（Spec Traceability）

| # | 验收标准 | 自动化覆盖 | 真实浏览器复核 | 结果 |
| --- | --- | --- | --- | --- |
| 1 | 360×800 与 1280×720 下表达式、结果、全部控件可见，无重叠/横向滚动 | App 测试断言 18 个控件存在 | CDP 实测两视口 `scrollWidth=innerWidth`、无纵向溢出；18 个按键 `getBoundingClientRect` 全部在视口内且 ≥36px；截图人工核对 | PASS |
| 2 | `12+3=15`、`7-2=5`、`6×8=48`、`9÷4=2.25` | `calculator.test.ts` it.each 4 例；`App.test.tsx` 按钮序列 4 例 | 浏览器点击套件同名 4 例通过，表达式分别显示 `12+3`、`7-2`、`6×8`、`9÷4` | PASS |
| 3 | `2+3×4=20`（非 14） | 纯函数与组件测试均断言 `20` 且 `not.toBe("14")`，表达式保留 `2+3×4` | 浏览器套件 `left-to-right` 通过 | PASS |
| 4 | `0.1+0.2=0.3`；重复小数点不产生非法数字 | 小数精度、重复小数点、`.5+.25=0.75` 用例 | 浏览器套件 `float`、`repeat-dot`、`leading-dot` 通过 | PASS |
| 5 | `8÷0=` 显示明确错误、无 Infinity/NaN；清空后 `8÷2=4` | 错误态文案、`role="alert"`、错误态输入冻结、清空恢复用例 | 浏览器实测 `8÷0` → `除数不能为 0`，结果节点 `role=alert`；C 后 `8÷2=4`；错误态截图核对 | PASS |
| 6 | 清空恢复初始；退格删最后一位；初始退格无异常 | 初始态、退格、退格至空、删除运算符、结果/错误态退格忽略用例 | 浏览器套件 `backspace`、`backspace-empty` 通过 | PASS |
| 7 | Enter/Backspace/Esc 与按钮行为一致 | 组件测试覆盖 `Enter`、`=`、`Backspace`、`Escape`、`c/C`、未声明按键忽略、Ctrl+C 不拦截 | 浏览器派发真实 `KeyboardEvent` 经 `window` 监听完成 `9 / 4 Enter = 2.25`、Backspace、Esc、c 共 4 项断言 | PASS |
| 8 | 等号后数字新算、运算符续算 | `12+3=7→7`、`12+3=+5=→15+5=20` 用例 | 浏览器套件 `after-equals-digit`、`after-equals-op` 通过 | PASS |
| 9 | 重复等号、连续运算符、退格至空不崩溃/白屏 | reducer 压力序列与组件 `expect(() => {...}).not.toThrow()` | 浏览器 20 项交互套件全部通过；超长操作数（12 位+12 位）实测无横向滚动、无按键与显示区重叠，BigInt 结果 `1122334454556` 正确 | PASS |

浏览器内一次性验收套件共 **20 项断言，passed=20 / failed=0**（脚本经 `agent-browser eval --stdin` 在已构建的 `vite preview` 页面执行；每次点击后等待 React 刷新再读取 DOM）。

## 3. 视口与布局实测数据

| 视口 | document scrollWidth | 横向滚动 | 纵向滚动 | 卡片尺寸 | 控件 |
| --- | --- | --- | --- | --- | --- |
| 1280×720 | 1280 | 无 | 无（scrollHeight=720） | 400×478，top=121 / bottom=599 | 18 个，全部在视口内 |
| 360×800 | 360 | 无 | 无（scrollHeight=800） | 331×540，top=130 / bottom=670 | 18 个，全部在视口内，最小按键约 68×64 |

视觉核对截图（本机临时证据，未入库）：`/tmp/calc-shots/desktop-1280x720.png`、`/tmp/calc-shots/mobile-360x800.png`、`/tmp/calc-shots/mobile-error-360.png`。

## 4. 实现与 Spec 关键决策

- 计算引擎使用 `BigInt` 缩放整数（`value = units / 10^scale`）完成加减乘；除法在 12 位小数精度上 half-up 舍入并去除末尾零。Spec OQ-001 未定义除不尽场景的舍入规则，本实现采用确定的工程默认值（最多 12 位小数、half-up），例如 `1/3 → 0.333333333333`；该默认值不影响 Spec 列举的全部验收样例。
- 表达式以 token 序列为唯一事实来源，连续运算符采用“替换末尾运算符”，运算符触发的中间求值与等号共用同一左到右求值函数，除零在任意求值阶段都进入同一错误态。
- 键盘监听挂在 `window`，对处理的按键 `preventDefault`（含 `/` 的 Firefox 快速查找），放行带 Ctrl/Meta/Alt 的组合键；`Enter` 忽略 `event.repeat`，避免一次长按重复触发。
- 每个操作数最多 24 个数字位（防御超长输入，Spec 未规定上限）；超出后忽略后续数字，不影响正常验收范围。

## 5. 未执行项与残余风险（如实记录）

- 未在真实移动设备与 Safari/Firefox 上执行测试；浏览器验证仅覆盖本机无头 Chromium（CDP）。布局使用标准 CSS Grid/Flex、`clamp()`、`100dvh` 与 `overflow-wrap`，未使用实验特性，但跨引擎细微差异仍需 QA 节点的 E2E/兼容性测试兜底（对应 Spec OQ-002 浏览器矩阵未定）。
- 未执行 `npm audit` 与性能/无障碍审计；本需求无新增第三方依赖（仅使用基线已有的 React/Vite/Vitest/Testing Library）。
- 基线个税模块（`src/lib/tax*` 等）按最小破坏原则保留且其 94 个单测仍通过，但已不被入口引用；若产品确认该仓库仅保留计算器，可在后续独立变更中删除这些模块与对应文档。

## 6. 验收回滚“重做”第二轮（2026-12-28 17:10）

- 触发：验收节点（提交 `56aaeaf`）人工回滚至开发节点，反馈仅为“重做”，未附具体缺陷；回滚前验收报告结论为 PASS（定向 Vitest 64/64、真实浏览器 25/25、两视口无滚动/重叠、runtime error 0）。本轮先复查既有实现与全部产物，确认 9 条验收标准仍满足，再针对验收脚本未覆盖的盲区做增量加固，而非改写已通过的计算语义。
- 新增真实浏览器（agent-browser 0.27.0 / CDP，生产构建 `vite preview`）探查：
  - **焦点 + 物理按键防重复（Spec NFR 9.1）**：鼠标点击后焦点停留在 `digit-3` / `op-add` / `equals` 上，再用可信 `Enter` / `Space` 按键验证。`Enter` 经 `window` 监听执行唯一一次等号且 `preventDefault` 取消聚焦按钮原生激活（`1+3 → 4`，不产生 `1+3+` 或重复数字）；`Space` 不被拦截，保留聚焦按钮的原生激活（重复等号为 no-op，`12+3` 保持 `15`）。
  - **极端内容布局探针**：24 位 × 24 位的 48 位整数结果、20 段连续表达式（41 字符）、`1÷3` 的 12 位循环小数、除零错误态，在 1280×720 与 360×800 下实测越界元素 0、按钮重叠对 0、`scrollWidth/scrollHeight` 均等于视口。
- 本轮代码与工程加固（单一目标：回滚重做复查加固）：
  1. 结果区新增长文本字号自适应（`useLayoutEffect` + `resize` 监听，18px 下限；测量时临时 `nowrap` 同帧完成，超下限回落 `overflow-wrap` 换行）。实测 1280×720 下 48 位结果区高度 `193px → 41px`、14 位循环小数 `97px → 47px`（单行）；360×800 下 48 位结果 `142px → 41px`；常规 `15` / `0` 字号保持 42px（桌面）与 30.96px（移动）不变。
  2. `index.html` 增加内联 SVG data-URI 计算器 favicon，消除 `/favicon.ico` 404，不新增文件或依赖。
  3. `package.json` / `package-lock.json` 根包名由历史遗留的 `salary-tax-calculator` 更正为 `web-calculator`；已重新执行 `npm ci` 验证锁文件一致（0 vulnerabilities）。
  4. `App.test.tsx` 新增 4 个回归用例：聚焦按钮 `Enter` 的 `keydown` 被 `preventDefault` 且只计算一次、未接管的 `Space` 不被拦截、48 位乘积完整显示且不截断、`1÷3=0.333333333333`。
- 本轮实际执行结果：

| 命令 / 检查 | 结果 |
| --- | --- |
| `npm ci` | PASS（Node `v26.15.1`、npm `11.21.3`；仅有 npm 11 install-scripts 策略警告，esbuild 经平台可选依赖正常工作，后续 build 验证通过） |
| `npm run typecheck` | PASS |
| `npm run test` | PASS（5 文件 / 162 用例） |
| `npm run build` | PASS（30 modules；JS `232.25 kB` / gzip `72.50 kB`，CSS `4.58 kB`，HTML `1.39 kB`） |
| 浏览器核心交互套件（`/tmp/calc-shots/suite.js`） | PASS 20/20 |
| 极端布局探针（`/tmp/calc-shots/edge-probe.js`、`fit-probe.js`） | 两视口均 0 越界 / 0 重叠 / 页面尺寸等于视口；自适应字号数据如上 |
| 截图证据（本机临时，未入库） | `/tmp/calc-shots/redo-desktop-initial.png`、`/tmp/calc-shots/redo-mobile-initial.png` |

- 交付方式说明：仓库 `AGENTS.md` 约定“默认通过功能分支和 Pull Request 交付”。当前环境无 `gh` CLI、无 GitHub Token / 连接器（仅已授权 SSH 推送），故本轮仍推送 `xlh1222` 分支并由共享 `commit` 产物登记；PR 可由维护者经 `https://github.com/xielihao0423/my-app/compare/main...xlh1222?expand=1` 一键创建。未直接推送 `main`，未改写 `56aaeaf` 及任何共享历史。
- 残余风险与未执行项与第 5 节一致：未覆盖 Safari/Firefox/真机；自适应字号在 jsdom 无布局环境下自动跳过（`parseFloat` 为空时复位），其行为由真实 Chromium 探针与截图佐证。

## 7. 测试回滚“重做”第三轮（2026-12-29）

- 触发：测试节点在提交 `2924ba6` 上完成独立测试后回滚至开发节点，反馈仅为“重做”。测试节点《Web计算器测试报告》结论为 **PASS**：Vitest 162/162、Playwright Chromium E2E 35/35 实际执行通过（16 条 Firefox/WebKit 跨引擎用例因本机 Playwright 驱动版本与缓存浏览器版本不匹配而 SKIP，已写明补测条件），typecheck/build 成功，9 条验收标准全部覆盖，零产品缺陷。
- 报告中唯一明确指向本仓库的可执行整改项为 R3：仓库根 `AGENTS.md` 仍全文描述旧个税项目（税务红线、个税目录职责、旧断点说明），未随计算器改造更新，可能误导后续代理与开发者。本轮据此完成治理文档对齐，**不改动已经测试验证的计算器源码与样式语义**：
  1. 重写 `AGENTS.md`：项目概览改为浏览器端基础四则运算计算器与明确非范围；目录职责表替换为 `App.tsx` / `lib/calculator.ts` 等真实模块；“税务计算红线”替换为 8 条计算器核心规则（从左到右连续计算、BigInt 十进制精度与 12 位 half-up、单操作数小数点/24 位上限、五阶段状态机与等号后续、除零错误态恢复、键盘按钮等价与 Enter 去重、两视口响应式与字号自适应、内存隐私边界）。
  2. 保留仍然有效的工程约定：Node >= 22.13.0、`npm ci` 与唯一 lockfile、strict TS / `import type`、就近测试、Conventional Commits、不直推 `main`、不强推不改写历史。
  3. 明确遗留个税模块（`src/lib/tax*.ts`、`money.ts`、`validation.ts`、`types.ts` 及其 94 个测试）为**有意保留但入口未挂载**的基线代码，计算器需求下不得删除；删除需维护者另行确认。
  4. 标注 `design.md` / `task.md` 为旧个税项目历史文档，不作为当前需求依据；需求与验收以工作流产物《Web计算器需求Spec》为准。
- 本轮实际执行结果（文档变更后复跑标准门禁）：

| 命令 / 检查 | 结果 |
| --- | --- |
| `npm run typecheck` | PASS（`tsc --noEmit` 无错误） |
| `npm run test` | PASS（5 文件 / 162 用例全部通过，含遗留模块 94 例） |
| `npm run build` | PASS（30 modules；`dist/index.html 1.39 kB`、CSS `4.58 kB`、JS `232.25 kB`，gzip 72.50 kB，与 `2924ba6` 一致） |

- 本次仅修改 `AGENTS.md` 与本文件，无 `src/`、`index.html`、`package*.json` 或样式变更，故未重复浏览器 E2E；测试节点 Playwright 35/35 与第 6 节 Chromium 探针均针对同一源码内容（`2924ba6`），证据仍然有效。
- 非代码阻塞说明：测试节点的 zip/`bundle` 原始证据包上传因预签名地址指向集群内域名 `minio-service.cadp-system.svc.cluster.local`、本机 DNS 不可解析而失败（其报告 MD 与内联截图 HTML 已登记成功），属测试节点环境/内网问题，无法通过本仓库改动修复；工作流共享仓库元数据中的 `work_branch` 仍为旧值 `feat/7dc258a4-85q8`，与实际交付分支 `xlh1222` 不一致，CLI 未提供工作分支设置入口，已在交付摘要中上报控制面/负责人。

## 8. 开发节点对照 Spec v1 独立复核（2026-12-29 晚）

- 触发：「流程xlh」工作流开发节点。需求分析节点已登记《Web计算器需求Spec》v1（`artifacts/需求分析/Web计算器需求Spec/web-calculator-spec.md`），明确目标仓库 `xielihao0423/my-app`、基线 `main`、工作分支 `xlh1222`。本节点在 `xlh1222@074a550` 上逐行对照 REQ-001～REQ-007 与 9 条验收标准独立复核，结论为计算器状态机、BigInt 十进制运算、键盘映射、错误态恢复与响应式样式均已满足 Spec；唯一对齐项是 Spec §1.2 约定“页面标题为 Web 计算器”，而 `index.html` 的 `<title>` 带了“· 基础四则运算”后缀（页内 `h1` 本就精确为“Web 计算器”），本轮将文档标题收敛为精确文案，**不改动任何计算器逻辑与样式语义**。
- 标准命令（Node `v26.15.1`、npm `11.21.3`、macOS Apple Silicon；`npm ci --cache /tmp/npm-cache-xlh1222`）：

| 命令 / 检查 | 结果 |
| --- | --- |
| `npm ci` | PASS（145 packages，0 vulnerabilities；npm install-scripts 策略警告不影响 esbuild 平台可选依赖，后续 build 通过） |
| `npm run typecheck` | PASS（`tsc --noEmit` 退出码 0，strict + `noUnusedLocals/Parameters`） |
| `npm run test` | PASS（5 文件 / **162** 用例全部通过：calculator 35、App 33、遗留 money/tax/validation 94） |
| `npm run build` | PASS（30 modules；`dist/index.html 1.36 kB`（gzip 0.71 kB，标题缩短后由 1.39 kB 变化）、CSS `4.58 kB`（gzip 1.68 kB）、JS `232.25 kB`（gzip 72.50 kB）） |

- 真实浏览器独立验收（agent-browser `0.27.0` 驱动本机 Chrome CDP，对最终生产构建执行 `vite preview --port 4173`）：
  - 独立脚本 `/tmp/calc-verify-xlh1222.js` 共 **31 项断言**，覆盖 AC2～AC9、连续运算符替换、除法 12 位 half-up、window 键盘事件路径（Enter/Esc/Backspace/c/C/Ctrl+C）以及视口布局探针；在 **1280×720 与 360×800 全新加载后均为 31/31 PASS**。
  - 布局实测：1280×720 `scrollWidth=1280`、`scrollHeight=720`；360×800 `scrollWidth=360`、`scrollHeight=800`；18 个按键 `getBoundingClientRect` 全部在视口内，越界 0、重叠 0。
  - 可信按键（CDP 单键 `press`，非合成事件）：`9` `/` `4` `Enter` → 表达式 `9÷4`、结果 `2.25`；`1 2 + 3 4 Backspace` → 表达式 `12+3`、结果 `3`；`Escape` 清空回 `0`。
  - 浏览器实测 `document.title === "Web 计算器"`、`h1` 同名、按键数 18；除零错误态结果节点 `role="alert"` 且文案为“除数不能为 0”，截图见本机临时目录（不入库）：`/tmp/calc-shots-dev/desktop-1280x720.png`、`mobile-initial-360x800.png`、`mobile-error-360x800.png`。
  - 夹具说明：同一页面不刷新连续执行脚本时，首条“初始态”断言会因上一轮残留状态失败；重新 `open` 后即 31/31，属脚本自身未在开头重置，不是产品缺陷（初始态另由 Vitest 与每次全新加载覆盖）。
- 分支与元数据：本次会话 `repos/manifest.yaml` 的 `work_branch` 为平台生成值 `feat/09e34fb7-yihc`（需求分析节点记录的是另一历史值），与任务指令及 Spec 明确指定的交付分支 `xlh1222` 不一致；共享仓库集合（`xielihao0423/my-app`、`xlh2/xlh`）已经 `agentnative workflow repositories status --available --json` 确认 resolved，目标仓库与需求一致，故按任务/Spec 在 `xlh1222` 提交并推送，未切换/删除平台临时分支，未触碰 `main`。
