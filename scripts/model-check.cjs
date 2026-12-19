"use strict";
const fs = require("node:fs");
const engine = require("./engine.js");
function main() {
  const args = process.argv.slice(2);
  let modelPath, example, safe = false, max = 10000;
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === "--help") {
      console.log("Usage: node model-check.cjs (--model PATH | --example NAME) [--safe] [--max-states N]");
      console.log("Examples: " + Object.keys(engine.examples).join(", "));
      return 0;
    }
    if (flag === "--safe") safe = true;
    else if (["--model", "--example", "--max-states"].includes(flag)) {
      const val = args[++i];
      if (!val || val.startsWith("--")) throw Error("Missing value for " + flag);
      if (flag === "--model") modelPath = val;
      else if (flag === "--example") example = val;
      else max = Number(val);
    } else throw Error("Unknown argument: " + flag);
  }
  if (Boolean(modelPath) === Boolean(example) || (safe && !example)) throw Error("Choose exactly one model or example; --safe applies to examples only.");
  if (example && !Object.prototype.hasOwnProperty.call(engine.examples, example)) throw Error("Unknown example: " + example);
  const model = modelPath ? JSON.parse(fs.readFileSync(modelPath, "utf8")) : engine.examples[example](safe);
  const result = engine.check(model, max);
  console.log(JSON.stringify(result, null, 2));
  return result.properties.some(p => p.status === "failed") ? 1 : result.truncated || result.properties.some(p => p.status === "unknown") ? 2 : 0;
}
try { process.exitCode = main(); }
catch (err) { console.error("Verification error: " + err.message); process.exitCode = 2; }
