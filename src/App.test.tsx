import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

/* ------------------------------- 测试辅助 ------------------------------- */

function expressionText(): string {
  return screen.getByTestId("expression").textContent ?? "";
}

function resultText(): string {
  return screen.getByTestId("result").textContent ?? "";
}

/** 按可见按钮名称点击 */
function clickButton(name: string | RegExp): void {
  fireEvent.click(screen.getByRole("button", { name }));
}

/** 依次点击可见字符对应的按钮（× ÷ 直接使用展示符号） */
function clickSequence(sequence: string): void {
  for (const char of sequence) {
    if (/^[0-9]$/.test(char)) clickButton(char);
    else if (char === ".") clickButton(".");
    else if (char === "+") clickButton("+");
    else if (char === "-") clickButton("-");
    else if (char === "×") clickButton("×");
    else if (char === "÷") clickButton("÷");
    else if (char === "=") clickButton("=");
    else if (char === "C") clickButton("C");
    else if (char === "Backspace") clickButton(/退格/);
    else throw new Error(`未支持的测试字符：${char}`);
  }
}

/** 在 window 上派发物理键盘事件（应用在 window 监听） */
function pressKey(key: string): void {
  fireEvent.keyDown(window, { key });
}

function typeKeys(keys: string): void {
  for (const key of keys) pressKey(key);
}

function renderCalculator(): void {
  render(<App />);
}

/* -------------------------------- 初始状态 -------------------------------- */

describe("Web 计算器页面（REQ-001）", () => {
  it("初始表达式为空、结果为 0，且全部控件可见", () => {
    renderCalculator();
    expect(screen.getByRole("heading", { name: "Web 计算器" })).toBeInTheDocument();
    expect(screen.getByTestId("expression")).toBeEmptyDOMElement();
    expect(resultText()).toBe("0");

    for (const digit of ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]) {
      expect(screen.getByRole("button", { name: digit })).toBeInTheDocument();
    }
    for (const name of [".", "+", "-", "×", "÷", "C", "="]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: /退格/ })).toBeInTheDocument();
  });

  it("页面为免登录单页，不存在账号或输入框", () => {
    renderCalculator();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /登录/ })).not.toBeInTheDocument();
  });
});

/* ------------------------------ 按钮计算验收 ------------------------------ */

describe("按钮输入与四则运算（验收 2/3）", () => {
  it.each([
    ["12+3=", "12+3", "15"],
    ["7-2=", "7-2", "5"],
    ["6×8=", "6×8", "48"],
    ["9÷4=", "9÷4", "2.25"],
  ])("按钮序列 %s → 表达式 %s、结果 %s", (sequence, expectedExpression, expectedResult) => {
    renderCalculator();
    clickSequence(sequence);
    expect(expressionText()).toBe(expectedExpression);
    expect(resultText()).toBe(expectedResult);
  });

  it("2+3×4= 按连续计算显示 20，不显示 14（验收 3）", () => {
    renderCalculator();
    clickSequence("2+3×4=");
    expect(expressionText()).toBe("2+3×4");
    expect(resultText()).toBe("20");
  });

  it("连续运算符替换末尾运算符：2 + × 3 = 显示 2×3=6（REQ-003.4）", () => {
    renderCalculator();
    clickSequence("2+×3=");
    expect(expressionText()).toBe("2×3");
    expect(resultText()).toBe("6");
  });
});

/* ------------------------------ 小数与精度 ------------------------------ */

describe("小数输入与浮点精度（验收 4）", () => {
  it("0.1+0.2= 显示 0.3", () => {
    renderCalculator();
    clickSequence("0.1+0.2=");
    expect(resultText()).toBe("0.3");
  });

  it("同一操作数重复输入小数点不会生成非法数字", () => {
    renderCalculator();
    clickSequence("1..2");
    expect(expressionText()).toBe("1.2");
    expect(resultText()).toBe("1.2");
  });

  it("小数点开头自动按 0. 处理：.5+.25= → 0.5+0.25=0.75", () => {
    renderCalculator();
    clickSequence(".5+.25=");
    expect(expressionText()).toBe("0.5+0.25");
    expect(resultText()).toBe("0.75");
  });
});

/* ------------------------------ 除零与恢复 ------------------------------ */

describe("除零错误与恢复（验收 5）", () => {
  it("8÷0= 显示明确错误，不含 Infinity/NaN；清空后 8÷2=4", () => {
    renderCalculator();
    clickSequence("8÷0=");
    expect(resultText()).toBe("除数不能为 0");
    expect(resultText()).not.toMatch(/Infinity|NaN/);
    expect(screen.getByTestId("result")).toHaveAttribute("role", "alert");
    expect(expressionText()).toBe("8÷0");

    clickButton("C");
    expect(expressionText()).toBe("");
    expect(resultText()).toBe("0");

    clickSequence("8÷2=");
    expect(resultText()).toBe("4");
  });

  it("错误态下数字、运算符、等号均无效，只有清空可恢复（REQ-007.4）", () => {
    renderCalculator();
    clickSequence("8÷0=");
    clickSequence("9");
    clickButton("+");
    clickButton("=");
    expect(resultText()).toBe("除数不能为 0");
    clickButton("C");
    expect(resultText()).toBe("0");
  });
});

/* ------------------------------ 清空与退格 ------------------------------ */

describe("清空与退格（验收 6）", () => {
  it("C 清空表达式与结果到初始状态", () => {
    renderCalculator();
    clickSequence("12+3=");
    clickButton("C");
    expect(expressionText()).toBe("");
    expect(resultText()).toBe("0");
  });

  it("退格删除当前输入最后一位：12+34 → 12+3，结果 3", () => {
    renderCalculator();
    clickSequence("12+34");
    clickButton(/退格/);
    expect(expressionText()).toBe("12+3");
    expect(resultText()).toBe("3");
  });

  it("初始状态退格不产生异常且保持初始状态", () => {
    renderCalculator();
    clickButton(/退格/);
    expect(expressionText()).toBe("");
    expect(resultText()).toBe("0");
  });

  it("连续退格至空后仍可正常计算", () => {
    renderCalculator();
    clickSequence("12");
    clickButton(/退格/);
    clickButton(/退格/);
    expect(expressionText()).toBe("");
    expect(resultText()).toBe("0");
    clickSequence("7+1=");
    expect(resultText()).toBe("8");
  });
});

/* ------------------------------ 键盘等价输入 ------------------------------ */

describe("键盘输入与按钮等价（验收 7 / REQ-002）", () => {
  it("键盘 9 / 4 Enter 完成 9÷4=2.25，表达式显示 9÷4", () => {
    renderCalculator();
    typeKeys("9/4");
    pressKey("Enter");
    expect(expressionText()).toBe("9÷4");
    expect(resultText()).toBe("2.25");
  });

  it("= 键与等号按钮行为一致", () => {
    renderCalculator();
    typeKeys("6*8=");
    expect(expressionText()).toBe("6×8");
    expect(resultText()).toBe("48");
  });

  it("Backspace 键与退格按钮一致", () => {
    renderCalculator();
    typeKeys("12+34");
    pressKey("Backspace");
    expect(expressionText()).toBe("12+3");
    expect(resultText()).toBe("3");
  });

  it("Esc 清空当前计算", () => {
    renderCalculator();
    typeKeys("12+3=");
    pressKey("Escape");
    expect(expressionText()).toBe("");
    expect(resultText()).toBe("0");
  });

  it("c / C 键清空当前计算（REQ-002.4）", () => {
    renderCalculator();
    typeKeys("12+3");
    pressKey("c");
    expect(resultText()).toBe("0");
    typeKeys("12+3");
    pressKey("C");
    expect(resultText()).toBe("0");
  });

  it("未声明按键（如字母 a、F1）被忽略，不改变状态（REQ-002.5）", () => {
    renderCalculator();
    typeKeys("1+2");
    pressKey("a");
    pressKey("F1");
    expect(expressionText()).toBe("1+2");
    expect(resultText()).toBe("2");
  });

  it("Ctrl/Cmd+C 不触发清空（保留系统复制组合键）", () => {
    renderCalculator();
    typeKeys("1+2");
    fireEvent.keyDown(window, { key: "c", ctrlKey: true });
    expect(expressionText()).toBe("1+2");
  });
});

/* ------------------------------ 结果态流转 ------------------------------ */

describe("等号后新算与续算（验收 8 / REQ-004）", () => {
  it("等号后输入数字开始新计算：12+3= 后按 7，显示 7", () => {
    renderCalculator();
    clickSequence("12+3=");
    clickSequence("7");
    expect(expressionText()).toBe("7");
    expect(resultText()).toBe("7");
  });

  it("等号后输入运算符基于上次结果续算：12+3= + 5 = → 15+5=20", () => {
    renderCalculator();
    clickSequence("12+3=+5=");
    expect(expressionText()).toBe("15+5");
    expect(resultText()).toBe("20");
  });

  it("结果态重复等号保持结果不变（验收 9）", () => {
    renderCalculator();
    clickSequence("12+3=");
    clickButton("=");
    clickButton("=");
    expect(expressionText()).toBe("12+3");
    expect(resultText()).toBe("15");
  });
});

/* ------------------------------ 稳定性压力 ------------------------------ */

describe("边界与重复操作稳定性（验收 9）", () => {
  it("连续运算符、重复等号、重复小数点与连续退格不崩溃", () => {
    renderCalculator();
    expect(() => {
      clickSequence("12+++3××4=");
      clickButton("=");
      clickSequence("...");
      for (let i = 0; i < 8; i += 1) clickButton(/退格/);
      clickSequence("C");
      clickSequence("0.1+0.2=");
    }).not.toThrow();
    expect(resultText()).toBe("0.3");
  });

  it("键盘与按钮混合输入下除零恢复路径可用", () => {
    renderCalculator();
    typeKeys("8/0");
    pressKey("Enter");
    expect(resultText()).toBe("除数不能为 0");
    pressKey("Escape");
    clickSequence("8÷2=");
    expect(resultText()).toBe("4");
  });
});

/* -------------------- 回滚重做补充：焦点/键盘与超长结果 -------------------- */

describe("焦点按钮与物理键盘不重复触发（NFR 9.1）", () => {
  it("按钮聚焦时 Enter 的 keydown 被 preventDefault，窗口处理只执行一次等号", () => {
    renderCalculator();
    clickSequence("1+2");
    const equalsButton = screen.getByTestId("equals");
    equalsButton.focus();

    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      equalsButton.dispatchEvent(event);
    });

    // preventDefault 会取消聚焦按钮在 Enter 下的原生 click 激活，避免双重触发。
    expect(event.defaultPrevented).toBe(true);
    expect(expressionText()).toBe("1+2");
    expect(resultText()).toBe("3");
  });

  it("未接管的 Space 不被拦截，保留聚焦按钮的原生激活行为", () => {
    renderCalculator();
    const equalsButton = screen.getByTestId("equals");
    equalsButton.focus();

    const event = new KeyboardEvent("keydown", {
      key: " ",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      equalsButton.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(false);
    expect(resultText()).toBe("0");
  });
});

describe("超长结果展示加固（Spec 5.1 / OQ-001 展示边界）", () => {
  it("24 位 × 24 位的 48 位整数结果完整显示、不截断且不抛错", () => {
    renderCalculator();
    clickSequence("9".repeat(24));
    clickButton("×");
    clickSequence("9".repeat(24));
    clickButton("=");

    const expected = (10n ** 24n - 1n) ** 2n;
    expect(resultText()).toBe(expected.toString());
    expect(resultText().length).toBe(48);
  });

  it("除不尽的循环小数按 12 位 half-up 精度稳定展示", () => {
    renderCalculator();
    clickSequence("1÷3=");
    expect(resultText()).toBe("0.333333333333");
  });
});
