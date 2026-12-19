# Systems verification check catalog

Choose checks based on actual source behavior and documented contracts. Start with high-severity, high-reachability failure paths. Do not substitute a toy model for a source proof.

| Area | Properties and counterexample classes | Preferred execution |
|---|---|---|
| Locks | Circular wait, self-lock, lock order, unlock ownership, no forgotten unlock on exception/error, contention vs deadlock | LockGraph or Clang diagnostics, bounded interleavings, CBMC where supported |
| Atomics | Lost updates, mutual exclusion, compare-exchange retry, ABA, memory-order publication | CBMC or another tool supporting target memory model; distinguish sequential consistency from weak memory |
| Memory and ownership | Array/pointer bounds, null dereference, use after free, double free, leak on early return, refcount overflow/underflow | CBMC actual source harness; Clang and sanitizers as complementary findings/tests |
| Integer and allocation safety | Signed overflow, wraparound, narrowing, invalid shift/division, allocation-size multiplication overflow | CBMC checks; SMT bit-vector constraints, e.g. [size-overflow.smt2](../assets/size-overflow.smt2) |
| Containers | Ring-buffer full/empty disambiguation, cursor wrap, no lost/duplicate items, capacity invariant, FIFO order | CBMC harness, finite sequence model; linearizability separately |
| Lifecycle | Legal transitions, no readiness before validation, rollback, cancellation, cleanup, no stale-generation updates | Explicit state machine with coverage, deadlock and progress checks |
| Distributed systems | Fencing, lease expiry, split brain, exactly-once effect versus duplicate delivery, partitions/reorder, retry idempotency | TLC or finite abstraction; cover faults explicitly |
| Durable state | No published pointer to partial/unpersisted data; crash recovery, transaction atomicity, write ordering, durable metadata | Model crashes between persistence steps; verify actual storage guarantees |
| Progress | Every accepted request completes, cancellation or timeout, retry starvation, no livelock | Explicit universal response without fairness, or TLC with justified fairness |
| Security and privilege | Only authorized transitions; boot signature verification, reset authorization, TOCTOU and revocation | CBMC, finite model, explicit adversary/environment capabilities |
| Compiler | Refinement of source/target behavior, UB, poison, overflow and target layout | Alive2 if installed, SMT bit-vectors, compiler-supported analysis |

## A practical inspection workflow

1. For each function or protocol, outline normal, boundary, invalid input and injected-failure paths; identify invariants and ownership at each boundary.
2. For each resource, create a state transition table covering acquire, use, handoff, cancel, close, retry, and exceptional return. Model scheduling between every non-atomic step.
3. For concurrency, build an event/lock order graph and record lock identity, thread creation, join, conditional path and possible aliasing. Check actual feasible executions; static graph cycles or SMT-compatible locksets are not concrete schedules.
4. For allocation math, use actual language/platform widths, promotions, signedness and conversion rules. Prove size computation does not wrap before allocating or copying.
5. For crash and distributed correctness, model loss, retries, duplicate or stale messages, timeout and crash between durable writes. Add coverage for error paths, not just healthy execution.
6. Distinguish linearizability (a concurrent history admits a legal sequential order respecting real-time precedence) from mere absence of races. Check bounded histories against a reference sequential specification; do not call a few observations a proof.

## LockGraph integration (optional)

If the user has the LockGraph project available, inspect its README and tool version. It can extract C/C++ lock-order candidates from LLVM IR and refine recorded locksets with an optional Z3 SMT solver. Compile authorized source to bitcode without executing intentionally deadlocking examples. Use the matching LLVM/Clang versions and the actual built plugin location. For the documented v0.2 workflow, run from the LockGraph checkout:

```sh
opt-18 -load-pass-plugin=./build/LockGraph.so -passes=export-lockgraph \
  -disable-output target.bc > lockgraph-model.json
python3 tools/verify.py --model lockgraph-model.json --smt-dir verification
```

SAT means the recorded locksets can coexist in the encoded model, not proof of a feasible deadlock schedule. UNSAT excludes the encoded candidate only. UNKNOWN or incomplete extraction cannot establish absence of deadlock. Preserve static findings and solver evidence. Use an interleaving harness or model to attempt full schedule replay. Do not require LockGraph for other checks or automatically download/build it without appropriate authorization.
