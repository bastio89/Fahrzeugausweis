import { describe, expect, it } from "vitest";
import { isTransactionPooler, poolOptions } from "@/lib/db";

const pooler = "postgresql://postgres.ref:pw@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=require";
const direct = "postgresql://postgres:pw@localhost:5432/fahrzeugausweis";

describe("Datenbank-Verbindung", () => {
  it("erkennt den Transaktions-Pooler am Port 6543", () => {
    expect(isTransactionPooler(pooler)).toBe(true);
    expect(isTransactionPooler(direct)).toBe(false);
    expect(isTransactionPooler("kein url")).toBe(false);
  });

  it("schickt über den Pooler nur eine Abfrage gleichzeitig und bricht hängende ab", () => {
    expect(poolOptions(pooler, true)).toEqual({ prepare: false, max: 1, max_pipeline: 1, query_timeout: 30 });
  });

  it("lässt lokal das Pipelining an", () => {
    expect(poolOptions(direct, false)).toEqual({ prepare: false, max: 10 });
  });
});
