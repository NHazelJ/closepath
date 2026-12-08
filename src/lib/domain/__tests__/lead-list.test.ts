import { describe, expect, it } from "vitest";

import { filterLeads } from "@/lib/domain/lead-list";
import type { LeadStatus } from "@/lib/domain/lead-scoring";

type Row = { id: string; name: string; email: string; status: LeadStatus };

/** Fictional leads. */
const LEADS: readonly Row[] = [
  { id: "1", name: "Rosa Diaz", email: "rosa@example.test", status: "NEW" },
  {
    id: "2",
    name: "Theo Park",
    email: "tpark@example.test",
    status: "CONTACTED",
  },
  { id: "3", name: "Mina Rossi", email: "mina@example.test", status: "NEW" },
  { id: "4", name: "Sam Lee", email: "sam.lee@demo.test", status: "LOST" },
];

const ids = (rows: readonly Row[]) => rows.map((row) => row.id);

describe("filterLeads", () => {
  it("F2-AC2 returns every lead, in order, when there are no filters", () => {
    expect(ids(filterLeads(LEADS, {}))).toEqual(["1", "2", "3", "4"]);
  });

  it("F2-AC2 filters by status", () => {
    expect(ids(filterLeads(LEADS, { status: "NEW" }))).toEqual(["1", "3"]);
    expect(ids(filterLeads(LEADS, { status: "CLOSED" }))).toEqual([]);
  });

  it("F2-AC2 searches names without regard to case", () => {
    expect(ids(filterLeads(LEADS, { q: "ROS" }))).toEqual(["1", "3"]);
  });

  it("F2-AC2 searches emails", () => {
    expect(ids(filterLeads(LEADS, { q: "demo.test" }))).toEqual(["4"]);
    expect(ids(filterLeads(LEADS, { q: "tpark@" }))).toEqual(["2"]);
  });

  it("F2-AC2 trims the search, and a blank search matches every lead", () => {
    expect(ids(filterLeads(LEADS, { q: "  sam  " }))).toEqual(["4"]);
    expect(ids(filterLeads(LEADS, { q: "   " }))).toEqual(["1", "2", "3", "4"]);
  });

  it("F2-AC2 combines status and search, so a lead must match both", () => {
    expect(ids(filterLeads(LEADS, { status: "NEW", q: "rossi" }))).toEqual([
      "3",
    ]);
    expect(ids(filterLeads(LEADS, { status: "LOST", q: "rosa" }))).toEqual([]);
  });

  it("F2-AC2 returns a new array and never changes the input", () => {
    const input = [...LEADS];
    const result = filterLeads(input, {});

    expect(result).not.toBe(input);
    expect(input).toEqual(LEADS);
  });
});
