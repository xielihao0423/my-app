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
| `npm run test` | PASS | **5 个测试文件、158 个用例全部通过**：新增 `calculator.test.ts` 35 个、`App.test.tsx` 29 个；基线保留的 `money/tax/validation` 三个套件 94 个同样通过 |
| `npm run build` | PASS | `tsc --noEmit && vite build` 成功：30 modules，`dist/index.html 0.69 kB`、CSS `4.58 kB`（gzip 1.68 kB）、JS `231.70 kB`（gzip 72.27 kB） |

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
