// Minimal loader so node:test can exercise TypeScript lib files without a build step.
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

function loadTs(rel) {
  const file = path.join(__dirname, "..", rel);
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  const req = (id) => (id.startsWith(".") ? loadTs(path.join(path.dirname(rel), id) + ".ts") : require(id));
  new Function("module", "exports", "require", js)(mod, mod.exports, req);
  return mod.exports;
}

module.exports = { loadTs };
