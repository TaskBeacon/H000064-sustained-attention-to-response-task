import { StimBank, SubInfo, TaskSettings, TrialBuilder, count_down, mountTaskApp, next_trial_id, parsePsyflowConfig, reset_trial_counter, set_trial_context, type CompiledTrial, type ReducedTrialRow } from "psyflow-web";
import { runTrial } from "./src/run_trial";
import { generateTrialPlans, milliseconds, summarizeTrials, type TrialPlan } from "./src/utils";

const TASK_ID = "H000064-sustained-attention-to-response-task";
type SettingsView = TaskSettings & Record<string, unknown>;
async function loadConfig() { const r = await fetch(new URL("./config/config.yaml", import.meta.url)); if (!r.ok) throw new Error(`Failed config ${r.status}`); return parsePsyflowConfig(await r.text(), import.meta.url); }
function waitTrial(bank: StimBank, id: string, stimId: string, index: number, dynamic?: (rows: ReducedTrialRow[]) => Record<string, unknown>): CompiledTrial {
  const trial = new TrialBuilder({ trial_id: id, block_id: id, trial_index: index, condition: id });
  const unit = trial.unit(id).addStim(dynamic ? (_s, runtime) => bank.get_and_format(stimId, dynamic(runtime.getReducedRows() as ReducedTrialRow[])) : bank.get(stimId));
  set_trial_context(unit, { trial_id: id, phase: id, deadline_s: null, valid_keys: ["space"], block_id: id, condition_id: id, task_factors: { stage: id }, stim_id: stimId });
  unit.waitAndContinue({ keys: ["space"] }); return trial.build();
}
function planTrial(settings: SettingsView, bank: StimBank, plan: TrialPlan, blockId: string): CompiledTrial {
  const trial = new TrialBuilder({ trial_id: next_trial_id(), block_id: blockId, trial_index: plan.trial_index_in_block, condition: plan.condition });
  trial.setTrialState("subject_id", settings.subject_id);
  trial.setTrialState("run_mode", settings.preview_mode === "demo" ? "demo" : "human");
  trial.setTrialState("plan_seed", Number(settings.plan_seed));
  runTrial(trial, plan, { settings, stimBank: bank }); return trial.build();
}
function buildTrials(settings: SettingsView, bank: StimBank): CompiledTrial[] {
  reset_trial_counter(); const seed = Number(settings.plan_seed); const trials: CompiledTrial[] = [];
  trials.push(waitTrial(bank, "instruction", "instruction", -4), waitTrial(bank, "practice_intro", "practice_intro", -3));
  const practice = generateTrialPlans({ repetitions_per_digit: Number(settings.practice_repetitions_per_digit), seed, block_idx: -1, is_practice: true });
  trials.push(...practice.map((plan) => planTrial(settings, bank, plan, "practice")));
  trials.push(waitTrial(bank, "practice_summary", "practice_summary", -2, (rows) => {
    const practiceRows = rows.filter((row) => row.is_practice === true).map((row) => ({ ...row, is_practice: false }));
    const summary = summarizeTrials(practiceRows); return { commission: `${(summary.commission_error_rate * 100).toFixed(1)}%`, omission: `${(summary.omission_error_rate * 100).toFixed(1)}%` };
  }));
  trials.push(...count_down({ seconds: 3, block_id: "scored", trial_id_prefix: "countdown_scored" }));
  const scored = generateTrialPlans({ repetitions_per_digit: Number(settings.scored_repetitions_per_digit), seed, block_idx: 0, is_practice: false });
  trials.push(...scored.map((plan) => planTrial(settings, bank, plan, "scored")));
  trials.push(waitTrial(bank, "good_bye", "good_bye", 9999, (rows) => { const s = summarizeTrials(rows); return {
    go_hit: `${(s.go_hit_rate * 100).toFixed(1)}%`, commission: `${(s.commission_error_rate * 100).toFixed(1)}%`, omission: `${(s.omission_error_rate * 100).toFixed(1)}%`, mean_rt: milliseconds(s.mean_go_rt), rt_sd: milliseconds(s.go_rt_sd) }; }));
  return trials;
}
export async function main(root: HTMLElement): Promise<unknown> { const parsed = await loadConfig(); const settings = TaskSettings.from_dict(parsed.task_config) as SettingsView; settings.triggers = parsed.trigger_config; const bank = new StimBank(parsed.stim_config); return mountTaskApp({ root, task_id: TASK_ID, task_name: "Sustained Attention to Response Task", task_description: "Browser companion for canonical T000064 SART.", settings, subInfo: new SubInfo(parsed.subform_config), stimBank: bank, buildTrials: () => buildTrials(settings, bank) }); }
export default main;
