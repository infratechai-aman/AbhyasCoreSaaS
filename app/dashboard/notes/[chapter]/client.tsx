"use client";

import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ChapterNotesView } from "@/components/notes/chapter-view";
import { useAuth } from "@/lib/auth-context";
import type { ChapterNotes, ChapterPyqStats } from "@/lib/notes/types";

export function NotesChapterClient({ notes, pyq }: { notes: ChapterNotes; pyq: ChapterPyqStats | null }) {
  const { userData } = useAuth();
  const exam: "JEE" | "NEET" = userData?.targetExam === "NEET" ? "NEET" : "JEE";
  return (
    <DashboardShell>
      <ChapterNotesView notes={notes} pyq={pyq} exam={exam} />
    </DashboardShell>
  );
}
