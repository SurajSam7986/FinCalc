# Financial Calculator Design Guidelines

## Design Approach: Design System Based (Carbon/Fluent Hybrid)

**Rationale**: This is a data-heavy, utility-focused application where clarity, precision, and efficiency are paramount. Drawing inspiration from modern fintech applications like Stripe Dashboard, Plaid, and enterprise financial tools.

**Core Principle**: Professional clarity with approachable aesthetics - users should trust the calculations while finding the interface intuitive and non-intimidating.

## Layout System

**Spacing**: Use Tailwind units of 3, 4, 6, and 8 consistently (p-3, gap-4, mb-6, py-8)
- Form spacing: gap-4 between inputs
- Card padding: p-6 or p-8
- Section spacing: py-8 or py-12
- Container max-width: max-w-7xl

**Page Structure**:
- Left sidebar navigation (240px fixed) with calculator types
- Main content area with calculator interface
- Right panel (on larger screens) for results and charts
- Mobile: Stack vertically with sticky navigation

## Typography

**Font Family**: Inter or Manrope via Google Fonts
- Headings: 600-700 weight
- Body: 400-500 weight
- Numbers/Results: 600 weight (tabular-nums for alignment)

**Hierarchy**:
- Page titles: text-3xl font-semibold
- Section headers: text-xl font-semibold
- Input labels: text-sm font-medium
- Result labels: text-base font-medium
- Large result numbers: text-4xl or text-5xl font-semibold
- Helper text: text-sm text-gray-600

## Component Library

### Navigation Sidebar
- Vertical list of calculator types with icons
- Active state indication with left border accent
- Icons from Heroicons (calculator, trending-up, wallet, chart-bar, etc.)
- Collapsible on mobile with hamburger menu

### Calculator Input Cards
- Clean white cards with subtle shadows (shadow-sm)
- Grouped input sections with clear labels
- Input fields with proper spacing and visual hierarchy
- Range sliders for amounts with min/max indicators
- Dropdowns for tenure/frequency options
- "Calculate" button prominent but not overwhelming

### Input Components
- Text inputs: Border with focus ring, rounded corners (rounded-lg)
- Number inputs: Right-aligned for numerical clarity
- Sliders: Track with fill showing selected value
- Currency prefix/suffix indicators (₹, %, years)
- Real-time validation feedback

### Results Display
- Dedicated results card with clear visual separation
- Large prominent numbers for key metrics
- Breakdown table with alternating row backgrounds
- Icon indicators for different metrics (arrow-up for growth, etc.)
- "Summary" and "Detailed Breakdown" tabs

### Charts & Visualizations
- Use Chart.js or Recharts for interactive charts
- Donut/Pie chart for EMI breakdown (Principal vs Interest)
- Line chart for investment growth over time
- Bar chart for year-wise comparison
- Amortization schedule as data table with sorting

### Comparison Tool
- Side-by-side card layout for multiple scenarios
- Toggle to add/remove comparison scenarios
- Highlight differences with visual indicators
- Export comparison as PDF/CSV option

### Calculator Types Layout

**EMI Calculator**:
- Input section: Loan amount, interest rate, tenure
- Visual slider controls for quick adjustments
- Results: Monthly EMI (large), Total Interest, Total Payment
- Pie chart: Principal vs Interest breakdown
- Amortization table (collapsible)

**SIP Calculator**:
- Monthly investment, expected return rate, time period
- Results: Future value, Total investment, Wealth gained
- Line chart showing investment growth trajectory
- Year-by-year breakdown table

**Lump Sum Investment**:
- Investment amount, return rate, time period
- Comparison with SIP of equivalent monthly amount
- Growth projection chart

**Retirement Calculator**:
- Current age, retirement age, monthly expenses, inflation rate
- Corpus needed visualization
- Recommended monthly savings with chart

**FD/RD Calculators**:
- Simple input forms with tenure options
- Maturity amount with interest breakdown
- Quarterly/annual interest comparison

## Interaction Patterns

- Auto-calculate on input change (debounced for performance)
- "Reset" button to clear all inputs
- "Save Calculation" to browser localStorage
- "Share" button to generate shareable link with parameters
- Print-friendly layout for results
- Tooltips (?) for complex terms with simple explanations

## Responsive Behavior

**Desktop (lg+)**: Three-column layout (sidebar, calculator, results)
**Tablet (md)**: Two-column (sidebar collapsible, calculator + results stacked)
**Mobile**: Single column, sticky calculator type selector at top

## Accessibility

- Proper label associations for all inputs
- ARIA labels for charts and visualizations
- Keyboard navigation for all interactive elements
- Focus indicators on all focusable elements
- Screen reader announcements for calculation results

## No Images Required

This is a utility application - no hero images or decorative graphics needed. Focus entirely on functional clarity, data visualization, and intuitive interactions.