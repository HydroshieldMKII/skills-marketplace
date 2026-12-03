# Plan review: missing specialists

Standard depth: `egm:egm-zoom-out` and `egm:egm-implementation-readiness`,
one pass each, in parallel. Triage by autobuild in fast mode. No re-run:
the fixes clarify the design and remove one rule; none adds a mechanism.

## Zoom-out

Verdict: no blocker, two majors. Sections 0 to 4 of the standard pass.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| Z1 | major | "If `code-review` is missing too, skip step 1" also drops the check re-run, the boundary trials and the risk-bearing security review, which live in the same step | Fixed: only the review and compaction are skipped |
| Z2 | major | Plan assumes `code-review` and `simplify` are built in and callable, never detects them, and leaves a missing `simplify` undefined | Fixed: both are in this session's live skill list; added to the Tooling check, the row and README |
| Z3 | minor | Security review on all work when ponytail is missing contradicts "review cost scales with size" | Fixed: decision 6 reversed, security review stays risk-bearing only |
| Z4 | minor | Stage 4 step 1 still names only ponytail-review and still says it covers ordinary safety | Fixed: new replacement 1e |
| Z5 | nit | impeccable row presents taste-skill as a substitute although landing pages already go there | Fixed: row reworded |
| Z6 | nit | Criterion 3 does not state the trivial-path exception | Fixed |

## Implementation readiness

Verdict: not ready, four majors, no blocker. Every anchor matches exactly
once; file boundary and phasing pass.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| R1 | major | Same as Z4 | Fixed: 1e |
| R2 | major | Same as Z1 and Z2 | Fixed |
| R3 | major | "If the plan review did not run" is true for every trivial run and every handed-in plan | Fixed: "that this run's size calls for" |
| R4 | major | "Every Stage 4 step that names impeccable" also hits unslop and theme-factory in step 4; taste-skill and impeccable rows point at each other when both are missing | Fixed: step numbers listed, taste-skill row defers to the impeccable row |
| R5 | minor | "In regular mode, ask" depends on an answer from the same batch; "log it" names no place | Fixed: keyed on whether the request set fast mode; decisions log named |
| R6 | minor | Cline bullet reads as "always skip step 1" | Fixed: scoped to a missing ponytail |
| R7 | minor | Rows conflict with untouched text: "ponytail full" in briefs, debugging by an agent, plan "written to the EGM standards" | Fixed by rewording the three rows; no extra file |
| R8 | minor | 1b leaves the re-wrap to the implementer | Fixed: verbatim lines |
| R9 | minor | The `git grep` checks match `plan.md` itself | Fixed: scoped to `skills README.md` |
| R10 | nit | `scripts/install-cline.mjs` still warns "autobuild will skip its stages" | Declined: still true for every specialist the installer fetches except ponytail and taste-skill; recorded under Non-goals |
