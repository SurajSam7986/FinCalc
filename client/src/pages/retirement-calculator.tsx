import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { IndianRupee, Calendar, Percent, User } from "lucide-react";

export default function RetirementCalculator() {
  const [currentAge, setCurrentAge] = useState(30);
  const [retirementAge, setRetirementAge] = useState(60);
  const [monthlyExpenses, setMonthlyExpenses] = useState(50000);
  const [inflationRate, setInflationRate] = useState(6);
  const [returnRate, setReturnRate] = useState(12);
  const [lifeExpectancy, setLifeExpectancy] = useState(80);

  const yearsToRetirement = retirementAge - currentAge;
  const yearsInRetirement = lifeExpectancy - retirementAge;
  
  const futureMonthlyExpenses = monthlyExpenses * Math.pow(1 + inflationRate / 100, yearsToRetirement);
  const corpusNeeded = (futureMonthlyExpenses * 12 * yearsInRetirement) / (1 + (returnRate - inflationRate) / 100);
  
  const monthlyRate = returnRate / 12 / 100;
  const months = yearsToRetirement * 12;
  const monthlySavingsRequired = (corpusNeeded * monthlyRate) / (Math.pow(1 + monthlyRate, months) - 1);

  const generateChartData = () => {
    const data = [];
    for (let age = currentAge; age <= lifeExpectancy; age++) {
      if (age <= retirementAge) {
        const yearsElapsed = age - currentAge;
        const m = yearsElapsed * 12;
        const accumulated = monthlySavingsRequired * (((Math.pow(1 + monthlyRate, m) - 1) / monthlyRate) * (1 + monthlyRate));
        data.push({ age, corpus: accumulated });
      } else {
        const yearsIntoRetirement = age - retirementAge;
        const remaining = corpusNeeded * Math.pow(1 + (returnRate - inflationRate) / 100, -yearsIntoRetirement);
        data.push({ age, corpus: remaining });
      }
    }
    return data;
  };

  const chartData = generateChartData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Retirement Planning Calculator</h1>
        <p className="text-muted-foreground mt-1">Plan your retirement corpus with inflation-adjusted projections</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Personal Details</CardTitle>
            <CardDescription>Your age and retirement goals</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="current-age">Current Age</Label>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="current-age"
                    type="number"
                    value={currentAge}
                    onChange={(e) => setCurrentAge(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    data-testid="input-current-age"
                  />
                </div>
              </div>
              <Slider
                value={[currentAge]}
                onValueChange={([value]) => setCurrentAge(value)}
                min={20}
                max={60}
                step={1}
                data-testid="slider-current-age"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="retirement-age">Retirement Age</Label>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="retirement-age"
                    type="number"
                    value={retirementAge}
                    onChange={(e) => setRetirementAge(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    data-testid="input-retirement-age"
                  />
                </div>
              </div>
              <Slider
                value={[retirementAge]}
                onValueChange={([value]) => setRetirementAge(value)}
                min={currentAge + 1}
                max={75}
                step={1}
                data-testid="slider-retirement-age"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="monthly-expenses">Monthly Expenses (Today)</Label>
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="monthly-expenses"
                    type="number"
                    value={monthlyExpenses}
                    onChange={(e) => setMonthlyExpenses(Number(e.target.value) || 0)}
                    className="w-32 text-right tabular-nums"
                    data-testid="input-monthly-expenses"
                  />
                </div>
              </div>
              <Slider
                value={[monthlyExpenses]}
                onValueChange={([value]) => setMonthlyExpenses(value)}
                min={10000}
                max={200000}
                step={5000}
                data-testid="slider-monthly-expenses"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="inflation-rate">Inflation Rate (%)</Label>
                <div className="flex items-center gap-2">
                  <Percent className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="inflation-rate"
                    type="number"
                    value={inflationRate}
                    onChange={(e) => setInflationRate(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    step="0.1"
                    data-testid="input-inflation-rate"
                  />
                </div>
              </div>
              <Slider
                value={[inflationRate]}
                onValueChange={([value]) => setInflationRate(value)}
                min={3}
                max={12}
                step={0.1}
                data-testid="slider-inflation-rate"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="return-rate">Expected Return (%)</Label>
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
                min={6}
                max={20}
                step={0.1}
                data-testid="slider-return-rate"
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Required Retirement Corpus</CardTitle>
              <CardDescription>Total amount needed at retirement</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-semibold tabular-nums" data-testid="text-corpus-needed">
                ₹{corpusNeeded.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div className="space-y-4 mt-6">
                <div>
                  <div className="text-sm text-muted-foreground">Monthly Savings Required</div>
                  <div className="text-xl font-semibold tabular-nums" data-testid="text-monthly-savings">
                    ₹{monthlySavingsRequired.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Years to Retirement</div>
                  <div className="text-xl font-semibold tabular-nums">
                    {yearsToRetirement} years
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Future Monthly Expenses</div>
                  <div className="text-xl font-semibold tabular-nums">
                    ₹{futureMonthlyExpenses.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Corpus Growth & Depletion</CardTitle>
          <CardDescription>How your retirement corpus will grow and sustain you</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="age" stroke="hsl(var(--muted-foreground))" label={{ value: 'Age', position: 'insideBottom', offset: -5 }} />
              <YAxis stroke="hsl(var(--muted-foreground))" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.5rem",
                }}
                formatter={(value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
              />
              <Area type="monotone" dataKey="corpus" stroke="hsl(var(--chart-1))" fill="hsl(var(--chart-1))" fillOpacity={0.3} name="Retirement Corpus" />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
