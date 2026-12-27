import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Info } from "lucide-react";

interface FormulaAccordionProps {
  formula: string;
  description: string;
  assumptions: string[];
}

export function FormulaAccordion({
  formula,
  description,
  assumptions,
}: FormulaAccordionProps) {
  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="formula" className="border rounded-lg px-4 bg-card">
        <AccordionTrigger className="hover:no-underline py-3.5 text-sm font-medium">
          <span className="flex items-center gap-2">
            <Info className="h-4 w-4 text-primary" />
            How this is calculated &amp; assumptions
          </span>
        </AccordionTrigger>
        <AccordionContent className="space-y-3 text-sm text-muted-foreground pb-4">
          <p>{description}</p>
          <div className="rounded-md bg-muted px-3 py-2.5 font-mono text-xs text-foreground overflow-x-auto">
            {formula}
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs">
            {assumptions.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
          <p className="text-[11px] italic border-t pt-2.5">
            Disclaimer: Results are illustrative estimates based on Indian FY 2026–27 rules and do not constitute personalized financial, investment, or tax advice.
          </p>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
