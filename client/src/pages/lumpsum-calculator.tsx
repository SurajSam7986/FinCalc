import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { IndianRupee, Calendar, Percent } from "lucide-react";

export default function LumpsumCalculator() {
  const [investment, setInvestment] = useState(100000);
  const [returnRate, setReturnRate] = useState(12);
  const [timePeriod, setTimePeriod] = useState(5);

  const futureValue = investment * Math.pow(1 + returnRate / 100, timePeriod);
  const totalReturns = futureValue - investment;

  const generateChartData = () => {
    const data = [];
    for (let year = 1; year <= timePeriod; year++) {
      const fv = investment * Math.pow(1 + returnRate / 100, year);
      data.push({
        year,
        value: fv,
        returns: fv - investment,
      });
    }
    return data;
  };

  const chartData = generateChartData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Lump Sum Calculator</h1>
        <p className="text-muted-foreground mt-1">Calculate returns on one-time investments</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Investment Details</CardTitle>
            <CardDescription>Enter your lump sum investment information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="investment">Investment Amount</Label>
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="investment"
                    type="number"
                    value={investment}
                    onChange={(e) => setInvestment(Number(e.target.value) || 0)}
                    className="w-32 text-right tabular-nums"
                    data-testid="input-investment"
                  />
                </div>
              </div>
              <Slider
                value={[investment]}
                onValueChange={([value]) => setInvestment(value)}
                min={10000}
                max={10000000}
                step={10000}
                data-testid="slider-investment"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>₹10K</span>
                <span>₹1Cr</span>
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
                max={30}
                step={1}
                data-testid="slider-time-period"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1 year</span>
                <span>30 years</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Maturity Value</CardTitle>
              <CardDescription>Your investment will grow to</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-semibold tabular-nums" data-testid="text-maturity-value">
                ₹{futureValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div>
                  <div className="text-sm text-muted-foreground">Principal Amount</div>
                  <div className="text-xl font-semibold tabular-nums" data-testid="text-principal">
                    ₹{investment.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Total Returns</div>
                  <div className="text-xl font-semibold tabular-nums text-chart-2" data-testid="text-total-returns">
                    ₹{totalReturns.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Year-wise Growth</CardTitle>
          <CardDescription>Investment value over time</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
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
              <Bar dataKey="value" fill="hsl(var(--chart-1))" name="Total Value" />
              <Bar dataKey="returns" fill="hsl(var(--chart-2))" name="Returns" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
