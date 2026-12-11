const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./load-ts.cjs");

const P = loadTs("lib/percentile.ts");

test("JEE anchor points map to exact published percentiles", () => {
  for (const anchor of P.JEE_MARKS_TO_PERCENTILE) {
    const res = P.estimateJeeFromMarks(anchor.marks);
    assert.ok(
      Math.abs(res.percentile - anchor.percentile) < 1e-9,
      `JEE marks ${anchor.marks}: expected ${anchor.percentile}, got ${res.percentile}`
    );
  }
});

test("NEET anchor points map to exact published ranks and derived percentiles", () => {
  for (const anchor of P.NEET_MARKS_TO_RANK) {
    const res = P.estimateNeetFromMarks(anchor.marks);
    assert.equal(res.rank, anchor.rank, `NEET marks ${anchor.marks} rank`);
    assert.ok(
      Math.abs(res.percentile - anchor.percentile) < 1e-9,
      `NEET marks ${anchor.marks}: expected ${anchor.percentile}, got ${res.percentile}`
    );
  }
});

test("percentile returns 100 at full marks (and 100% score) for both JEE and NEET", () => {
  const jeeFull = P.estimateJeeFromMarks(300);
  const neetFull = P.estimateNeetFromMarks(720);
  assert.equal(jeeFull.percentile, 100);
  assert.equal(jeeFull.rank, 1);
  assert.equal(neetFull.percentile, 100);
  assert.equal(neetFull.rank, 1);

  assert.equal(P.estimateFromPercentage(100, "JEE").percentile, 100);
  assert.equal(P.estimateFromPercentage(100, "NEET").percentile, 100);
});

test("percentile lookup is monotonic non-decreasing and rank is monotonic non-increasing", () => {
  let prevJeePct = -1;
  let prevJeeRank = Infinity;
  for (let m = 0; m <= 300; m += 1) {
    const cur = P.estimateJeeFromMarks(m);
    assert.ok(cur.percentile >= prevJeePct, `JEE non-monotonic pct at ${m}`);
    assert.ok(cur.rank <= prevJeeRank, `JEE non-monotonic rank at ${m}`);
    prevJeePct = cur.percentile;
    prevJeeRank = cur.rank;
  }

  let prevNeetPct = -1;
  let prevNeetRank = Infinity;
  for (let m = 0; m <= 720; m += 1) {
    const cur = P.estimateNeetFromMarks(m);
    assert.ok(cur.percentile >= prevNeetPct, `NEET non-monotonic pct at ${m}`);
    assert.ok(cur.rank <= prevNeetRank, `NEET non-monotonic rank at ${m}`);
    prevNeetPct = cur.percentile;
    prevNeetRank = cur.rank;
  }
});

test("has dense lower-range anchors so 10-99 JEE and 0-342 NEET do not interpolate blindly across missing bands", () => {
  const jeeLow = P.JEE_MARKS_TO_PERCENTILE.filter((a) => a.marks >= 10 && a.marks <= 99);
  assert.ok(jeeLow.length >= 9, `expected >= 9 JEE anchors in 10..99, got ${jeeLow.length}`);

  const neetLow = P.NEET_MARKS_TO_RANK.filter((a) => a.marks > 0 && a.marks < 342);
  assert.ok(neetLow.length >= 2, `expected cutoff anchors in 1..341, got ${neetLow.length}`);
});
