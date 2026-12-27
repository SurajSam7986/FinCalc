import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calendar, CheckCircle2, IndianRupee, Percent, User } from "lucide-react";
import {
  calculateRetirement,
  formatINR,
  formatINRCompact,
  formatPercent,
  RETIREMENT_DEFAULTS,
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

export default function RetirementCalculator() {
  const { values, updateField, reset } = useUrlState(RETIREMENT_DEFAULTS);
  const { saveScenario, isCloud } = useSavedCalculations("retirement");

  const result = useMemo(() => calculateRetirement(values), [values]);

  const handleCurrentAgeChange = (nextAge: number) => {
    updateField("currentAge", nextAge);
    if (values.retirementAge < nextAge) {
      updateField("retirementAge", nextAge);
    }
    if (values.lifeExpectancy <= Math.max(nextAge, values.retirementAge)) {
      updateField("lifeExpectancy", Math.min(105, Math.max(nextAge, values.retirementAge) + 20));
    }
  };

  const handleRetirementAgeChange = (nextRet: number) => {
    updateField("retirementAge", nextRet);
    if (values.lifeExpectancy <= nextRet) {
      updateField("lifeExpectancy", Math.min(105, nextRet + 15));
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-retirement-plan.csv",
      ["Age", "Phase", "Annual Expense", "Annual Contribution", "Corpus (Nominal)", "Corpus (Today's ₹)"],
      result.projection.map((r) => [
        r.age,
        r.phase,
        r.annualExpense,
        r.annualContribution,
        r.corpusNominal,
        r.corpusReal,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "retirement",
      name,
      inputs: { ...values },
      summary: {
        "Corpus Needed": formatINRCompact(result.corpusNeeded),
        "Monthly SIP": formatINR(result.monthlySavingsRequired),
        "Retire Age": `${values.retirementAge} yrs`,
        "Life Expectancy": `${values.lifeExpectancy} yrs`,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Retirement Planning Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Inflation-adjusted growing annuity-due corpus planner with exact drawdown to life expectancy
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="Retirement"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Personal &amp; Return Assumptions</CardTitle>
            <CardDescription>Model your age timeline, existing savings, and phase-specific returns</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid sm:grid-cols-3 gap-4">
              <SliderNumberInput
                id="current-age"
                label="Current Age"
                value={values.currentAge}
                onChange={handleCurrentAgeChange}
                min={18}
                max={80}
                sliderMin={18}
                sliderMax={70}
                step={1}
                integer
                prefix={<User className="h-3.5 w-3.5" />}
                testId="current-age"
                compact
              />
              <SliderNumberInput
                id="retirement-age"
                label="Retire Age"
                value={values.retirementAge}
                onChange={handleRetirementAgeChange}
                min={values.currentAge}
                max={85}
                sliderMin={values.currentAge}
                sliderMax={75}
                step={1}
                integer
                prefix={<Calendar className="h-3.5 w-3.5" />}
                testId="retirement-age"
                compact
              />
              <SliderNumberInput
                id="life-expectancy"
                label="Life Expectancy"
                value={values.lifeExpectancy}
                onChange={(v) => updateField("lifeExpectancy", v)}
                min={Math.max(40, values.retirementAge + 1)}
                max={105}
                sliderMin={Math.max(60, values.retirementAge + 1)}
                sliderMax={100}
                step={1}
                integer
                testId="life-expectancy"
                compact
              />
            </div>

            <SliderNumberInput
              id="monthly-expenses"
              label="Monthly Expenses (Today's ₹)"
              value={values.monthlyExpensesToday}
              onChange={(v) => updateField("monthlyExpensesToday", v)}
              min={0}
              max={10_000_000}
              sliderMin={10_000}
              sliderMax={300_000}
              step={5_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹10K"
              maxLabel="₹3L"
              testId="monthly-expenses"
            />

            <SliderNumberInput
              id="existing-corpus"
              label="Existing Retirement Savings"
              tooltip="Current EPF, PPF, NPS, and mutual fund balance already earmarked for retirement."
              value={values.existingCorpus}
              onChange={(v) => updateField("existingCorpus", v)}
              min={0}
              max={500_000_000}
              sliderMin={0}
              sliderMax={20_000_000}
              step={50_000}
              sliderStep={100_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹0"
              maxLabel="₹2Cr"
              testId="existing-corpus"
            />

            <SliderNumberInput
              id="inflation-rate"
              label="Inflation Rate (% p.a.)"
              value={values.inflationRate}
              onChange={(v) => updateField("inflationRate", v)}
              min={0}
              max={15}
              sliderMin={0}
              sliderMax={12}
              step={0.1}
              prefix={<Percent className="h-4 w-4" />}
              minLabel="0%"
              maxLabel="12%"
              testId="inflation-rate"
            />

            <div className="grid sm:grid-cols-2 gap-4">
              <SliderNumberInput
                id="pre-return-rate"
                label="Pre-Retirement Return (%)"
                tooltip="Expected annual return while accumulating (equity-heavy mix)."
                value={values.preRetirementReturn}
                onChange={(v) => updateField("preRetirementReturn", v)}
                min={0}
                max={25}
                sliderMin={0}
                sliderMax={18}
                step={0.1}
                suffix="%"
                testId="pre-return-rate"
                compact
              />
              <SliderNumberInput
                id="post-return-rate"
                label="Post-Retirement Return (%)"
                tooltip="Safer conservative annual return during withdrawal phase (debt/hybrid mix)."
                value={values.postRetirementReturn}
                onChange={(v) => updateField("postRetirementReturn", v)}
                min={0}
                max={20}
                sliderMin={0}
                sliderMax={14}
                step={0.1}
                suffix="%"
                testId="post-return-rate"
                compact
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle>Required Retirement Corpus</CardTitle>
                <Badge variant={result.isGoalAlreadyFunded ? "default" : "secondary"}>
                  {result.isGoalAlreadyFunded ? "Goal Funded" : `Real post-ret return: ${formatPercent(result.realPostRetirementReturn)}`}
                </Badge>
              </div>
              <CardDescription>
                Funds {result.yearsInRetirement} years of inflation-adjusted living from age {values.retirementAge} to {values.lifeExpectancy}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div
                className="text-4xl font-semibold tabular-nums tracking-tight"
                data-testid="text-corpus-needed"
              >
                {formatINRCompact(result.corpusNeeded)}
              </div>
              <p className="text-xs text-muted-foreground -mt-3 tabular-nums">
                Exact: {formatINR(result.corpusNeeded)}
              </p>

              {result.isGoalAlreadyFunded && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Your existing savings are projected to cover your entire retirement corpus!
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Monthly Savings Needed"
                  value={formatINR(result.monthlySavingsRequired)}
                  sublabel={
                    result.yearsToRetirement > 0
                      ? `For ${result.yearsToRetirement} yrs at ${values.preRetirementReturn}%`
                      : "Already at retirement age"
                  }
                  accent={result.isGoalAlreadyFunded ? "success" : "primary"}
                  testId="text-monthly-savings"
                />
                <MetricCard
                  label="Future Monthly Expense"
                  value={formatINR(result.futureMonthlyExpenses)}
                  sublabel={`At age ${values.retirementAge} (${values.inflationRate}% infl.)`}
                  accent="warning"
                />
                <MetricCard
                  label="Existing Corpus at Retire"
                  value={formatINRCompact(result.existingCorpusAtRetirement)}
                  sublabel={`From ${formatINRCompact(values.existingCorpus)} today`}
                />
                <MetricCard
                  label="Additional Gap to Build"
                  value={formatINRCompact(result.corpusShortfall)}
                  sublabel={result.corpusShortfall === 0 ? "Fully covered" : "Funded via monthly SIP"}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Corpus Accumulation &amp; Depletion Curve</CardTitle>
          <CardDescription>
            Nominal balance vs. today&apos;s purchasing power — depletes cleanly to ₹0 at age {values.lifeExpectancy}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={330}>
            <AreaChart data={result.projection} margin={{ top: 16, right: 12, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="age"
                stroke="hsl(var(--muted-foreground))"
                tickFormatter={(v) => `${v}`}
                label={{ value: "Age (Years)", position: "insideBottom", offset: -12 }}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                tickFormatter={formatINRCompact}
                width={74}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                labelFormatter={(age) => `Age ${age}`}
                formatter={(value: number) => formatINR(value)}
              />
              <Legend wrapperStyle={{ paddingTop: "22px" }} />
              <ReferenceLine
                x={values.retirementAge}
                stroke="hsl(var(--chart-4))"
                strokeDasharray="5 5"
                label={{ value: "Retire", position: "top", fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
              />
              <Area
                type="monotone"
                dataKey="corpusNominal"
                name="Corpus (Nominal ₹)"
                stroke="hsl(var(--chart-1))"
                fill="hsl(var(--chart-1))"
                fillOpacity={0.22}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="corpusReal"
                name="Corpus (Today's ₹)"
                stroke="hsl(var(--chart-2))"
                fill="hsl(var(--chart-2))"
                fillOpacity={0.14}
                strokeWidth={2}
                strokeDasharray="4 4"
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <FormulaAccordion
        description="Uses the exact Present Value of a Growing Annuity-Due formula (annual inflation-adjusted withdrawals at the start of each retirement year) with distinct pre- and post-retirement returns."
        formula="r_real = (1 + r_post)/(1 + i) − 1  |  Corpus = E_ret × [1 − (1 + r_real)^−N] / r_real × (1 + r_real)"
        assumptions={[
          "Handles r_real = 0 cleanly as E_ret × N (no division-by-zero).",
          "Depletion curve simulates actual year-by-year beginning-of-year withdrawals and reaches ₹0 at life expectancy (unlike v1's exponential decay).",
          "Assumes consistent annual returns; real-world retirement planning should add a safety buffer for sequence-of-returns risk and healthcare inflation.",
        ]}
      />
    </div>
  );
}
