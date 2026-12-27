import {
  ArrowDownCircle,
  Briefcase,
  Building2,
  Calculator,
  Landmark,
  LayoutDashboard,
  Percent,
  PiggyBank,
  Receipt,
  Repeat,
  Scale,
  ShieldCheck,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "wouter";
import { TAX_YEAR_LABEL } from "@shared/constants/taxRates";

const navGroups = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard },
      { title: "Goals & Net Worth", url: "/goals", icon: Target },
    ],
  },
  {
    label: "Loans & Home",
    items: [
      { title: "EMI Calculator", url: "/emi", icon: Calculator },
      { title: "Prepay vs SIP", url: "/prepay-vs-sip", icon: Scale },
      { title: "Rent vs Buy", url: "/rent-vs-buy", icon: Building2 },
    ],
  },
  {
    label: "Investments",
    items: [
      { title: "SIP Calculator", url: "/sip", icon: TrendingUp },
      { title: "Lump Sum", url: "/lumpsum", icon: Wallet },
      { title: "SWP Calculator", url: "/swp", icon: ArrowDownCircle },
      { title: "CAGR & XIRR", url: "/cagr-xirr", icon: Percent },
    ],
  },
  {
    label: "Deposits & Schemes",
    items: [
      { title: "Fixed Deposit (FD)", url: "/fd", icon: Landmark },
      { title: "Recurring Deposit (RD)", url: "/rd", icon: Repeat },
      { title: "PPF & SSY", url: "/ppf-ssy", icon: ShieldCheck },
      { title: "EPF Calculator", url: "/epf", icon: Briefcase },
    ],
  },
  {
    label: "Tax & Planning",
    items: [
      { title: "Income Tax (FY 26-27)", url: "/tax", icon: Receipt },
      { title: "Retirement Planning", url: "/retirement", icon: PiggyBank },
    ],
  },
];

export function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight">FinCalc</h1>
            <p className="text-[11px] text-muted-foreground">India Financial Workbench</p>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={location === item.url}
                      data-testid={`link-${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    >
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
        ))}
      </SidebarContent>
      <SidebarFooter className="p-4 border-t">
        <p className="text-[11px] text-muted-foreground">
          {TAX_YEAR_LABEL} • Verified Formulas
        </p>
      </SidebarFooter>
    </Sidebar>
  );
}
