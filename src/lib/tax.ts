import { divideHalfUp } from "./money";
import { getTaxRuleValidationError } from "./tax-rule";
import type { TaxCalculationInput, TaxResult, TaxRule } from "./types";

export class TaxCalculationError extends Error {
  constructor() {
    super("暂时无法完成计算");
    this.name = "TaxCalculationError";
  }
}

export function calculateTax(input: TaxCalculationInput, rule: TaxRule): TaxResult {
  if (getTaxRuleValidationError(rule)) throw new TaxCalculationError();

  const deductionCents = rule.monthlyBasicDeductionCents * BigInt(input.months);
  const taxableBeforeFloor =
    input.incomeCents -
    input.exemptIncomeCents -
    deductionCents -
    input.specialDeductionCents -
    input.additionalDeductionCents -
    input.otherDeductionCents;
  const taxableIncomeCents = taxableBeforeFloor > 0n ? taxableBeforeFloor : 0n;
  const bracket = rule.brackets.find(
    ({ upperLimitCents }) =>
      upperLimitCents === null || taxableIncomeCents <= upperLimitCents,
  );
  if (!bracket) throw new TaxCalculationError();

  const taxBeforeQuickDeduction = divideHalfUp(
    taxableIncomeCents * BigInt(bracket.ratePercent),
    100n,
  );
  const cumulativeTaxCents = taxBeforeQuickDeduction - bracket.quickDeductionCents;
  if (cumulativeTaxCents < 0n) throw new TaxCalculationError();

  const balanceCents = cumulativeTaxCents - input.taxReliefCents - input.prepaidTaxCents;
  const currentTaxCents = balanceCents > 0n ? balanceCents : 0n;

  return {
    deductionCents,
    taxableIncomeCents,
    ratePercent: bracket.ratePercent,
    quickDeductionCents: bracket.quickDeductionCents,
    cumulativeTaxCents,
    balanceCents,
    currentTaxCents,
    taxReliefCents: input.taxReliefCents,
    prepaidTaxCents: input.prepaidTaxCents,
  };
}
