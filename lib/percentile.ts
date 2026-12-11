/**
 * Real-world percentile & All-India Rank estimation based on published
 * JEE Main 2025 / NEET UG 2025 results.
 *
 * IMPORTANT MODEL ASSUMPTION:
 * Chapter drills and practice mocks vary in length and max marks. To map a
 * student's performance onto the national exam scale, we treat the student's
 * percentage score on the test as if it were the same percentage on the real
 * 300-mark JEE Main or 720-mark NEET UG paper (clamped to [0%, 100%]), then
 * linearly interpolate between published real marks-vs-percentile/rank anchors.
 *
 * Sources:
 * - JEE Main 2025 unique appeared candidates (14,75,103 across Sessions 1 & 2):
 *   NTA Press Release — https://nta.ac.in/
 * - JEE Main 2025 marks out of 300 -> percentile (100–300 marks band):
 *   Careers360 / Vedantu 2025 analysis —
 *   https://engineering.careers360.com/articles/jee-main-marks-vs-percentile
 *   https://www.vedantu.com/jee-main/marks-vs-percentile
 * - JEE Main lower-band marks vs percentile (10–90 marks band; 0 & 9 from 2026 lower tail):
 *   Careers360 lower-band analysis —
 *   https://engineering.careers360.com/articles/jee-main-marks-vs-percentile
 * - NEET UG 2025 official appeared candidates (22,09,318) & cutoff percentiles
 *   (General 50th percentile = 144 marks; OBC/SC/ST 40th percentile = 113 marks):
 *   NTA NEET UG 2025 Press Release — https://neet.nta.nic.in/
 * - NEET UG 2025 official marks out of 720 -> All-India Rank anchors:
 *   PW Live / Careers360 official NTA scorecard compilation —
 *   https://www.pw.live/neet/exams/neet-marks-vs-rank
 */

export type ExamTrack = "JEE" | "NEET";

export interface JeeAnchor {
  marks: number;
  percentile: number;
}

export interface NeetAnchor {
  marks: number;
  rank: number;
  percentile: number;
}

export interface PercentileEstimate {
  exam: ExamTrack;
  equivalentMarks: number;
  maxMarks: number;
  percentile: number;
  rank: number;
  candidatePool: number;
}

export const JEE_MAX_MARKS = 300;
export const NEET_MAX_MARKS = 720;

// Official NTA 2025 appeared candidate totals
export const JEE_CANDIDATES_2025 = 1_475_103;
export const NEET_CANDIDATES_2025 = 2_209_318;

/**
 * Sorted ascending by marks out of 300.
 * Covers 0 -> 300 without large unanchored linear gaps:
 *  - 0 & 9 from JEE Main 2026 lower tail table
 *  - 10..90 from Careers360 JEE Main lower-score band analysis
 *  - 100..300 from Careers360 / Vedantu JEE Main 2025 tables
 */
export const JEE_MARKS_TO_PERCENTILE: readonly JeeAnchor[] = [
  { marks: 0, percentile: 5.7 },
  { marks: 9, percentile: 17.1 },
  { marks: 10, percentile: 18.17 },
  { marks: 20, percentile: 36.58 },
  { marks: 30, percentile: 56.09 },
  { marks: 40, percentile: 69.58 },
  { marks: 50, percentile: 78.35 },
  { marks: 60, percentile: 83.89 },
  { marks: 70, percentile: 87.52 },
  { marks: 80, percentile: 90.28 },
  { marks: 90, percentile: 92.22 },
  { marks: 100, percentile: 96.06 },
  { marks: 119, percentile: 96.98 },
  { marks: 140, percentile: 98.73 },
  { marks: 160, percentile: 99.24 },
  { marks: 180, percentile: 99.57 },
  { marks: 200, percentile: 99.78 },
  { marks: 222, percentile: 99.9 },
  { marks: 240, percentile: 99.956 },
  { marks: 259, percentile: 99.989 },
  { marks: 270, percentile: 99.995 },
  { marks: 280, percentile: 99.997 },
  { marks: 300, percentile: 100 },
];

function neetRankToPercentile(rank: number): number {
  return ((NEET_CANDIDATES_2025 - rank) / NEET_CANDIDATES_2025) * 100;
}

/**
 * Sorted ascending by marks out of 720.
 * Percentiles at rank anchors are derived directly from the official 2025
 * appeared pool (2,209,318): percentile = ((N - rank) / N) * 100.
 * Qualifying cutoff anchors use NTA's official 2025 thresholds:
 * 144 marks = 50th percentile, 113 marks = 40th percentile.
 */
export const NEET_MARKS_TO_RANK: readonly NeetAnchor[] = [
  { marks: 0, rank: NEET_CANDIDATES_2025, percentile: 0 },
  { marks: 113, rank: Math.round(NEET_CANDIDATES_2025 * 0.6), percentile: 40 },
  { marks: 144, rank: Math.round(NEET_CANDIDATES_2025 * 0.5), percentile: 50 },
  { marks: 342, rank: 335_000, percentile: neetRankToPercentile(335_000) },
  { marks: 405, rank: 199_000, percentile: neetRankToPercentile(199_000) },
  { marks: 520, rank: 31_450, percentile: neetRankToPercentile(31_450) },
  { marks: 543, rank: 15_000, percentile: neetRankToPercentile(15_000) },
  { marks: 563, rank: 7_497, percentile: neetRankToPercentile(7_497) },
  { marks: 582, rank: 3_200, percentile: neetRankToPercentile(3_200) },
  { marks: 600, rank: 1_386, percentile: neetRankToPercentile(1_386) },
  { marks: 625, rank: 158, percentile: neetRankToPercentile(158) },
  { marks: 662, rank: 33, percentile: neetRankToPercentile(33) },
  { marks: 686, rank: 1, percentile: neetRankToPercentile(1) },
  { marks: 720, rank: 1, percentile: 100 },
];

function interpolateLinear<T extends { marks: number }>(
  table: readonly T[],
  marks: number,
  field: keyof T
): number {
  const first = table[0];
  const last = table[table.length - 1];
  if (marks <= first.marks) return Number(first[field]);
  if (marks >= last.marks) return Number(last[field]);

  for (let i = 0; i < table.length - 1; i++) {
    const lo = table[i];
    const hi = table[i + 1];
    if (marks === lo.marks) return Number(lo[field]);
    if (marks === hi.marks) return Number(hi[field]);
    if (marks > lo.marks && marks < hi.marks) {
      const t = (marks - lo.marks) / (hi.marks - lo.marks);
      const y0 = Number(lo[field]);
      const y1 = Number(hi[field]);
      return y0 + t * (y1 - y0);
    }
  }
  return Number(last[field]);
}

export function estimateJeeFromMarks(marks: number): PercentileEstimate {
  const clamped = Math.max(0, Math.min(JEE_MAX_MARKS, marks));
  const percentile = interpolateLinear(JEE_MARKS_TO_PERCENTILE, clamped, "percentile");
  const rank =
    clamped >= JEE_MAX_MARKS
      ? 1
      : Math.max(1, Math.round(JEE_CANDIDATES_2025 * (1 - percentile / 100)));
  return {
    exam: "JEE",
    equivalentMarks: clamped,
    maxMarks: JEE_MAX_MARKS,
    percentile,
    rank,
    candidatePool: JEE_CANDIDATES_2025,
  };
}

export function estimateNeetFromMarks(marks: number): PercentileEstimate {
  const clamped = Math.max(0, Math.min(NEET_MAX_MARKS, marks));
  const rank = Math.max(1, Math.round(interpolateLinear(NEET_MARKS_TO_RANK, clamped, "rank")));
  const percentile = interpolateLinear(NEET_MARKS_TO_RANK, clamped, "percentile");
  return {
    exam: "NEET",
    equivalentMarks: clamped,
    maxMarks: NEET_MAX_MARKS,
    percentile,
    rank,
    candidatePool: NEET_CANDIDATES_2025,
  };
}

/**
 * Estimates percentile and All-India Rank from a percentage score [0, 100].
 * Assumes the student's percentage on the test equals their percentage on the
 * real 300-mark (JEE Main) or 720-mark (NEET UG) exam.
 */
export function estimateFromPercentage(
  percentage: number,
  targetExam: string | null | undefined
): PercentileEstimate {
  const track: ExamTrack = String(targetExam || "").toUpperCase().includes("NEET")
    ? "NEET"
    : "JEE";
  const pct = Math.max(0, Math.min(100, Number.isFinite(percentage) ? percentage : 0));
  if (track === "NEET") {
    return estimateNeetFromMarks((pct / 100) * NEET_MAX_MARKS);
  }
  return estimateJeeFromMarks((pct / 100) * JEE_MAX_MARKS);
}
