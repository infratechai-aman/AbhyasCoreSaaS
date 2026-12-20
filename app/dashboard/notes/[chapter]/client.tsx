"use client";

import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ChapterNotesView } from "@/components/notes/chapter-view";
import { useAuth } from "@/lib/auth-context";
import type { ChapterNotes, ChapterPyqStats } from "@/lib/notes/types";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/api";
import { AccessDialog } from "@/components/access-dialog";

type Entry = { notes: ChapterNotes; pyq: ChapterPyqStats | null };

export function NotesChapterClient({ chapter, name }: { chapter: string; name: string }) {
  const router = useRouter();
  const { user, userData } = useAuth();
  const [result, setResult] = useState<{ uid: string; value: Entry | "notes" | "coming" | "error" }>();
  const [retry, setRetry] = useState(0);
  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    const controller = new AbortController();
    authenticatedFetch("/api/notes/" + encodeURIComponent(chapter), { method: "POST", signal: controller.signal })
      .then(async res => {
        const data = await res.json();
        const value = res.ok ? data : data.code === "NOTES_LOCKED" ? "notes" : res.status === 404 ? "coming" : "error";
        if (!controller.signal.aborted) setResult({ uid, value });
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ uid, value: "error" }); });
    return () => controller.abort();
  }, [chapter, uid, retry]);

  const entry = result && result.uid === uid ? result.value : null;
  return (
    <DashboardShell>
      {!entry ? <p className="p-8" role="status">Opening notes…</p> :
        entry === "error" ? <button className="m-8 text-indigo-700" onClick={() => { setResult(undefined); setRetry(n => n + 1); }}>Couldn’t open notes. Try again</button> :
        typeof entry === "string" ? <AccessDialog kind={entry} chapter={name} onClose={() => router.replace("/dashboard/notes")} /> :
        <ChapterNotesView notes={entry.notes} pyq={entry.pyq} exam={userData?.targetExam === "NEET" ? "NEET" : "JEE"} />}
    </DashboardShell>
  );
}
