import fs from "fs";
import path from "path";

// Pre-render the exam shell for every chapter in the bank. The page is a client
// component that fetches questions after mount, so the HTML is identical per
// chapter; serving it statically removes per-request server rendering (this was
// the slowest route under load: p95 ~6.9s at 500 concurrent users).
// Unknown ids still render on demand.
export const dynamicParams = true;

export function generateStaticParams() {
  try {
    const dir = path.join(process.cwd(), "raw_questions");
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".xml"))
      .map((f) => ({ chapterId: f.replace(/\.xml$/, "") }));
  } catch {
    return [];
  }
}

export default function ChapterConsoleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
