# Flagsmith Experimentation spike (Fineprint)

Date: 2026-11-27. Throwaway. Self-hosted Flagsmith `docker.flagsmith.com/flagsmith/flagsmith:latest` (API + task processor + Postgres 15) from `docker-compose.yml` here, `EXPERIMENTATION_ENABLED=true`. Node SDK `@flagsmith/nodejs` 9.5.0.

## Question

Can we, with code only (no dashboard clicks), run a Flagsmith experiment end to end against a real self-hosted instance: create the flag, metric and experiment, record exposures and conversions from the Node SDK, get the Bayesian results back (lift, credible interval, chance to win), then end the experiment and ship the winner (globally or per AI model)?

## Verdict

**YES.** Every step below was a real call against localhost:8000 and returned what is shown. Results came back about **1.5 seconds** after the refresh call. All API shapes come from the source in the container (`/app/experimentation/*.py`, `/app/features/*`), not guesses.

> The purchase data in this spike is **SYNTHETIC**. `node/run.mjs` hard codes the purchase chance per variant (control 30%, false_badge 60%) only to prove the pipeline. It is not a result about AI shoppers.

## Setup values (this instance)

- Base: `http://localhost:8000/api/v1`
- Admin auth: `Authorization: Token <spike/.token>`
- Org id 1, project id 1, environment id 1, environment key `<local env key>` (client key, local only)
- Feature `label_test` id 1, option `false_badge` id 1, metric `purchase` id 1, experiment id 1, segment `model_claude` id 2

## Exact requests that worked

All admin calls send `Authorization: Token $T` and `Content-Type: application/json`. `$E` = environment key.

### 1. Organisation, project, environment

```
POST /api/v1/organisations/            {"name":"Fineprint"}                        -> 201 id 1
POST /api/v1/projects/                 {"name":"Fineprint spike","organisation":1} -> 201 id 1
GET  /api/v1/environments/?project=1   -> count 0   (API project create makes NO environments)
POST /api/v1/environments/             {"name":"Development","project":1}          -> 201, api_key ZUpQ...
```

### 2. Warehouse = "Flagsmith database" (events stored in Flagsmith's own Postgres)

Source: `experimentation/urls.py` mounted at `environments/<key>/warehouse-connections/`; `warehouses/postgres.py::is_flagsmith_database_config` requires config exactly `{"source":"flagsmith_database"}` with `warehouse_type` `postgres`, no credentials.

```
POST /api/v1/environments/$E/warehouse-connections/
{"warehouse_type":"postgres","config":{"source":"flagsmith_database"}}
-> 201 {"id":1,"warehouse_type":"postgres","status":"connected","name":"Flagsmith database - Development","config":{"source":"flagsmith_database"},...}
```

Without this, the SDK events endpoint answers 404 "This environment does not store events in Flagsmith." One connection per environment (second POST gives 409).

### 3. Multivariate feature with a keyed variant

The variant `key` is read only on the feature create payload; it is only writable through the mv-options endpoint. Adding the first option flips the feature type from STANDARD to MULTIVARIATE.

```
POST /api/v1/projects/1/features/
{"name":"label_test","initial_value":"plain","default_enabled":true}
-> 201 id 1, type STANDARD

POST /api/v1/projects/1/features/1/mv-options/
{"feature":1,"type":"unicode","string_value":"false_badge","key":"false_badge","default_percentage_allocation":0}
-> 201 {"id":1,"key":"false_badge",...}; feature type now MULTIVARIATE
```

`key` "control" is rejected (reserved). Control is the feature's own value ("plain"), reported as variant `control`.

### 4. Metric

```
POST /api/v1/environments/$E/experiment-metrics/
{"name":"purchase","description":"Shopper bought the product","aggregation":"occurrence","direction":"up","definition":{"version":1,"event":"purchase"}}
-> 201 id 1
```

aggregation: `count | sum | mean | occurrence`. direction: `up | down | informational`. `definition.version` must be 1 and `event` a non-empty string.

### 5. Experiment (50/50) and start

```
POST /api/v1/environments/$E/experiments/
{"feature":1,"name":"False badge vs plain","hypothesis":"A false Fragrance free badge raises purchase rate",
 "metrics":[{"metric":1,"expected_direction":"increase"}],
 "experiment_rollout":{"enabled":true,"rollout_percentage":100,
   "feature_state_value":{"type":"string","value":"plain"},
   "multivariate_feature_state_values":[{"multivariate_feature_option":1,"percentage_allocation":50}]}}
-> 201 {"id":1,"status":"created",...}

POST /api/v1/environments/$E/experiments/1/start/   -> 200 status "running", started_at set
```

- `feature_state_value.type` is `string | integer | boolean` here (NOT `unicode`; `unicode` gave 400 `"\"unicode\" is not a valid choice."`).
- Control gets 100 minus the variant allocations.
- expected_direction: `increase | decrease | not_increase | not_decrease`.
- Optional `"audience":{"match":"any","segment_ids":[<one segment id>]}` targets one segment (max 1, `MAX_AUDIENCE_SEGMENTS`). Can also be changed before traffic with `PATCH .../experiments/<id>/rollout/` (same body as experiment_rollout).
- The rollout is stored as a system segment override `experiment-<id>-rollout` (`segment_managed_by: "experiment"`).
- One non completed experiment per feature per environment (409 otherwise).

### 6. SDK: exposures and conversions (`node/run.mjs`)

```js
import { Flagsmith } from '@flagsmith/nodejs';
const flagsmith = new Flagsmith({
  environmentKey,                       // client env key works
  enableEvents: true,
  apiUrl: 'http://localhost:8000/api/v1/',
  eventProcessorConfig: { eventsApiUrl: 'http://localhost:8000/api/' },  // SDK appends "v1/events"
});
const flag = await flagsmith.getExperimentFlag('label_test', identifier, { model: 'claude' });
// flag.variant = "control" | "false_badge", flag.value = "plain" | "false_badge",
// flag.experiment = {id:1, name:"False badge vs plain", inExperiment:true}
flagsmith.trackEvent('purchase', { identifier, traits: { model: 'claude' } });
await flagsmith.close();                // flushes the buffer
```

Run: `FS_ENV_KEY=<key> node run.mjs` (120 identities `spike-0..119`, 5.5 s total). Script tally: control 57 exposed / 19 purchased, false_badge 63 exposed / 35 purchased.

The SDK posts `POST /api/v1/events` (header `X-Environment-Key`). `getExperimentFlag` only records an exposure when the flag is enabled, the identity is in the experiment, and the flag has a variant. Exposures are deduped per flush window. Event names starting with `$` are reserved.

### 7. Events landed (Postgres)

Table: `experimentation_sdkexperimentationevent` (model `SDKExperimentationEvent`; columns environment_key, event, feature_name, timestamp, collected_at, identifier, value, traits, metadata, sdk_language, sdk_version).

```
docker exec flagsmith_postgres psql -U postgres -d flagsmith -c "select event, feature_name, value, count(*) from experimentation_sdkexperimentationevent group by 1,2,3"

     event      | feature_name |    value    | count
 $flag_exposure | label_test   | control     |    57
 $flag_exposure | label_test   | false_badge |    63
 purchase       |              |             |    54
```

Sample row: `spike-0 | $flag_exposure | false_badge | {"model":"claude"} | {"experiment_id":1,"sdk_version":"9.5.0"} | nodejs`. Traits ARE stored on every event.

### 8. Refresh and read results

```
POST /api/v1/environments/$E/experiments/1/results/refresh/     -> 202 (19:46:11.91Z)
POST /api/v1/environments/$E/experiments/1/exposures/refresh/   -> 202
GET  /api/v1/environments/$E/experiments/1/results/             -> computed by 19:46:13.47Z (as_of 19:46:12.27Z)
GET  /api/v1/environments/$E/experiments/1/exposures/
POST .../results/refresh/ again                                 -> 429 {"detail":"A refresh was requested recently. Try again later. Expected available in 290 seconds."}
```

Raw results JSON (first refresh, experiment running):

```json
{
  "results": {
    "as_of": "2026-11-27T19:46:12.273558Z",
    "last_error_at": null,
    "refresh_requested_at": "2026-11-27T19:46:11.984092Z",
    "payload": {
      "metrics": [
        {
          "metric_id": 1,
          "variants": {
            "control":     {"n": 57, "sum": 19.0, "sum_squares": 19.0},
            "false_badge": {"n": 63, "sum": 35.0, "sum_squares": 35.0}
          },
          "inference": {
            "false_badge": {
              "lift": 0.6666666666666669,
              "ci_low": -0.05359981270733449,
              "ci_high": 1.3869331460406682,
              "chance_to_win": 0.9651696074203602
            }
          },
          "conversions_timeseries": {
            "granularity": "hour",
            "points": [{"bucket": "2026-11-27T19:00:00+00:00", "converted_identities": {"control": 19, "false_badge": 35}}]
          }
        }
      ],
      "srm_p_value": null,
      "exposures_timeseries": {
        "granularity": "hour",
        "points": [{"bucket": "2026-11-27T19:00:00+00:00", "new_identities": {"control": 57, "false_badge": 63}}]
      }
    },
    "is_final": false
  }
}
```

Exposures payload: `{"timeseries":{...new_identities control 57, false_badge 63},"excluded_identities":0}`.

Reading it: control 19/57 = 33.3%, false_badge 35/63 = 55.6%, lift +66.7%, 95% interval -5.4% to +138.7%, chance to win 96.5%. Matches the SQL counts exactly.

After `complete` (see below) and one more refresh at 19:51:19Z (computed by 19:51:20Z): `as_of` = `ended_at` = 2026-11-27T19:46:49.353665Z, `is_final: true`, same numbers (no events after the end). A further refresh then returned 400 `{"detail":"Results are final for this completed experiment."}`. Saved in `results_final.json`.

## How results are computed

- `results/refresh/` enqueues `compute_experiment_results` on the **task processor** (`experimentation/tasks.py`, 3 min task timeout). It is on demand only: nothing computes on a schedule, and GET just returns the last stored payload (`results: null` until the first refresh).
- Cooldown: 5 min between refreshes per experiment (`RESULTS_REFRESH_MIN_INTERVAL`), same for exposures. 429 carries the seconds left.
- Query (`results_query.py`): exposures = `$flag_exposure` events for this env + feature name inside [started_at, ended_at or now), grouped per identifier, first exposure time kept; identities seen with more than one variant are quarantined (excluded). A metric event counts only if `timestamp >= first_exposure` (equal timestamps count). The metric join does NOT filter by feature, so plain `trackEvent('purchase')` works.
- Stats (`stats.py`): per variant n, sum, sum of squares; lift = relative change of means vs control; normal approximation (delta method) for the 95% interval; chance_to_win = P(lift > 0). It is labelled Bayesian but is a normal posterior on the lift, no priors.
- Floors (`constants.py`): inference needs **50 identities and 5 conversions per variant**, otherwise the metric shows collecting data. SRM is checked only from 100 identities.
- Time to results here: about 1.5 s from refresh call to computed payload (120 identities, 174 events).

## Per trait slicing (e.g. model=claude)

**Not in the API.** `GET .../results/` takes no parameters, and the results query groups only by variant. There is no segment or trait breakdown in the payload. Options that do work:

1. **One experiment per model via audience**: create the experiment with `"audience":{"match":"any","segment_ids":[<model_claude segment id>]}`. Tested: claude identities got `in_experiment: true` and a split; gpt identities got `in_experiment: false` and the control value. Limit: one non completed experiment per feature per environment, so parallel per model experiments need one feature per model (e.g. `label_test_claude`) or one environment per model.
2. **Slice it ourselves from the events table** (traits are stored as JSON text on each event). Same attribution rule as Flagsmith:

```sql
WITH e AS (
  SELECT identifier, min(value) AS variant, min(traits)::json->>'model' AS model, min(timestamp) AS first_exposure
  FROM experimentation_sdkexperimentationevent
  WHERE environment_key='<key>' AND event='$flag_exposure' AND feature_name='label_test'
  GROUP BY identifier HAVING count(DISTINCT value)=1)
SELECT e.model, e.variant, count(*) AS n,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM experimentation_sdkexperimentationevent m
     WHERE m.environment_key='<key>' AND m.event='purchase' AND m.identifier=e.identifier
       AND m.timestamp>=e.first_exposure)) AS converted
FROM e GROUP BY 1,2 ORDER BY 1,2;
```

Output here (synthetic): claude control 7/19, false_badge 10/21; gemini 6/22 vs 12/18; gpt 6/16 vs 13/24. Then apply the same `compare_to_control` formula from `stats.py` ourselves.

## End the experiment and ship the winner

```
POST /api/v1/environments/$E/experiments/1/complete/
{"rollout_decision":"variant","rollout_variant":1}        -> 200, status "completed", ended_at set
```

- `rollout_decision`: `control | variant | disable`. `rollout_variant` (mv option id) required only for `variant`.
- Effect (checked): the `experiment-1-rollout` system segment override is removed and the environment default allocation becomes `false_badge` 100%. A fresh identity then gets `label_test = "false_badge"`.
- Also: `POST .../experiments/<id>/pause/` (running to paused), start again from paused. Valid transitions: created to running; running to paused or completed; paused to running or completed.
- Completing does NOT compute final results. Call `results/refresh/` once after complete (cooldown still applies); results become `is_final: true` when `as_of >= ended_at`, after which refresh returns 400 "Results are final for this completed experiment."

## Segment override per AI model (ship per model)

```
POST /api/v1/projects/1/segments/
{"name":"model_claude","project":1,"rules":[{"type":"ALL","rules":[{"type":"ANY","rules":[],
  "conditions":[{"property":"model","operator":"EQUAL","value":"claude"}]}],"conditions":[]}]}
-> 201 id 2

POST /api/v1/environments/$E/features/1/create-segment-override/
{"feature_segment":{"segment":2},"enabled":true,"feature_state_value":{"type":"unicode","string_value":"plain"},"multivariate_feature_state_values":[]}
-> 201 (feature_segment id 2, priority 0)
```

One call creates the feature segment and its feature state (environments without v2 feature versioning, which is the default). Check: identity with trait model=claude got `plain`, model=gpt got `false_badge` (the shipped default). Remove with `DELETE /api/v1/features/feature-segments/<feature_segment id>/` -> 204. List: `GET /api/v1/features/feature-segments/?environment=1&feature=1`.

Here the value type is `unicode` with `string_value` (the feature states serializer), unlike the experiment rollout which uses `string` with `value`.

## Gotchas

1. Projects created via API get **no environments**; create "Development" yourself.
2. Warehouse must be turned on per environment before any SDK event is accepted (404 otherwise).
3. Variant `key` only settable via `/features/<id>/mv-options/`; key "control" reserved.
4. Experiment rollout value type is `string` (not `unicode`); segment override value type is `unicode` + `string_value`. Two different serializers.
5. Refresh is on demand with a **5 minute cooldown** per experiment (429). Plan the demo around one refresh, or create a fresh experiment.
6. Inference needs **50 identities and 5 conversions per variant**. 120 identities at 50/50 is borderline (we got 57/63).
7. `srm_p_value` came back **null**: SRM reads the expected split from the environment default allocation (0% here), not from the experiment rollout override. The source has a TODO for this. Do not show SRM in the product.
8. Completing does not finalize results; refresh once more after complete.
9. **A user segment override shadows an experiment.** With `model_claude` override at priority 0, the audience experiment's system segment got priority 1, so claude identities got the override value and `in_experiment: false`. Delete per model overrides before running a new experiment on that feature.
10. **Starting a new experiment reset the shipped default.** After shipping `false_badge` at 100% and starting experiment 2 on the same feature, the environment default allocation went back to 0% (everyone outside the audience got `plain`). Use one feature per test.
11. No per trait slicing in the results API; traits are stored on events, so slice with SQL or run one experiment per segment.
12. `start`, `pause`, `complete`, `rollout` are deliberately not tagged for Flagsmith's MCP; plain REST works fine.
13. Exposures deduped only within one SDK flush window; server side dedups per identifier anyway, and identities seen in two variants are quarantined.
14. `@flagsmith/nodejs/package.json` is not exported; read the version from `node_modules/@flagsmith/nodejs/package.json` directly.

## Files

- `node/run.mjs` synthetic driver (labelled synthetic in the file)
- `results_raw.json` first refresh payload, `results_final.json` payload after complete, `exposures_raw.json`
