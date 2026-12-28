# 验证记录：Web 计算器（基础版）

- 日期：2026-12-28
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
