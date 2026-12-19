# SysVerify — AI-assisted systems software verification

SysVerify is a reusable coding-agent skill, not a standalone LLM service. It guides an existing agent through verification planning, model/harness creation, real tool execution, counterexample interpretation, and re-verification after a proposed fix.

## Use the skill

Load [SKILL.md](SKILL.md) in a compatible coding-agent environment or copy the skill resources into that environment's skills directory. Ask the agent:

> Use SysVerify to formally verify this C/C++ implementation, generate a focused harness, execute available verification tools, inspect counterexamples, and suggest a minimal fix.

Required skill resources: `SKILL.md`, `agents/`, `scripts/`, `references/`, `assets/`. No separate LLM API or Python runtime is required.

## Run the bundled verifier

```sh
node scripts/self-test.cjs
node scripts/model-check.cjs --example lifecycle
node scripts/model-check.cjs --example lifecycle --safe
node scripts/model-check.cjs --model your-model.json
```

The Node.js checker performs finite-state safety invariants, unexpected deadlock detection, reachability coverage, and universal eventual-response checking without fairness. Nine faulty/corrected example pairs cover task lifecycles, mutexes, authorization, lock ordering, reference lifetime, fencing, duplicate delivery, crash consistency and retry progress. Use `--help` for the full example list. See the [check catalog](references/check-catalog.md) for practical C/C++ and systems verification targets, including optional LockGraph integration. See [model-checking reference](references/model-checking.md) for the schema and [source-code reference](references/source-code.md) for CBMC, LLVM/Clang and Z3 guidance. External tools must be available in the host environment to run them; the included CBMC harness is a starting demonstration, not a run result.

## Evidence and limitations

The skill differentiates a bounded verification pass, concrete counterexample, abstract model violation, static-analysis finding, and unknown/not-run result. It never treats an LLM's reasoning or an abstract model's safety pass as proof of the implementation. Direct source analysis uses installed third-party tools and appropriate harnesses; the bundled engine does not verify C/C++ implementations, weak-memory semantics, or general/fair temporal logic. Its progress checker covers only universal eventual response in the finite model without fairness.
