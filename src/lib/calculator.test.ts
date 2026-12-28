import { describe, expect, it } from "vitest";
import {
  INITIAL_CALC_STATE,
  calculatorReducer,
  formatExpression,
  type CalcAction,
  type CalcState,
  type Operator,
} from "./calculator";

/** 以动作序列驱动 reducer，返回最终状态 */
function run(actions: CalcAction[], initial: CalcState = INITIAL_CALC_STATE): CalcState {
  return actions.reduce((state, action) => calculatorReducer(state, action), initial);
}

/** 把按钮/键盘风格的按键序列翻译为 action（仅测试辅助） */
function keys(input: string): CalcAction[] {
  const actions: CalcAction[] = [];
  // 先匹配命名按键，再匹配单个可打印字符，避免 "Backspace" 被拆成字符（其中 c 会触发清空）。
  const tokens = input.match(/Backspace|Enter|Escape|[0-9]|\.|\+|-|\*|\/|=|c|C/g) ?? [];
  for (const token of tokens) {
    if (/^[0-9]$/.test(token)) actions.push({ type: "digit", digit: token });
    else if (token === ".") actions.push({ type: "dot" });
    else if (token === "+" || token === "-" || token === "*" || token === "/") {
      actions.push({ type: "operator", operator: token as Operator });
    } else if (token === "=" || token === "Enter") actions.push({ type: "equals" });
    else if (token === "Backspace") actions.push({ type: "backspace" });
    else if (token === "Escape" || token === "c" || token === "C") actions.push({ type: "clear" });
  }
  return actions;
}

/** 输入完整表达式并按等号，返回结果区文本 */
function calculate(expression: string): string {
  return run(keys(`${expression}=`)).result;
}

function expressionOf(input: string): string {
  return formatExpression(run(keys(input)).tokens);
}

describe("初始状态与清空（REQ-001 / REQ-006.1）", () => {
  it("初始状态表达式为空、结果为 0", () => {
    expect(INITIAL_CALC_STATE.phase).toBe("initial");
    expect(formatExpression(INITIAL_CALC_STATE.tokens)).toBe("");
    expect(INITIAL_CALC_STATE.result).toBe("0");
  });

  it("任意状态下 clear 都恢复初始状态", () => {
    const after = run(keys("12+3="));
    expect(after.result).toBe("15");
    const cleared = run([{ type: "clear" }], after);
    expect(cleared).toEqual(INITIAL_CALC_STATE);
  });

  it("除零错误后清空可重新计算 8÷2=4（REQ-007.3）", () => {
    const error = run(keys("8/0="));
    expect(error.phase).toBe("error");
    const recovered = run(keys("c8/2="), error);
    expect(recovered.phase).toBe("result");
    expect(recovered.result).toBe("4");
    expect(formatExpression(recovered.tokens)).toBe("8÷2");
  });
});

describe("四则运算基础结果（REQ-003）", () => {
  it.each([
    ["12+3", "15"],
    ["7-2", "5"],
    ["6*8", "48"],
    ["9/4", "2.25"],
  ])("%s = %s", (expression, expected) => {
    expect(calculate(expression)).toBe(expected);
  });

  it("严格从左到右连续计算：2+3×4 = 20 而非 14（REQ-003.1）", () => {
    const state = run(keys("2+3*4="));
    expect(state.result).toBe("20");
    expect(state.result).not.toBe("14");
    expect(formatExpression(state.tokens)).toBe("2+3×4");
  });

  it("连续减法与除法同样按输入顺序计算", () => {
    expect(calculate("10-3-2")).toBe("5"); // (10-3)-2
    expect(calculate("100/4/5")).toBe("5"); // (100/4)/5
    expect(calculate("2+3*4-1")).toBe("19"); // ((2+3)*4)-1
  });

  it("输入新运算符时先结算已有完整部分（REQ-003.2）", () => {
    // 2+3 后按 ×：内部先得 5，结果区显示中间值 5，表达式保留完整序列
    const state = run(keys("2+3*"));
    expect(state.phase).toBe("waiting");
    expect(state.result).toBe("5");
    expect(formatExpression(state.tokens)).toBe("2+3×");
  });

  it("连续运算符替换末尾运算符：2+×3= 显示 2×3=6（REQ-003.4）", () => {
    const state = run(keys("2+*3="));
    expect(formatExpression(state.tokens)).toBe("2×3");
    expect(state.result).toBe("6");
  });

  it("初始状态输入运算符被忽略，不产生异常表达式（REQ-003.5）", () => {
    const state = run(keys("+"));
    expect(state).toEqual(INITIAL_CALC_STATE);
    const state2 = run(keys("*-/"));
    expect(state2).toEqual(INITIAL_CALC_STATE);
  });
});

describe("等号与结果态（REQ-004）", () => {
  it("等号后输入数字开始新计算：12+3= 后按 7，表达式与结果均为 7（REQ-004.1）", () => {
    const state = run(keys("12+3=7"));
    expect(state.phase).toBe("editing");
    expect(formatExpression(state.tokens)).toBe("7");
    expect(state.result).toBe("7");
  });

  it("等号后输入运算符基于上次结果续算：12+3=+5= 显示 15+5=20（REQ-004.2）", () => {
    const state = run(keys("12+3=+5="));
    expect(formatExpression(state.tokens)).toBe("15+5");
    expect(state.result).toBe("20");
  });

  it("结果态重复等号保持表达式与结果不变（REQ-004.3）", () => {
    const first = run(keys("12+3="));
    const again = run([{ type: "equals" }], first);
    expect(again.result).toBe("15");
    expect(formatExpression(again.tokens)).toBe("12+3");
  });

  it("空表达式或运算符结尾时等号被忽略（REQ-004.4）", () => {
    expect(run([{ type: "equals" }])).toEqual(INITIAL_CALC_STATE);
    const waiting = run(keys("12+"));
    expect(run([{ type: "equals" }], waiting)).toBe(waiting);
  });

  it("单个操作数按等号返回自身并进入结果态（REQ-004.5）", () => {
    const state = run(keys("42="));
    expect(state.phase).toBe("result");
    expect(state.result).toBe("42");
  });
});

describe("小数输入与结果规范化（REQ-005）", () => {
  it("0.1+0.2 显示 0.3，无二进制浮点尾差（REQ-005.4）", () => {
    expect(calculate("0.1+0.2")).toBe("0.3");
  });

  it("同一操作数重复小数点被忽略：1..2 显示 1.2（REQ-005.1/005.2）", () => {
    const state = run(keys("1..2"));
    expect(formatExpression(state.tokens)).toBe("1.2");
    expect(state.result).toBe("1.2");
  });

  it("不同操作数各自允许一个小数点", () => {
    const state = run(keys("1.2+3.4="));
    expect(state.result).toBe("4.6");
  });

  it("小数点开头自动按 0. 处理：.5+.25= 表达式 0.5+0.25，结果 0.75（REQ-005.3）", () => {
    const beforeEquals = run(keys(".5+.25"));
    expect(formatExpression(beforeEquals.tokens)).toBe("0.5+0.25");
    const state = run([{ type: "equals" }], beforeEquals);
    expect(state.result).toBe("0.75");
  });

  it("去除结果小数部分末尾 0，整数结果不带小数点（REQ-005.5）", () => {
    expect(calculate("1.5+1.5")).toBe("3");
    expect(calculate("2.5*2")).toBe("5");
    expect(calculate("1/8")).toBe("0.125");
    expect(calculate("9/4")).toBe("2.25");
  });

  it("除不尽的除法给出确定的有限小数展示，不出现 NaN", () => {
    const result = calculate("1/3");
    expect(result).toMatch(/^0\.3+$/);
    expect(result).not.toContain("NaN");
  });
});

describe("清空与退格（REQ-006）", () => {
  it("退格删除当前输入最后一位：12+34 退格后表达式 12+3、结果 3（REQ-006.2）", () => {
    const state = run(keys("12+34Backspace"));
    expect(formatExpression(state.tokens)).toBe("12+3");
    expect(state.result).toBe("3");
  });

  it("初始状态退格保持初始状态且无异常（REQ-006.3）", () => {
    expect(run(keys("Backspace"))).toEqual(INITIAL_CALC_STATE);
  });

  it("连续退格至表达式为空时结果恢复 0，后续可正常输入（REQ-006.4）", () => {
    const empty = run(keys("12BackspaceBackspace"));
    expect(empty.phase).toBe("initial");
    expect(formatExpression(empty.tokens)).toBe("");
    expect(empty.result).toBe("0");
    const next = run(keys("8/2="), empty);
    expect(next.result).toBe("4");
  });

  it("删除运算符后回到上一操作数编辑态", () => {
    const state = run(keys("12+Backspace"));
    expect(state.phase).toBe("editing");
    expect(formatExpression(state.tokens)).toBe("12");
    expect(state.result).toBe("12");
  });

  it("结果态退格不修改结果（REQ-006.5）", () => {
    const result = run(keys("12+3="));
    expect(run(keys("Backspace"), result)).toBe(result);
  });

  it("错误态退格被忽略", () => {
    const error = run(keys("8/0="));
    expect(run(keys("Backspace"), error)).toBe(error);
  });

  it("连续操作压力序列不抛异常且状态可用（REQ-006.6 / 验收 9）", () => {
    const smashed = run(
      keys("12+++3**4///=....BackspaceBackspace==="),
    );
    expect(["initial", "editing", "waiting", "result", "error"]).toContain(smashed.phase);
    expect(typeof smashed.result).toBe("string");
    // 清空后必定恢复可用
    expect(run(keys("C7+8="), smashed).result).toBe("15");
  });
});

describe("除零错误与恢复（REQ-007）", () => {
  it("8÷0= 进入错误态并显示明确中文文案，不输出 Infinity/NaN（REQ-007.1/007.2）", () => {
    const state = run(keys("8/0="));
    expect(state.phase).toBe("error");
    expect(state.result).toBe("除数不能为 0");
    expect(state.result).not.toContain("Infinity");
    expect(state.result).not.toContain("NaN");
    expect(formatExpression(state.tokens)).toBe("8÷0");
  });

  it("0.0 作为除数同样判定为零", () => {
    expect(run(keys("5/0.0=")).phase).toBe("error");
  });

  it("后续运算符触发求值时除零也进入错误态并保留表达式（REQ-007.1）", () => {
    const state = run(keys("8/0+"));
    expect(state.phase).toBe("error");
    expect(state.result).toBe("除数不能为 0");
    expect(formatExpression(state.tokens)).toBe("8÷0");
  });

  it("错误态忽略数字、小数点、运算符与等号，直至清空（REQ-007.4）", () => {
    const error = run(keys("8/0="));
    expect(run(keys("9"), error)).toBe(error);
    expect(run(keys("."), error)).toBe(error);
    expect(run(keys("+"), error)).toBe(error);
    expect(run(keys("="), error)).toBe(error);
  });
});

describe("表达式展示映射（Glossary）", () => {
  it("键盘 * / 在表达式中展示为 × ÷", () => {
    expect(expressionOf("6*8")).toBe("6×8");
    expect(expressionOf("9/4")).toBe("9÷4");
  });
});
