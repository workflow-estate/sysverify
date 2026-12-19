# Verification of state machines and concurrency

## Explicit finite model

Define a small abstraction with initial state, finite domains, atomic guarded transitions, and safety invariants. Include nondeterministic scheduling, failures, retries, duplicate events and stale observations when relevant. Preserve each real interleaving point: split check and update when separate in code. Model resource ownership and progress separately.

The bundled checker explores reachable states using breadth-first search with deduplication. It reports the shortest trace per failed invariant. Assignments read the previous state simultaneously. It requires all assignments to stay in domain. If the cap is hit, nonviolated properties are unknown. Dead-end states are counted but not inherently defects. Optional explicit properties check unexpected deadlocks, reachability, and universal eventual response. Full temporal logic, fairness, weak-memory semantics, and source extraction are not implemented.

Model JSON:
```json
{
  "name": "Two-stage work",
  "variables": {"phase": ["idle","running","done"], "verified": [false,true]},
  "initial": {"phase":"idle","verified":false},
  "transitions": [
    {"name":"Start","when":{"eq":["$phase","idle"]},"set":{"phase":"running"}},
    {"name":"Validate","when":{"eq":["$phase","running"]},"set":{"verified":true}},
    {"name":"Finish","when":{"and":[{"eq":["$phase","running"]},"$verified"]},"set":{"phase":"done"}}
  ],
  "invariants":[
    {"name":"Done implies verified","assert":{"implies":[{"eq":["$phase","done"]},"$verified"]}}
  ]
}
```

### Additional property fields

Keep `invariants: []` when checking only the optional property types. All predicates use the same Boolean expression grammar.

- `"deadlock": {"terminal": {"eq":["$phase","done"]}}`: reject any reachable state with no enabled transitions unless the terminal predicate is true. An enabled self-loop is not a deadlock. Use false for systems with no legal termination.
- `"covers": [{"name":"Completion reachable","reach":{"eq":["$phase","done"]}}]`: find a shortest witness. A complete search with no witness fails coverage; a truncated search without a witness is unknown.
- `"progress": [{"name":"Every start eventually completes","trigger":{"eq":["$phase","running"]},"goal":{"eq":["$phase","done"]}}]`: for every reachable trigger state, every maximal execution (finite terminal or infinite) must reach goal at that state or later. A reachable goal-free cycle (including self-loop) or genuine dead end is a counterexample; the trace has `triggerIndex` and `cycleStart` (zero-based, null if terminal). No fairness, no implicit stuttering. A never-reached trigger is unknown rather than a vacuous pass. Truncation prevents a progress pass but can still establish a genuine cycle or terminal counterexample. A progress witness is not necessarily shortest. Use TLC for richer temporal properties and actual fairness assumptions.

Use uniquely named properties. Distinguish a successful coverage witness from a safety proof. A goal-free loop while a goal transition remains enabled may be allowed by an unfair scheduler; verify under an explicit justified fairness assumption separately.

Primitive values: null, finite JavaScript Number, Boolean, string. Strings beginning with `$` reference declared variables rather than literal values. Expressions are single-operator objects with array operands: `eq/ne` (2 values), `lt/lte/gt/gte/add/sub` (2 numbers), `and/or` (one or more Booleans), `not` (1 Boolean), `implies` (2 Booleans). No code/eval. Avoid values outside the safe integer range or reliance on precise machine overflow; encode machine arithmetic in SMT bit-vectors or CBMC. Every guard and invariant must yield a Boolean. Each transition has a unique name. Domains contain 1–100 distinct values, at most 30 variables, 200 transitions and 50 invariants. Maximum exploration cap is 100,000 states.

## TLA+ / TLC

- Use a temporal spec when fairness, eventual progress, stuttering, or distributed ordering matters. Define `Init`, `Next`, state variables, type invariant, safety predicates and (separately) temporal properties. Explicitly model fault behavior and fair/unfair scheduling.
- Use a small finite configuration first. TLC requires a finite exploration space for exhaustive checking. A model constraint can remove behavior and must be justified.
- Inspect the installed TLC version and help. A typical invocation is `java -cp /path/to/tla2tools.jar tlc2.TLC -config Model.cfg Model.tla`. Configure `SPECIFICATION Spec`, `INVARIANT Safe`, and `PROPERTY Progress` when needed. Do not disable deadlock checking without explaining whether terminal states are legitimate.
- Record constants, constraints, explored states, coverage and counterexample path/lasso. A safety pass does not show liveness without a checked temporal property. Liveness under fairness assumes actual implementation scheduling/refinement satisfies fairness.
- Compare abstraction to source: map actions to code, show every allowed implementation behavior maps to a modeled behavior (or state that this is unproven). Check trace feasibility in the implementation.

Official project: https://github.com/tlaplus/tlaplus

## Systems patterns

- Firmware/GPU provisioning: only drain-complete hosts can update; service-ready implies validated firmware and configured hardware; rollback preserves previous known-good image; duplicate callbacks are idempotent; failure/retry never skips prerequisites.
- Locks and reference counts: at most one exclusive owner; no access after final release; never decrement zero; separation between check and acquire when non-atomic; account for weak memory and potential ABA.
- Distributed lease: ownership uses fencing tokens, not just wall-clock expiry; model stale clients and delayed writes; uniqueness of local lease is insufficient to protect downstream resource.
- Cache and data pipeline: consumers see validated immutable blobs, concurrent writers cannot publish partial artifacts; model crashes between publish and metadata update.
