import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import type { ReducedTrialRow } from "psyflow-web";
import * as u from "../src/utils";

const plans = u.generateTrialPlans({"block_idx": 0, "seed": 64064, "repetitions_per_digit": 25, "is_practice": false});

it("matches the paired Python schedule including trial order", () => {
  const sequence = plans.map(p => [p.condition_id ?? "-"].join(":")).join("|");
  expect(createHash("sha256").update(sequence).digest("hex")).toBe("fe7825334dfba7cf1041a792eec629e66c5787980b49e1f526e99796ad950d3a");
});

it("ignores practice, errors and null RT when computing latency", () => {
  const rows = [
    {"condition": "go", "is_practice": false, "correct": true, "response_rt": 0.25},
    {"condition": "go", "is_practice": false, "correct": true, "response_rt": null},
    {"condition": "go", "is_practice": true, "correct": true, "response_rt": 1},
    {"condition": "go", "is_practice": false, "correct": false, "response_rt": 1},
    {"condition": "go", "is_practice": false, "correct": true, "response_rt": 0.5}
  ] as unknown as ReducedTrialRow[];
  const summary = u.summarizeTrials(rows);
  expect(summary.trials).toBe(4);
  expect(summary.mean_go_rt).toBeCloseTo(0.375);
});
