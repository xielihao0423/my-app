import { useEffect, useLayoutEffect, useReducer, useRef } from "react";
import {
  INITIAL_CALC_STATE,
  OPERATOR_SYMBOL,
  calculatorReducer,
  formatExpression,
  type CalcAction,
  type Operator,
} from "./lib/calculator";

type KeyVariant = "number" | "operator" | "utility" | "equals";

interface KeyDefinition {
  /** 按钮可见内容（乘除使用 × ÷，退格使用可辨识符号） */
  label: string;
  action: CalcAction;
  testId: string;
  variant: KeyVariant;
  spanTwo?: boolean;
  ariaLabel?: string;
  title?: string;
  ariaKeyshortcuts?: string;
}

function digitKey(digit: string): KeyDefinition {
  return {
    label: digit,
    action: { type: "digit", digit },
    testId: `digit-${digit}`,
    variant: "number",
  };
}

function operatorKey(operator: Operator, testId: string, shortcut: string): KeyDefinition {
  const label = OPERATOR_SYMBOL[operator];
  return {
    label,
    action: { type: "operator", operator },
    testId,
    variant: "operator",
    title: `${label}（键盘 ${shortcut}）`,
    ariaKeyshortcuts: shortcut,
  };
}

const KEYPAD_ROWS: ReadonlyArray<ReadonlyArray<KeyDefinition>> = [
  [
    {
      label: "C",
      action: { type: "clear" },
      testId: "clear",
      variant: "utility",
      spanTwo: true,
      title: "清空（Esc 或 C）",
      ariaKeyshortcuts: "Escape C",
    },
    {
      label: "⌫",
      action: { type: "backspace" },
      testId: "backspace",
      variant: "utility",
      ariaLabel: "退格 Backspace",
      title: "退格（Backspace）",
      ariaKeyshortcuts: "Backspace",
    },
    operatorKey("/", "op-divide", "/"),
  ],
  [digitKey("7"), digitKey("8"), digitKey("9"), operatorKey("*", "op-multiply", "*")],
  [digitKey("4"), digitKey("5"), digitKey("6"), operatorKey("-", "op-subtract", "-")],
  [digitKey("1"), digitKey("2"), digitKey("3"), operatorKey("+", "op-add", "+")],
  [
    {
      label: "0",
      action: { type: "digit", digit: "0" },
      testId: "digit-0",
      variant: "number",
      spanTwo: true,
    },
    {
      label: ".",
      action: { type: "dot" },
      testId: "decimal",
      variant: "number",
      title: "小数点（.）",
      ariaKeyshortcuts: ".",
    },
    {
      label: "=",
      action: { type: "equals" },
      testId: "equals",
      variant: "equals",
      title: "等于（Enter 或 =）",
      ariaKeyshortcuts: "Enter =",
    },
  ],
];

export default function App() {
  const [state, dispatch] = useReducer(calculatorReducer, INITIAL_CALC_STATE);
  const expression = formatExpression(state.tokens);
  const isError = state.phase === "error";
  const resultRef = useRef<HTMLDivElement>(null);

  // 超长结果（如 48 位整数或多位循环小数）时逐级下调结果字号，尽量保持单行；
  // 缩到下限仍超宽时恢复样式表换行兜底，保证不溢出、不与按键区重叠（Spec 5.1）。
  useLayoutEffect(() => {
    const el = resultRef.current;
    if (!el) return undefined;

    const MIN_RESULT_FONT_PX = 18;
    const fitResult = () => {
      if (isError) {
        el.style.fontSize = "";
        el.style.whiteSpace = "";
        return;
      }
      // 临时禁止换行以测量“单行所需宽度”，测量在同一帧同步完成，不产生可见闪烁。
      el.style.whiteSpace = "nowrap";
      el.style.fontSize = "";
      const baseFontSize = Number.parseFloat(window.getComputedStyle(el).fontSize);
      if (!Number.isFinite(baseFontSize) || baseFontSize <= 0) {
        el.style.whiteSpace = "";
        return;
      }
      let fontSize = baseFontSize;
      while (fontSize > MIN_RESULT_FONT_PX && el.scrollWidth > el.clientWidth) {
        fontSize = Math.max(MIN_RESULT_FONT_PX, fontSize - 1);
        el.style.fontSize = `${fontSize}px`;
      }
      el.style.whiteSpace = "";
    };

    fitResult();
    window.addEventListener("resize", fitResult);
    return () => window.removeEventListener("resize", fitResult);
  }, [state.result, isError]);

  // 按钮与物理键盘映射到同一组 action（REQ-002）。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // 放行带修饰键的浏览器/系统组合键（如 Ctrl/Cmd+C）。
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const { key } = event;
      if (/^[0-9]$/.test(key)) {
        event.preventDefault();
        dispatch({ type: "digit", digit: key });
      } else if (key === ".") {
        event.preventDefault();
        dispatch({ type: "dot" });
      } else if (key === "+") {
        event.preventDefault();
        dispatch({ type: "operator", operator: "+" });
      } else if (key === "-") {
        event.preventDefault();
        dispatch({ type: "operator", operator: "-" });
      } else if (key === "*") {
        event.preventDefault();
        dispatch({ type: "operator", operator: "*" });
      } else if (key === "/") {
        // 阻止 Firefox 快速查找等默认行为。
        event.preventDefault();
        dispatch({ type: "operator", operator: "/" });
      } else if (key === "Enter" || key === "=") {
        event.preventDefault();
        if (event.repeat) return; // 一次按键只触发一次（REQ-002.2）
        dispatch({ type: "equals" });
      } else if (key === "Backspace") {
        event.preventDefault();
        dispatch({ type: "backspace" });
      } else if (key === "Escape" || key === "c" || key === "C") {
        event.preventDefault();
        dispatch({ type: "clear" });
      }
      // 未声明按键直接忽略，不改变状态（REQ-002.5）。
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <main className="calc-page">
      <section className="calculator" aria-label="基础计算器">
        <header className="calc-header">
          <h1 className="calc-title">Web 计算器</h1>
          <p className="calc-subtitle">连续计算 · 本地运行 · 无需登录</p>
        </header>

        <div className="calc-display" aria-label="计算显示区">
          <div
            className="calc-expression"
            data-testid="expression"
            aria-label="当前表达式"
            title={expression}
          >
            {expression}
          </div>
          <div
            ref={resultRef}
            className={`calc-result${isError ? " calc-result--error" : ""}`}
            data-testid="result"
            role={isError ? "alert" : "status"}
            aria-live="polite"
            aria-label={isError ? `错误：${state.result}` : "计算结果"}
          >
            {state.result}
          </div>
        </div>

        <div className="calc-keypad" role="group" aria-label="计算器按键区">
          {KEYPAD_ROWS.flat().map((keyDef) => (
            <button
              key={keyDef.testId}
              type="button"
              data-testid={keyDef.testId}
              className={[
                "calc-key",
                `calc-key--${keyDef.variant}`,
                keyDef.spanTwo ? "calc-key--span-2" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => dispatch(keyDef.action)}
              aria-label={keyDef.ariaLabel}
              title={keyDef.title}
              aria-keyshortcuts={keyDef.ariaKeyshortcuts}
            >
              <span aria-hidden={keyDef.ariaLabel ? "true" : undefined}>{keyDef.label}</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
