import { describe, expect, it } from "vitest";
import { validateTaxForm } from "./validation";
import { FIELD_ORDER, MONEY_FIELDS } from "./types";
import type { TaxFormValues } from "./types";

const validValues: TaxFormValues = {
  income: "10000.00",
  exemptIncome: "0.00",
  months: "1",
  specialDeduction: "0.00",
  additionalDeduction: "0.00",
  otherDeduction: "0.00",
  taxRelief: "0.00",
  prepaidTax: "0.00",
};

function valuesWith(patch: Partial<TaxFormValues>): TaxFormValues {
  return { ...validValues, ...patch };
}

describe("计税表单校验", () => {
  // REQ-002.1～REQ-002.3：合法基准输入被接受并精确解析。
  it("接受合法输入并解析为整数分", () => {
    const result = validateTaxForm(validValues, true);
    expect(result.errors).toEqual({});
    expect(result.input).toEqual({
      incomeCents: 1_000_000n,
      exemptIncomeCents: 0n,
      months: 1,
      specialDeductionCents: 0n,
      additionalDeductionCents: 0n,
      otherDeductionCents: 0n,
      taxReliefCents: 0n,
      prepaidTaxCents: 0n,
    });
  });

  // REQ-001.3：确认项是提交前置条件。
  it("要求主动确认适用场景", () => {
    const result = validateTaxForm(validValues, false);
    expect(result.input).toBeNull();
    expect(result.errors.confirmation).toBe("请确认本次属于常规累计预扣预缴场景");
  });

  // REQ-002.1：8 项输入均为必填。
  it.each(FIELD_ORDER)("要求 %s 必填", (field) => {
    const result = validateTaxForm(valuesWith({ [field]: "" }), true);
    expect(result.input).toBeNull();
    expect(result.errors[field]).toContain("请输入");
  });

  // REQ-002.2：所有金额字段拒绝负数。
  it.each(MONEY_FIELDS)("拒绝 %s 的负数", (field) => {
    const result = validateTaxForm(valuesWith({ [field]: "-1.00" }), true);
    expect(result.input).toBeNull();
    expect(result.errors[field]).toBe("请输入大于或等于 0 且最多两位小数的金额");
  });

  // REQ-002.2：拒绝科学计数、千分位、符号、非数字及多余精度。
  it.each(["1e3", "1,000", "￥1", "abc", "1.234", ".5", "1.", " 1", "+1"])(
    "拒绝非法金额格式 %s",
    (income) => {
      const result = validateTaxForm(valuesWith({ income }), true);
      expect(result.input).toBeNull();
      expect(result.errors.income).toBe("请输入大于或等于 0 且最多两位小数的金额");
    },
  );

  // REQ-002.3：月份范围与整数格式。
  it.each(["0", "13", "1.5", "-1", "1e1", "one"])("拒绝非法月份 %s", (months) => {
    const result = validateTaxForm(valuesWith({ months }), true);
    expect(result.input).toBeNull();
    expect(result.errors.months).toBe("请输入 1～12 的整数");
  });

  // REQ-002.3：接受 1 和 12 的边界。
  it.each(["1", "12"])("接受边界月份 %s", (months) => {
    expect(validateTaxForm(valuesWith({ months }), true).input?.months).toBe(Number(months));
  });

  // REQ-002.4：E>I 是双字段口径冲突。
  it("免税收入大于收入时同时标记两个字段", () => {
    const result = validateTaxForm(valuesWith({ income: "100.00", exemptIncome: "100.01" }), true);
    expect(result.input).toBeNull();
    expect(result.errors.income).toBe("累计收入不能小于累计免税收入");
    expect(result.errors.exemptIncome).toBe("累计免税收入不能大于累计收入");
  });

  // REQ-002.4、REQ-003.3：其他扣除超过收入不作为校验冲突。
  it("允许免税收入等于收入以及其他扣除合计大于收入", () => {
    const result = validateTaxForm(
      valuesWith({ income: "100.00", exemptIncome: "100.00", otherDeduction: "200.00" }),
      true,
    );
    expect(result.errors).toEqual({});
    expect(result.input).not.toBeNull();
  });

  // REQ-002.6：不设税务收入上限，合法大数保持精确。
  it("不设置收入上限并保留大数精度", () => {
    const result = validateTaxForm(valuesWith({ income: "99999999999999999999.99" }), true);
    expect(result.errors).toEqual({});
    expect(result.input?.incomeCents).toBe(9999999999999999999999n);
  });
});
