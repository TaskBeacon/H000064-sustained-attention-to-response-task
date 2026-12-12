# Sustained Attention to Response Task (Web)

Browser companion to canonical `T000064-sustained-attention-to-response-task`. It preserves exact digit counts, five sizes, 250/900 ms fixed timing, response across digit and mask, and four outcome semantics.

Run through shared `psyflow-web` using `H000064-sustained-attention-to-response-task`.

## Protocol and export

The demo and human sessions each contain 18 practice and 225 scored trials. Both ports use the same 32-bit seed derivation with `plan_seed=64064`. The scored block includes all 45 digit-size combinations five times each. Check viewing distance, browser zoom, font availability and display timing before comparing physical size or latency across devices.

Press Space for digits other than 3. Only the first response counts. The digit lasts 250 ms and the encircled X lasts 900 ms even after an early press. A mask response adds 0.250 s to its phase RT. A missing response leaves `response_rt` null and counts as an omission on go trials or a correct rejection on digit 3.

The reduced JSON records `subject_id`, `run_mode`, `plan_seed`, `is_practice`, digit, size, response and outcome. Exclude demo sessions and practice rows for participant analyses. Commission rate uses the 25 no-go trials. Hit and omission rates use the 200 go trials. Mean and sample SD use correct go RTs in seconds.

The dispatch workflow requires `TASKBEACON_ORG_DISPATCH_TOKEN` access to `TaskBeacon/psyflow-web` with `Contents: Read and write`.
