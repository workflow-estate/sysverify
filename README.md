# SysVerify

AI-assisted systems software verification workbench. A dependency-free MVP that runs locally in a browser. 

## Run
```shell
python3 -m http.server 8080 --directory dist
```
Open http://localhost:8080. Run engine regression tests with `node test.cjs`.

## Capabilities
- Editable finite-state JSON models, deterministic BFS, state deduplication, shortest safety-invariant counterexamples.
- Firmware provisioning, mutex and secure boot examples with buggy and corrected variants.
- JSON import/export, reports and browser-local run history.
- AI model drafting prompt and validated JSON import; works with any external LLM, no API key required. It is not yet a direct LLM integration.

## Verification semantics
All transitions are atomic and assignments are simultaneous. Domain membership is enforced. An invariant only passes when reachable-state exploration completes; a state cap produces an unknown result for unviolated invariants. A counterexample to a modeled safety invariant is not necessarily a real implementation bug: validate abstractions against the code/design. Dead ends are counted, not automatically reported as bugs. No liveness checking, C/C++ parser, SMT solving, TLA+ or production CI integration yet.

## Next steps
Integrate a server-side LLM adapter, add a source-to-model pipeline and model review, support SMT/CBMC and temporal verification, add CI evidence and reproducible model artifacts.
