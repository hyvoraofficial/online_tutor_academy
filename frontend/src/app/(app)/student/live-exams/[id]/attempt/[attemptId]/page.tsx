'use client';

import React, { useState, useEffect, useCallback, useTransition, use } from 'react';
import { useRouter } from 'next/navigation';
import {
  liveExamService,
  ActiveAttemptPayload,
  CBTQuestion,
  StudentAnswerState,
  ExamResultSummary,
} from '@/services/live-exam.service';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Send,
  RotateCcw,
  AlertTriangle,
  Menu,
  X,
  Award,
  BookOpen,
  Eye,
  Info,
  Cloud,
  CloudOff,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/providers/ToastProvider';

export default function CBTExamAttemptPage({
  params,
}: {
  params: Promise<{ id: string; attemptId: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [attemptData, setAttemptData] = useState<ActiveAttemptPayload | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StudentAnswerState>>({});
  const [visitedQuestions, setVisitedQuestions] = useState<Set<string>>(new Set());

  // Timer, Submitting, and Persistence Sync States
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [completedResult, setCompletedResult] = useState<ExamResultSummary | null>(null);
  const [syncStatus, setSyncStatus] = useState<'SAVED' | 'SAVING' | 'OFFLINE_PENDING'>('SAVED');
  const [pendingCount, setPendingCount] = useState(0);

  // In-memory buffer of pending unsaved changes
  const pendingAnswersRef = React.useRef<Map<string, {
    questionId: string;
    selectedOptionIds?: string[];
    numericalAnswer?: number;
    textAnswer?: string;
    markedForReview?: boolean;
  }>>(new Map());

  const debounceTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const isFlushingRef = React.useRef(false);

  // Mobile drawer
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  // Flush pending buffered answers to backend
  const flushPendingAnswers = useCallback(async (isImmediate = false) => {
    if (pendingAnswersRef.current.size === 0 || isFlushingRef.current) {
      return;
    }

    try {
      isFlushingRef.current = true;
      setSyncStatus('SAVING');

      const itemsToSync = Array.from(pendingAnswersRef.current.values());
      const res = await liveExamService.saveAnswersBatch(
        resolvedParams.id,
        resolvedParams.attemptId,
        { answers: itemsToSync },
      );

      if (res && res.success) {
        itemsToSync.forEach((item) => {
          pendingAnswersRef.current.delete(item.questionId);
        });
        setPendingCount(pendingAnswersRef.current.size);
        setSyncStatus(pendingAnswersRef.current.size > 0 ? 'SAVING' : 'SAVED');
      }
    } catch (err: any) {
      setSyncStatus('OFFLINE_PENDING');
      setPendingCount(pendingAnswersRef.current.size);
      if (isImmediate) {
        // If final submission or explicit flush, rethrow
        throw err;
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, [resolvedParams.id, resolvedParams.attemptId]);

  // Queue answer change into buffer and trigger debounced sync
  const queueAnswerSync = useCallback((answerPayload: {
    questionId: string;
    selectedOptionIds?: string[];
    numericalAnswer?: number;
    textAnswer?: string;
    markedForReview?: boolean;
  }) => {
    pendingAnswersRef.current.set(answerPayload.questionId, answerPayload);
    setPendingCount(pendingAnswersRef.current.size);
    setSyncStatus('SAVING');

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      flushPendingAnswers();
    }, 1200);
  }, [flushPendingAnswers]);

  // Load Attempt Data
  const loadAttempt = useCallback(async () => {
    try {
      setLoading(true);
      const data = await liveExamService.getAttemptState(
        resolvedParams.id,
        resolvedParams.attemptId,
      );

      if (data.isExpired || data.status === 'SUBMITTED' || data.status === 'AUTO_SUBMITTED') {
        toast(data.message || 'This exam attempt has been submitted.', undefined, 'info');
        try {
          const res = await liveExamService.getResult(resolvedParams.id, resolvedParams.attemptId);
          setCompletedResult(res);
        } catch {
          // If results hidden
        }
        setAttemptData(data);
        setLoading(false);
        return;
      }

      setAttemptData(data);
      setAnswers(data.answers || {});

      // Calculate initial timer using server clock offset to prevent client clock skew
      const serverNow = data.serverTime ? new Date(data.serverTime).getTime() : Date.now();
      const expiry = new Date(data.expiresAt).getTime();
      const diffSecs = Math.max(0, Math.floor((expiry - serverNow) / 1000));
      setTimeLeftSeconds(diffSecs);

      // Mark current first question visited
      if (data.questions && data.questions.length > 0) {
        setVisitedQuestions(new Set([data.questions[0].id]));
      }
    } catch (err: any) {
      toast(err.message || 'Failed to initialize exam session.', undefined, 'error');
    } finally {
      setLoading(false);
    }
  }, [resolvedParams.id, resolvedParams.attemptId, toast]);

  useEffect(() => {
    loadAttempt();
  }, [loadAttempt]);

  // Tab switch & unmount listeners
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && attemptData && attemptData.status === 'IN_PROGRESS') {
        flushPendingAnswers();
        liveExamService.logTabSwitch(resolvedParams.id, resolvedParams.attemptId);
      }
    };

    const handleBeforeUnload = () => {
      flushPendingAnswers();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [attemptData, resolvedParams.id, resolvedParams.attemptId, flushPendingAnswers]);

  // Server Authoritative Countdown Timer Effect
  useEffect(() => {
    if (timeLeftSeconds === null || !attemptData || attemptData.status !== 'IN_PROGRESS') {
      return;
    }

    if (timeLeftSeconds <= 0) {
      // Auto-submit
      handleFinalSubmit(true);
      return;
    }

    const timer = setInterval(() => {
      setTimeLeftSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          handleFinalSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeftSeconds, attemptData]);

  // Current Question
  const currentQuestion: CBTQuestion | undefined = attemptData?.questions?.[currentIndex];
  const currentAnswer: StudentAnswerState = currentQuestion ? answers[currentQuestion.id] || {} : {};

  // Track question visit
  const handleSelectQuestion = (index: number) => {
    if (!attemptData?.questions) return;
    const q = attemptData.questions[index];
    if (q) {
      setVisitedQuestions((prev) => new Set([...prev, q.id]));
    }
    setCurrentIndex(index);
    setMobilePaletteOpen(false);
  };

  // Immediate Local Update + Debounced Persistence: Option Selection
  const handleSaveOptionSelection = (optionId: string) => {
    if (!currentQuestion) return;

    let newSelected: string[] = [];
    if (currentQuestion.questionType === 'MULTIPLE_CHOICE') {
      const existing = currentAnswer.selectedOptionIds || [];
      if (existing.includes(optionId)) {
        newSelected = existing.filter((id) => id !== optionId);
      } else {
        newSelected = [...existing, optionId];
      }
    } else {
      newSelected = [optionId];
    }

    const updatedState: StudentAnswerState = {
      ...currentAnswer,
      selectedOptionIds: newSelected,
      answeredAt: new Date().toISOString(),
    };

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: updatedState,
    }));

    queueAnswerSync({
      questionId: currentQuestion.id,
      selectedOptionIds: newSelected,
      numericalAnswer: currentAnswer.numericalAnswer !== null ? currentAnswer.numericalAnswer : undefined,
      textAnswer: currentAnswer.textAnswer || undefined,
      markedForReview: currentAnswer.markedForReview ?? false,
    });
  };

  // Immediate Local Update + Debounced Persistence: Numerical Input
  const handleSaveNumerical = (value: number | null) => {
    if (!currentQuestion) return;

    const updatedState: StudentAnswerState = {
      ...currentAnswer,
      numericalAnswer: value,
      answeredAt: new Date().toISOString(),
    };

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: updatedState,
    }));

    queueAnswerSync({
      questionId: currentQuestion.id,
      selectedOptionIds: currentAnswer.selectedOptionIds || [],
      numericalAnswer: value !== null ? value : undefined,
      textAnswer: currentAnswer.textAnswer || undefined,
      markedForReview: currentAnswer.markedForReview ?? false,
    });
  };

  // Immediate Local Update + Debounced Persistence: Text Input
  const handleSaveText = (text: string) => {
    if (!currentQuestion) return;

    const updatedState: StudentAnswerState = {
      ...currentAnswer,
      textAnswer: text,
      answeredAt: new Date().toISOString(),
    };

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: updatedState,
    }));

    queueAnswerSync({
      questionId: currentQuestion.id,
      selectedOptionIds: currentAnswer.selectedOptionIds || [],
      numericalAnswer: currentAnswer.numericalAnswer !== null ? currentAnswer.numericalAnswer : undefined,
      textAnswer: text,
      markedForReview: currentAnswer.markedForReview ?? false,
    });
  };

  // Immediate Local Update + Debounced Persistence: Mark For Review
  const handleToggleMarkForReview = () => {
    if (!currentQuestion) return;
    const newStatus = !currentAnswer.markedForReview;

    const updatedState: StudentAnswerState = {
      ...currentAnswer,
      markedForReview: newStatus,
    };

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: updatedState,
    }));

    queueAnswerSync({
      questionId: currentQuestion.id,
      selectedOptionIds: currentAnswer.selectedOptionIds || [],
      numericalAnswer: currentAnswer.numericalAnswer !== null ? currentAnswer.numericalAnswer : undefined,
      textAnswer: currentAnswer.textAnswer || undefined,
      markedForReview: newStatus,
    });
  };

  // Immediate Local Update + Debounced Persistence: Clear Response
  const handleClearResponse = () => {
    if (!currentQuestion) return;

    const updatedState: StudentAnswerState = {
      ...currentAnswer,
      selectedOptionIds: [],
      numericalAnswer: null,
      textAnswer: '',
    };

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: updatedState,
    }));

    queueAnswerSync({
      questionId: currentQuestion.id,
      selectedOptionIds: [],
      numericalAnswer: undefined,
      textAnswer: '',
      markedForReview: currentAnswer.markedForReview ?? false,
    });
  };

  // Next / Previous Navigation
  const handleNext = () => {
    if (!attemptData?.questions) return;
    if (currentIndex < attemptData.questions.length - 1) {
      handleSelectQuestion(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      handleSelectQuestion(currentIndex - 1);
    }
  };

  // Submit Exam (Flushes all pending answers first, then transactionally submits)
  const handleFinalSubmit = async (isAuto = false) => {
    try {
      setIsSubmitting(true);
      // Flush buffered answers first
      if (isAuto) {
        try {
          await flushPendingAnswers(true);
        } catch {
          // On auto-submit due to timer expiration, proceed to submit with persisted answers
        }
      } else {
        // Manual submit: verify all pending answers are successfully persisted first
        try {
          await flushPendingAnswers(true);
        } catch {
          setIsSubmitting(false);
          toast(
            'Unable to sync latest answers due to a network interruption. Please check your connection and try submitting again.',
            undefined,
            'error',
          );
          return;
        }
      }

      const res = await liveExamService.submitExam(resolvedParams.id, resolvedParams.attemptId);
      setCompletedResult(res);
      setShowSubmitModal(false);
      toast(
        isAuto
          ? 'Exam time elapsed. Your answers have been auto-submitted.'
          : 'Exam submitted successfully!',
        undefined,
        'success',
      );
    } catch (err: any) {
      toast(err.message || 'Failed to submit exam.', undefined, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helpers for formatting time
  const formatTimer = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Get question palette state
  const getQuestionState = (q: CBTQuestion) => {
    const ans = answers[q.id];
    const isVisited = visitedQuestions.has(q.id);
    const hasAnswer =
      (ans?.selectedOptionIds && ans.selectedOptionIds.length > 0) ||
      (ans?.numericalAnswer !== null && ans?.numericalAnswer !== undefined) ||
      (ans?.textAnswer && ans.textAnswer.trim().length > 0);
    const isMarked = !!ans?.markedForReview;

    if (hasAnswer && isMarked) return 'ANSWERED_MARKED';
    if (isMarked) return 'MARKED';
    if (hasAnswer) return 'ANSWERED';
    if (isVisited) return 'NOT_ANSWERED';
    return 'NOT_VISITED';
  };

  // Palette counts
  const totalCount = attemptData?.questions?.length || 0;
  let answeredCount = 0;
  let markedCount = 0;
  let answeredMarkedCount = 0;
  let notAnsweredCount = 0;
  let notVisitedCount = 0;

  (attemptData?.questions || []).forEach((q) => {
    const state = getQuestionState(q);
    if (state === 'ANSWERED') answeredCount++;
    else if (state === 'MARKED') markedCount++;
    else if (state === 'ANSWERED_MARKED') answeredMarkedCount++;
    else if (state === 'NOT_ANSWERED') notAnsweredCount++;
    else notVisitedCount++;
  });

  // Render Completed Result Screen
  if (completedResult) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 md:p-8 flex items-center justify-center">
        <Card className="max-w-2xl w-full p-6 md:p-8 text-center space-y-6 shadow-xl border-slate-200 dark:border-slate-800">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto ring-8 ring-emerald-50 dark:ring-emerald-950/20">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100">
              Exam Submitted Successfully
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {completedResult.examTitle} • Attempt #{completedResult.attemptNumber}
            </p>
          </div>

          {completedResult.score !== null && completedResult.score !== undefined ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-100 dark:bg-slate-900 p-4 rounded-xl">
              <div>
                <p className="text-xs text-slate-500 uppercase font-medium">Score</p>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {completedResult.score} / {completedResult.totalMarks}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-medium">Result</p>
                <Badge variant={completedResult.isPassed ? 'success' : 'error'}>
                  {completedResult.isPassed ? 'PASSED' : 'FAILED'}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-medium">Correct</p>
                <p className="text-xl font-bold text-emerald-600">
                  {completedResult.correctCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-medium">Incorrect</p>
                <p className="text-xl font-bold text-rose-600">
                  {completedResult.incorrectCount}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-amber-800 dark:text-amber-200 text-sm">
              <Info className="w-4 h-4 inline mr-2" />
              Scores and answers will be published after the exam window ends.
            </div>
          )}

          {/* If review with correct answers is permitted */}
          {completedResult.canViewCorrectAnswers && completedResult.questions && (
            <div className="text-left space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800 max-h-96 overflow-y-auto pr-2">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                Detailed Question Review
              </h3>
              {completedResult.questions.map((rq, idx) => (
                <div
                  key={rq.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Q{idx + 1}. {rq.questionText}
                    </span>
                    <Badge
                      variant={
                        rq.studentAnswer.isCorrect === true
                          ? 'success'
                          : rq.studentAnswer.isCorrect === false
                            ? 'error'
                            : 'neutral'
                      }
                    >
                      {rq.studentAnswer.isCorrect === true
                        ? `+${rq.studentAnswer.marksAwarded} Marks`
                        : rq.studentAnswer.isCorrect === false
                          ? `${rq.studentAnswer.marksAwarded} Marks`
                          : 'Unattempted'}
                    </Badge>
                  </div>
                  {rq.explanation && (
                    <p className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/50 p-2 rounded">
                      💡 <strong>Explanation:</strong> {rq.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-center gap-3 pt-4">
            <Button
              variant="primary"
              onClick={() => router.push('/student/live-exams')}
              className="w-full sm:w-auto"
            >
              Back to My Exams
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Loading CBT Examination Environment...
        </p>
      </div>
    );
  }

  if (!attemptData || !currentQuestion) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center text-center">
        <AlertTriangle className="w-12 h-12 text-amber-500 mb-3" />
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200">
          Unable to Load Exam Attempt
        </h2>
        <p className="text-sm text-slate-500 mt-1 max-w-md">
          The requested exam session is either unavailable or has expired.
        </p>
        <Button
          variant="secondary"
          onClick={() => router.push('/student/live-exams')}
          className="mt-4"
        >
          Return to Portal
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col select-none">
      {/* ============================================================ */}
      {/* CBT HEADER BAR */}
      {/* ============================================================ */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobilePaletteOpen(!mobilePaletteOpen)}
            className="md:hidden p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-bold text-slate-900 dark:text-slate-100 text-base md:text-lg leading-tight truncate max-w-[200px] sm:max-w-md">
              {attemptData.title}
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block">
              Section: {currentQuestion.section} • Question {currentIndex + 1} of {totalCount}
            </p>
          </div>
        </div>

        {/* AUTHORITATIVE SERVER COUNTDOWN TIMER & SYNC STATUS */}
        <div className="flex items-center gap-3 md:gap-4">
          {syncStatus === 'SAVED' && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
              <Cloud className="w-3.5 h-3.5" /> All saved
            </span>
          )}
          {syncStatus === 'SAVING' && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-full border border-indigo-200 dark:border-indigo-800 animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
            </span>
          )}
          {syncStatus === 'OFFLINE_PENDING' && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800">
              <CloudOff className="w-3.5 h-3.5" /> Offline ({pendingCount} pending)
            </span>
          )}

          <div
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg border font-mono font-bold text-base md:text-lg ${
              timeLeftSeconds !== null && timeLeftSeconds < 300
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-300 dark:border-rose-800 animate-pulse'
                : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{timeLeftSeconds !== null ? formatTimer(timeLeftSeconds) : '--:--'}</span>
          </div>

          <Button
            variant="danger"
            size="sm"
            onClick={() => setShowSubmitModal(true)}
            className="font-semibold shadow-sm"
          >
            <Send className="w-3.5 h-3.5 mr-1.5" />
            Submit
          </Button>
        </div>
      </header>

      {/* ============================================================ */}
      {/* MAIN CBT 3-PANE WORKSPACE */}
      {/* ============================================================ */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-3 md:p-6 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6">
        {/* ========================================== */}
        {/* LEFT / MOBILE PALETTE (COL 1-3) */}
        {/* ========================================== */}
        <div
          className={`fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm md:static md:bg-transparent md:z-auto md:block md:col-span-3 ${
            mobilePaletteOpen ? 'block' : 'hidden'
          }`}
          onClick={() => setMobilePaletteOpen(false)}
        >
          <div
            className="w-72 md:w-full h-full md:h-auto bg-white dark:bg-slate-900 md:rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col shadow-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                Question Palette
              </h3>
              <button
                onClick={() => setMobilePaletteOpen(false)}
                className="md:hidden text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* PALETTE LEGEND */}
            <div className="grid grid-cols-2 gap-2 text-xs py-3 border-b border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-emerald-600" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-amber-500" />
                <span>Not Answered ({notAnsweredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-purple-600" />
                <span>Marked ({markedCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-purple-600 ring-2 ring-emerald-500" />
                <span>Ans & Marked ({answeredMarkedCount})</span>
              </div>
              <div className="flex items-center gap-1.5 col-span-2">
                <span className="w-3.5 h-3.5 rounded bg-slate-200 dark:bg-slate-700" />
                <span>Not Visited ({notVisitedCount})</span>
              </div>
            </div>

            {/* PALETTE NUMERICAL BUTTONS */}
            <div className="grid grid-cols-5 gap-2 py-3 overflow-y-auto max-h-80 md:max-h-[calc(100vh-320px)]">
              {attemptData.questions.map((q, idx) => {
                const state = getQuestionState(q);
                const isSelected = currentIndex === idx;

                let bgClasses =
                  'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

                if (state === 'ANSWERED') {
                  bgClasses = 'bg-emerald-600 text-white border-emerald-700';
                } else if (state === 'NOT_ANSWERED') {
                  bgClasses = 'bg-amber-500 text-white border-amber-600';
                } else if (state === 'MARKED') {
                  bgClasses = 'bg-purple-600 text-white border-purple-700';
                } else if (state === 'ANSWERED_MARKED') {
                  bgClasses = 'bg-purple-600 text-white border-purple-700 ring-2 ring-emerald-400';
                }

                return (
                  <button
                    key={q.id}
                    onClick={() => handleSelectQuestion(idx)}
                    className={`h-9 w-full rounded-lg font-bold text-xs flex items-center justify-center transition-all border ${bgClasses} ${
                      isSelected
                        ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-900 scale-105 shadow'
                        : 'hover:opacity-90'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ========================================== */}
        {/* CENTER: QUESTION STATEMENT & INPUTS (COL 4-9) */}
        {/* ========================================== */}
        <div className="md:col-span-9 flex flex-col gap-4">
          <Card className="p-5 md:p-6 bg-white dark:bg-slate-900 shadow-sm border-slate-200 dark:border-slate-800 flex-1 flex flex-col justify-between">
            {/* Question Header */}
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                <span className="font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
                  Question {currentIndex + 1} of {totalCount}
                </span>
                <div className="flex items-center gap-2">
                  <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 px-2 py-0.5 rounded font-medium">
                    +{currentQuestion.marks} Mark
                  </span>
                  {currentQuestion.negativeMarks > 0 && (
                    <span className="bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 px-2 py-0.5 rounded font-medium">
                      -{currentQuestion.negativeMarks} Neg
                    </span>
                  )}
                </div>
              </div>

              {/* Question Text */}
              <div className="py-4">
                <h2 className="text-base md:text-lg font-medium text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                  {currentQuestion.questionText}
                </h2>
              </div>

              {/* Question Input Area */}
              <div className="space-y-3 pt-2">
                {/* Single Choice / Multiple Choice / True-False */}
                {(currentQuestion.questionType === 'SINGLE_CHOICE' ||
                  currentQuestion.questionType === 'MULTIPLE_CHOICE' ||
                  currentQuestion.questionType === 'TRUE_FALSE') && (
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt, optIdx) => {
                      const isChecked = (currentAnswer.selectedOptionIds || []).includes(opt.id);
                      const optLabel = String.fromCharCode(65 + optIdx); // A, B, C, D

                      return (
                        <label
                          key={opt.id}
                          onClick={() => handleSaveOptionSelection(opt.id)}
                          className={`flex items-center gap-3.5 p-3.5 rounded-xl border cursor-pointer transition-all ${
                            isChecked
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/30 border-indigo-500 text-indigo-950 dark:text-indigo-100 ring-1 ring-indigo-500'
                              : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs transition-colors ${
                              isChecked
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {optLabel}
                          </div>
                          <span className="text-sm font-medium flex-1">{opt.text}</span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {/* Numerical Answer */}
                {currentQuestion.questionType === 'NUMERICAL' && (
                  <div className="pt-2 max-w-xs space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Enter Numeric Value:
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={
                        currentAnswer.numericalAnswer !== null &&
                        currentAnswer.numericalAnswer !== undefined
                          ? currentAnswer.numericalAnswer
                          : ''
                      }
                      onChange={(e) =>
                        handleSaveNumerical(e.target.value === '' ? null : Number(e.target.value))
                      }
                      placeholder="e.g. 42.5"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 outline-none font-mono text-base"
                    />
                  </div>
                )}

                {/* Short Answer */}
                {currentQuestion.questionType === 'SHORT_ANSWER' && (
                  <div className="pt-2 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Type your answer:
                    </label>
                    <textarea
                      rows={4}
                      value={currentAnswer.textAnswer || ''}
                      onChange={(e) => handleSaveText(e.target.value)}
                      placeholder="Write your explanation or answer here..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* ========================================== */}
            {/* BOTTOM CBT ACTION BAR */}
            {/* ========================================== */}
            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleToggleMarkForReview}
                  className={
                    currentAnswer.markedForReview
                      ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                      : ''
                  }
                >
                  <Bookmark className="w-4 h-4 mr-1.5" />
                  {currentAnswer.markedForReview ? 'Unmark Review' : 'Mark for Review'}
                </Button>

                <Button variant="ghost" size="sm" onClick={handleClearResponse}>
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  Clear Response
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handlePrev}
                  disabled={currentIndex === 0}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Previous
                </Button>

                {currentIndex < totalCount - 1 ? (
                  <Button variant="primary" size="sm" onClick={handleNext}>
                    Save & Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setShowSubmitModal(true)}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    Review & Submit
                    <Send className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* ============================================================ */}
      {/* SUBMISSION CONFIRMATION MODAL */}
      {/* ============================================================ */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-6 bg-white dark:bg-slate-900 space-y-5 shadow-2xl border-slate-200 dark:border-slate-800">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 bg-amber-100 dark:bg-amber-950/50 text-amber-600 rounded-full flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Submit Exam Attempt?
              </h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to finish and submit your exam? Once submitted, your answers
                will be graded and cannot be changed.
              </p>
            </div>

            {/* Attempt Summary */}
            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg font-medium">
              <div className="flex justify-between">
                <span className="text-slate-500">Total Questions:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{totalCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Answered:</span>
                <span className="font-bold text-emerald-600">{answeredCount + answeredMarkedCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Marked for Review:</span>
                <span className="font-bold text-purple-600">{markedCount + answeredMarkedCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Unanswered:</span>
                <span className="font-bold text-rose-600">{notAnsweredCount + notVisitedCount}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                variant="secondary"
                className="w-1/2"
                onClick={() => setShowSubmitModal(false)}
                disabled={isSubmitting}
              >
                Continue Exam
              </Button>
              <Button
                variant="primary"
                className="w-1/2 bg-emerald-600 hover:bg-emerald-700"
                onClick={() => handleFinalSubmit(false)}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Grading...' : 'Yes, Submit'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
