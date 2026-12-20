"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/api";
import { AccessDialog } from "@/components/access-dialog";

export function useExamStart() {
  const router = useRouter();
  const [blocked, setBlocked] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  async function start(examSessionId: string | undefined, onReady: (questions: any[]) => void) {
    if (starting) return;
    setStarting(true);
    setError("");
    try {
      const res = await authenticatedFetch("/api/exam/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examSessionId }),
      });
      const result = await res.json();
      if (result.code === "FREE_TEST_USED") return setBlocked(true);
      if (!res.ok) return setError(result.error || "Couldn’t start the test.");
      onReady(result.questions.map((q: { id: string }, i: number) => ({ ...q, _safeId: q.id + "_" + i })));
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setStarting(false);
    }
  }

  const gate = blocked ? <AccessDialog kind="test" onClose={() => router.replace("/dashboard")} /> :
    starting || error ? (
      <div role="status" className="grid min-h-screen place-content-center gap-4 p-6 text-center">
        {error || "Opening your test…"}
        {error && <button className="font-semibold text-indigo-700" onClick={() => setError("")}>Back to instructions</button>}
      </div>
    ) : null;
  return { gate, start, block: () => setBlocked(true) };
}
