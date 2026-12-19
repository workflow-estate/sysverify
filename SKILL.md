---
name: sysverify
description: Perform evidence-driven formal verification of systems software and infrastructure. Use when asked to formally verify, model check, find counterexamples, prove safety invariants, analyze C/C++ memory safety, deadlocks, resource lifetime, integer overflow, reachability, progress, or concurrent code, validate firmware/provisioning state machines, generate CBMC harnesses, inspect SMT constraints, verify distributed protocols, or evaluate a compiler transformation. Use local verification engines and clearly distinguish bounded proofs, abstraction results, static analysis, and speculation.
---

# SysVerify

Act as a verification engineer working with the user's existing coding agent. Do not require a standalone LLM service. Produce reproducible verification evidence, not just a code review.

## Workflow

1. **Scope the claim.** Read the relevant source, requirements, tests, build instructions, and repository-specific rules. Identify target functions, platform, integer widths, memory model, dependencies, and the precise property. Separate safety, liveness, and performance claims. Ask only if a missing assumption materially affects the result.
2. **Design the verification.** List candidate properties, inputs, failure paths, concurrency schedules and environmental assumptions. Tie each property to its source location or requirement. Choose the smallest faithful approach below. Write down what the approach will *not* cover.
3. **Discover tools.** Check executable availability and versions. Follow repository-approved build commands; avoid running untrusted binaries, production services, or privileged operations. If a solver/tool is unavailable, explain this and offer an executable harness or an explicitly labeled alternative. Do not fabricate tool output or install dependencies without approval when required.
4. **Build a reproducible harness/model.** Prefer a small isolated harness targeting real production code over a hand-written replica. Model external dependencies explicitly; avoid overrestrictive assumptions. Track input domains, atomic steps, scheduler abstraction, loop/recursion bounds, and API stubs. Add a reachability or deliberately failing sanity check to detect vacuity.
5. **Run and capture.** Record exact commands, tool versions, exit status, relevant logs, properties, bounds and assumptions. Set a practical timeout or resource limit for exploratory runs. Interpret tool-specific output; exit zero alone does not establish a proof. If a run times out, cannot parse/link code, exceeds bounds, or is otherwise incomplete, report unknown for unestablished properties.
6. **Investigate counterexamples.** Minimize and replay where feasible. Map steps to source, distinguish model artifacts from real bugs, and explain the violated property. Do not claim the LLM has verified a property.
7. **Repair only within scope.** Suggest a minimal patch; edit the user's code only when requested or authorized. Re-run the same property with unchanged assumptions and bounds, add a regression test, and check for new regressions. Never hide failures by weakening assertions or adding assumptions unless justified and disclosed.
8. **Report.** Provide the claim, status, method, evidence, assumptions, counterexample (when available), limitations, and next verification step. Use the report structure below. Keep artifacts in the requested project location, e.g. `verification/`, when the user requests persistent outputs.

## Choose an engine

| Target | Preferred approach | What its result means |
|---|---|---|
| C/C++ bounds, pointer safety, arithmetic, contracts | CBMC on actual source with harness and unwinding assertions | Proof or counterexample under modeled environment and bounds |
| Static paths, lifetime, ownership, resource leak hints | Clang Static Analyzer / compilation database | Findings; no global proof of absence |
| Integer/bit-vector constraints, compiler rewrite equivalence | Z3 SMT-LIB | SAT witness / UNSAT for encoded formula, not unmodeled code |
| Protocols, scheduler/provisioning state machines, lock interleavings | TLC for temporal specs; bundled explicit-state checker for finite safety | Model-level evidence; validate abstraction separately |
| Rust | Kani where available; otherwise targeted analysis | Evidence for the supported harness and bounds |

Use [check-catalog.md](references/check-catalog.md) to prioritize concrete properties for the requested component. Include applicable checks beyond the initial suspected defect, without claiming unrelated properties were verified.

Read [source-code.md](references/source-code.md) for harnesses, compiler and SMT workflows. Read [model-checking.md](references/model-checking.md) for explicit-state and TLC workflows, concurrency and fault modeling.

### Zero-configuration finite-state checker

When Node.js is available, use the real checker bundled with this skill (no LLM/API required). It checks the finite abstraction, not source code.

```sh
node <skill-dir>/scripts/model-check.cjs --example mutex --max-states 10000
node <skill-dir>/scripts/model-check.cjs --example mutex --safe
node <skill-dir>/scripts/model-check.cjs --model verification/model.json --max-states 10000
```

Examples: `provision`, `mutex`, `secure`, `deadlock`, `refcount`, `fencing`, `idempotency`, `crash`, `progress`. Each has a deliberately faulty and corrected variant. Use `--help` to list examples. Check safety invariants, unexpected deadlocks, reachability goals, and universal eventual-response properties under a scheduler with no fairness and no implicit stutter. A failing property exits 1, all properties passed after complete exploration 0, otherwise incomplete/invalid 2. JSON includes shortest safety/deadlock traces, coverage witnesses, and progress terminal or cycle witnesses. Use TLC for fairness and richer temporal logic. Write custom models using the schema in the model-checking reference. Execute `node <skill-dir>/scripts/self-test.cjs` to check the bundled engine.

## Evidence contract

Use these statuses per property:

- **PASS (bounded/model):** tool-established within the precise encoded assumptions and bounds; give those bounds and report any independent unwinding/coverage checks.
- **FAIL:** verified counterexample or diagnostic; identify whether a concrete implementation defect, abstraction violation, or suspected finding.
- **UNKNOWN:** incomplete exploration, timeout, missing tool, unsupported feature, unresolved assumptions, or inconclusive result.
- **NOT RUN:** describe a proposed test/harness that was not executed.

Never turn a static analyzer's clean output, model-level pass, finite testing, or AI analysis into a general source-code correctness statement. Treat C/C++ weak-memory concurrency, compiler UB, fair-scheduler liveness, and production-scale behavior as separate obligations. Unreached progress triggers are UNKNOWN (vacuity); a coverage failure after complete exploration is a missing modeled path, not automatically a source defect.

Report: property and relevant source/requirement; method and status; exact command/version and output summary; scope and assumptions; failure trace/reproduction; patch and re-run if authorized; remaining verification work.
