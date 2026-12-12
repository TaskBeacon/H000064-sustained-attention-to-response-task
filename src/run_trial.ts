import { set_trial_context, type StimBank, type StimUnit, type TaskSettings, type TrialBuilder, type TrialSnapshot } from "psyflow-web";
import type { TrialPlan } from "./utils";

type SettingsView = TaskSettings & Record<string, unknown>;
function num(settings: SettingsView, key: string, fallback: number): number { const value = Number(settings[key]); return Number.isFinite(value) ? value : fallback; }
function triggerMap(settings: SettingsView): Record<string, number> { const c = settings.triggers as Record<string, unknown> | undefined; const map = c?.map; return (map && typeof map === "object" ? map : c ?? {}) as Record<string, number>; }
function response(snapshot: TrialSnapshot, label: string): string | null { const value = snapshot.units[label]?.response; return typeof value === "string" && value ? value : null; }
function rt(snapshot: TrialSnapshot, label: string): number | null { const raw = snapshot.units[label]?.rt; if (raw == null || raw === "") return null; const value = Number(raw); return Number.isFinite(value) ? value : null; }
function context(unit: StimUnit, trial: TrialBuilder, plan: TrialPlan, phase: string, deadline: number, keys: string[], stimId: string): void {
  set_trial_context(unit, { trial_id: trial.trial_id, phase, deadline_s: deadline, valid_keys: keys,
    block_id: trial.block_id, condition_id: plan.condition_id,
    task_factors: { ...plan, correct_key: plan.condition === "go" ? keys[0] : null, stage: phase }, stim_id: stimId });
}

export function runTrial(trial: TrialBuilder, plan: TrialPlan, options: { settings: SettingsView; stimBank: StimBank }): TrialBuilder {
  const { settings, stimBank } = options;
  const triggers = triggerMap(settings);
  const key = String(settings.response_key ?? "space");
  const digitDuration = num(settings, "digit_duration", 0.25);
  const maskDuration = num(settings, "mask_duration", 0.9);
  Object.entries({ ...plan }).forEach(([name, value]) => trial.setTrialState(name, value));
  const digit = trial.unit("digit").addStim(stimBank.rebuild("digit", { text: String(plan.digit), height: plan.font_height_deg }));
  context(digit, trial, plan, "digit", digitDuration, [key], `digit_${plan.digit}`);
  digit.captureResponse({ keys: [key], correct_keys: plan.condition === "go" ? [key] : [], duration: digitDuration,
    onset_trigger: triggers[`digit_${plan.condition}`], response_trigger: { [key]: triggers[plan.condition === "go" ? "go_response" : "commission_error"] }, terminate_on_response: false });
  const maskStims = [stimBank.get("mask_ring"), stimBank.get("mask_bar_forward"), stimBank.get("mask_bar_backward")];
  const mask = trial.unit("mask_response").addStim(...maskStims).when((snapshot) => response(snapshot, "digit") == null);
  context(mask, trial, plan, "mask_response", maskDuration, [key], "encircled_x_mask");
  mask.captureResponse({ keys: [key], correct_keys: plan.condition === "go" ? [key] : [], duration: maskDuration,
    onset_trigger: triggers.mask, response_trigger: { [key]: triggers[plan.condition === "go" ? "go_response" : "commission_error"] },
    timeout_trigger: plan.condition === "go" ? triggers.omission_error : undefined, terminate_on_response: false });
  const hold = trial.unit("mask_hold").addStim(...maskStims).when((snapshot) => response(snapshot, "digit") != null);
  context(hold, trial, plan, "mask_hold", maskDuration, [], "encircled_x_mask");
  hold.show({ duration: maskDuration, onset_trigger: triggers.mask });
  trial.finalize((snapshot, _runtime, helpers) => {
    const early = response(snapshot, "digit"); const late = response(snapshot, "mask_response"); const keyValue = early ?? late;
    const earlyRt = rt(snapshot, "digit"); const lateRt = rt(snapshot, "mask_response");
    const responseRt = early ? earlyRt : late && lateRt != null ? digitDuration + lateRt : null;
    const falseAlarm = plan.condition === "no_go" && keyValue != null; const omission = plan.condition === "go" && keyValue == null;
    const correct = !falseAlarm && !omission;
    helpers.setTrialState("response_key", keyValue ?? ""); helpers.setTrialState("response_rt", responseRt);
    helpers.setTrialState("false_alarm", falseAlarm); helpers.setTrialState("omission", omission); helpers.setTrialState("correct", correct); helpers.setTrialState("response_correct", correct);
    helpers.setTrialState("outcome", plan.condition === "go" ? correct ? "hit" : "omission" : falseAlarm ? "false_alarm" : "correct_rejection");
  });
  return trial;
}
export { runTrial as run_trial };
export default runTrial;
