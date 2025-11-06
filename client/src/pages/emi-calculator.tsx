import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { IndianRupee, Calendar, Percent } from "lucide-react";

export default function EMICalculator() {
  const [loanAmount, setLoanAmount] = useState(2500000);
  const [interestRate, setInterestRate] = useState(8.5);
  const [tenure, setTenure] = useState(20);

  const monthlyRate = interestRate / 12 / 100;
  const months = tenure * 12;
  const emi = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, months)) / (Math.pow(1 + monthlyRate, months) - 1);
  const totalAmount = emi * months;
  const totalInterest = totalAmount - loanAmount;

  const chartData = [
    { name: "Principal", value: loanAmount, color: "hsl(var(--chart-1))" },
    { name: "Interest", value: totalInterest, color: "hsl(var(--chart-2))" },
  ];

  const generateAmortization = () => {
    const schedule = [];
    let balance = loanAmount;
    
    for (let i = 1; i <= Math.min(months, 12); i++) {
      const interestPayment = balance * monthlyRate;
      const principalPayment = emi - interestPayment;
      balance -= principalPayment;
      
      schedule.push({
        month: i,
        emi: emi,
        principal: principalPayment,
        interest: interestPayment,
        balance: Math.max(0, balance),
      });
    }
    
    return schedule;
  };

  const amortizationSchedule = generateAmortization();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">EMI Calculator</h1>
        <p className="text-muted-foreground mt-1">Calculate your loan EMI with detailed breakdown</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Loan Details</CardTitle>
            <CardDescription>Enter your loan information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="loan-amount">Loan Amount</Label>
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="loan-amount"
                    type="number"
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(Number(e.target.value) || 0)}
                    className="w-32 text-right tabular-nums"
                    data-testid="input-loan-amount"
                  />
                </div>
              </div>
              <Slider
                value={[loanAmount]}
                onValueChange={([value]) => setLoanAmount(value)}
                min={100000}
                max={10000000}
                step={100000}
                data-testid="slider-loan-amount"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>₹1L</span>
                <span>₹1Cr</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="interest-rate">Interest Rate (% p.a.)</Label>
                <div className="flex items-center gap-2">
                  <Percent className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="interest-rate"
                    type="number"
                    value={interestRate}
                    onChange={(e) => setInterestRate(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    step="0.1"
                    data-testid="input-interest-rate"
                  />
                </div>
              </div>
              <Slider
                value={[interestRate]}
                onValueChange={([value]) => setInterestRate(value)}
                min={5}
                max={20}
                step={0.1}
                data-testid="slider-interest-rate"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>5%</span>
                <span>20%</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="tenure">Loan Tenure (Years)</Label>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="tenure"
                    type="number"
                    value={tenure}
                    onChange={(e) => setTenure(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    data-testid="input-tenure"
                  />
                </div>
              </div>
              <Slider
                value={[tenure]}
                onValueChange={([value]) => setTenure(value)}
                min={1}
                max={30}
                step={1}
                data-testid="slider-tenure"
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
              <CardTitle>Monthly EMI</CardTitle>
              <CardDescription>Your estimated monthly payment</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-semibold tabular-nums" data-testid="text-monthly-emi">
                ₹{emi.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div>
                  <div className="text-sm text-muted-foreground">Principal Amount</div>
                  <div className="text-xl font-semibold tabular-nums" data-testid="text-principal">
                    ₹{loanAmount.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Total Interest</div>
                  <div className="text-xl font-semibold tabular-nums" data-testid="text-total-interest">
                    ₹{totalInterest.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-sm text-muted-foreground">Total Amount</div>
                  <div className="text-xl font-semibold tabular-nums" data-testid="text-total-amount">
                    ₹{totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Amortization Schedule</CardTitle>
          <CardDescription>First 12 months payment breakdown</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="table">
            <TabsList>
              <TabsTrigger value="table" data-testid="tab-table">Table View</TabsTrigger>
            </TabsList>
            <TabsContent value="table" className="mt-4">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-3 text-sm font-medium">Month</th>
                      <th className="text-right p-3 text-sm font-medium">EMI</th>
                      <th className="text-right p-3 text-sm font-medium">Principal</th>
                      <th className="text-right p-3 text-sm font-medium">Interest</th>
                      <th className="text-right p-3 text-sm font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {amortizationSchedule.map((row) => (
                      <tr key={row.month} className="border-b hover-elevate">
                        <td className="p-3 text-sm tabular-nums">{row.month}</td>
                        <td className="p-3 text-sm text-right tabular-nums">₹{row.emi.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                        <td className="p-3 text-sm text-right tabular-nums">₹{row.principal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                        <td className="p-3 text-sm text-right tabular-nums">₹{row.interest.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                        <td className="p-3 text-sm text-right tabular-nums">₹{row.balance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
