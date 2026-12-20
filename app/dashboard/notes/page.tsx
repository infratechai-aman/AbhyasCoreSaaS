import { NOTES_REGISTRY } from "@/lib/notes/registry";
import NotesIndex from "./notes-index";

export default function NotesIndexPage() {
  // Only send availability and reading time to the browser.
  const minutes = Object.fromEntries(Object.entries(NOTES_REGISTRY).map(([id, entry]) => [id, entry.notes.readMinutes]));
  return <NotesIndex minutes={minutes} />;
}
