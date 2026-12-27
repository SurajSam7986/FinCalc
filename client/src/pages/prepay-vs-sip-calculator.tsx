import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calendar, IndianRupee, Percent, Scale } from "lucide-react";
import {
  calculatePrepayVsSip,
  formatDurationMonths,
  formatINR,
  formatINRCompact,
  formatPercent,
  PREPAY_VS_SIP_DEFAULTS,
} from "@shared/finance";
import { TAX_SLAB_OPTIONS, TAX_YEAR_LABEL } from "@shared/constants/taxRates";
import { SliderNumberInput } from "@/components/calculator/SliderNumberInput";
import { MetricCard } from "@/components/calculator/MetricCard";
import { CalculatorToolbar } from "@/components/calculator/CalculatorToolbar";
import { FormulaAccordion } from "@/components/calculator/FormulaAccordion";
import {
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from "@/components/calculator/ChartTooltip";
import { useUrlState } from "@/hooks/use-url-state";
import { useSavedCalculations } from "@/hooks/use-saved-calculations";
import { downloadCsv } from "@/lib/export-csv";

export default function PrepayVsSipCalculator() {
  const { values, updateField, reset } = useUrlState(PREPAY_VS_SIP_DEFAULTS);
  const { saveScenario, isCloud } = useSavedCalculations("prepay-vs-sip");

  const result = useMemo(() => calculatePrepayVsSip(values), [values]);

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-prepay-vs-sip.csv",
      ["Year", "Prepay Loan Balance", "Baseline Loan Balance", "SIP Value (Post-Tax)", "Prepay Net Wealth", "SIP Net Wealth"],
      result.yearlyComparison.map((r) => [
        r.year,
        r.prepayLoanBalance,
        r.baselineLoanBalance,
        r.sipValuePostTax,
        r.prepayNetBenefit,
        r.sipNetBenefit,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "prepay-vs-sip",
      name,
      inputs: { ...values },
      summary: {
        "Winner": result.winner === "sip" ? "Invest in SIP" : result.winner === "prepay" ? "Prepay Loan" : "Tie",
        "Net Advantage": formatINRCompact(result.netWealthAdvantage),
        "Interest Saved": formatINRCompact(result.netPrepayBenefit),
        "Months Saved": `${result.monthsSaved} mo`,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Home Loan Prepay vs. SIP</h1>
          <p className="text-muted-foreground mt-1">
            Fair equal-cashflow comparison: prepay extra monthly surplus or invest it in equity mutual funds
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="Prepay vs SIP"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Loan &amp; Surplus Inputs</CardTitle>
            <CardDescription>Both options deploy the exact same total monthly cash outflow</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <SliderNumberInput
              id="pvs-loan"
              label="Outstanding Loan Amount"
              value={values.loanAmount}
              onChange={(v) => updateField("loanAmount", v)}
              min={0}
              max={100_000_000}
              sliderMin={500_000}
              sliderMax={25_000_000}
              step={100_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹5L"
              maxLabel="₹2.5Cr"
            />
            <div className="grid sm:grid-cols-2 gap-4">
              <SliderNumberInput
                id="pvs-rate"
                label="Loan Interest Rate (% p.a.)"
                value={values.loanInterestRate}
                onChange={(v) => updateField("loanInterestRate", v)}
                min={0}
                max={20}
                sliderMin={5}
                sliderMax={15}
                step={0.05}
                suffix="%"
                compact
              />
              <SliderNumberInput
                id="pvs-tenure"
                label="Remaining Tenure (Years)"
                value={values.tenureYears}
                onChange={(v) => updateField("tenureYears", v)}
                min={1}
                max={35}
                sliderMin={1}
                sliderMax={30}
                step={1}
                integer
                prefix={<Calendar className="h-3.5 w-3.5" />}
                compact
              />
            </div>

            <SliderNumberInput
              id="pvs-surplus"
              label="Extra Monthly Surplus"
              tooltip="Cash available every month to either prepay the loan or invest in a SIP."
              value={values.monthlySurplus}
              onChange={(v) => updateField("monthlySurplus", v)}
              min={0}
              max={1_000_000}
              sliderMin={1_000}
              sliderMax={150_000}
              step={1_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹1K"
              maxLabel="₹1.5L"
            />

            <SliderNumberInput
              id="pvs-sip"
              label="Expected SIP Return (% p.a.)"
              value={values.sipExpectedReturn}
              onChange={(v) => updateField("sipExpectedReturn", v)}
              min={0}
              max={25}
              sliderMin={4}
              sliderMax={18}
              step={0.25}
              prefix={<Percent className="h-4 w-4" />}
              minLabel="4%"
              maxLabel="18%"
            />

            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
                <div className="space-y-0.5 pr-3">
                  <Label htmlFor="pvs-ltcg" className="text-sm font-medium cursor-pointer">
                    Deduct Equity LTCG Tax ({TAX_YEAR_LABEL})
                  </Label>
                  <p className="text-xs text-muted-foreground">12.5% on gains above ₹1.25L</p>
                </div>
                <Switch
                  id="pvs-ltcg"
                  checked={values.applySipLtcgTax}
                  onCheckedChange={(c) => updateField("applySipLtcgTax", c)}
                />
              </div>

              <div className="rounded-lg border p-3 bg-muted/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5 pr-3">
                    <Label htmlFor="pvs-24b" className="text-sm font-medium cursor-pointer">
                      Old Regime Sec 24(b) Tax Benefit
                    </Label>
                    <p className="text-xs text-muted-foreground">Up to ₹2L/yr home loan interest deduction</p>
                  </div>
                  <Switch
                    id="pvs-24b"
                    checked={values.applyTaxDeduction24b}
                    onCheckedChange={(c) => updateField("applyTaxDeduction24b", c)}
                  />
                </div>
                {values.applyTaxDeduction24b && (
                  <Select
                    value={String(values.taxSlabRate)}
                    onValueChange={(v) => updateField("taxSlabRate", Number(v))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TAX_SLAB_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={String(opt.value)}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle className="flex items-center gap-2">
                  <Scale className="h-5 w-5 text-primary" />
                  Recommendation
                </CardTitle>
                <Badge variant={result.winner === "sip" ? "default" : "secondary"}>
                  {result.winner === "sip"
                    ? "Invest in SIP Wins"
                    : result.winner === "prepay"
                      ? "Prepay Loan Wins"
                      : "Virtually Tied"}
                </Badge>
              </div>
              <CardDescription>
                Effective loan cost: {formatPercent(result.effectiveLoanRate)} vs. SIP expected {formatPercent(values.sipExpectedReturn)} (pre-tax)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                  Net Wealth Advantage over {values.tenureYears} yrs
                </p>
                <div className="text-4xl font-semibold tabular-nums tracking-tight mt-1" data-testid="text-pvs-advantage">
                  {formatINR(result.netWealthAdvantage)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {result.winner === "sip"
                    ? "More net wealth by investing surplus into SIP instead of prepaying (even after redirecting freed EMI post-payoff)."
                    : result.winner === "prepay"
                      ? "More net wealth by prepaying the loan first, then investing the freed EMI."
                      : "Both strategies deliver nearly identical wealth."}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Net Interest Saved (Prepay)"
                  value={formatINRCompact(result.netPrepayBenefit)}
                  sublabel={values.applyTaxDeduction24b ? `24(b) lost: ${formatINRCompact(result.taxBenefitLost24b)}` : `Gross: ${formatINRCompact(result.grossInterestSaved)}`}
                  accent="primary"
                />
                <MetricCard
                  label="Tenure Cut (Prepay)"
                  value={formatDurationMonths(result.monthsSaved)}
                  sublabel={`Closes in ${formatDurationMonths(result.prepayMonths)}`}
                  accent="success"
                />
                <MetricCard
                  label="SIP Corpus (Post-Tax)"
                  value={formatINRCompact(result.sipFinalValuePreTax - result.sipEstimatedTax)}
                  sublabel={`Est. LTCG tax: ${formatINRCompact(result.sipEstimatedTax)}`}
                  accent="success"
                />
                <MetricCard
                  label="Total Surplus Deployed"
                  value={formatINRCompact(result.totalSurplusDeployed)}
                  sublabel={`Base EMI: ${formatINR(result.baseEmi)}/mo`}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Net Wealth Trajectory (Option A vs. Option B)</CardTitle>
          <CardDescription>
            Net wealth = Post-tax SIP corpus − Remaining loan balance (Option A redirects freed EMI to SIP after loan payoff)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={310}>
            <AreaChart data={result.yearlyComparison}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `Yr ${v}`} />
              <YAxis stroke="hsl(var(--muted-foreground))" tickFormatter={formatINRCompact} width={76} />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                labelFormatter={(v) => `Year ${v}`}
                formatter={(value: number) => formatINR(value)}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="sipNetBenefit"
                name="Invest Surplus in SIP (Net Wealth)"
                stroke="hsl(var(--chart-2))"
                fill="hsl(var(--chart-2))"
                fillOpacity={0.18}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="prepayNetBenefit"
                name="Prepay First, Then SIP (Net Wealth)"
                stroke="hsl(var(--chart-1))"
                fill="hsl(var(--chart-1))"
                fillOpacity={0.18}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <FormulaAccordion
        description="Compares two equal-cashflow strategies over the full original tenure so neither strategy gets an unfair head start. In the Prepay option, once the loan hits ₹0 early, the freed (Base EMI + Surplus) is invested into the exact same SIP until the end of the horizon."
        formula="NetWealth(t) = PostTaxSIP(t) − RemainingLoan(t) − Lost24bTaxBenefit"
        assumptions={[
          "Home loan prepayment offers guaranteed, risk-free return equal to your effective after-tax loan rate.",
          "Equity SIP returns are market-linked and carry volatility; consider your risk tolerance alongside pure math.",
          `Sec 24(b) ₹2L/yr deduction only applies if you opt for the Old Tax Regime (${TAX_YEAR_LABEL}).`,
        ]}
      />
    </div>
  );
}
