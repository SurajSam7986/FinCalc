import { Calculator, TrendingUp, Wallet, PiggyBank, Landmark, Repeat } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "wouter";

const loanCalculators = [
  {
    title: "EMI Calculator",
    url: "/",
    icon: Calculator,
  },
];

const investmentCalculators = [
  {
    title: "SIP Calculator",
    url: "/sip",
    icon: TrendingUp,
  },
  {
    title: "Lump Sum",
    url: "/lumpsum",
    icon: Wallet,
  },
  {
    title: "Retirement Planning",
    url: "/retirement",
    icon: PiggyBank,
  },
  {
    title: "Fixed Deposit",
    url: "/fd",
    icon: Landmark,
  },
  {
    title: "Recurring Deposit",
    url: "/rd",
    icon: Repeat,
  },
];

export function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <Calculator className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-lg font-semibold">FinCalc</h1>
            <p className="text-xs text-muted-foreground">Financial Tools</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Loan Calculators</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {loanCalculators.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url} data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, '-')}`}>
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Investment Calculators</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {investmentCalculators.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url} data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, '-')}`}>
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
