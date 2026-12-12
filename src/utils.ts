import { PythonRandom, type ReducedTrialRow } from "psyflow-web";

export const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const FONT_POINTS = [48, 72, 94, 100, 120] as const;
export const FONT_HEIGHTS_DEG = [1.37, 2.06, 2.63, 2.75, 3.32] as const;

export interface TrialPlan {
  condition: "go" | "no_go";
  condition_id: string;
  digit: number;
  font_points: number;
  font_height_deg: number;
  is_practice: boolean;
  trial_index_in_block: number;
}

function stableSeed(base: number, ...parts: Array<string | number>): number {
  let hash = base >>> 0;
  for (const char of parts.join("|")) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619) >>> 0; }
  return hash;
}

export function generateTrialPlans(options: { repetitions_per_digit: number; seed: number; block_idx: number; is_practice: boolean }): TrialPlan[] {
  const repetitions = Math.floor(Number(options.repetitions_per_digit));
  if (!Number.isFinite(repetitions) || repetitions <= 0) throw new Error("repetitions_per_digit must be positive");
  const records: Omit<TrialPlan, "condition_id" | "trial_index_in_block">[] = [];
  for (const digit of DIGITS) {
    for (let index = 0; index < repetitions; index += 1) {
      const sizeIndex = (index + digit - 1) % FONT_POINTS.length;
      records.push({
        condition: digit === 3 ? "no_go" : "go",
        digit,
        font_points: FONT_POINTS[sizeIndex],
        font_height_deg: FONT_HEIGHTS_DEG[sizeIndex],
        is_practice: options.is_practice
      });
    }
  }
  const rng = new PythonRandom(stableSeed(options.seed, "sart", options.block_idx, options.is_practice ? "practice" : "scored"));
  return rng.shuffle(records).map((record, index) => ({
    ...record,
    condition_id: `${record.condition}_digit_${record.digit}_size_${record.font_points}`,
    trial_index_in_block: index
  }));
}

function mean(values: number[]): number | null { return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null; }
function sd(values: number[]): number | null {
  if (values.length < 2) return null;
  const avg = mean(values) ?? 0;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (values.length - 1));
}

export function summarizeTrials(rows: ReducedTrialRow[]) {
  const scored = rows.filter((row) => row.is_practice === false && (row.condition === "go" || row.condition === "no_go"));
  const go = scored.filter((row) => row.condition === "go");
  const noGo = scored.filter((row) => row.condition === "no_go");
  const rts = go.filter((row) => row.correct === true).filter((row) => row.response_rt != null && row.response_rt !== "").map((row) => Number(row.response_rt)).filter(Number.isFinite);
  return {
    trials: scored.length,
    go_hit_rate: go.length ? go.filter((row) => row.correct === true).length / go.length : 0,
    commission_error_rate: noGo.length ? noGo.filter((row) => row.false_alarm === true).length / noGo.length : 0,
    omission_error_rate: go.length ? go.filter((row) => row.omission === true).length / go.length : 0,
    mean_go_rt: mean(rts),
    go_rt_sd: sd(rts)
  };
}

export function milliseconds(value: number | null): string { return value == null ? "--" : `${Math.round(value * 1000)} ms`; }
