export * from "./format";
export * from "./emi";
export * from "./sip";
export * from "./lumpsum";
export * from "./fd";
export * from "./rd";
export * from "./retirement";
export * from "./swp";
export * from "./prepay-vs-sip";
export * from "./schemes";
export * from "./tax";

import { z } from "zod";
import { calculateEMI, emiInputSchema } from "./emi";
import { calculateSIP, sipInputSchema } from "./sip";
import { calculateLumpsum, lumpsumInputSchema } from "./lumpsum";
import { calculateFD, fdInputSchema } from "./fd";
import { calculateRD, rdInputSchema } from "./rd";
import { calculateRetirement, retirementInputSchema } from "./retirement";
import { calculateSWP, swpInputSchema } from "./swp";
import { calculatePrepayVsSip, prepayVsSipInputSchema } from "./prepay-vs-sip";
import {
  calculateEPF,
  calculatePPF,
  calculateSSY,
  epfInputSchema,
  ppfInputSchema,
  ssyInputSchema,
} from "./schemes";
import { calculateIncomeTaxComparison, taxInputSchema } from "./tax";

export const CALCULATOR_TYPES = [
  "emi",
  "sip",
  "lumpsum",
  "fd",
  "rd",
  "retirement",
  "swp",
  "prepay-vs-sip",
  "ppf",
  "ssy",
  "epf",
  "tax",
] as const;

export const calculatorTypeSchema = z.enum(CALCULATOR_TYPES);
export type CalculatorType = z.infer<typeof calculatorTypeSchema>;

export const CALCULATOR_INPUT_SCHEMAS = {
  emi: emiInputSchema,
  sip: sipInputSchema,
  lumpsum: lumpsumInputSchema,
  fd: fdInputSchema,
  rd: rdInputSchema,
  retirement: retirementInputSchema,
  swp: swpInputSchema,
  "prepay-vs-sip": prepayVsSipInputSchema,
  ppf: ppfInputSchema,
  ssy: ssyInputSchema,
  epf: epfInputSchema,
  tax: taxInputSchema,
} as const;

export function runCalculator(type: CalculatorType, input: unknown) {
  switch (type) {
    case "emi":
      return calculateEMI(emiInputSchema.parse(input));
    case "sip":
      return calculateSIP(sipInputSchema.parse(input));
    case "lumpsum":
      return calculateLumpsum(lumpsumInputSchema.parse(input));
    case "fd":
      return calculateFD(fdInputSchema.parse(input));
    case "rd":
      return calculateRD(rdInputSchema.parse(input));
    case "retirement":
      return calculateRetirement(retirementInputSchema.parse(input));
    case "swp":
      return calculateSWP(swpInputSchema.parse(input));
    case "prepay-vs-sip":
      return calculatePrepayVsSip(prepayVsSipInputSchema.parse(input));
    case "ppf":
      return calculatePPF(ppfInputSchema.parse(input));
    case "ssy":
      return calculateSSY(ssyInputSchema.parse(input));
    case "epf":
      return calculateEPF(epfInputSchema.parse(input));
    case "tax":
      return calculateIncomeTaxComparison(taxInputSchema.parse(input));
  }
}
