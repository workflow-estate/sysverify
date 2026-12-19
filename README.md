# SysVerify — AI-assisted systems software verification

SysVerify is a reusable coding-agent skill, not a standalone LLM service. It guides an existing agent through verification planning, model/harness creation, real tool execution, counterexample interpretation, and re-verification after a proposed fix.

## Installation

### Codex CLI / IDE extension

Install for all projects:

```sh
mkdir -p ~/.agents/skills
git clone https://github.com/workflow-estate/sysverify.git ~/.agents/skills/sysverify
```

Or install for just your current project (run from its root):

```sh
mkdir -p .agents/skills
git clone https://github.com/workflow-estate/sysverify.git .agents/skills/sysverify
```

Install in one location, not both, to avoid duplicate skill entries. To update, run `git pull` inside the cloned SysVerify directory.

### Other compatible coding agents

Copy or clone the complete skill folder into the agent's supported skills directory (for example, `~/.claude/skills/sysverify` for Claude Code). The folder must contain `SKILL.md` and its accompanying resources. For ChatGPT, use its skill import or creation workflow if available and select the installed skill with `@sysverify`.

## Use the skill

In Codex, open the software project to verify, type `$sysverify` (or use `/skills` to select it), and describe the verification task. For example:

> $sysverify Analyse this project, identify applicable correctness properties, run available formal verification tools, and report evidence and counterexamples.

Other example requests:

- Verify this C++ project for deadlocks and data races.
- Check this reference-counting implementation for use-after-free and double-free defects.
- Verify this distributed protocol's safety and liveness.
- Prove a stated algorithm invariant and check boundary inputs.
- Generate a verification harness for the modified function and compare before/after behavior.

Specify source locations, properties, environmental assumptions and preferred tools where known. Request repairs explicitly if you want the agent to modify the implementation rather than report findings.

## Optional verification tools

SysVerify orchestrates the coding agent and available local tools; no separate LLM API key or server is required. Install only the backend appropriate to your task.

| Tool | Purpose |
|---|---|
| Node.js | Bundled finite-state model checker and self-tests |
| [CBMC](https://www.cprover.org/cbmc/) | Bounded verification of C/C++ implementations |
| [Z3](https://github.com/Z3Prover/z3) | SMT and bit-vector constraint solving |
| [LLVM/Clang](https://clang.llvm.org/) | Static analysis and compiler-related checks |
| [TLA+ tools](https://github.com/tlaplus/tlaplus) | Distributed specifications and temporal model checking |
| [LockGraph](https://github.com/workflow-estate/LockGraph) | Optional LLVM/Z3-based lock-order analysis |

These tools are not automatically installed with the skill. The agent checks availability and must report missing or unsupported checks honestly. See [check-catalog.md](references/check-catalog.md) and the linked repositories for tool-specific workflows.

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
