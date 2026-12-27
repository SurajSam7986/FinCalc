import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { Calendar, IndianRupee, Percent, Target, TrendingUp } from "lucide-react";
import {
  calculateRequiredSipForGoal,
  calculateSIP,
  formatINR,
  formatINRCompact,
  formatPercent,
  SIP_DEFAULTS,
} from "@shared/finance";
import { EQUITY_MF_TAX, TAX_YEAR_LABEL } from "@shared/constants/taxRates";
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

export default function SIPCalculator() {
  const { values, updateField, reset } = useUrlState(SIP_DEFAULTS);
  const { saveScenario, isCloud } = useSavedCalculations("sip");
  const [mode, setMode] = useState<"invest" | "goal">("invest");
  const [goalAmount, setGoalAmount] = useState(5_000_000);

  const effectiveMonthlySip = useMemo(() => {
    if (mode === "invest") return values.monthlyInvestment;
    return calculateRequiredSipForGoal({
      targetAmount: goalAmount,
      returnRate: values.returnRate,
      timePeriod: values.timePeriod,
      stepUpPercent: values.stepUpPercent,
    });
  }, [mode, values.monthlyInvestment, goalAmount, values.returnRate, values.timePeriod, values.stepUpPercent]);

  const result = useMemo(
    () => calculateSIP({ ...values, monthlyInvestment: effectiveMonthlySip }),
    [values, effectiveMonthlySip],
  );

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-sip-projection.csv",
      ["Year", "Monthly SIP", "Total Invested", "Estimated Returns", "Total Value", "Inflation-Adjusted Value"],
      result.yearlySchedule.map((r) => [
        r.year,
        r.monthlySip,
        r.invested,
        r.returns,
        r.total,
        r.realValue,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "sip",
      name,
      inputs: { ...values, monthlyInvestment: effectiveMonthlySip },
      summary: {
        "Monthly SIP": formatINR(effectiveMonthlySip),
        "Future Value": formatINR(values.applyTax ? result.postTaxFutureValue : result.futureValue),
        "Total Invested": formatINR(result.totalInvestment),
        "Real Value": formatINR(result.realFutureValue),
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">SIP Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Systematic Investment Plan with Step-Up SIP, inflation-adjusted returns, LTCG tax, and Goal Seek
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="SIP"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Investment Details</CardTitle>
                <CardDescription>Plan monthly wealth creation or reverse-solve a goal</CardDescription>
              </div>
              <Tabs value={mode} onValueChange={(v) => setMode(v as "invest" | "goal")}>
                <TabsList className="h-8">
                  <TabsTrigger value="invest" className="text-xs px-3">SIP Amount</TabsTrigger>
                  <TabsTrigger value="goal" className="text-xs px-3">Goal Seek</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {mode === "invest" ? (
              <SliderNumberInput
                id="monthly-investment"
                label="Monthly Investment"
                value={values.monthlyInvestment}
                onChange={(v) => updateField("monthlyInvestment", v)}
                min={0}
                max={10_000_000}
                sliderMin={500}
                sliderMax={200_000}
                step={500}
                prefix={<IndianRupee className="h-4 w-4" />}
                minLabel="₹500"
                maxLabel="₹2L"
                testId="monthly-investment"
              />
            ) : (
              <SliderNumberInput
                id="goal-amount"
                label="Target Corpus"
                tooltip="FinCalc solves the starting monthly SIP required to reach this target."
                value={goalAmount}
                onChange={setGoalAmount}
                min={10_000}
                max={500_000_000}
                sliderMin={100_000}
                sliderMax={50_000_000}
                step={50_000}
                sliderStep={100_000}
                prefix={<Target className="h-4 w-4" />}
                minLabel="₹1L"
                maxLabel="₹5Cr"
                testId="goal-amount"
              />
            )}

            <SliderNumberInput
              id="return-rate"
              label="Expected Return (% p.a.)"
              value={values.returnRate}
              onChange={(v) => updateField("returnRate", v)}
              min={0}
              max={40}
              sliderMin={0}
              sliderMax={30}
              step={0.1}
              prefix={<Percent className="h-4 w-4" />}
              minLabel="0%"
              maxLabel="30%"
              testId="return-rate"
            />

            <SliderNumberInput
              id="time-period"
              label="Time Period (Years)"
              value={values.timePeriod}
              onChange={(v) => updateField("timePeriod", v)}
              min={1}
              max={50}
              sliderMin={1}
              sliderMax={40}
              step={1}
              integer
              prefix={<Calendar className="h-4 w-4" />}
              minLabel="1 yr"
              maxLabel="40 yrs"
              testId="time-period"
            />

            <SliderNumberInput
              id="step-up"
              label="Annual Step-Up (%)"
              tooltip="Automatically increase your monthly SIP each year in line with salary growth."
              value={values.stepUpPercent}
              onChange={(v) => updateField("stepUpPercent", v)}
              min={0}
              max={50}
              sliderMin={0}
              sliderMax={25}
              step={1}
              suffix="%"
              minLabel="0%"
              maxLabel="25%"
              testId="step-up"
            />

            <SliderNumberInput
              id="inflation-rate"
              label="Assumed Inflation (%)"
              tooltip="Used to compute today's purchasing-power value of your future corpus."
              value={values.inflationRate}
              onChange={(v) => updateField("inflationRate", v)}
              min={0}
              max={20}
              sliderMin={0}
              sliderMax={12}
              step={0.5}
              suffix="%"
              minLabel="0%"
              maxLabel="12%"
            />

            <div className="flex items-center justify-between rounded-lg border p-3.5 bg-muted/20">
              <div className="space-y-0.5 pr-3">
                <Label htmlFor="sip-tax-toggle" className="text-sm font-medium cursor-pointer">
                  Estimate Equity LTCG Tax ({TAX_YEAR_LABEL})
                </Label>
                <p className="text-xs text-muted-foreground">
                  {EQUITY_MF_TAX.ltcgRate}% on gains above {formatINR(EQUITY_MF_TAX.ltcgExemption)}/yr exemption
                </p>
              </div>
              <Switch
                id="sip-tax-toggle"
                checked={values.applyTax}
                onCheckedChange={(checked) => updateField("applyTax", checked)}
                data-testid="switch-ltcg-tax"
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <CardTitle>
                {mode === "goal" ? "Required Starting Monthly SIP" : values.applyTax ? "Post-Tax Future Value" : "Future Value"}
              </CardTitle>
              <CardDescription>
                {mode === "goal"
                  ? `To reach ${formatINR(goalAmount)} in ${values.timePeriod} years${values.stepUpPercent > 0 ? ` with ${values.stepUpPercent}% yearly step-up` : ""}`
                  : `Wealth multiplier: ${result.wealthMultiplier.toFixed(2)}× your invested amount`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-baseline gap-2.5">
                <TrendingUp className="h-7 w-7 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div
                  className="text-4xl font-semibold tabular-nums tracking-tight"
                  data-testid="text-future-value"
                >
                  {formatINR(
                    mode === "goal"
                      ? effectiveMonthlySip
                      : values.applyTax
                        ? result.postTaxFutureValue
                        : result.futureValue,
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Total Invested"
                  value={formatINR(result.totalInvestment)}
                  testId="text-total-investment"
                />
                <MetricCard
                  label="Estimated Returns"
                  value={formatINR(result.estimatedReturns)}
                  sublabel={`+${formatPercent(result.absoluteReturnPercent, 1)} absolute`}
                  accent="success"
                  testId="text-estimated-returns"
                />
                <MetricCard
                  label="Today's Value (Real)"
                  value={formatINR(result.realFutureValue)}
                  sublabel={`Adjusted for ${values.inflationRate}% inflation`}
                  tooltip="What your nominal future corpus is worth in today's purchasing power."
                />
                <MetricCard
                  label={values.applyTax ? "Est. LTCG Tax" : "Gross Corpus"}
                  value={formatINR(values.applyTax ? result.estimatedTax : result.futureValue)}
                  sublabel={values.applyTax ? `Gross: ${formatINRCompact(result.futureValue)}` : "Pre-tax estimate"}
                  accent={values.applyTax ? "warning" : "primary"}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Growth Projection</CardTitle>
          <CardDescription>Nominal wealth vs. invested capital and inflation-adjusted value</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={result.yearlySchedule}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="year"
                stroke="hsl(var(--muted-foreground))"
                tickFormatter={(v) => `Yr ${v}`}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                tickFormatter={formatINRCompact}
                width={72}
              />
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
                dataKey="invested"
                name="Total Invested"
                stroke="hsl(var(--chart-1))"
                fill="hsl(var(--chart-1))"
                fillOpacity={0.2}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="total"
                name="Total Value"
                stroke="hsl(var(--chart-2))"
                fill="hsl(var(--chart-2))"
                fillOpacity={0.18}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="realValue"
                name="Real Value (Today's ₹)"
                stroke="hsl(var(--chart-3))"
                fill="hsl(var(--chart-3))"
                fillOpacity={0.1}
                strokeWidth={2}
                strokeDasharray="4 4"
              />
            </AreaChart>
          </ResponsiveContainer>

          <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted">
                <tr className="border-b">
                  <th className="text-left p-3 font-medium">Year</th>
                  <th className="text-right p-3 font-medium">Monthly SIP</th>
                  <th className="text-right p-3 font-medium">Total Invested</th>
                  <th className="text-right p-3 font-medium">Est. Returns</th>
                  <th className="text-right p-3 font-medium">Total Value</th>
                  <th className="text-right p-3 font-medium">Real Value</th>
                </tr>
              </thead>
              <tbody>
                {result.yearlySchedule.map((row) => (
                  <tr key={row.year} className="border-b last:border-b-0 hover:bg-muted/40">
                    <td className="p-3 tabular-nums font-medium">Year {row.year}</td>
                    <td className="p-3 text-right tabular-nums">{formatINR(row.monthlySip)}</td>
                    <td className="p-3 text-right tabular-nums">{formatINR(row.invested)}</td>
                    <td className="p-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatINR(row.returns)}
                    </td>
                    <td className="p-3 text-right tabular-nums font-medium">{formatINR(row.total)}</td>
                    <td className="p-3 text-right tabular-nums text-muted-foreground">
                      {formatINR(row.realValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <FormulaAccordion
        description="Monthly annuity-due simulation assuming SIP contributions occur at the beginning of each month, compounding monthly."
        formula="Balance(m) = (Balance(m−1) + SIP(y)) × (1 + r/12)  |  SIP(y) = SIP₀ × (1 + g)^(y−1)"
        assumptions={[
          "Handles 0% expected return smoothly without division-by-zero errors.",
          `LTCG tax estimate uses ${TAX_YEAR_LABEL} rules (${EQUITY_MF_TAX.ltcgRate}% above ₹1.25L exemption) assuming single-year redemption; annual tax harvesting can reduce effective tax.`,
          "Mutual fund returns are market-linked and not guaranteed.",
        ]}
      />
    </div>
  );
}
