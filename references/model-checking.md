# Verification of state machines and concurrency

## Explicit finite model

Define a small abstraction with initial state, finite domains, atomic guarded transitions, and safety invariants. Include nondeterministic scheduling, failures, retries, duplicate events and stale observations when relevant. Preserve each real interleaving point: split check and update when separate in code. Model resource ownership and progress separately.

The bundled checker explores reachable states using breadth-first search with deduplication. It reports the shortest trace per failed invariant. Assignments read the previous state simultaneously. It requires all assignments to stay in domain. If the cap is hit, nonviolated properties are unknown. Dead-end states are counted but not inherently defects. It does not implement temporal logic, weak-memory semantics, or source extraction.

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

Primitive values: null, finite number, Boolean, string. Strings beginning with `$` reference declared variables rather than literal values. Expressions are single-operator objects with array operands: `eq/ne` (2 values), `lt/lte/gt/gte/add/sub` (2 numbers), `and/or` (one or more Booleans), `not` (1 Boolean), `implies` (2 Booleans). No code/eval. Every guard and invariant must yield a Boolean. Each transition has a unique name. Domains contain 1–100 distinct values, at most 30 variables, 200 transitions and 50 invariants. Maximum exploration cap is 100,000 states.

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
