export * from "./format";
export * from "./emi";
export * from "./sip";
export * from "./lumpsum";
export * from "./fd";
export * from "./rd";
export * from "./retirement";

import { z } from "zod";
import { calculateEMI, emiInputSchema } from "./emi";
import { calculateSIP, sipInputSchema } from "./sip";
import { calculateLumpsum, lumpsumInputSchema } from "./lumpsum";
import { calculateFD, fdInputSchema } from "./fd";
import { calculateRD, rdInputSchema } from "./rd";
import { calculateRetirement, retirementInputSchema } from "./retirement";

export const CALCULATOR_TYPES = [
  "emi",
  "sip",
  "lumpsum",
  "fd",
  "rd",
  "retirement",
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
  }
}
