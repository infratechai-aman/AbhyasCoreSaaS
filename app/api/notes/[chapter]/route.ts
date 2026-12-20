import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { adminDb } from "@/lib/firebase-admin";
import { effectivePlan, notesAvailable } from "@/lib/free-access";
import { NOTES_REGISTRY } from "@/lib/notes/registry";

export async function POST(request: Request, { params: { chapter } }: { params: { chapter: string } }) {
  const user = await requireAuth(request);
  if (user instanceof NextResponse) return user;
  if (!Object.prototype.hasOwnProperty.call(NOTES_REGISTRY, chapter)) {
    return NextResponse.json({ error: "Notes not published." }, { status: 404 });
  }
  if (!adminDb) return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  const ref = adminDb.collection("users").doc(user.uid);
  const allowed = await adminDb.runTransaction(async tx => {
    const account = (await tx.get(ref)).data();
    if (!account) return null;
    if (effectivePlan(account.subscription) !== "Free") return true;
    if (!notesAvailable(account.usage, chapter)) return false;
    if (!account.usage?.freeNotesChapter) tx.update(ref, { "usage.freeNotesChapter": chapter });
    return true;
  });
  if (allowed === null) return NextResponse.json({ error: "Profile unavailable" }, { status: 409 });
  if (!allowed) return NextResponse.json({ code: "NOTES_LOCKED" }, { status: 403 });
  return NextResponse.json(NOTES_REGISTRY[chapter], { headers: { "Cache-Control": "private, no-store" } });
}
