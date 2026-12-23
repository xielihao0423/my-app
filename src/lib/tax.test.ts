import { describe, expect, it } from "vitest";
import { parseMoneyToCents } from "./money";
import { calculateTax, TaxCalculationError } from "./tax";
import { ACTIVE_TAX_RULE, getTaxRuleValidationError } from "./tax-rule";
import type { TaxCalculationInput, TaxRule } from "./types";

interface InputOverrides {
  I?: string;
  E?: string;
  M?: number;
  S?: string;
  A?: string;
  O?: string;
  R?: string;
  P?: string;
}

function makeInput({ I = "0.00", E = "0.00", M = 1, S = "0.00", A = "0.00", O = "0.00", R = "0.00", P = "0.00" }: InputOverrides): TaxCalculationInput {
  return {
    incomeCents: parseMoneyToCents(I),
    exemptIncomeCents: parseMoneyToCents(E),
    months: M,
    specialDeductionCents: parseMoneyToCents(S),
    additionalDeductionCents: parseMoneyToCents(A),
    otherDeductionCents: parseMoneyToCents(O),
    taxReliefCents: parseMoneyToCents(R),
    prepaidTaxCents: parseMoneyToCents(P),
  };
}

function money(value: string): bigint {
  return parseMoneyToCents(value);
}

function signedMoney(value: string): bigint {
  return value.startsWith("-") ? -money(value.slice(1)) : money(value);
}

describe("固定计税规则", () => {
  // REQ-001.4：当前固定规则通过完整性校验。
  it("通过完整性校验", () => {
    expect(getTaxRuleValidationError(ACTIVE_TAX_RULE)).toBeNull();
  });

  // REQ-001.4：缺档、来源缺失和内部冲突均拒绝计算。
  it.each([
    ["缺档", { ...ACTIVE_TAX_RULE, brackets: ACTIVE_TAX_RULE.brackets.slice(0, 6) }],
    ["缺来源", { ...ACTIVE_TAX_RULE, sources: ACTIVE_TAX_RULE.sources.slice(0, 2) }],
    ["末档有上限", { ...ACTIVE_TAX_RULE, brackets: ACTIVE_TAX_RULE.brackets.map((bracket, index) => index === 6 ? { ...bracket, upperLimitCents: 100_000_000n } : bracket) }],
    ["税率档重叠", { ...ACTIVE_TAX_RULE, brackets: ACTIVE_TAX_RULE.brackets.map((bracket, index) => index === 1 ? { ...bracket, upperLimitCents: 3_600_000n } : bracket) }],
    ["预扣率顺序冲突", { ...ACTIVE_TAX_RULE, brackets: ACTIVE_TAX_RULE.brackets.map((bracket, index) => index === 1 ? { ...bracket, ratePercent: 3 } : bracket) }],
  ])("拒绝%s", (_name, rule) => {
    expect(getTaxRuleValidationError(rule)).not.toBeNull();
    expect(() => calculateTax(makeInput({ I: "10000.00" }), rule)).toThrow(TaxCalculationError);
  });
});

// REQ-003.1、REQ-003.5：七个 Spec 金样逐项精确比对。
describe("REQ-003 验收样例", () => {
  it.each([
    ["首月基本场景", { I: "10000.00", M: 1 }, "5000.00", 3, "150.00", "150.00", "150.00"],
    ["次月扣除已预扣", { I: "20000.00", M: 2, P: "150.00" }, "10000.00", 3, "300.00", "150.00", "150.00"],
    ["第一档上限", { I: "41000.00", M: 1 }, "36000.00", 3, "1080.00", "1080.00", "1080.00"],
    ["跨入第二档", { I: "45000.00", M: 1 }, "40000.00", 10, "1480.00", "1480.00", "1480.00"],
    ["扣除后所得额为负", { I: "4000.00", M: 1 }, "0.00", 3, "0.00", "0.00", "0.00"],
    ["负差额暂不退税", { I: "10000.00", M: 1, P: "200.00" }, "5000.00", 3, "150.00", "-50.00", "0.00"],
    ["半分四舍五入", { I: "41000.05", M: 1 }, "36000.05", 10, "1080.01", "1080.01", "1080.01"],
  ])("%s", (_name, overrides, T, rate, C, B, W) => {
    const result = calculateTax(makeInput(overrides), ACTIVE_TAX_RULE);
    expect(result.taxableIncomeCents).toBe(money(T));
    expect(result.ratePercent).toBe(rate);
    expect(result.cumulativeTaxCents).toBe(money(C));
    expect(result.balanceCents).toBe(signedMoney(B));
    expect(result.currentTaxCents).toBe(money(W));
  });
});

describe("税率档边界与计算顺序", () => {
  const boundaries = [
    ["36000.00", 3, 10],
    ["144000.00", 10, 20],
    ["300000.00", 20, 25],
    ["420000.00", 25, 30],
    ["660000.00", 30, 35],
    ["960000.00", 35, 45],
  ] as const;

  // REQ-003.2：上限含本档，超过 0.01 元才进入下一档。
  it.each(boundaries)("T=%s 使用本档，超过后进入下一档", (upper, rate, nextRate) => {
    const upperCents = money(upper);
    const incomeAtUpper = upperCents + money("5000.00");
    const atUpper = calculateTax(
      { ...makeInput({}), incomeCents: incomeAtUpper },
      ACTIVE_TAX_RULE,
    );
    const aboveUpper = calculateTax(
      { ...makeInput({}), incomeCents: incomeAtUpper + 1n },
      ACTIVE_TAX_RULE,
    );
    expect(atUpper.taxableIncomeCents).toBe(upperCents);
    expect(atUpper.ratePercent).toBe(rate);
    expect(aboveUpper.taxableIncomeCents).toBe(upperCents + 1n);
    expect(aboveUpper.ratePercent).toBe(nextRate);
  });

  // REQ-003.3：扣除后为负时 T 置零并继续使用 3% 档。
  it("扣除合计大于收入时将 T 归零", () => {
    const result = calculateTax(
      makeInput({ I: "4000.00", S: "1000.00", A: "1000.00", O: "1000.00" }),
      ACTIVE_TAX_RULE,
    );
    expect(result.taxableIncomeCents).toBe(0n);
    expect(result.cumulativeTaxCents).toBe(0n);
    expect(result.ratePercent).toBe(3);
  });

  // REQ-003.1：C 先舍入，再减 R 和 P 得到 B。
  it("先得到 C 再依次减 R 和 P", () => {
    const result = calculateTax(
      makeInput({ I: "10000.00", R: "50.00", P: "75.00" }),
      ACTIVE_TAX_RULE,
    );
    expect(result.cumulativeTaxCents).toBe(money("150.00"));
    expect(result.balanceCents).toBe(money("25.00"));
    expect(result.currentTaxCents).toBe(money("25.00"));
  });

  // NFR §7.1：相同规则和输入产生一致快照。
  it("相同输入多次计算结果一致", () => {
    const input = makeInput({ I: "41000.05", R: "10.00", P: "20.00" });
    expect(calculateTax(input, ACTIVE_TAX_RULE)).toEqual(calculateTax(input, ACTIVE_TAX_RULE));
  });

  // REQ-002.6、NFR §7.1：大数不溢出、不截断、不输出科学计数法。
  it("大数计算不溢出、不截断且不使用科学计数法", () => {
    const input = makeInput({ I: "1000000000000000000000000000000.00", M: 12 });
    const result = calculateTax(input, ACTIVE_TAX_RULE);
    const expectedTax =
      (result.taxableIncomeCents * 45n + 50n) / 100n - ACTIVE_TAX_RULE.brackets[6].quickDeductionCents;
    expect(result.cumulativeTaxCents).toBe(expectedTax);
    expect(result.currentTaxCents).toBe(expectedTax);
    expect(result.cumulativeTaxCents.toString()).not.toContain("e");
  });

  // REQ-001.4、REQ-004.5：规则导致的异常结果必须 fail-closed。
  it("规则导致负累计税额时按计算异常关闭结果", () => {
    const conflictingRule: TaxRule = {
      ...ACTIVE_TAX_RULE,
      brackets: ACTIVE_TAX_RULE.brackets.map((bracket, index) =>
        index === 0 ? { ...bracket, quickDeductionCents: 1n } : bracket,
      ),
    };
    expect(getTaxRuleValidationError(conflictingRule)).toBeNull();
    expect(() => calculateTax(makeInput({ I: "0.00" }), conflictingRule)).toThrow(TaxCalculationError);
  });
});
