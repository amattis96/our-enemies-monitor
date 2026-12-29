# Engine Changelog

<!-- Generated from docs/automation/engine.manifest.json via src/engine/changelog.ts. Do not edit manually. -->

This file tracks versioned changes to engine methods, public thresholds, cadences, roles, and model assignments.
Security thresholds, protection details, investigative queries, and exact detection mechanics are excluded.

## v0.1.0 (2026-12-29) — initial manifest

### Methods
- **m5_evidentiary_gate** (added): Initial registration: m5_evidentiary_gate v1.0.0 (active)
- **missed_run_reconciliation** (added): Initial registration: missed_run_reconciliation v1.0.0 (active)
- **dormant_hypothesis_reactivation** (added): Initial registration: dormant_hypothesis_reactivation v1.0.0 (shadow)
- **retraction_containment** (added): Initial registration: retraction_containment v1.0.0 (active)

### Cadences
- Registered task_a_osint_ingest (Every day at 00:30, 01:30, 09:30, 13:30 and 16:30 Europe/Rome, active)
- Registered task_b_editorial (Every day at 02:00, 03:00, 09:00 and 10:00 Europe/Rome, active)
- Registered task_c_review_fix (Every day at 01:30, 03:30, 04:30, 14:30, 15:30, 16:30 and 20:30 Europe/Rome, active)
- Registered task_c_ext_events (Every day at 06:30, 08:30, 17:30 and 18:30 Europe/Rome, active)
- Registered task_d_legacy_merge (Replaced by the auto-merge.yml workflow on 21 November 2026 Europe/Rome, paused)
- Registered auto_merge_workflow (After a verified Task C handoff and green CI Europe/Rome, event_driven)
- Registered task_e_discovery (No scheduled run Europe/Rome, paused)
- Registered task_f_ai_benchmark (Every Sunday at 07:00 Europe/Rome, active)

### Roles
- Registered role task_a_osint_ingest
- Registered role task_b_editorial
- Registered role task_c_review_fix
- Registered role task_c_ext_events
- Registered role auto_merge_workflow
- Registered role human_maintainer
- Registered role task_e_discovery
- Registered role task_f_ai_benchmark

### Models
- task_a_osint_ingest: openai-chatgpt/scheduled-automation
- task_b_editorial: openai-chatgpt/scheduled-automation
- task_c_review_fix: openai-chatgpt/scheduled-automation
- task_c_ext_events: openai-chatgpt/scheduled-automation
- task_e_discovery: openai-chatgpt/scheduled-automation
- task_f_ai_benchmark: openai-chatgpt/scheduled-automation
