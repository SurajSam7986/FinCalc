import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { IndianRupee, Calendar, Percent, TrendingUp } from "lucide-react";

export default function SIPCalculator() {
  const [monthlyInvestment, setMonthlyInvestment] = useState(10000);
  const [returnRate, setReturnRate] = useState(12);
  const [timePeriod, setTimePeriod] = useState(10);

  const months = timePeriod * 12;
  const monthlyRate = returnRate / 12 / 100;
  
  const futureValue = monthlyInvestment * (((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate));
  const totalInvestment = monthlyInvestment * months;
  const estimatedReturns = futureValue - totalInvestment;

  const generateChartData = () => {
    const data = [];
    for (let year = 1; year <= timePeriod; year++) {
      const m = year * 12;
      const fv = monthlyInvestment * (((Math.pow(1 + monthlyRate, m) - 1) / monthlyRate) * (1 + monthlyRate));
      const invested = monthlyInvestment * m;
      data.push({
        year,
        invested,
        returns: fv - invested,
        total: fv,
      });
    }
    return data;
  };

  const chartData = generateChartData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">SIP Calculator</h1>
        <p className="text-muted-foreground mt-1">Systematic Investment Plan calculator with future value projections</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Investment Details</CardTitle>
            <CardDescription>Enter your SIP information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="monthly-investment">Monthly Investment</Label>
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="monthly-investment"
                    type="number"
                    value={monthlyInvestment}
                    onChange={(e) => setMonthlyInvestment(Number(e.target.value) || 0)}
                    className="w-32 text-right tabular-nums"
                    data-testid="input-monthly-investment"
                  />
                </div>
              </div>
              <Slider
                value={[monthlyInvestment]}
                onValueChange={([value]) => setMonthlyInvestment(value)}
                min={500}
                max={100000}
                step={500}
                data-testid="slider-monthly-investment"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>₹500</span>
                <span>₹1L</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="return-rate">Expected Return (% p.a.)</Label>
                <div className="flex items-center gap-2">
                  <Percent className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="return-rate"
                    type="number"
                    value={returnRate}
                    onChange={(e) => setReturnRate(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    step="0.1"
                    data-testid="input-return-rate"
                  />
                </div>
              </div>
              <Slider
                value={[returnRate]}
                onValueChange={([value]) => setReturnRate(value)}
                min={1}
                max={30}
                step={0.1}
                data-testid="slider-return-rate"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1%</span>
                <span>30%</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="time-period">Time Period (Years)</Label>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="time-period"
                    type="number"
                    value={timePeriod}
                    onChange={(e) => setTimePeriod(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    data-testid="input-time-period"
                  />
                </div>
              </div>
              <Slider
                value={[timePeriod]}
                onValueChange={([value]) => setTimePeriod(value)}
                min={1}
                max={40}
                step={1}
                data-testid="slider-time-period"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1 year</span>
                <span>40 years</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Future Value</CardTitle>
              <CardDescription>Your estimated wealth creation</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <TrendingUp className="h-8 w-8 text-chart-2" />
                <div className="text-4xl font-semibold tabular-nums" data-testid="text-future-value">
                  ₹{futureValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div>
                  <div className="text-sm text-muted-foreground">Total Investment</div>
                  <div className="text-xl font-semibold tabular-nums" data-testid="text-total-investment">
                    ₹{totalInvestment.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Estimated Returns</div>
                  <div className="text-xl font-semibold tabular-nums text-chart-2" data-testid="text-estimated-returns">
                    ₹{estimatedReturns.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Growth Projection</CardTitle>
          <CardDescription>Year-wise investment growth</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" />
              <YAxis stroke="hsl(var(--muted-foreground))" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.5rem",
                }}
                formatter={(value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
              />
              <Legend />
              <Line type="monotone" dataKey="invested" stroke="hsl(var(--chart-1))" name="Invested Amount" strokeWidth={2} />
              <Line type="monotone" dataKey="returns" stroke="hsl(var(--chart-2))" name="Returns" strokeWidth={2} />
              <Line type="monotone" dataKey="total" stroke="hsl(var(--chart-3))" name="Total Value" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
