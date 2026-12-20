"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clearExamDraft, loadExamDraft, saveExamDraft } from "@/lib/exam-draft";

interface UseExamTimingAndDraftOptions {
  draftKey: string;
  activeKey: string | undefined;
  isActive: boolean;
  data: any;
  answers: Record<string, string>;
  statuses: Record<string, string>;
  currentIndex: number;
  timeLeft: number;
}

export function useExamTimingAndDraft({
  draftKey,
  activeKey,
  isActive,
  data,
  answers,
  statuses,
  currentIndex,
  timeLeft,
}: UseExamTimingAndDraftOptions) {
  const clearedSession = useRef<string>();
  const questionTimesRef = useRef<Record<string, number>>({});
  const [currentQuestionSeconds, setCurrentQuestionSeconds] = useState(0);
  const timeLeftRef = useRef(timeLeft);
  timeLeftRef.current = timeLeft;

  // Sync displayed stopwatch whenever user jumps to another question
  useEffect(() => {
    if (!activeKey) {
      setCurrentQuestionSeconds(0);
      return;
    }
    setCurrentQuestionSeconds(questionTimesRef.current[activeKey] || 0);
  }, [activeKey]);

  // 1-second stopwatch tick for current active question
  useEffect(() => {
    if (!isActive || !activeKey) return;
    const interval = setInterval(() => {
      const next = (questionTimesRef.current[activeKey] || 0) + 1;
      questionTimesRef.current[activeKey] = next;
      setCurrentQuestionSeconds(next);
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive, activeKey]);

  const persistNow = useCallback(() => {
    if (!draftKey || !isActive || !data?.questions?.length || !data?.examSessionId) return;
    if (clearedSession.current === data.examSessionId) return;
    saveExamDraft(draftKey, {
      data,
      answers,
      statuses,
      questionTimes: { ...questionTimesRef.current },
      currentIndex,
      timeLeft: timeLeftRef.current,
    });
  }, [draftKey, isActive, data, answers, statuses, currentIndex]);

  // Auto-save whenever answers, statuses, or question index changes
  useEffect(() => {
    persistNow();
  }, [persistNow]);

  // Periodic background checkpoint every 10s so timer progress survives accidental reload
  useEffect(() => {
    if (!isActive) return;
    const t = setInterval(() => {
      persistNow();
    }, 10_000);
    return () => clearInterval(t);
  }, [isActive, persistNow]);

  const hydrateQuestionTimes = useCallback((saved?: Record<string, number>) => {
    if (saved && typeof saved === "object") {
      questionTimesRef.current = { ...saved };
      if (activeKey) {
        setCurrentQuestionSeconds(saved[activeKey] || 0);
      }
    }
  }, [activeKey]);

  const getQuestionTimes = useCallback(
    () => ({ ...questionTimesRef.current }),
    []
  );

  const clearDraft = useCallback(() => {
    // A final render while navigating to results must not recreate the draft.
    clearedSession.current = data?.examSessionId;
    clearExamDraft(draftKey);
  }, [draftKey, data?.examSessionId]);

  return {
    currentQuestionSeconds,
    getQuestionTimes,
    hydrateQuestionTimes,
    loadDraft: () => loadExamDraft(draftKey),
    clearDraft,
  };
}
