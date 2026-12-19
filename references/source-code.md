# Source-code verification

## CBMC workflow

- Locate a small function and the headers, source files and compile definitions used by its real build. Record the source revision. Keep unrelated targets outside the harness.
- Declare nondeterministic external functions (e.g. `extern unsigned nondet_uint(void);`), constrain only true preconditions with `__CPROVER_assume`, invoke the implementation, and assert the postcondition. Account for aliasing, allocation failure, integer width, struct invariants and all allowed input values.
- Make invalid input handling a separate property rather than assuming it away. Stub external functions with contracts justified by the actual dependency; an unconstrained stub may be too permissive and a constant fake may hide defects.
- Check that meaningful assertion sites are reachable. For example, separately insert `__CPROVER_assert(0, "reachability sentinel");` at the target location and ensure a witness reaches it; remove the sentinel for the actual check. Cover both success and failure branches.
- Start with a modest unwind bound, then increase or use a justified sufficient per-loop bound. Never suppress failing unwinding assertions to claim complete correctness.
- Inspect `cbmc --help` and `cbmc --version`. Example for supported versions:
  ```sh
  cbmc subject.c harness.c --function harness \
    --bounds-check --pointer-check --signed-overflow-check \
    --unwind 10 --unwinding-assertions --trace
  ```
- Distinguish a property failure from an unwind failure and preprocessing/link errors. Preserve raw output and exact command. If supported, `--json-ui` produces machine-readable output. Check the actual properties rather than inferring from process status alone.
- Supported threading and atomics depend on the tool version and encoding: verify semantics against the target memory model. Do not abstract a non-atomic sequence into one step without justification.
- Example harness: [../assets/bounded-queue.c](../assets/bounded-queue.c). It contains an intentional bug unless FIXED is defined. Run the two configurations and expect a violation and a bounded pass, respectively; do not report the expected behavior as an observed result without executing them.

Official reference: https://www.cprover.org/cbmc/

## Compiler/LLVM and Clang

- Discover the actual target and compiler flags. Prefer the compile database from the project build. Use Clang Static Analyzer for diagnostics; e.g. `scan-build <approved build command>` when available, using a fresh build to avoid skipped translation units.
- For a transformation, inspect before/after LLVM IR, compare semantics rather than text. Track target data layout, poison, undef, overflow flags, signedness, pointer provenance, aliasing and alignment. Generate differential tests and SMT counterexamples where feasible. For IR-level equivalence, use an appropriate translation validator (e.g. Alive2) if installed; a passing differential test is not a proof.
- Treat a sanitizer run or absence of static warnings as testing/analysis only. Record instrumented configuration and executed inputs.

Official reference: https://clang.llvm.org/docs/analyzer/user-docs/CommandLineUsage.html

## Z3 / SMT-LIB

- Encode machine-width values as bit-vectors, not mathematical integers, unless the abstraction is deliberate. Encode undefined behavior and preconditions explicitly, including shifts, overflow, pointer provenance and aliasing where relevant.
- Assert the precondition and the *negation* of the desired property; SAT then provides a witness, UNSAT establishes the property for the formula as encoded. UNKNOWN establishes neither.
- Check that the precondition alone is satisfiable and that the model includes relevant side conditions. For a compiler rewrite, compare original and transformed results with both semantics and validity constraints.
- Save SMT-LIB text and run e.g. `z3 property.smt2` after confirming the installed version; request a model only for a SAT case. Report the constraints and limits.
