import { describe, expect, it } from "vitest";
import {
  divideHalfUp,
  formatMoney,
  isValidMoneyInput,
  MoneyFormatError,
  parseMoneyToCents,
} from "./money";

// REQ-002.2：仅接受非负、最多两位小数的十进制金额。
describe("金额解析", () => {
  it.each([
    ["0", 0n],
    ["0.00", 0n],
    ["0001.2", 120n],
    ["10.01", 1001n],
    ["99999999999999999999.99", 9999999999999999999999n],
  ])("将 %s 精确解析为分", (value, expected) => {
    expect(parseMoneyToCents(value)).toBe(expected);
  });

  it.each([
    "",
    "-1.00",
    "+1",
    "1e3",
    "1,000",
    "￥1",
    "abc",
    "1.234",
    ".5",
    "1.",
    " 1",
    "1 ",
    "NaN",
    "Infinity",
  ])("拒绝非法金额 %s", (value) => {
    expect(isValidMoneyInput(value)).toBe(false);
    expect(() => parseMoneyToCents(value)).toThrow(MoneyFormatError);
  });
});

// REQ-003.1、NFR §7.1：税率乘法产生的半分按 half-up 处理。
describe("half-up 舍入", () => {
  it.each([
    [100n, 100n, 1n],
    [149n, 100n, 1n],
    [150n, 100n, 2n],
    [250n, 100n, 3n],
    [-150n, 100n, -2n],
    [1n, 2n, 1n],
  ])("%s ÷ %s 舍入为 %s", (numerator, denominator, expected) => {
    expect(divideHalfUp(numerator, denominator)).toBe(expected);
  });

  it("拒绝非正除数", () => {
    expect(() => divideHalfUp(1n, 0n)).toThrow();
  });
});

// REQ-004.1、NFR §7.1：结果保留两位小数且大数不转科学计数法。
describe("金额格式化", () => {
  it.each([
    [0n, "0.00"],
    [1n, "0.01"],
    [10n, "0.10"],
    [100n, "1.00"],
    [123456789n, "1,234,567.89"],
    [-5000n, "-50.00"],
    [9999999999999999999999n, "99,999,999,999,999,999,999.99"],
  ])("将 %s 分格式化为 %s", (value, expected) => {
    expect(formatMoney(value)).toBe(expected);
  });
});
