# AGENTS.md

## 适用范围

本文件适用于仓库根目录及所有子目录。开始修改前，先阅读本文件、`README.md` 和 `TEST_SUMMARY.md`；需求与验收标准以工作流产物中的《Web计算器需求Spec》为准（Spec 由工作流产物管理，不在本仓库内）。子目录若另有 `AGENTS.md`，以更具体的约定为准。

`design.md`、`task.md` 是基线分支遗留的旧「税款计算器」历史文档，其描述的个税功能已被当前分支的 Web 计算器取代，不得当作当前需求清单或实现依据。

## 项目概览

这是一个免登录、浏览器打开即用的基础四则运算计算器，采用 Vite、React 19 和 TypeScript 构建为纯前端单页应用。所有计算均在浏览器本地完成：没有后端、数据库、账号体系、计算 API、历史存储或任何网络上报。

范围严格限定为基础计算器：数字 `0–9`、小数点、加、减、乘、除、清空、退格和等号，按钮与物理键盘双输入，按输入顺序从左到右连续计算。不要擅自加入运算符优先级、括号、科学计算、计算历史、账号/云存储或独立后端计算服务。

## 环境与常用命令

要求 Node.js >= 22.13.0 和 npm。依赖锁定在 `package-lock.json`，安装依赖使用 `npm ci`，不要改用其他包管理器生成新的锁文件。

```bash
npm ci                 # 安装依赖
npm run dev            # 启动 Vite 开发服务器
npm run typecheck      # TypeScript 严格类型检查
npm run test           # 运行全部 Vitest 测试
npm run test:watch     # 监听模式运行测试
npm run build          # 类型检查并生成 dist/
npm run preview        # 预览生产构建
```

代码交付前依次运行 `npm run typecheck`、`npm run test` 和 `npm run build`。仓库没有 lint、格式化或 E2E 脚本，不要虚构这些命令或验证结果。纯文档变更可按实际影响缩减验证，但应明确说明未运行哪些检查。

## 目录职责

| 路径 | 职责 |
| --- | --- |
| `index.html` | 页面入口、`lang="zh-CN"`、标题与内联 SVG data-URI favicon |
| `src/main.tsx` | React 挂载入口 |
| `src/App.tsx` | 计算器外壳：18 键键盘布局、window 键盘事件映射、表达式/结果展示、超长结果字号自适应 |
| `src/lib/calculator.ts` | 计算器纯逻辑：五阶段状态机、`calculatorReducer`、token 表达式、BigInt 十进制运算与除零错误 |
| `src/lib/calculator.test.ts` | reducer 与连续计算、精度、除零、退格等规则的单元测试 |
| `src/App.test.tsx` | 按钮/键盘输入、渲染、错误提示与焦点行为的组件回归 |
| `src/styles.css` | 响应式布局、焦点态、错误态、结果字号自适应与 `prefers-reduced-motion` |
| `src/test/setup.ts` | Testing Library 与 Vitest 测试初始化 |
| `src/lib/tax.ts`、`tax-rule.ts`、`money.ts`、`validation.ts`、`types.ts` | 基线遗留的个税计算模块，当前计算器入口未挂载（见下节） |
| `src/lib/*.test.ts`（`calculator.test.ts` 除外） | 遗留个税模块测试，与遗留模块一并保留且必须保持全绿 |
| `README.md` | 计算器功能范围、本地运行、验证结果与分支/PR 说明 |
| `TEST_SUMMARY.md` | 验收标准映射与实际验证记录 |
| `design.md`、`task.md` | 旧个税项目的历史设计与任务文档，不属于当前计算器范围 |

## 遗留个税模块策略

- 当前分支由个税项目改造而来，`src/lib/tax*.ts`、`money.ts`、`validation.ts`、`types.ts` 及其测试是**有意保留**的基线代码；`src/App.tsx` 与计算器构建产物不引用这些模块，不要把它们误判为死代码直接删除。
- 计算器需求下不得删除或改写这些遗留模块；删除属于独立的不可逆范围决策，必须先取得维护者明确确认。仅当任务明确触及这些文件时，才按其原有税务语义和测试约束修改，并保证全部遗留测试继续通过。

## 编码约定

- 使用严格 TypeScript 和 ES Module，遵守 `noUnusedLocals`、`noUnusedParameters`；类型导入沿用 `import type`。
- 保持函数式 React 组件与 `useReducer` 状态流。计算规则只能落在 `src/lib/calculator.ts` 的纯函数/reducer 中，`App.tsx` 不内联算术或舍入逻辑。
- 优先复用现有纯函数和小型模块，不引入路由、全局状态库、服务端或 UI 框架来解决局部问题。
- 新增依赖必须有明确收益，并同步更新 `package.json` 与 `package-lock.json`。
- 页面和错误文案使用清晰的简体中文；控件 `data-testid` 沿用 `digit-0..9`、`decimal`、`op-add/subtract/multiply/divide`、`clear`、`backspace`、`equals`、`expression`、`result`。
- 测试与对应模块就近放置，纯函数使用 Vitest，组件行为使用 Testing Library；优先按角色、标签和可见文本查询，而非实现细节。

## 计算器核心规则（红线）

1. **连续计算顺序**：严格按输入 token 序列从左到右求值，**不实现运算符优先级**，`2+3×4` 必须得到 `20` 而非 `14`。在 editing 态输入新运算符时，先对已有完整表达式做中间求值，再追加运算符。
2. **十进制精确性**：计算器内所有数值使用 BigInt 缩放整数表示（`Decimal = { units, scale }`），除法按 `DIVISION_SCALE = 12` 位小数做 half-up 舍入；不得用 JS `number`/二进制浮点直接参与加减乘除或结果展示，必须保证 `0.1+0.2` 显示 `0.3`，并去除小数部分无意义的末尾零。
3. **操作数输入约束**：每个操作数最多一个小数点，重复输入小数点被忽略；以小数点开头自动规范化为 `0.`；前导零按常规数字替换；单操作数数字位数达到 `MAX_OPERAND_DIGITS = 24` 后忽略后续数字输入。
4. **状态机与等号后续**：阶段显式区分为 `initial / editing / waiting / result / error`。result 态输入数字开始新计算，输入运算符则以上次结果作为左操作数续算；重复等号保持状态不变；initial/waiting 态忽略等号；连续输入运算符只替换末尾运算符，不执行缺右操作数的计算。
5. **除零失败关闭**：除数为零时进入 `error` 态，结果区显示常量 `DIVIDE_BY_ZERO_MESSAGE`（“除数不能为 0”），不得输出 `Infinity` 或 `NaN`，也不得猜测结果；error 态除 `clear` 外的 action 一律忽略，清空后恢复 `INITIAL_CALC_STATE` 并可正常重新计算（如 `8÷0` 清空后完成 `8÷2=4`）。
6. **键盘与按钮等价**：window `keydown` 映射 `0–9`、`.`、`+`、`-`、`*`、`/`、`Enter`/`=`、`Backspace`、`Esc` 以及 `c`/`C`；meta/ctrl/alt 组合键与未声明按键放行；已处理按键调用 `preventDefault`，Enter 对 `event.repeat` 去重；不要拦截空格键，将其留给聚焦按钮的原生激活，避免焦点位于按钮时 Enter 触发两次计算。
7. **展示与响应式**：表达式区与结果区始终可见；在 `360×800` 与 `1280×720` 视口下 18 个控件全部首屏可见、无重叠、无横向滚动；超长结果（如多位整数或循环小数）通过 `useLayoutEffect` 测量后逐级缩小结果字号（下限 18px），缩至下限后换行兜底，不得截断数值；除零错误通过 `role="alert"` 暴露给辅助技术。
8. **隐私边界**：所有状态仅存在于当前浏览器内存，不得写入 `localStorage`、`sessionStorage`、Cookie 或 URL，不得新增统计、埋点或计算相关的网络请求。

## 测试与文档

修改计算、交互或样式时，先补充能复现行为的测试，再修改实现，并至少覆盖正常、边界和失败路径：九条验收标准、连续运算顺序（`2+3×4=20`）、浮点精度（`0.1+0.2=0.3`）、重复小数点、除零错误与清空恢复、等号后数字/运算符分流、重复等号、连续运算符以及退格至空不崩溃。UI/样式变更还需实际检查 `360×800` 与 `1280×720` 下的布局，不能只依据代码推断。

交付前运行 `npm run typecheck`、`npm run test`、`npm run build`；文档中只记录实际执行过的命令和结果，不伪造测试、浏览器检查或截图。行为、命令、适用范围或隐私边界变化时同步更新 `README.md`；验收覆盖或验证结果变化时同步更新 `TEST_SUMMARY.md`。

## Git 交付

- 每次变更保持单一目标，不混入无关重构、格式化或遗留模块改动；提交前检查完整 `git diff` 和工作区状态，只提交本次变更涉及的文件。
- 不提交 `node_modules/`、`dist/`、`coverage/`、日志、本地环境文件或任何凭据。
- 沿用仓库的 Conventional Commit 风格，例如 `feat: ...`、`fix: ...`、`docs: ...`。
- 功能开发在任务指定的工作分支进行（本次计算器交付分支为 `xlh1222`，基线为 `main`）；默认通过功能分支和 Pull Request 交付，未经维护者明确要求不直接推送 `main`，不强推、不改写共享历史、不绕过 Hook。
