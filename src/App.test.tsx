import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";
import { ACTIVE_TAX_RULE } from "./lib/tax-rule";
import { FIELD_ORDER } from "./lib/types";
import { FIELD_LABELS } from "./lib/validation";
import type { FieldName, TaxRule } from "./lib/types";

function input(label: string): HTMLElement {
  return screen.getByLabelText(label);
}

function change(label: string, value: string) {
  fireEvent.change(input(label), { target: { value } });
}

function confirmScenario() {
  fireEvent.click(screen.getByLabelText(/我确认本人为居民个人/));
}

function fillBasicScenario() {
  confirmScenario();
  change("累计收入", "10000.00");
  change("任职受雇月份数", "1");
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: "计算本期预扣预缴税额" }));
}

function expectResultAbsent() {
  expect(screen.queryByRole("heading", { name: "计算结果" })).not.toBeInTheDocument();
}

describe("税款计算器页面", () => {
  // REQ-001.1、REQ-001.2、REQ-005.1：范围、版本、来源、边界及免登录/无身份字段。
  it("初始不展示结果，其他金额默认为 0.00，官方链接安全打开", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "工资薪金个人所得税计算器" })).toBeInTheDocument();
    expect(screen.getByText("同一扣缴义务人")).toBeInTheDocument();
    expect(screen.getByText("以下情形不适用")).toBeInTheDocument();
    expect(screen.getByText(/非居民个人、综合所得年度汇算/)).toBeInTheDocument();
    expect(screen.getByText("规则版本：").parentElement).toHaveTextContent(
      "居民个人工资薪金累计预扣预缴｜2019-01-01 起施行规则｜2026-12-22 核验",
    );
    expect(screen.getByText("估算结果，不构成正式申报或缴税凭证，也不构成专业税务建议。")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /登录/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/姓名|身份证件|手机号|纳税人识别号/)).not.toBeInTheDocument();
    expectResultAbsent();
    expect(input("累计收入")).toHaveValue("");
    expect(input("任职受雇月份数")).toHaveValue("");
    expect(input("累计免税收入")).toHaveValue("0.00");
    expect(input("累计专项扣除")).toHaveValue("0.00");
    expect(input("累计专项附加扣除")).toHaveValue("0.00");
    expect(input("累计其他扣除")).toHaveValue("0.00");
    expect(input("累计减免税额")).toHaveValue("0.00");
    expect(input("累计已预扣预缴税额")).toHaveValue("0.00");
    const sources = screen.getAllByRole("link");
    expect(sources.length).toBeGreaterThanOrEqual(3);
    for (const source of sources) {
      expect(source).toHaveAttribute("target", "_blank");
      expect(source).toHaveAttribute("rel", expect.stringContaining("noopener"));
      expect(source).toHaveAttribute("rel", expect.stringContaining("noreferrer"));
    }
  });

  // REQ-001.3：未确认场景必须拒绝计算并定位确认项。
  it("未确认场景时阻止计算并聚焦确认项", () => {
    render(<App />);
    change("累计收入", "10000.00");
    change("任职受雇月份数", "1");
    submit();
    expect(screen.getByText("请确认本次属于常规累计预扣预缴场景")).toBeInTheDocument();
    expect(screen.getByLabelText(/我确认本人为居民个人/)).toHaveFocus();
    expectResultAbsent();
  });

  // REQ-002.2、REQ-002.5：非法输入拒绝、保留原文、定位字段且无税额。
  it("非法金额保留全部输入、定位错误且不展示结果", () => {
    render(<App />);
    fillBasicScenario();
    change("累计专项扣除", "-1.00");
    submit();
    expect(screen.getAllByText("请输入大于或等于 0 且最多两位小数的金额")).toHaveLength(1);
    expect(input("累计专项扣除")).toHaveValue("-1.00");
    expect(input("累计专项扣除")).toHaveFocus();
    expect(input("累计收入")).toHaveValue("10000.00");
    expect(input("任职受雇月份数")).toHaveValue("1");
    expectResultAbsent();
  });

  // REQ-002.4：收入与免税收入的交叉冲突同时定位两个字段。
  it("免税收入大于收入时标记两个字段", () => {
    render(<App />);
    confirmScenario();
    change("累计收入", "100.00");
    change("累计免税收入", "100.01");
    change("任职受雇月份数", "1");
    submit();
    expect(screen.getByText("累计收入不能小于累计免税收入")).toBeInTheDocument();
    expect(screen.getByText("累计免税收入不能大于累计收入")).toBeInTheDocument();
    expectResultAbsent();
  });

  // REQ-002.3、REQ-004.1、REQ-004.2：自动减除费用、完整结果快照及结果边界。
  it("成功展示本期税额和同一快照的关键明细", () => {
    render(<App />);
    fillBasicScenario();
    expect(screen.getByText("累计减除费用（自动计算，不可修改）")).toBeInTheDocument();
    submit();
    expect(screen.getByText("150.00", { selector: ".current-tax-value" })).toBeInTheDocument();
    expect(screen.getByText("累计预扣预缴应纳税所得额 T").nextElementSibling).toHaveTextContent("5,000.00 元");
    expect(screen.getByText("累计减除费用 D").nextElementSibling).toHaveTextContent("5,000.00 元");
    expect(screen.getByText("适用预扣率 r").nextElementSibling).toHaveTextContent("3%");
    expect(screen.getByText("速算扣除数 Q").nextElementSibling).toHaveTextContent("0.00 元");
    expect(screen.getByText("累计税额（税率表计算）C").nextElementSibling).toHaveTextContent("150.00 元");
    expect(screen.getByText("累计减免税额 R").nextElementSibling).toHaveTextContent("0.00 元");
    expect(screen.getByText("累计已预扣预缴税额 P").nextElementSibling).toHaveTextContent("0.00 元");
    const resultRegion = screen.getByRole("region", { name: "计算结果" });
    expect(resultRegion).toHaveTextContent("本结果为预扣预缴估算，不是年度汇算最终应补退税额。");
    expect(resultRegion).toHaveTextContent("估算结果，不构成正式申报或缴税凭证，也不构成专业税务建议。");
    expect(resultRegion).toHaveFocus();
  });

  // REQ-003.4、REQ-004.3：负差额展示原因，本期税额不得为负。
  it("负差额展示 B、暂不退税说明且 W 为 0", () => {
    render(<App />);
    fillBasicScenario();
    change("累计已预扣预缴税额", "200.00");
    submit();
    expect(screen.getByText("0.00", { selector: ".current-tax-value" })).toBeInTheDocument();
    expect(screen.getByText("本期税额差额 B：-50.00 元")).toBeInTheDocument();
    expect(screen.getByText(/余额为负值时暂不退税/)).toBeInTheDocument();
  });

  // REQ-004.4：所有输入及确认变化都使旧结果失效。
  it.each([...FIELD_ORDER, "confirmation"])("修改 %s 后立即隐藏旧结果", (field) => {
    render(<App />);
    fillBasicScenario();
    submit();
    expect(screen.getByRole("heading", { name: "计算结果" })).toBeInTheDocument();
    if (field === "confirmation") {
      confirmScenario();
    } else {
      const label = FIELD_LABELS[field as FieldName];
      change(label, field === "income" ? "20000.00" : field === "months" ? "2" : "1.00");
    }
    expectResultAbsent();
  });

  // REQ-005.2：重置恢复全部初始状态并清除反馈。
  it("重置恢复初始值并清除错误、结果和确认", () => {
    render(<App />);
    fillBasicScenario();
    submit();
    change("累计专项扣除", "-1.00");
    submit();
    fireEvent.click(screen.getByRole("button", { name: "重置" }));
    expect(input("累计收入")).toHaveValue("");
    expect(input("任职受雇月份数")).toHaveValue("");
    for (const label of ["累计免税收入", "累计专项扣除", "累计专项附加扣除", "累计其他扣除", "累计减免税额", "累计已预扣预缴税额"]) {
      expect(input(label)).toHaveValue("0.00");
    }
    expect(screen.getByLabelText(/我确认本人为居民个人/)).not.toBeChecked();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expectResultAbsent();
  });

  // REQ-001.4：规则缺档时 fail-closed。
  it("规则不完整时禁用计算且不展示税率或结果", () => {
    const invalidRule: TaxRule = {
      ...ACTIVE_TAX_RULE,
      brackets: ACTIVE_TAX_RULE.brackets.slice(0, 6),
    };
    render(<App rule={invalidRule} />);
    expect(screen.getByText("计税规则暂不可用，请稍后重试")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "计算本期预扣预缴税额" })).toBeDisabled();
    expect(screen.queryByText("查看个人所得税预扣率表一")).not.toBeInTheDocument();
    expectResultAbsent();
  });

  // REQ-004.5：未预期计算异常只显示通用反馈，不展示部分结果。
  it("计算异常保留输入且仅展示通用错误", () => {
    const conflictingRule: TaxRule = {
      ...ACTIVE_TAX_RULE,
      brackets: ACTIVE_TAX_RULE.brackets.map((bracket, index) =>
        index === 0 ? { ...bracket, quickDeductionCents: 20_000n } : bracket,
      ),
    };
    render(<App rule={conflictingRule} />);
    fillBasicScenario();
    submit();
    expect(screen.getByText("暂时无法完成计算，请核对输入后重试")).toBeInTheDocument();
    expect(input("累计收入")).toHaveValue("10000.00");
    expectResultAbsent();
  });
});
