import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { formatMoney } from "./lib/money";
import { calculateTax } from "./lib/tax";
import { ACTIVE_TAX_RULE, getTaxRuleValidationError } from "./lib/tax-rule";
import { FIELD_LABELS, validateTaxForm } from "./lib/validation";
import { FIELD_ORDER } from "./lib/types";
import type { FieldName, TaxFormErrors, TaxFormValues, TaxResult, TaxRule } from "./lib/types";

const INITIAL_VALUES: TaxFormValues = {
  income: "",
  exemptIncome: "0.00",
  months: "",
  specialDeduction: "0.00",
  additionalDeduction: "0.00",
  otherDeduction: "0.00",
  taxRelief: "0.00",
  prepaidTax: "0.00",
};

const FIELD_HELP: Record<FieldName, string> = {
  income: "同一扣缴义务人本年度截至本月的工资薪金累计收入，含下方单列的免税收入；不是仅填本月收入。",
  exemptIncome: "已包含在累计收入中的免税部分。",
  months: "本年度截至本月在本单位的月份数；常规口径按 5000 元/月计算，不等同于当前自然月份。",
  specialDeduction: "本年度截至本月按规定可扣除的“三险一金”累计金额。",
  additionalDeduction: "已确认可在预扣环节扣除的累计金额；工具不审核资格或限额。",
  otherDeduction: "依法确定的其他扣除累计金额，不含本工具不支持的公益捐赠等特殊项目。",
  taxRelief: "本年度截至本月依法可减免的累计税额。",
  prepaidTax: "本年度截至本月已由该扣缴义务人实际预扣的累计税额，不含本期尚未预扣部分。",
};

const ESTIMATE_DISCLAIMER = "估算结果，不构成正式申报或缴税凭证，也不构成专业税务建议。";

interface AppProps {
  rule?: TaxRule;
}

export default function App({ rule = ACTIVE_TAX_RULE }: AppProps) {
  const [values, setValues] = useState<TaxFormValues>({ ...INITIAL_VALUES });
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<TaxFormErrors>({});
  const [result, setResult] = useState<TaxResult | null>(null);
  const [calculationError, setCalculationError] = useState("");
  const resultRef = useRef<HTMLElement>(null);
  const ruleError = getTaxRuleValidationError(rule);

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  const deductionPreview = useMemo(() => {
    if (ruleError || !/^\d+$/.test(values.months)) return null;
    const months = Number(values.months);
    if (months < 1 || months > 12) return null;
    return formatMoney(rule.monthlyBasicDeductionCents * BigInt(months));
  }, [rule, ruleError, values.months]);

  function invalidateResult() {
    setResult(null);
    setCalculationError("");
  }

  function updateField(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      if (field === "income" || field === "exemptIncome") {
        delete next.income;
        delete next.exemptIncome;
      }
      return next;
    });
    invalidateResult();
  }

  function updateConfirmation(checked: boolean) {
    setConfirmed(checked);
    setErrors((current) => {
      const next = { ...current };
      delete next.confirmation;
      return next;
    });
    invalidateResult();
  }

  function focusFirstError(nextErrors: TaxFormErrors) {
    const firstError = ["confirmation", ...FIELD_ORDER].find(
      (field) => nextErrors[field as keyof TaxFormErrors],
    );
    if (!firstError) return;
    const elementId = firstError === "confirmation" ? "scenario-confirmation" : `field-${firstError}`;
    document.getElementById(elementId)?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setCalculationError("");
    if (ruleError) return;

    try {
      const validation = validateTaxForm(values, confirmed);
      setErrors(validation.errors);
      if (!validation.input) {
        focusFirstError(validation.errors);
        return;
      }
      setResult(calculateTax(validation.input, rule));
    } catch {
      setErrors({});
      setResult(null);
      setCalculationError("暂时无法完成计算，请核对输入后重试");
    }
  }

  function handleReset() {
    setValues({ ...INITIAL_VALUES });
    setConfirmed(false);
    setErrors({});
    setResult(null);
    setCalculationError("");
    document.getElementById("field-income")?.focus();
  }

  return (
    <div className="page-shell">
      <header className="page-header">
        <p className="eyebrow">无需登录 · 仅在当前页面计算</p>
        <h1>工资薪金个人所得税计算器</h1>
        <p className="subtitle">居民个人｜常规累计预扣预缴</p>
      </header>

      <main>
        <section className="card scope-card" aria-labelledby="scope-title">
          <h2 id="scope-title">先确认适用范围</h2>
          <p>
            适用于居民个人在<strong>同一扣缴义务人</strong>处的工资薪金，按常规累计预扣预缴方法估算本期税额。
          </p>
          <div className="exclusion-note">
            <h3>以下情形不适用</h3>
            <ul>
              <li>非居民个人、综合所得年度汇算或其他国家/地区税务规则。</li>
              <li>年度中间首次取得工资薪金等适用 2020 年第 13 号公告的情形。</li>
              <li>符合条件自 1 月起直接按全年 6 万元减除费用的优化预扣情形。</li>
              <li>劳务报酬、稿酬、经营所得、全年一次性奖金单独计税等其他所得或计税方式。</li>
              <li>公益捐赠、减按计税比例或其他特殊预扣预缴政策。</li>
            </ul>
          </div>
          <p className="rule-version"><strong>规则版本：</strong>{rule.version || "固定规则版本不可用"}</p>
          <p className="disclaimer">{ESTIMATE_DISCLAIMER}</p>

          <h3>官方依据</h3>
          <ul className="source-list">
            {(Array.isArray(rule.sources) ? rule.sources : []).map((source) => (
              <li key={source.id}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.id}｜{source.title}
                </a>
              </li>
            ))}
          </ul>

          {!ruleError && (
            <details className="rate-details">
              <summary>查看个人所得税预扣率表一</summary>
              <div className="rate-table-wrap">
                <table>
                  <caption>居民个人工资薪金所得预扣预缴适用</caption>
                  <thead>
                    <tr>
                      <th scope="col">累计预扣预缴应纳税所得额</th>
                      <th scope="col">预扣率</th>
                      <th scope="col">速算扣除数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rule.brackets.map((bracket, index) => {
                      const previousUpper = index === 0 ? null : rule.brackets[index - 1].upperLimitCents;
                      const range = bracket.upperLimitCents === null
                        ? `超过 ${formatMoney(previousUpper ?? 0n)} 元`
                        : previousUpper === null
                          ? `不超过 ${formatMoney(bracket.upperLimitCents)} 元`
                          : `超过 ${formatMoney(previousUpper)} 至 ${formatMoney(bracket.upperLimitCents)} 元`;
                      return (
                        <tr key={bracket.ratePercent}>
                          <td>{range}</td>
                          <td>{bracket.ratePercent}%</td>
                          <td>{formatMoney(bracket.quickDeductionCents)} 元</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </section>

        <form className="card calculator-form" onSubmit={handleSubmit} noValidate autoComplete="off">
          <div className={`confirmation ${errors.confirmation ? "has-error" : ""}`}>
            <label htmlFor="scenario-confirmation">
              <input
                id="scenario-confirmation"
                type="checkbox"
                checked={confirmed}
                onChange={(event) => updateConfirmation(event.target.checked)}
                aria-invalid={Boolean(errors.confirmation)}
                aria-describedby={errors.confirmation ? "confirmation-error" : undefined}
              />
              <span>我确认本人为居民个人，本次录入的是同一扣缴义务人的工资薪金累计数据，且不涉及特殊预扣预缴政策。</span>
            </label>
            {errors.confirmation && <p id="confirmation-error" className="field-error" role="alert">{errors.confirmation}</p>}
          </div>

          <div className="form-heading">
            <h2>填写累计计税信息</h2>
            <p>金额单位为人民币元，请填写本年度截至本月的累计数据。</p>
          </div>

          <div className="form-grid">
            {FIELD_ORDER.map((field) => {
              const error = errors[field];
              const helpId = `help-${field}`;
              const errorId = `error-${field}`;
              return (
                <div className="field" key={field} data-invalid={Boolean(error)}>
                  <label htmlFor={`field-${field}`}>{FIELD_LABELS[field]}</label>
                  <p id={helpId} className="field-help">{FIELD_HELP[field]}</p>
                  <div className="input-row">
                    <input
                      id={`field-${field}`}
                      type="text"
                      inputMode={field === "months" ? "numeric" : "decimal"}
                      placeholder={field === "months" ? "1～12" : "0.00"}
                      value={values[field]}
                      onChange={(event) => updateField(field, event.target.value)}
                      autoComplete="off"
                      aria-required="true"
                      aria-invalid={Boolean(error)}
                      aria-describedby={`${helpId}${error ? ` ${errorId}` : ""}`}
                    />
                    {field !== "months" && <span className="input-unit">元</span>}
                  </div>
                  {error && <p id={errorId} className="field-error" role="alert">{error}</p>}
                </div>
              );
            })}
          </div>

          <div className="deduction-preview" aria-live="polite">
            <span>累计减除费用（自动计算，不可修改）</span>
            <strong>{deductionPreview === null ? "—" : `${deductionPreview} 元`}</strong>
          </div>

          {ruleError && <p className="form-error" role="alert">计税规则暂不可用，请稍后重试</p>}
          {calculationError && <p className="form-error" role="alert">{calculationError}</p>}

          <div className="form-actions">
            <button className="primary-button" type="submit" disabled={Boolean(ruleError)}>
              计算本期预扣预缴税额
            </button>
            <button className="secondary-button" type="button" onClick={handleReset}>重置</button>
          </div>
        </form>

        {result && (
          <section
            className="card result-card"
            aria-labelledby="result-title"
            aria-live="polite"
            ref={resultRef}
            tabIndex={-1}
          >
            <h2 id="result-title">计算结果</h2>
            <p className="result-intro">“本期”是本次累计数据对应的预扣所属期；“累计”是本年度截至本期的合计，不是年度汇算。</p>
            <div className="current-tax">
              <span>本期应预扣预缴税额</span>
              <strong className="current-tax-value">{formatMoney(result.currentTaxCents)} <small>元</small></strong>
            </div>
            <dl className="result-grid">
              <div><dt>累计预扣预缴应纳税所得额 T</dt><dd>{formatMoney(result.taxableIncomeCents)} 元</dd></div>
              <div><dt>累计减除费用 D</dt><dd>{formatMoney(result.deductionCents)} 元</dd></div>
              <div><dt>适用预扣率 r</dt><dd>{result.ratePercent}%</dd></div>
              <div><dt>速算扣除数 Q</dt><dd>{formatMoney(result.quickDeductionCents)} 元</dd></div>
              <div><dt>累计税额（税率表计算）C</dt><dd>{formatMoney(result.cumulativeTaxCents)} 元</dd></div>
              <div><dt>累计减免税额 R</dt><dd>{formatMoney(result.taxReliefCents)} 元</dd></div>
              <div><dt>累计已预扣预缴税额 P</dt><dd>{formatMoney(result.prepaidTaxCents)} 元</dd></div>
            </dl>
            {result.balanceCents < 0n && (
              <div className="negative-balance">
                <p><strong>本期税额差额 B：{formatMoney(result.balanceCents)} 元</strong></p>
                <p>余额为负值时暂不退税，本期应预扣预缴税额按 0.00 元展示。</p>
              </div>
            )}
            <div className="result-notes">
              <p>本结果为预扣预缴估算，不是年度汇算最终应补退税额。</p>
              <p>{ESTIMATE_DISCLAIMER}</p>
              <p><strong>规则版本：</strong>{rule.version}</p>
            </div>
          </section>
        )}
      </main>

      <footer>本工具不保存输入或结果；刷新页面将恢复初始状态。</footer>
    </div>
  );
}
