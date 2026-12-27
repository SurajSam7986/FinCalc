import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calendar, IndianRupee, Percent, Sparkles } from "lucide-react";
import {
  calculateEMI,
  EMI_DEFAULTS,
  formatDurationMonths,
  formatINR,
  formatINRCompact,
  formatPercent,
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

export default function EMICalculator() {
  const { values, updateField, reset } = useUrlState(EMI_DEFAULTS, {
    tenureUnit: ["years", "months"] as const,
  });
  const { saveScenario, isCloud } = useSavedCalculations("emi");

  const result = useMemo(() => calculateEMI(values), [values]);

  const pieData = [
    { name: "Principal", value: result.principalAmount, color: "hsl(var(--chart-1))" },
    { name: "Total Interest", value: result.totalInterest, color: "hsl(var(--chart-2))" },
    ...(result.processingFee > 0
      ? [{ name: "Processing Fee", value: result.processingFee, color: "hsl(var(--chart-4))" }]
      : []),
  ];

  const handleTenureUnitChange = (nextUnit: "years" | "months") => {
    if (nextUnit === values.tenureUnit) return;
    if (nextUnit === "months") {
      updateField("tenure", Math.min(600, Math.max(1, Math.round(values.tenure * 12))));
    } else {
      updateField("tenure", Math.min(50, Math.max(1, Math.round(values.tenure / 12))));
    }
    updateField("tenureUnit", nextUnit);
  };

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-emi-amortization.csv",
      ["Month", "Year", "Opening Balance", "EMI", "Principal", "Interest", "Prepayment", "Closing Balance"],
      result.monthlySchedule.map((r) => [
        r.month,
        r.year,
        r.openingBalance,
        r.emi,
        r.principal,
        r.interest,
        r.prepayment,
        r.closingBalance,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "emi",
      name,
      inputs: { ...values },
      summary: {
        "Monthly EMI": formatINR(result.monthlyEmi),
        "Total Interest": formatINR(result.totalInterest),
        "Actual Tenure": formatDurationMonths(result.actualMonths),
        "Interest Saved": formatINR(result.interestSaved),
      },
    });
  };

  const hasPrepayments =
    values.extraMonthlyPayment > 0 ||
    values.annualPrepayment > 0 ||
    values.oneTimePrepayment > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">EMI Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Calculate loan EMI, prepayment savings, effective APR, and full amortization schedule
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="EMI"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Loan Details</CardTitle>
            <CardDescription>Tune amount, rate, tenure, and optional prepayments</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SliderNumberInput
              id="loan-amount"
              label="Loan Amount"
              value={values.loanAmount}
              onChange={(v) => updateField("loanAmount", v)}
              min={0}
              max={100_000_000}
              sliderMin={100_000}
              sliderMax={20_000_000}
              step={50_000}
              sliderStep={100_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹1L"
              maxLabel="₹2Cr"
              testId="loan-amount"
            />

            <SliderNumberInput
              id="interest-rate"
              label="Interest Rate (% p.a.)"
              value={values.interestRate}
              onChange={(v) => updateField("interestRate", v)}
              min={0}
              max={40}
              sliderMin={0}
              sliderMax={20}
              step={0.05}
              sliderStep={0.1}
              prefix={<Percent className="h-4 w-4" />}
              minLabel="0%"
              maxLabel="20%"
              testId="interest-rate"
            />

            <div className="space-y-3">
              <div className="flex items-center justify-end">
                <Tabs
                  value={values.tenureUnit}
                  onValueChange={(v) => handleTenureUnitChange(v as "years" | "months")}
                >
                  <TabsList className="h-8">
                    <TabsTrigger value="years" className="text-xs px-3 py-1">
                      Years
                    </TabsTrigger>
                    <TabsTrigger value="months" className="text-xs px-3 py-1">
                      Months
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              <SliderNumberInput
                id="tenure"
                label={`Loan Tenure (${values.tenureUnit === "years" ? "Years" : "Months"})`}
                value={values.tenure}
                onChange={(v) => updateField("tenure", v)}
                min={1}
                max={values.tenureUnit === "years" ? 50 : 600}
                sliderMin={1}
                sliderMax={values.tenureUnit === "years" ? 30 : 360}
                step={1}
                integer
                prefix={<Calendar className="h-4 w-4" />}
                minLabel={values.tenureUnit === "years" ? "1 yr" : "1 mo"}
                maxLabel={values.tenureUnit === "years" ? "30 yrs" : "360 mo"}
                testId="tenure"
              />
            </div>

            <Accordion type="single" collapsible>
              <AccordionItem value="advanced" className="border rounded-lg px-3.5">
                <AccordionTrigger className="py-3 text-sm font-medium hover:no-underline">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Prepayments &amp; Processing Fee
                    {(hasPrepayments || values.processingFeePercent > 0) && (
                      <Badge variant="secondary" className="text-[10px]">
                        Active
                      </Badge>
                    )}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-5 pt-2 pb-4">
                  <SliderNumberInput
                    id="extra-monthly"
                    label="Extra Monthly Prepayment"
                    tooltip="Additional amount paid toward principal every month on top of your regular EMI."
                    value={values.extraMonthlyPayment}
                    onChange={(v) => updateField("extraMonthlyPayment", v)}
                    min={0}
                    max={10_000_000}
                    sliderMin={0}
                    sliderMax={100_000}
                    step={1_000}
                    prefix={<IndianRupee className="h-3.5 w-3.5" />}
                    minLabel="₹0"
                    maxLabel="₹1L"
                  />
                  <SliderNumberInput
                    id="annual-prepay"
                    label="Annual Prepayment (every 12th mo)"
                    value={values.annualPrepayment}
                    onChange={(v) => updateField("annualPrepayment", v)}
                    min={0}
                    max={50_000_000}
                    sliderMin={0}
                    sliderMax={500_000}
                    step={10_000}
                    prefix={<IndianRupee className="h-3.5 w-3.5" />}
                    minLabel="₹0"
                    maxLabel="₹5L"
                  />
                  <div className="grid sm:grid-cols-2 gap-4">
                    <SliderNumberInput
                      id="onetime-prepay"
                      label="One-time Lump Sum"
                      value={values.oneTimePrepayment}
                      onChange={(v) => updateField("oneTimePrepayment", v)}
                      min={0}
                      max={100_000_000}
                      step={10_000}
                      hideSlider
                      compact
                    />
                    <SliderNumberInput
                      id="onetime-month"
                      label="At Month #"
                      value={values.oneTimePrepaymentMonth}
                      onChange={(v) => updateField("oneTimePrepaymentMonth", v)}
                      min={1}
                      max={result.totalMonthsOriginal}
                      step={1}
                      integer
                      hideSlider
                      compact
                    />
                  </div>
                  <SliderNumberInput
                    id="processing-fee"
                    label="Processing Fee (%)"
                    tooltip="Upfront fee deducted by lender; reflected in Effective APR."
                    value={values.processingFeePercent}
                    onChange={(v) => updateField("processingFeePercent", v)}
                    min={0}
                    max={10}
                    step={0.1}
                    sliderMax={5}
                    suffix="%"
                  />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <CardTitle>Monthly EMI</CardTitle>
              <CardDescription>
                {values.interestRate === 0
                  ? "Zero-interest equal monthly installment"
                  : `Effective APR: ${formatPercent(result.effectiveApr)}`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div
                className="text-4xl font-semibold tabular-nums tracking-tight"
                data-testid="text-monthly-emi"
              >
                {formatINR(result.monthlyEmi)}
              </div>

              {result.interestSaved > 0 && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
                  Prepayments save{" "}
                  <strong className="tabular-nums">{formatINR(result.interestSaved)}</strong> in interest and close the loan{" "}
                  <strong className="tabular-nums">{formatDurationMonths(result.monthsSaved)}</strong> early!
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Principal Amount"
                  value={formatINR(result.principalAmount)}
                  testId="text-principal"
                />
                <MetricCard
                  label="Total Interest"
                  value={formatINR(result.totalInterest)}
                  accent="warning"
                  testId="text-total-interest"
                />
                <MetricCard
                  label="Total Payable"
                  value={formatINR(result.totalPayment)}
                  sublabel={result.processingFee > 0 ? `Includes ${formatINR(result.processingFee)} fee` : undefined}
                  testId="text-total-amount"
                />
                <MetricCard
                  label="Actual Tenure"
                  value={formatDurationMonths(result.actualMonths)}
                  sublabel={
                    result.monthsSaved > 0
                      ? `Down from ${formatDurationMonths(result.totalMonthsOriginal)}`
                      : `${result.actualMonths} monthly EMIs`
                  }
                  accent={result.monthsSaved > 0 ? "success" : "default"}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Payment Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    formatter={(value: number) => formatINR(value)}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      {result.yearlySchedule.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Loan Amortization &amp; Balance Curve</CardTitle>
            <CardDescription>
              Full repayment breakdown across all {result.actualMonths} months ({result.yearlySchedule.length} years)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ResponsiveContainer width="100%" height={260}>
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
                  width={70}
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
                  dataKey="closingBalance"
                  name="Remaining Balance"
                  stroke="hsl(var(--chart-1))"
                  fill="hsl(var(--chart-1))"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="interest"
                  name="Annual Interest"
                  stroke="hsl(var(--chart-2))"
                  fill="hsl(var(--chart-2))"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>

            <Tabs defaultValue="yearly">
              <TabsList>
                <TabsTrigger value="yearly" data-testid="tab-yearly">
                  Year-wise ({result.yearlySchedule.length})
                </TabsTrigger>
                <TabsTrigger value="monthly" data-testid="tab-monthly">
                  Month-wise ({result.monthlySchedule.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="yearly" className="mt-4">
                <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-muted">
                      <tr className="border-b">
                        <th className="text-left p-3 font-medium">Year</th>
                        <th className="text-right p-3 font-medium">Principal</th>
                        <th className="text-right p-3 font-medium">Interest</th>
                        <th className="text-right p-3 font-medium">Prepayment</th>
                        <th className="text-right p-3 font-medium">Closing Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.yearlySchedule.map((row) => (
                        <tr key={row.year} className="border-b last:border-b-0 hover:bg-muted/40">
                          <td className="p-3 tabular-nums font-medium">Year {row.year}</td>
                          <td className="p-3 text-right tabular-nums">{formatINR(row.principal)}</td>
                          <td className="p-3 text-right tabular-nums">{formatINR(row.interest)}</td>
                          <td className="p-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                            {row.prepayment > 0 ? formatINR(row.prepayment) : "—"}
                          </td>
                          <td className="p-3 text-right tabular-nums font-medium">
                            {formatINR(row.closingBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TabsContent>

              <TabsContent value="monthly" className="mt-4">
                <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-muted">
                      <tr className="border-b">
                        <th className="text-left p-3 font-medium">Month</th>
                        <th className="text-right p-3 font-medium">EMI</th>
                        <th className="text-right p-3 font-medium">Principal</th>
                        <th className="text-right p-3 font-medium">Interest</th>
                        <th className="text-right p-3 font-medium">Prepay</th>
                        <th className="text-right p-3 font-medium">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.monthlySchedule.map((row) => (
                        <tr key={row.month} className="border-b last:border-b-0 hover:bg-muted/40">
                          <td className="p-3 tabular-nums">{row.month}</td>
                          <td className="p-3 text-right tabular-nums">{formatINR(row.emi)}</td>
                          <td className="p-3 text-right tabular-nums">{formatINR(row.principal)}</td>
                          <td className="p-3 text-right tabular-nums">{formatINR(row.interest)}</td>
                          <td className="p-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                            {row.prepayment > 0 ? formatINR(row.prepayment) : "—"}
                          </td>
                          <td className="p-3 text-right tabular-nums font-medium">
                            {formatINR(row.closingBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      <FormulaAccordion
        description="Standard reducing-balance EMI formula with optional monthly/annual/lump-sum principal prepayments and IRR-based effective APR calculation."
        formula="EMI = P × r × (1 + r)^n / ((1 + r)^n − 1)  |  If r = 0: EMI = P / n"
        assumptions={[
          "Interest rate is assumed fixed throughout the tenure unless you model floating-rate shifts manually.",
          "Prepayments directly reduce outstanding principal and shorten loan tenure (keeping EMI constant).",
          "Final month principal is reconciled exactly so the closing balance reaches ₹0.",
          "Effective APR solves the monthly internal rate of return incorporating upfront processing fees.",
        ]}
      />
    </div>
  );
}
