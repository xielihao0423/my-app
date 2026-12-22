import { isValidMoneyInput, parseMoneyToCents } from "./money";
import { FIELD_ORDER, MONEY_FIELDS } from "./types";
import type {
  FieldName,
  MoneyField,
  TaxCalculationInput,
  TaxFormErrors,
  TaxFormValues,
} from "./types";

export const FIELD_LABELS: Record<FieldName, string> = {
  income: "累计收入",
  exemptIncome: "累计免税收入",
  months: "任职受雇月份数",
  specialDeduction: "累计专项扣除",
  additionalDeduction: "累计专项附加扣除",
  otherDeduction: "累计其他扣除",
  taxRelief: "累计减免税额",
  prepaidTax: "累计已预扣预缴税额",
};

export interface TaxValidationResult {
  errors: TaxFormErrors;
  input: TaxCalculationInput | null;
}

export function validateTaxForm(values: TaxFormValues, confirmed: boolean): TaxValidationResult {
  const errors: TaxFormErrors = {};
  const parsedMoney = {} as Record<MoneyField, bigint>;

  if (!confirmed) errors.confirmation = "请确认本次属于常规累计预扣预缴场景";

  for (const field of FIELD_ORDER) {
    const value = values[field];
    if (value === "") {
      errors[field] = `请输入${FIELD_LABELS[field]}`;
    } else if (field === "months") {
      if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 12) {
        errors.months = "请输入 1～12 的整数";
      }
    } else if (!isValidMoneyInput(value)) {
      errors[field] = "请输入大于或等于 0 且最多两位小数的金额";
    }
  }

  for (const field of MONEY_FIELDS) {
    if (!errors[field]) parsedMoney[field] = parseMoneyToCents(values[field]);
  }

  if (
    !errors.income &&
    !errors.exemptIncome &&
    parsedMoney.exemptIncome > parsedMoney.income
  ) {
    errors.income = "累计收入不能小于累计免税收入";
    errors.exemptIncome = "累计免税收入不能大于累计收入";
  }

  if (Object.keys(errors).length > 0) return { errors, input: null };

  return {
    errors,
    input: {
      incomeCents: parsedMoney.income,
      exemptIncomeCents: parsedMoney.exemptIncome,
      months: Number(values.months),
      specialDeductionCents: parsedMoney.specialDeduction,
      additionalDeductionCents: parsedMoney.additionalDeduction,
      otherDeductionCents: parsedMoney.otherDeduction,
      taxReliefCents: parsedMoney.taxRelief,
      prepaidTaxCents: parsedMoney.prepaidTax,
    },
  };
}
