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
import { Calendar, IndianRupee, Percent, User } from "lucide-react";
import {
  calculateEPF,
  EPF_DEFAULTS,
  formatINR,
  formatINRCompact,
} from "@shared/finance";
import { SMALL_SAVINGS_RATES_Q3_FY2627 } from "@shared/constants/taxRates";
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

export default function EPFCalculator() {
  const { values, updateField, reset } = useUrlState(EPF_DEFAULTS);
  const { saveScenario, isCloud } = useSavedCalculations("epf");

  const result = useMemo(() => calculateEPF(values), [values]);

  const chartData = result.yearlySchedule.map((row) => ({
    age: row.age,
    closingBalance: row.closingBalance,
    interestEarned: row.interestEarned,
  }));

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-epf-projection.csv",
      ["Age", "Year", "Monthly Basic+DA", "Employee Contrib", "Employer Contrib", "Annual Interest", "Closing Balance"],
      result.yearlySchedule.map((r) => [
        r.age,
        r.year,
        r.monthlyBasic,
        r.annualEmployeeContrib,
        r.annualEmployerContrib,
        r.interestEarned,
        r.closingBalance,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "epf",
      name,
      inputs: { ...values },
      summary: {
        "Projected Corpus": formatINRCompact(result.finalBalance),
        "Your Contrib.": formatINRCompact(result.totalEmployeeContribution),
        "Employer Contrib.": formatINRCompact(result.totalEmployerContribution),
        "Total Interest": formatINRCompact(result.totalInterestEarned),
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Badge variant="secondary" className="mb-1">
            EPFO Rate {SMALL_SAVINGS_RATES_Q3_FY2627.epf}% ({SMALL_SAVINGS_RATES_Q3_FY2627.epfNote})
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight">EPF Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Employee Provident Fund corpus using EPFO monthly running-balance interest calculation
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="EPF"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Salary &amp; Contribution Details</CardTitle>
            <CardDescription>Employer default 3.67% reflects the EPF share (8.33% goes to EPS)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <SliderNumberInput
              id="epf-basic"
              label="Monthly Basic Salary + DA"
              value={values.monthlyBasicDa}
              onChange={(v) => updateField("monthlyBasicDa", v)}
              min={0}
              max={1_000_000}
              sliderMin={10_000}
              sliderMax={250_000}
              step={1_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹10K"
              maxLabel="₹2.5L"
            />
            <SliderNumberInput
              id="epf-existing"
              label="Current EPF Balance"
              value={values.existingBalance}
              onChange={(v) => updateField("existingBalance", v)}
              min={0}
              max={100_000_000}
              sliderMin={0}
              sliderMax={5_000_000}
              step={10_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹0"
              maxLabel="₹50L"
            />
            <div className="grid sm:grid-cols-2 gap-4">
              <SliderNumberInput
                id="epf-age"
                label="Current Age"
                value={values.currentAge}
                onChange={(v) => updateField("currentAge", v)}
                min={18}
                max={58}
                step={1}
                integer
                prefix={<User className="h-3.5 w-3.5" />}
                compact
              />
              <SliderNumberInput
                id="epf-retire"
                label="Retirement Age"
                value={values.retirementAge}
                onChange={(v) => updateField("retirementAge", v)}
                min={Math.max(40, values.currentAge + 1)}
                max={65}
                step={1}
                integer
                prefix={<Calendar className="h-3.5 w-3.5" />}
                compact
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <SliderNumberInput
                id="epf-emp-pct"
                label="Employee Contribution (%)"
                tooltip="Minimum mandatory is 12%; increase if using VPF."
                value={values.employeeContributionPercent}
                onChange={(v) => updateField("employeeContributionPercent", v)}
                min={0}
                max={50}
                step={0.5}
                suffix="%"
                compact
              />
              <SliderNumberInput
                id="epf-emplr-pct"
                label="Employer EPF Share (%)"
                tooltip="3.67% of Basic+DA goes to EPF (remaining 8.33% goes to EPS capped)."
                value={values.employerContributionPercent}
                onChange={(v) => updateField("employerContributionPercent", v)}
                min={0}
                max={15}
                step={0.01}
                suffix="%"
                compact
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <SliderNumberInput
                id="epf-inc"
                label="Annual Salary Hike (%)"
                value={values.annualSalaryIncrement}
                onChange={(v) => updateField("annualSalaryIncrement", v)}
                min={0}
                max={25}
                step={0.5}
                suffix="%"
                compact
              />
              <SliderNumberInput
                id="epf-rate"
                label="EPF Interest Rate (%)"
                value={values.interestRate}
                onChange={(v) => updateField("interestRate", v)}
                min={4}
                max={12}
                step={0.05}
                prefix={<Percent className="h-3.5 w-3.5" />}
                compact
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <CardTitle>Projected EPF Corpus</CardTitle>
              <CardDescription>
                At age {Math.max(values.currentAge + 1, values.retirementAge)} ({result.yearsRemaining} years remaining)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="text-4xl font-semibold tabular-nums tracking-tight">
                {formatINRCompact(result.finalBalance)}
              </div>
              <p className="text-xs text-muted-foreground -mt-3 tabular-nums">
                Exact: {formatINR(result.finalBalance)}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Your Contribution"
                  value={formatINRCompact(result.totalEmployeeContribution)}
                />
                <MetricCard
                  label="Employer Contribution"
                  value={formatINRCompact(result.totalEmployerContribution)}
                  accent="primary"
                />
                <MetricCard
                  label="Total Interest Earned"
                  value={formatINRCompact(result.totalInterestEarned)}
                  accent="success"
                />
                <MetricCard
                  label="Starting Balance"
                  value={formatINRCompact(values.existingBalance)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">EPF Corpus Growth</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="age" stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `${v}y`} />
                  <YAxis stroke="hsl(var(--muted-foreground))" tickFormatter={formatINRCompact} width={72} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    labelFormatter={(v) => `Age ${v}`}
                    formatter={(value: number) => formatINR(value)}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="closingBalance"
                    name="EPF Balance"
                    stroke="hsl(var(--chart-1))"
                    fill="hsl(var(--chart-1))"
                    fillOpacity={0.22}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      <FormulaAccordion
        description="Simulates EPFO's monthly running-balance interest accrual with annual crediting at the end of each financial year."
        formula="Interest(yr) = Σ (m=1..12) [ RunningBalance(m) × (r / 12) ]"
        assumptions={[
          `Pre-seeded with EPFO's latest approved rate (${SMALL_SAVINGS_RATES_Q3_FY2627.epf}% for FY 2025–26). FY 2026–27 rate is pending official notification.`,
          "Interest on employee contributions above ₹2.5L/year is taxable per Income Tax rules.",
        ]}
      />
    </div>
  );
}
