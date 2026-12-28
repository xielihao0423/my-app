/**
 * Web 基础计算器核心逻辑。
 *
 * 设计要点（与 web-calculator-spec.md 对齐）：
 * - 状态机显式区分 initial / editing / waiting / result / error 五个阶段；
 * - 表达式以 token 序列为唯一事实来源，展示时把 * / 映射为 × ÷；
 * - 严格从左到右连续计算，不实现运算符优先级；
 * - 十进制运算使用 BigInt 缩放整数，避免 0.1 + 0.2 出现二进制浮点尾差；
 * - 除零进入独立错误态，仅响应清空。
 *
 * 本模块不依赖 React 与 DOM，可直接被 Vitest 与组件复用。
 */

export type Operator = "+" | "-" | "*" | "/";

export type CalcPhase =
  | "initial" // 首次打开或清空后：表达式为空，结果区为 0
  | "editing" // 正在输入当前操作数
  | "waiting" // 已输入运算符，等待右操作数（末尾 token 为运算符）
  | "result" // 等号已完成有效计算
  | "error"; // 求值时除数为 0

export type Token =
  | { type: "num"; value: string }
  | { type: "op"; value: Operator };

export interface CalcState {
  phase: CalcPhase;
  /** 完整输入序列；num.value 始终为已规范化的非负十进制字符串（如 "0.5"） */
  tokens: Token[];
  /** 结果区展示内容：当前操作数 / 左侧连续计算值 / 最终结果 / 错误文案 */
  result: string;
}

export type CalcAction =
  | { type: "digit"; digit: string }
  | { type: "dot" }
  | { type: "operator"; operator: Operator }
  | { type: "equals" }
  | { type: "backspace" }
  | { type: "clear" };

export const DIVIDE_BY_ZERO_MESSAGE = "除数不能为 0";

/** 单个操作数允许的最大数字位数（不含小数点与负号），用于防御异常超长输入 */
const MAX_OPERAND_DIGITS = 24;

/** 除法除不尽时保留的最大小数位数，half-up 舍入（对应 Spec OQ-001 的工程默认值） */
const DIVISION_SCALE = 12;

export const OPERATOR_SYMBOL: Record<Operator, string> = {
  "+": "+",
  "-": "-",
  "*": "×",
  "/": "÷",
};

export const INITIAL_CALC_STATE: CalcState = {
  phase: "initial",
  tokens: [],
  result: "0",
};

export class DivideByZeroError extends Error {
  constructor() {
    super(DIVIDE_BY_ZERO_MESSAGE);
    this.name = "DivideByZeroError";
  }
}

/* -------------------------------------------------------------------------- */
/* 十进制精确运算（内部表示：value = units / 10^scale，units 为有符号 BigInt）  */
/* -------------------------------------------------------------------------- */

interface Decimal {
  units: bigint;
  scale: number;
}

const ZERO: Decimal = { units: 0n, scale: 0 };

function parseDecimal(raw: string): Decimal {
  const text = raw.trim();
  if (text === "") return ZERO;

  const negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;
  const dotIndex = unsigned.indexOf(".");
  const intPart = dotIndex === -1 ? unsigned : unsigned.slice(0, dotIndex);
  const fracPart = dotIndex === -1 ? "" : unsigned.slice(dotIndex + 1);
  const digits = `${intPart}${fracPart}`.replace(/^0+(?=\d)/, "");

  if (digits === "") return ZERO;

  let units = BigInt(digits);
  if (negative) units = -units;
  return normalizeDecimal({ units, scale: fracPart.length });
}

/** 去除小数部分无意义的末尾 0；整数结果不保留小数点（REQ-005.5） */
function normalizeDecimal(value: Decimal): Decimal {
  let { units, scale } = value;
  while (scale > 0 && units % 10n === 0n) {
    units /= 10n;
    scale -= 1;
  }
  if (units === 0n) return ZERO;
  return { units, scale };
}

function formatDecimal(value: Decimal): string {
  const normalized = normalizeDecimal(value);
  if (normalized.units === 0n) return "0";

  const negative = normalized.units < 0n;
  const digits = (negative ? -normalized.units : normalized.units).toString();
  let text: string;
  if (normalized.scale === 0) {
    text = digits;
  } else {
    const padded = digits.padStart(normalized.scale + 1, "0");
    const intPart = padded.slice(0, padded.length - normalized.scale);
    const fracPart = padded.slice(padded.length - normalized.scale);
    text = `${intPart}.${fracPart}`;
  }
  return negative ? `-${text}` : text;
}

function commonScale(a: Decimal, b: Decimal): { ua: bigint; ub: bigint; scale: number } {
  const scale = Math.max(a.scale, b.scale);
  const ua = a.units * 10n ** BigInt(scale - a.scale);
  const ub = b.units * 10n ** BigInt(scale - b.scale);
  return { ua, ub, scale };
}

function addDecimal(a: Decimal, b: Decimal): Decimal {
  const { ua, ub, scale } = commonScale(a, b);
  return normalizeDecimal({ units: ua + ub, scale });
}

function subtractDecimal(a: Decimal, b: Decimal): Decimal {
  const { ua, ub, scale } = commonScale(a, b);
  return normalizeDecimal({ units: ua - ub, scale });
}

function multiplyDecimal(a: Decimal, b: Decimal): Decimal {
  return normalizeDecimal({ units: a.units * b.units, scale: a.scale + b.scale });
}

function divideDecimal(a: Decimal, b: Decimal): Decimal {
  if (b.units === 0n) throw new DivideByZeroError();

  // a / b = (Ua / 10^sa) / (Ub / 10^sb) = Ua * 10^sb / (Ub * 10^sa)
  const signNegative = (a.units < 0n) !== (b.units < 0n);
  const ua = a.units < 0n ? -a.units : a.units;
  const ub = b.units < 0n ? -b.units : b.units;

  // 在 DIVISION_SCALE 位小数精度上做 half-up 舍入，保证除不尽时有确定展示。
  const numerator = ua * 10n ** BigInt(b.scale + DIVISION_SCALE);
  const denominator = ub * 10n ** BigInt(a.scale);
  let quotient = numerator / denominator;
  const remainder = numerator % denominator;
  if (remainder * 2n >= denominator) quotient += 1n;
  if (signNegative) quotient = -quotient;

  return normalizeDecimal({ units: quotient, scale: DIVISION_SCALE });
}

function applyOperator(left: Decimal, operator: Operator, right: Decimal): Decimal {
  switch (operator) {
    case "+":
      return addDecimal(left, right);
    case "-":
      return subtractDecimal(left, right);
    case "*":
      return multiplyDecimal(left, right);
    case "/":
      return divideDecimal(left, right);
  }
}

/* -------------------------------------------------------------------------- */
/* 表达式 token 派生                                                            */
/* -------------------------------------------------------------------------- */

export function formatExpression(tokens: Token[]): string {
  return tokens
    .map((token) => (token.type === "num" ? token.value : OPERATOR_SYMBOL[token.value]))
    .join("");
}

function lastNumberToken(tokens: Token[]): Extract<Token, { type: "num" }> | undefined {
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    const token = tokens[i];
    if (token.type === "num") return token;
  }
  return undefined;
}

function operandDigitCount(raw: string): number {
  return raw.replace(/[^0-9]/g, "").length;
}

/**
 * 对完整 token 序列从左到右求值。
 * 要求形如 num (op num)*；除零时抛出 DivideByZeroError。
 */
function evaluateTokens(tokens: Token[]): string {
  if (tokens.length === 0) return "0";
  const first = tokens[0];
  if (first.type !== "num") return "0";

  let acc = parseDecimal(first.value);
  for (let i = 1; i < tokens.length; i += 2) {
    const opToken = tokens[i];
    const numToken = tokens[i + 1];
    if (!opToken || opToken.type !== "op" || !numToken || numToken.type !== "num") {
      break;
    }
    acc = applyOperator(acc, opToken.value, parseDecimal(numToken.value));
  }
  return formatDecimal(acc);
}

/** waiting 状态下结果区展示“已确定的左侧连续计算值” */
function evaluateWaitingLeft(tokens: Token[]): string {
  // 末尾为运算符，去掉后剩余部分应为完整表达式或单个操作数。
  return evaluateTokens(tokens.slice(0, -1));
}

/* -------------------------------------------------------------------------- */
/* Reducer                                                                     */
/* -------------------------------------------------------------------------- */

export function calculatorReducer(state: CalcState, action: CalcAction): CalcState {
  switch (action.type) {
    case "clear":
      return INITIAL_CALC_STATE;

    case "digit": {
      const digit = action.digit;
      if (!/^[0-9]$/.test(digit)) return state;
      if (state.phase === "error") return state;

      // 结果态输入数字：丢弃旧表达式，开始新计算（REQ-004.1）。
      if (state.phase === "result" || state.phase === "initial") {
        return { phase: "editing", tokens: [{ type: "num", value: digit }], result: digit };
      }

      if (state.phase === "waiting") {
        const tokens = [...state.tokens, { type: "num" as const, value: digit }];
        return { phase: "editing", tokens, result: digit };
      }

      // editing：追加到当前操作数，处理前导 0 与长度上限。
      const tokens = state.tokens.slice();
      const current = lastNumberToken(tokens);
      if (!current) {
        return { phase: "editing", tokens: [{ type: "num", value: digit }], result: digit };
      }

      let nextValue: string;
      if (current.value === "0") {
        nextValue = digit === "0" ? "0" : digit;
      } else {
        if (operandDigitCount(current.value) >= MAX_OPERAND_DIGITS) return state;
        nextValue = current.value + digit;
      }
      const nextTokens = tokens.map((token) =>
        token === current ? { ...token, value: nextValue } : token,
      );
      return { phase: "editing", tokens: nextTokens, result: nextValue };
    }

    case "dot": {
      if (state.phase === "error") return state;

      // 结果态或初始态输入小数点：以 0. 开始新操作数（REQ-005.3）。
      if (state.phase === "result" || state.phase === "initial") {
        return { phase: "editing", tokens: [{ type: "num", value: "0." }], result: "0." };
      }

      if (state.phase === "waiting") {
        const tokens = [...state.tokens, { type: "num" as const, value: "0." }];
        return { phase: "editing", tokens, result: "0." };
      }

      const current = lastNumberToken(state.tokens);
      if (!current) return state;
      // 每个操作数最多一个小数点（REQ-005.1 / REQ-005.2）。
      if (current.value.includes(".")) return state;

      const nextValue = `${current.value}.`;
      const tokens = state.tokens.map((token) =>
        token === current ? { ...token, value: nextValue } : token,
      );
      return { phase: "editing", tokens, result: nextValue };
    }

    case "operator": {
      const operator = action.operator;
      if (state.phase === "error") return state;
      if (state.phase === "initial") return state; // REQ-003.5：无可作为左操作数的数值

      // 结果态输入运算符：以上次结果作为左操作数续算（REQ-004.2）。
      if (state.phase === "result") {
        const tokens: Token[] = [
          { type: "num", value: state.result },
          { type: "op", value: operator },
        ];
        return { phase: "waiting", tokens, result: state.result };
      }

      // 连续输入运算符：替换末尾运算符，不执行缺右操作数的计算（REQ-003.4）。
      if (state.phase === "waiting") {
        const tokens = state.tokens.slice();
        const last = tokens[tokens.length - 1];
        if (last && last.type === "op") {
          tokens[tokens.length - 1] = { type: "op", value: operator };
        }
        return { ...state, tokens };
      }

      // editing：若已有完整二元运算，先按从左到右规则求值（REQ-003.2）。
      const current = lastNumberToken(state.tokens);
      if (!current) return state;

      if (state.tokens.length >= 3) {
        try {
          const intermediate = evaluateTokens(state.tokens);
          const tokens = [...state.tokens, { type: "op" as const, value: operator }];
          return { phase: "waiting", tokens, result: intermediate };
        } catch (error) {
          if (error instanceof DivideByZeroError) {
            // 保留导致错误的表达式，不追加新运算符（REQ-007.1 / REQ-007.2）。
            return { phase: "error", tokens: state.tokens, result: DIVIDE_BY_ZERO_MESSAGE };
          }
          throw error;
        }
      }

      // 首个运算符：左侧即当前唯一操作数。
      const left = formatDecimal(parseDecimal(current.value));
      const tokens = [...state.tokens, { type: "op" as const, value: operator }];
      return { phase: "waiting", tokens, result: left };
    }

    case "equals": {
      // 结果态重复等号：保持不变（REQ-004.3）。
      if (state.phase === "result" || state.phase === "error") return state;
      // 空表达式或以运算符结尾：忽略等号（REQ-004.4）。
      if (state.phase === "initial" || state.phase === "waiting") return state;

      try {
        const value = evaluateTokens(state.tokens);
        return { phase: "result", tokens: state.tokens, result: value };
      } catch (error) {
        if (error instanceof DivideByZeroError) {
          return { phase: "error", tokens: state.tokens, result: DIVIDE_BY_ZERO_MESSAGE };
        }
        throw error;
      }
    }

    case "backspace": {
      // 结果态与错误态忽略退格（REQ-006.5）。
      if (state.phase === "result" || state.phase === "error" || state.phase === "initial") {
        return state;
      }

      // waiting：删除末尾运算符，回到上一操作数的编辑态。
      if (state.phase === "waiting") {
        const tokens = state.tokens.slice(0, -1);
        const current = lastNumberToken(tokens);
        if (!current) return INITIAL_CALC_STATE;
        return { phase: "editing", tokens, result: current.value };
      }

      // editing：逐字符删除当前操作数（REQ-006.2）。
      const tokens = state.tokens.slice();
      const target = lastNumberToken(tokens);
      if (!target) return state;
      const targetIndex = tokens.lastIndexOf(target);

      const nextValue = target.value.slice(0, -1);
      if (nextValue === "") {
        // 当前操作数被删空：移除该 num token。
        tokens.splice(targetIndex, 1);
        if (tokens.length === 0) return INITIAL_CALC_STATE;
        // 剩余序列以运算符结尾，回到 waiting 并刷新左侧值。
        return {
          phase: "waiting",
          tokens,
          result: evaluateWaitingLeft(tokens),
        };
      }

      tokens[targetIndex] = { type: "num", value: nextValue };
      return { phase: "editing", tokens, result: nextValue };
    }

    default:
      return state;
  }
}
