import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { AlertTriangle, Calendar, CheckCircle2, IndianRupee, Percent } from "lucide-react";
import {
  calculateSWP,
  formatDurationMonths,
  formatINR,
  formatINRCompact,
  SWP_DEFAULTS,
} from "@shared/finance";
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

export default function SWPCalculator() {
  const { values, updateField, reset } = useUrlState(SWP_DEFAULTS);
  const { saveScenario, isCloud } = useSavedCalculations("swp");

  const result = useMemo(() => calculateSWP(values), [values]);

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-swp-schedule.csv",
      ["Year", "Monthly Withdrawal", "Annual Withdrawn", "Interest Earned", "Closing Balance", "Cumulative Withdrawn"],
      result.yearlySchedule.map((r) => [
        r.year,
        r.monthlyWithdrawal,
        r.annualWithdrawn,
        r.interestEarned,
        r.closingBalance,
        r.cumulativeWithdrawn,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "swp",
      name,
      inputs: { ...values },
      summary: {
        "Initial Corpus": formatINRCompact(result.initialInvestment),
        "Total Withdrawn": formatINRCompact(result.totalWithdrawn),
        "Final Balance": formatINRCompact(result.finalBalance),
        "Longevity": result.lastsFullTenure
          ? `Full ${values.tenureYears} yrs`
          : `Depletes in ${formatDurationMonths(result.depletedAtMonth ?? 0)}`,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">SWP Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Systematic Withdrawal Plan with inflation step-up and exact corpus longevity check
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="SWP"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Withdrawal Plan</CardTitle>
            <CardDescription>Check how long your corpus sustains regular monthly income</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SliderNumberInput
              id="swp-corpus"
              label="Total Investment (Corpus)"
              value={values.totalInvestment}
              onChange={(v) => updateField("totalInvestment", v)}
              min={0}
              max={500_000_000}
              sliderMin={100_000}
              sliderMax={50_000_000}
              step={100_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹1L"
              maxLabel="₹5Cr"
              testId="swp-corpus"
            />
            <SliderNumberInput
              id="swp-withdrawal"
              label="Withdrawal per Month"
              value={values.monthlyWithdrawal}
              onChange={(v) => updateField("monthlyWithdrawal", v)}
              min={0}
              max={5_000_000}
              sliderMin={5_000}
              sliderMax={500_000}
              step={1_000}
              sliderStep={5_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹5K"
              maxLabel="₹5L"
              testId="swp-withdrawal"
            />
            <SliderNumberInput
              id="swp-return"
              label="Expected Return (% p.a.)"
              value={values.annualReturnRate}
              onChange={(v) => updateField("annualReturnRate", v)}
              min={0}
              max={30}
              sliderMin={0}
              sliderMax={18}
              step={0.1}
              prefix={<Percent className="h-4 w-4" />}
              minLabel="0%"
              maxLabel="18%"
              testId="swp-return"
            />
            <SliderNumberInput
              id="swp-tenure"
              label="Time Period (Years)"
              value={values.tenureYears}
              onChange={(v) => updateField("tenureYears", v)}
              min={1}
              max={50}
              sliderMin={1}
              sliderMax={40}
              step={1}
              integer
              prefix={<Calendar className="h-4 w-4" />}
              minLabel="1 yr"
              maxLabel="40 yrs"
              testId="swp-tenure"
            />
            <SliderNumberInput
              id="swp-stepup"
              label="Annual Withdrawal Increase (%)"
              tooltip="Increase monthly payouts every year to keep up with inflation."
              value={values.withdrawalIncreasePercent}
              onChange={(v) => updateField("withdrawalIncreasePercent", v)}
              min={0}
              max={20}
              sliderMin={0}
              sliderMax={12}
              step={0.5}
              suffix="%"
              minLabel="0%"
              maxLabel="12%"
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle>Final Remaining Value</CardTitle>
                <Badge variant={result.lastsFullTenure ? "default" : "destructive"}>
                  {result.lastsFullTenure ? "Sustains Full Tenure" : "Early Depletion"}
                </Badge>
              </div>
              <CardDescription>
                After {values.tenureYears} years of regular monthly withdrawals
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="text-4xl font-semibold tabular-nums tracking-tight" data-testid="text-swp-final">
                {formatINR(result.finalBalance)}
              </div>

              {result.lastsFullTenure ? (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Your corpus lasts the entire {values.tenureYears} years with{" "}
                  <strong className="tabular-nums">{formatINRCompact(result.finalBalance)}</strong> remaining.
                </div>
              ) : (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 flex items-center gap-2 text-xs text-destructive">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Corpus runs out after{" "}
                  <strong className="tabular-nums">
                    {formatDurationMonths(result.depletedAtMonth ?? 0)}
                  </strong>
                  . Consider lowering monthly withdrawal or increasing the initial corpus.
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <MetricCard label="Initial Investment" value={formatINR(result.initialInvestment)} />
                <MetricCard
                  label="Total Withdrawn"
                  value={formatINR(result.totalWithdrawn)}
                  accent="primary"
                />
                <MetricCard
                  label="Total Returns Earned"
                  value={formatINR(result.totalReturnsEarned)}
                  accent="success"
                />
                <MetricCard
                  label="Final Year Monthly Payout"
                  value={formatINR(result.yearlySchedule[result.yearlySchedule.length - 1]?.monthlyWithdrawal ?? 0)}
                  sublabel={values.withdrawalIncreasePercent > 0 ? `+${values.withdrawalIncreasePercent}%/yr step-up` : "Flat withdrawal"}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Corpus Balance vs. Cumulative Withdrawals</CardTitle>
          <CardDescription>Track sustainability across {values.tenureYears} years</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={result.yearlySchedule}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `Yr ${v}`} />
              <YAxis stroke="hsl(var(--muted-foreground))" tickFormatter={formatINRCompact} width={74} />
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
                dataKey="closingBalance"
                name="Remaining Corpus"
                stroke="hsl(var(--chart-1))"
                fill="hsl(var(--chart-1))"
                fillOpacity={0.22}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="cumulativeWithdrawn"
                name="Cumulative Withdrawn"
                stroke="hsl(var(--chart-2))"
                fill="hsl(var(--chart-2))"
                fillOpacity={0.16}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>

          <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted">
                <tr className="border-b">
                  <th className="text-left p-3 font-medium">Year</th>
                  <th className="text-right p-3 font-medium">Monthly Payout</th>
                  <th className="text-right p-3 font-medium">Annual Withdrawn</th>
                  <th className="text-right p-3 font-medium">Returns Earned</th>
                  <th className="text-right p-3 font-medium">Closing Balance</th>
                </tr>
              </thead>
              <tbody>
                {result.yearlySchedule.map((row) => (
                  <tr key={row.year} className="border-b last:border-b-0 hover:bg-muted/40">
                    <td className="p-3 tabular-nums font-medium">Year {row.year}</td>
                    <td className="p-3 text-right tabular-nums">{formatINR(row.monthlyWithdrawal)}</td>
                    <td className="p-3 text-right tabular-nums">{formatINR(row.annualWithdrawn)}</td>
                    <td className="p-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatINR(row.interestEarned)}
                    </td>
                    <td className="p-3 text-right tabular-nums font-medium">{formatINR(row.closingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <FormulaAccordion
        description="Simulates monthly compounding growth followed by end-of-month withdrawal with optional annual inflation step-up."
        formula="Balance(m) = max(0, Balance(m−1) × (1 + r/12) − W(y))"
        assumptions={[
          "Handles 0% expected return smoothly and reports exact depletion month.",
          "Capital gains tax on individual SWP unit redemptions depends on holding period and fund category (FIFO).",
        ]}
      />
    </div>
  );
}
