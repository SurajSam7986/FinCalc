import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { Building2, IndianRupee } from "lucide-react";
import {
  calculateRentVsBuy,
  formatINR,
  formatINRCompact,
  RENT_VS_BUY_DEFAULTS,
} from "@shared/finance";
import { TAX_YEAR_LABEL } from "@shared/constants/taxRates";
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

export default function RentVsBuyCalculator() {
  const { values, updateField, reset } = useUrlState(RENT_VS_BUY_DEFAULTS);
  const { saveScenario, isCloud } = useSavedCalculations("rent-vs-buy");

  const result = useMemo(() => calculateRentVsBuy(values), [values]);

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-rent-vs-buy.csv",
      ["Year", "Property Value", "Loan Balance", "Buy Net Worth", "Rent + Invest (Post-Tax)", "Monthly Rent", "Monthly Buy Outflow"],
      result.yearlyComparison.map((r) => [
        r.year,
        r.propertyValue,
        r.loanBalance,
        r.buyNetWorth,
        r.rentNetWorthPostTax,
        r.monthlyRent,
        r.monthlyBuyOutflow,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "rent-vs-buy",
      name,
      inputs: { ...values },
      summary: {
        "Winner": result.winner === "buy" ? "Buy Home" : result.winner === "rent" ? "Rent + Invest" : "Tie",
        "Advantage": formatINRCompact(result.netAdvantage),
        "Buy Net Worth": formatINRCompact(result.finalBuyNetWorth),
        "Rent Net Worth": formatINRCompact(result.finalRentNetWorth),
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Rent vs. Buy Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Metro India home-buying comparison factoring stamp duty, maintenance, rent escalation &amp; opportunity cost
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="Rent vs Buy"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Home &amp; Rental Assumptions</CardTitle>
            <CardDescription>Both options deploy the exact same upfront capital and monthly budget</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <SliderNumberInput
              id="rvb-price"
              label="Property Price"
              value={values.propertyPrice}
              onChange={(v) => updateField("propertyPrice", v)}
              min={500_000}
              max={100_000_000}
              sliderMin={2_000_000}
              sliderMax={50_000_000}
              step={250_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹20L"
              maxLabel="₹5Cr"
            />
            <div className="grid sm:grid-cols-3 gap-4">
              <SliderNumberInput
                id="rvb-dp"
                label="Down Payment (%)"
                value={values.downPaymentPercent}
                onChange={(v) => updateField("downPaymentPercent", v)}
                min={0}
                max={100}
                step={1}
                suffix="%"
                compact
              />
              <SliderNumberInput
                id="rvb-stamp"
                label="Stamp Duty (%)"
                value={values.stampDutyPercent}
                onChange={(v) => updateField("stampDutyPercent", v)}
                min={0}
                max={15}
                step={0.5}
                suffix="%"
                compact
              />
              <SliderNumberInput
                id="rvb-maint"
                label="Maint./Tax (%/yr)"
                value={values.maintenancePercentPerYear}
                onChange={(v) => updateField("maintenancePercentPerYear", v)}
                min={0}
                max={5}
                step={0.1}
                suffix="%"
                compact
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <SliderNumberInput
                id="rvb-rate"
                label="Loan Interest (% p.a.)"
                value={values.loanInterestRate}
                onChange={(v) => updateField("loanInterestRate", v)}
                min={0}
                max={18}
                step={0.1}
                suffix="%"
                compact
              />
              <SliderNumberInput
                id="rvb-app"
                label="Property Appreciation (%/yr)"
                value={values.propertyAppreciationRate}
                onChange={(v) => updateField("propertyAppreciationRate", v)}
                min={-5}
                max={15}
                step={0.5}
                suffix="%"
                compact
              />
            </div>

            <SliderNumberInput
              id="rvb-rent"
              label="Monthly Rent Today"
              value={values.monthlyRent}
              onChange={(v) => updateField("monthlyRent", v)}
              min={0}
              max={500_000}
              sliderMin={5_000}
              sliderMax={200_000}
              step={1_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹5K"
              maxLabel="₹2L"
            />

            <div className="grid sm:grid-cols-3 gap-4">
              <SliderNumberInput
                id="rvb-esc"
                label="Rent Hike (%/yr)"
                value={values.rentEscalationPercent}
                onChange={(v) => updateField("rentEscalationPercent", v)}
                min={0}
                max={15}
                step={0.5}
                suffix="%"
                compact
              />
              <SliderNumberInput
                id="rvb-inv"
                label="Equity Return (%/yr)"
                value={values.investmentReturnRate}
                onChange={(v) => updateField("investmentReturnRate", v)}
                min={0}
                max={20}
                step={0.5}
                suffix="%"
                compact
              />
              <SliderNumberInput
                id="rvb-hor"
                label="Horizon (Years)"
                value={values.horizonYears}
                onChange={(v) => updateField("horizonYears", v)}
                min={1}
                max={35}
                step={1}
                integer
                compact
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
              <div className="space-y-0.5 pr-3">
                <Label htmlFor="rvb-ltcg" className="text-sm font-medium cursor-pointer">
                  Deduct LTCG Tax on Rent Portfolio ({TAX_YEAR_LABEL})
                </Label>
                <p className="text-xs text-muted-foreground">12.5% above ₹1.25L exemption</p>
              </div>
              <Switch
                id="rvb-ltcg"
                checked={values.applyLtcgTax}
                onCheckedChange={(c) => updateField("applyLtcgTax", c)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  Net Worth Verdict ({values.horizonYears} yrs)
                </CardTitle>
                <Badge variant={result.winner === "buy" ? "default" : "secondary"}>
                  {result.winner === "buy"
                    ? "Buying Wins"
                    : result.winner === "rent"
                      ? "Rent + Invest Wins"
                      : "Virtually Tied"}
                </Badge>
              </div>
              <CardDescription>
                {result.breakEvenYear
                  ? `Buying catches up to Rent + Invest in Year ${result.breakEvenYear}`
                  : "Rent + Invest stays ahead throughout the entire horizon"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  Net Wealth Advantage
                </p>
                <div className="text-4xl font-semibold tabular-nums tracking-tight mt-1" data-testid="text-rvb-advantage">
                  {formatINRCompact(result.netAdvantage)}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                  Exact: {formatINR(result.netAdvantage)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Buy Net Worth"
                  value={formatINRCompact(result.finalBuyNetWorth)}
                  sublabel={`EMI: ${formatINR(result.monthlyEmi)}/mo`}
                  accent={result.winner === "buy" ? "success" : "default"}
                />
                <MetricCard
                  label="Rent + Invest Worth"
                  value={formatINRCompact(result.finalRentNetWorth)}
                  sublabel={`Total rent: ${formatINRCompact(result.totalRentPaid)}`}
                  accent={result.winner === "rent" ? "success" : "default"}
                />
                <MetricCard
                  label="Upfront Cash to Buy"
                  value={formatINRCompact(result.upfrontBuyCost)}
                  sublabel={`DP ${formatINRCompact(result.downPaymentAmount)} + Stamp ${formatINRCompact(result.stampDutyAmount)}`}
                />
                <MetricCard
                  label="Loan Amount"
                  value={formatINRCompact(result.loanAmount)}
                  sublabel={`${values.loanTenureYears} yr loan @ ${values.loanInterestRate}%`}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Buy vs. Rent + Invest Net Worth</CardTitle>
          <CardDescription>Year-by-year equity accumulation comparison</CardDescription>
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
                formatter={(v: number) => formatINR(v)}
              />
              <Legend />
              {result.breakEvenYear && (
                <ReferenceLine
                  x={result.breakEvenYear}
                  stroke="hsl(var(--chart-4))"
                  strokeDasharray="5 5"
                  label={{ value: `BE Yr ${result.breakEvenYear}`, position: "top", fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                />
              )}
              <Area
                type="monotone"
                dataKey="buyNetWorth"
                name="Buy (Home Equity)"
                stroke="hsl(var(--chart-1))"
                fill="hsl(var(--chart-1))"
                fillOpacity={0.2}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="rentNetWorthPostTax"
                name="Rent + Invest (Post-Tax)"
                stroke="hsl(var(--chart-2))"
                fill="hsl(var(--chart-2))"
                fillOpacity={0.18}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <FormulaAccordion
        description="Compares buying a home (down payment + stamp duty + EMI + maintenance) against renting and investing every saved rupee into a diversified equity portfolio."
        formula="BuyNW = PropertyValue − LoanBalance  |  RentNW = Portfolio(Upfront + Σ(BuyOutflow − Rent)) − LTCG"
        assumptions={[
          "Lifestyle stability, relocation flexibility, and emotional security aren't priced into pure math.",
          "Property value excludes future brokerage/capital gains tax upon sale.",
        ]}
      />
    </div>
  );
}
