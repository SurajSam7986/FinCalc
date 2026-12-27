import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app";
import { MemStorage } from "../storage";

function setup() {
  const storage = new MemStorage();
  const app = createApp({ storage });
  return { app, storage };
}

describe("FinCalc API", () => {
  it("GET /api/health returns ok and storage mode", async () => {
    const { app } = setup();
    const res = await request(app).get("/api/health").expect(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.storage).toBe("memory");
    expect(res.body.taxYear).toBe("FY 2026-27");
  });

  it("GET /api/rates returns centralized FY 2026-27 tax and small savings rates", async () => {
    const { app } = setup();
    const res = await request(app).get("/api/rates").expect(200);
    expect(res.body.equityMutualFunds.ltcgRate).toBe(12.5);
    expect(res.body.depositTds.thresholdSenior).toBe(100_000);
    expect(res.body.smallSavings.ppf).toBe(7.1);
  });

  it("POST /api/calculate/:type computes valid inputs and rejects invalid ones", async () => {
    const { app } = setup();
    const rdRes = await request(app)
      .post("/api/calculate/rd")
      .send({ monthlyDeposit: 5000, interestRate: 7, tenureMonths: 12 })
      .expect(200);
    expect(rdRes.body.result.maturityAmount).toBeGreaterThan(62_250);
    expect(rdRes.body.result.maturityAmount).toBeLessThan(62_400);

    await request(app).post("/api/calculate/unknown").send({}).expect(400);
    await request(app)
      .post("/api/calculate/emi")
      .send({ loanAmount: -500, interestRate: 8, tenure: 10 })
      .expect(400);

    const taxRes = await request(app)
      .post("/api/calculate/tax")
      .send({ annualSalary: 1_275_000, interestIncome: 0, isSalaried: true })
      .expect(200);
    expect(taxRes.body.result.newRegime.totalTax).toBe(0);

    const swpRes = await request(app)
      .post("/api/calculate/swp")
      .send({ totalInvestment: 1_200_000, monthlyWithdrawal: 100_000, annualReturnRate: 0, tenureYears: 5 })
      .expect(200);
    expect(swpRes.body.result.depletedAtMonth).toBe(12);

    const cagrRes = await request(app)
      .post("/api/calculate/cagr")
      .send({ initialValue: 100_000, finalValue: 310_585, years: 10 })
      .expect(200);
    expect(Math.round(cagrRes.body.result.cagrPercent)).toBe(12);

    const xirrRes = await request(app)
      .post("/api/calculate/xirr")
      .send({
        cashflows: [
          { date: "2025-01-01", amount: -100_000 },
          { date: "2026-01-01", amount: 110_000 },
        ],
      })
      .expect(200);
    expect(xirrRes.body.result.converged).toBe(true);

    const rvbRes = await request(app)
      .post("/api/calculate/rent-vs-buy")
      .send({ propertyPrice: 10_000_000, monthlyRent: 35_000, horizonYears: 15 })
      .expect(200);
    expect(["buy", "rent", "tie"]).toContain(rvbRes.body.result.winner);
  });

  it("enforces auth, isolates users, and supports full CRUD + bulk import", async () => {
    const { app } = setup();

    // Unauthenticated guard
    await request(app).get("/api/calculations").expect(401);

    // Register User A
    const agentA = request.agent(app);
    const regA = await agentA
      .post("/api/auth/register")
      .send({ username: "aarav_dev", password: "StrongPassword123!" })
      .expect(201);
    expect(regA.body.user.username).toBe("aarav_dev");
    expect(regA.body.user.password).toBeUndefined();

    // Duplicate registration rejected
    await request(app)
      .post("/api/auth/register")
      .send({ username: "aarav_dev", password: "AnotherPassword123!" })
      .expect(409);

    // Create calculation for User A
    const createRes = await agentA
      .post("/api/calculations")
      .send({
        type: "emi",
        name: "Pune Home Loan",
        inputs: { loanAmount: 5000000, interestRate: 8.5, tenure: 20 },
        summary: { "Monthly EMI": "₹43,391" },
      })
      .expect(201);
    const calcId = createRes.body.item.id;

    // Register User B and verify cross-user isolation
    const agentB = request.agent(app);
    await agentB
      .post("/api/auth/register")
      .send({ username: "priya_plan", password: "StrongPassword456!" })
      .expect(201);
    await agentB.get(`/api/calculations/${calcId}`).expect(404);
    await agentB.delete(`/api/calculations/${calcId}`).expect(404);

    // Rename & bulk import for User A
    const patchRes = await agentA
      .patch(`/api/calculations/${calcId}`)
      .send({ name: "Pune Home Loan (Refi)" })
      .expect(200);
    expect(patchRes.body.item.name).toBe("Pune Home Loan (Refi)");

    await agentA
      .post("/api/calculations/bulk-import")
      .send({
        items: [
          {
            type: "sip",
            name: "Retirement SIP",
            inputs: { monthlyInvestment: 15000, returnRate: 12, timePeriod: 20 },
            summary: { "Future Value": "₹1,49,87,219" },
          },
        ],
      })
      .expect(201);

    const listRes = await agentA.get("/api/calculations").expect(200);
    expect(listRes.body.items).toHaveLength(2);

    // Delete & logout
    await agentA.delete(`/api/calculations/${calcId}`).expect(200);
    await agentA.post("/api/auth/logout").expect(200);
    const meRes = await agentA.get("/api/auth/me").expect(200);
    expect(meRes.body.user).toBeNull();
  });

  it("returns 404 JSON for unknown API routes without crashing", async () => {
    const { app } = setup();
    const res = await request(app).get("/api/does-not-exist").expect(404);
    expect(res.body.message).toBe("API endpoint not found");
  });
});
