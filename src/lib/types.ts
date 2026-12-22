export const FIELD_ORDER = [
  "income",
  "exemptIncome",
  "months",
  "specialDeduction",
  "additionalDeduction",
  "otherDeduction",
  "taxRelief",
  "prepaidTax",
] as const;

export const MONEY_FIELDS = [
  "income",
  "exemptIncome",
  "specialDeduction",
  "additionalDeduction",
  "otherDeduction",
  "taxRelief",
  "prepaidTax",
] as const;

export type FieldName = (typeof FIELD_ORDER)[number];
export type MoneyField = (typeof MONEY_FIELDS)[number];
export type TaxFormValues = Record<FieldName, string>;
export type TaxFormErrors = Partial<Record<FieldName | "confirmation", string>>;

export interface TaxCalculationInput {
  incomeCents: bigint;
  exemptIncomeCents: bigint;
  months: number;
  specialDeductionCents: bigint;
  additionalDeductionCents: bigint;
  otherDeductionCents: bigint;
  taxReliefCents: bigint;
  prepaidTaxCents: bigint;
}

export interface OfficialSource {
  id: string;
  title: string;
  url: string;
}

export interface TaxBracket {
  upperLimitCents: bigint | null;
  ratePercent: number;
  quickDeductionCents: bigint;
}

export interface TaxRule {
  version: string;
  monthlyBasicDeductionCents: bigint;
  sources: readonly OfficialSource[];
  brackets: readonly TaxBracket[];
}

export interface TaxResult {
  deductionCents: bigint;
  taxableIncomeCents: bigint;
  ratePercent: number;
  quickDeductionCents: bigint;
  cumulativeTaxCents: bigint;
  balanceCents: bigint;
  currentTaxCents: bigint;
  taxReliefCents: bigint;
  prepaidTaxCents: bigint;
}
