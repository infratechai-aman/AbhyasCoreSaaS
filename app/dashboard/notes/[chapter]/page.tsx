import { notFound } from "next/navigation";
import { PYQ_CHAPTER_CATALOG } from "@/lib/pyq-chapter-catalog";
import { NotesChapterClient } from "./client";

export default function NotesChapterPage({ params }: { params: { chapter: string } }) {
  const chapter = PYQ_CHAPTER_CATALOG.find(c => c.fileId === params.chapter);
  if (!chapter) notFound();
  return <NotesChapterClient key={chapter.fileId} chapter={chapter.fileId} name={chapter.name} />;
}
