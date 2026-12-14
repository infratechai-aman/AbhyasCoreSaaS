import { notFound } from "next/navigation";
import { NOTES_REGISTRY } from "@/lib/notes/registry";
import { NotesChapterClient } from "./client";

export function generateStaticParams() {
  return Object.keys(NOTES_REGISTRY).map((chapter) => ({ chapter }));
}

export default function NotesChapterPage({ params }: { params: { chapter: string } }) {
  const entry = NOTES_REGISTRY[params.chapter];
  if (!entry) notFound();
  return <NotesChapterClient notes={entry.notes} pyq={entry.pyq} />;
}
