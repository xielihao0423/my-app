import type { TaxRule } from "./types";

export const ACTIVE_TAX_RULE: TaxRule = {
  version: "居民个人工资薪金累计预扣预缴｜2019-01-01 起施行规则｜2026-12-22 核验",
  monthlyBasicDeductionCents: 500_000n,
  sources: [
    {
      id: "S1",
      title: "《中华人民共和国个人所得税法》",
      url: "https://fgk.chinatax.gov.cn/zcfgk/c100009/c5193028/content.html",
    },
    {
      id: "S2",
      title: "国家税务总局公告 2018 年第 61 号《个人所得税扣缴申报管理办法（试行）》",
      url: "https://fgk.chinatax.gov.cn/zcfgk/c100012/c5194838/content.html",
    },
    {
      id: "S3",
      title: "国家税务总局对 2018 年第 61 号公告的官方解读",
      url: "https://fgk.chinatax.gov.cn/zcfgk/c100015/c5200946/content.html",
    },
    {
      id: "S4",
      title: "国家税务总局公告 2020 年第 13 号（特殊减除费用口径，本工具不适用）",
      url: "https://fgk.chinatax.gov.cn/zcfgk/c100012/c5194937/content.html",
    },
    {
      id: "S5",
      title: "国家税务总局公告 2020 年第 19 号（优化预扣情形，本工具不适用）",
      url: "https://fgk.chinatax.gov.cn/zcfgk/c100012/c5194953/content.html",
    },
    {
      id: "S6",
      title: "国家税务总局公告 2022 年第 7 号（扣缴申报表及填表说明）",
      url: "https://fgk.chinatax.gov.cn/zcfgk/c100012/c5196775/content.html",
    },
  ],
  brackets: [
    { upperLimitCents: 3_600_000n, ratePercent: 3, quickDeductionCents: 0n },
    { upperLimitCents: 14_400_000n, ratePercent: 10, quickDeductionCents: 252_000n },
    { upperLimitCents: 30_000_000n, ratePercent: 20, quickDeductionCents: 1_692_000n },
    { upperLimitCents: 42_000_000n, ratePercent: 25, quickDeductionCents: 3_192_000n },
    { upperLimitCents: 66_000_000n, ratePercent: 30, quickDeductionCents: 5_292_000n },
    { upperLimitCents: 96_000_000n, ratePercent: 35, quickDeductionCents: 8_592_000n },
    { upperLimitCents: null, ratePercent: 45, quickDeductionCents: 18_192_000n },
  ],
};

export function getTaxRuleValidationError(rule: TaxRule): string | null {
  if (!rule || typeof rule.version !== "string" || rule.version.trim() === "") {
    return "规则版本缺失";
  }
  if (typeof rule.monthlyBasicDeductionCents !== "bigint" || rule.monthlyBasicDeductionCents <= 0n) {
    return "累计减除费用规则无效";
  }
  if (!Array.isArray(rule.sources)) {
    return "官方来源缺失";
  }

  const sourceIds = new Set(rule.sources.map((source) => source?.id));
  const requiredSources = ["S1", "S2", "S3", "S4", "S5", "S6"];
  if (
    requiredSources.some((id) => !sourceIds.has(id)) ||
    rule.sources.some(
      (source) =>
        !source ||
        typeof source.title !== "string" ||
        source.title.trim() === "" ||
        typeof source.url !== "string" ||
        !source.url.startsWith("https://fgk.chinatax.gov.cn/"),
    )
  ) {
    return "官方来源不完整";
  }

  if (!Array.isArray(rule.brackets) || rule.brackets.length !== 7) {
    return "税率档数量不完整";
  }

  let previousUpperLimit = -1n;
  let previousRate = 0;
  for (let index = 0; index < rule.brackets.length; index += 1) {
    const bracket = rule.brackets[index];
    if (!bracket || !Number.isInteger(bracket.ratePercent)) {
      return "税率档数据不完整";
    }
    if (bracket.ratePercent <= previousRate || bracket.ratePercent > 100) {
      return "预扣率顺序或范围冲突";
    }
    if (typeof bracket.quickDeductionCents !== "bigint" || bracket.quickDeductionCents < 0n) {
      return "速算扣除数无效";
    }

    const isLast = index === rule.brackets.length - 1;
    if (isLast) {
      if (bracket.upperLimitCents !== null) return "末档必须为无上限档位";
    } else {
      if (
        typeof bracket.upperLimitCents !== "bigint" ||
        bracket.upperLimitCents <= previousUpperLimit
      ) {
        return "税率档上限不连续";
      }
      previousUpperLimit = bracket.upperLimitCents;
    }
    previousRate = bracket.ratePercent;
  }

  return null;
}
