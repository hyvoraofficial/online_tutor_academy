'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  liveExamService,
  LiveExam,
  ExamResultSummary,
} from '@/services/live-exam.service';
import {
  HelpCircle,
  Play,
  Clock,
  CheckCircle2,
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  ChevronRight,
  Eye,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/providers/ToastProvider';

export function StudentLiveExamList() {
  const router = useRouter();
  const { toast } = useToast();

  const [activeSubTab, setActiveSubTab] = useState<'LIVE' | 'UPCOMING' | 'COMPLETED'>('LIVE');
  const [liveExams, setLiveExams] = useState<LiveExam[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<LiveExam[]>([]);
  const [completedExams, setCompletedExams] = useState<LiveExam[]>([]);
  const [loading, setLoading] = useState(false);

  // Result View Modal
  const [selectedResult, setSelectedResult] = useState<ExamResultSummary | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);

  const fetchStudentExams = useCallback(async () => {
    try {
      setLoading(true);
      const [live, upcoming, completed] = await Promise.all([
        liveExamService.getStudentLive(),
        liveExamService.getStudentUpcoming(),
        liveExamService.getStudentCompleted(),
      ]);
      setLiveExams(live || []);
      setUpcomingExams(upcoming || []);
      setCompletedExams(completed || []);
    } catch (err: any) {
      toast(err.message || 'Failed to load exams.', undefined, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchStudentExams();
  }, [fetchStudentExams]);

  // Handle Start / Resume Exam
  const handleStartExam = async (exam: LiveExam) => {
    try {
      const attempt = await liveExamService.startExam(exam.id);
      toast('Initiating CBT Exam session...', undefined, 'info');
      router.push(`/student/live-exams/${exam.id}/attempt/${attempt.attemptId}`);
    } catch (err: any) {
      toast(err.message || 'Failed to start exam.', undefined, 'error');
    }
  };

  // Handle View Result
  const handleViewResult = async (exam: LiveExam) => {
    const lastAttempt = exam.attempts?.[0];
    if (!lastAttempt) return;

    try {
      const res = await liveExamService.getResult(exam.id, lastAttempt.id);
      setSelectedResult(res);
      setShowResultModal(true);
    } catch (err: any) {
      toast(err.message || 'Unable to load result.', undefined, 'error');
    }
  };

  const displayedExams =
    activeSubTab === 'LIVE'
      ? liveExams
      : activeSubTab === 'UPCOMING'
        ? upcomingExams
        : completedExams;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-800 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-sm">
              Online CBT Platform
            </span>
          </div>
          <h2 className="text-xl md:text-2xl font-bold">Online Live CBT Examinations</h2>
          <p className="text-xs md:text-sm text-indigo-100 max-w-xl">
            Take timed online computer-based tests, review your instant scores, and analyze
            performance breakdowns.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
          <div className="text-center">
            <p className="text-2xl font-extrabold">{liveExams.length}</p>
            <p className="text-[10px] uppercase font-semibold text-indigo-200">Active Now</p>
          </div>
          <div className="h-8 w-px bg-white/20" />
          <div className="text-center">
            <p className="text-2xl font-extrabold">{upcomingExams.length}</p>
            <p className="text-[10px] uppercase font-semibold text-indigo-200">Upcoming</p>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setActiveSubTab('LIVE')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl transition-all ${
            activeSubTab === 'LIVE'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 hover:text-slate-900'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              activeSubTab === 'LIVE' ? 'bg-white animate-ping' : 'bg-emerald-500 animate-ping'
            }`}
          />
          Live Now ({liveExams.length})
        </button>

        <button
          onClick={() => setActiveSubTab('UPCOMING')}
          className={`px-4 py-2 text-sm font-bold rounded-xl transition-all ${
            activeSubTab === 'UPCOMING'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 hover:text-slate-900'
          }`}
        >
          Upcoming ({upcomingExams.length})
        </button>

        <button
          onClick={() => setActiveSubTab('COMPLETED')}
          className={`px-4 py-2 text-sm font-bold rounded-xl transition-all ${
            activeSubTab === 'COMPLETED'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-md'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 hover:text-slate-900'
          }`}
        >
          Completed & Results ({completedExams.length})
        </button>
      </div>

      {/* List */}
      {loading ? (
        <div className="p-12 text-center text-slate-500">Loading your examination feed...</div>
      ) : displayedExams.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <p className="text-slate-700 dark:text-slate-300 font-medium">
            No exams in this category
          </p>
          <p className="text-xs text-slate-400">
            {activeSubTab === 'LIVE'
              ? 'There are no active exams running at this moment.'
              : activeSubTab === 'UPCOMING'
                ? 'No upcoming exams scheduled for your enrolled batch.'
                : 'You have not completed any live exams yet.'}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedExams.map((exam) => {
            const hasActiveAttempt = !!exam.activeAttemptId;

            return (
              <Card
                key={exam.id}
                className="p-5 flex flex-col justify-between bg-white dark:bg-slate-900 shadow-sm hover:shadow-md transition-all border border-slate-200 dark:border-slate-800 rounded-2xl"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge
                      variant={
                        exam.dynamicStatus === 'LIVE'
                          ? 'success'
                          : exam.dynamicStatus === 'COMPLETED'
                            ? 'neutral'
                            : 'primary'
                      }
                      className="font-bold tracking-wide uppercase text-[11px]"
                    >
                      {exam.dynamicStatus}
                    </Badge>

                    <span className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5 font-bold font-mono">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {exam.durationMinutes} mins
                    </span>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-base text-slate-950 dark:text-slate-50 leading-snug">
                      {exam.title}
                    </h3>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">
                      {exam.course?.name} • {exam.subject?.name}
                    </p>
                  </div>

                  <div className="text-xs text-slate-700 dark:text-slate-200 space-y-1.5 bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/60">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-slate-600 dark:text-slate-400">Total Marks:</span>
                      <span className="font-bold text-slate-950 dark:text-slate-50">
                        {exam.totalMarks} (Pass: {exam.passingMarks})
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-slate-600 dark:text-slate-400">Questions:</span>
                      <span className="font-bold text-slate-950 dark:text-slate-50">
                        {exam.questionCount || 0} Questions
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-slate-600 dark:text-slate-400">Start Window:</span>
                      <span className="font-bold text-slate-950 dark:text-slate-50">
                        {new Date(exam.startAt).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  {activeSubTab === 'LIVE' && (
                    <Button
                      variant="primary"
                      className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold text-white shadow-sm"
                      onClick={() => handleStartExam(exam)}
                    >
                      <Play className="w-4 h-4 mr-1.5" />
                      {hasActiveAttempt ? 'Resume CBT Attempt' : 'Start Exam'}
                    </Button>
                  )}

                  {activeSubTab === 'UPCOMING' && (
                    <div className="text-xs text-indigo-800 dark:text-indigo-200 font-bold flex items-center gap-2 w-full justify-center py-2.5 px-3 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 rounded-xl">
                      <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      Opens {new Date(exam.startAt).toLocaleDateString([], { dateStyle: 'medium' })}{' '}
                      at {new Date(exam.startAt).toLocaleTimeString([], { timeStyle: 'short' })}
                    </div>
                  )}

                  {activeSubTab === 'COMPLETED' && (
                    <Button
                      variant="secondary"
                      className="w-full font-bold"
                      onClick={() => handleViewResult(exam)}
                    >
                      <Eye className="w-4 h-4 mr-1.5" />
                      View Exam Results
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: EXAM RESULT SUMMARY */}
      {/* ============================================================ */}
      {showResultModal && selectedResult && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-xl w-full p-6 bg-white dark:bg-slate-900 space-y-5 shadow-2xl border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 rounded-full flex items-center justify-center mx-auto ring-4 ring-emerald-50">
                <Award className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {selectedResult.examTitle}
              </h2>
              <p className="text-xs text-slate-500">
                Submitted on {new Date(selectedResult.submittedAt).toLocaleString()}
              </p>
            </div>

            {selectedResult.score !== null && selectedResult.score !== undefined ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl text-center">
                <div>
                  <p className="text-[10px] uppercase text-slate-500 font-bold">Your Score</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {selectedResult.score} / {selectedResult.totalMarks}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-500 font-bold">Result</p>
                  <Badge variant={selectedResult.isPassed ? 'success' : 'error'}>
                    {selectedResult.isPassed ? 'PASSED' : 'FAILED'}
                  </Badge>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-500 font-bold">Correct</p>
                  <p className="text-lg font-bold text-emerald-600">
                    {selectedResult.correctCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-500 font-bold">Incorrect</p>
                  <p className="text-lg font-bold text-rose-600">
                    {selectedResult.incorrectCount}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs rounded-lg">
                Score breakdown will be published after the exam closes.
              </div>
            )}

            {/* Questions breakdown if permitted */}
            {selectedResult.canViewCorrectAnswers && selectedResult.questions && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 max-h-60 overflow-y-auto pr-1">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">
                  Question Review & Explanations
                </h4>
                {selectedResult.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg text-xs space-y-1.5"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>
                        Q{idx + 1}. {q.questionText}
                      </span>
                      <span
                        className={
                          q.studentAnswer.isCorrect ? 'text-emerald-600' : 'text-rose-600'
                        }
                      >
                        {q.studentAnswer.isCorrect ? 'Correct' : 'Wrong'}
                      </span>
                    </div>
                    {q.explanation && (
                      <p className="text-slate-500 text-[11px] bg-white dark:bg-slate-900 p-2 rounded">
                        💡 {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setShowResultModal(false)}>
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
