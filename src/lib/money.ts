const MONEY_PATTERN = /^\d+(?:\.\d{1,2})?$/;

export class MoneyFormatError extends Error {
  constructor() {
    super("金额格式无效");
    this.name = "MoneyFormatError";
  }
}

export function isValidMoneyInput(value: string): boolean {
  return MONEY_PATTERN.test(value);
}

export function parseMoneyToCents(value: string): bigint {
  if (!isValidMoneyInput(value)) throw new MoneyFormatError();
  const [yuan, fraction = ""] = value.split(".");
  return BigInt(yuan) * 100n + BigInt(fraction.padEnd(2, "0") || "0");
}

export function divideHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error("除数必须大于 0");
  if (numerator < 0n) return -divideHalfUp(-numerator, denominator);
  return (numerator + denominator / 2n) / denominator;
}

export function formatMoney(cents: bigint): string {
  const absolute = cents < 0n ? -cents : cents;
  const yuan = absolute / 100n;
  const fraction = (absolute % 100n).toString().padStart(2, "0");
  const groupedYuan = yuan.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${cents < 0n ? "-" : ""}${groupedYuan}.${fraction}`;
}
