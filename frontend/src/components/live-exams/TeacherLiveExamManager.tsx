'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  liveExamService,
  LiveExam,
  QuestionBankItem,
  LiveExamAnalytics,
  SubmissionItem,
  QuestionType,
  QuestionDifficulty,
} from '@/services/live-exam.service';
import { courseService, Course } from '@/services/course.service';
import { subjectService, Subject } from '@/services/subject.service';
import { batchService, Batch } from '@/services/batch.service';
import {
  HelpCircle,
  Plus,
  Play,
  Clock,
  BookOpen,
  BarChart3,
  Trash2,
  Edit,
  Award,
  ListOrdered,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/providers/ToastProvider';

export function TeacherLiveExamManager() {
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'EXAMS' | 'QUESTION_BANK'>('EXAMS');
  const [exams, setExams] = useState<LiveExam[]>([]);
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(false);

  // Modals
  const [showCreateExamModal, setShowCreateExamModal] = useState(false);
  const [showEditExamModal, setShowEditExamModal] = useState(false);
  const [showCreateQuestionModal, setShowCreateQuestionModal] = useState(false);
  const [showManageQuestionsModal, setShowManageQuestionsModal] = useState(false);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);

  // Selection
  const [selectedExam, setSelectedExam] = useState<LiveExam | null>(null);
  const [examAnalytics, setExamAnalytics] = useState<LiveExamAnalytics | null>(null);
  const [examSubmissions, setExamSubmissions] = useState<SubmissionItem[]>([]);

  // Forms
  const [examForm, setExamForm] = useState({
    title: '',
    description: '',
    courseId: '',
    subjectId: '',
    batchIds: [] as string[],
    durationMinutes: 60,
    passingMarks: 40,
    negativeMarkingEnabled: false,
    defaultNegativeMarks: 0.25,
    startAt: '',
    endAt: '',
    shuffleQuestions: true,
    shuffleOptions: true,
    allowQuestionReview: true,
    maxAttempts: 1,
    showResultAfterSubmit: true,
    showCorrectAnswersAfterExam: true,
  });

  const resetExamForm = () => {
    setExamForm({
      title: '',
      description: '',
      courseId: '',
      subjectId: '',
      batchIds: [],
      durationMinutes: 60,
      passingMarks: 40,
      negativeMarkingEnabled: false,
      defaultNegativeMarks: 0.25,
      startAt: '',
      endAt: '',
      shuffleQuestions: true,
      shuffleOptions: true,
      allowQuestionReview: true,
      maxAttempts: 1,
      showResultAfterSubmit: true,
      showCorrectAnswersAfterExam: true,
    });
  };

  const formatDatetimeLocal = (isoString?: string | null) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => n.toString().padStart(2, '0');
    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const hours = pad(d.getHours());
    const minutes = pad(d.getMinutes());
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const handleOpenCreateExam = () => {
    resetExamForm();
    setShowCreateExamModal(true);
  };

  const handleOpenEditExam = async (exam: LiveExam) => {
    try {
      const full = await liveExamService.findOne(exam.id);
      setSelectedExam(full);
      setExamForm({
        title: full.title,
        description: full.description || '',
        courseId: full.courseId,
        subjectId: full.subjectId,
        batchIds: full.batches?.map((b) => b.batchId) || [],
        durationMinutes: full.durationMinutes,
        passingMarks: Number(full.passingMarks) || 40,
        negativeMarkingEnabled: full.negativeMarkingEnabled || false,
        defaultNegativeMarks: Number(full.defaultNegativeMarks) || 0.25,
        startAt: formatDatetimeLocal(full.startAt),
        endAt: formatDatetimeLocal(full.endAt),
        shuffleQuestions: full.shuffleQuestions ?? true,
        shuffleOptions: full.shuffleOptions ?? true,
        allowQuestionReview: full.allowQuestionReview ?? true,
        maxAttempts: full.maxAttempts ?? 1,
        showResultAfterSubmit: full.showResultAfterSubmit ?? true,
        showCorrectAnswersAfterExam: full.showCorrectAnswersAfterExam ?? true,
      });
      setShowEditExamModal(true);
    } catch (err: any) {
      toast(err.message || 'Failed to load exam details for editing.', undefined, 'error');
    }
  };

  const handleUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam) return;
    try {
      if (!examForm.courseId || !examForm.subjectId || examForm.batchIds.length === 0) {
        toast('Please select Course, Subject, and at least one Batch.', undefined, 'error');
        return;
      }
      const payload = {
        ...examForm,
        startAt: examForm.startAt ? new Date(examForm.startAt).toISOString() : '',
        endAt: examForm.endAt ? new Date(examForm.endAt).toISOString() : '',
      };
      await liveExamService.update(selectedExam.id, payload);
      toast('Live Exam updated successfully!', undefined, 'success');
      setShowEditExamModal(false);
      setSelectedExam(null);
      loadExams();
    } catch (err: any) {
      toast(err.message || 'Failed to update live exam.', undefined, 'error');
    }
  };

  const handleDeleteExam = async (examId: string, examTitle: string) => {
    if (
      window.confirm(
        `Are you sure you want to delete the exam "${examTitle}"? This will remove the exam from the schedule.`,
      )
    ) {
      try {
        await liveExamService.remove(examId);
        toast('Live exam deleted successfully.', undefined, 'info');
        loadExams();
      } catch (err: any) {
        toast(err.message || 'Failed to delete live exam.', undefined, 'error');
      }
    }
  };

  const [questionForm, setQuestionForm] = useState({
    courseId: '',
    subjectId: '',
    questionText: '',
    questionType: 'SINGLE_CHOICE' as QuestionType,
    marks: 1,
    negativeMarks: 0,
    explanation: '',
    difficulty: 'MEDIUM' as QuestionDifficulty,
    options: [
      { id: 'opt_1', text: '' },
      { id: 'opt_2', text: '' },
      { id: 'opt_3', text: '' },
      { id: 'opt_4', text: '' },
    ],
    correctOptionId: 'opt_1',
    correctOptionsMultiple: ['opt_1'],
    numericalAnswer: 0,
    numericalTolerance: 0.01,
  });

  // Load Metadata
  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const [cRes, sRes, bRes] = await Promise.all([
          courseService.findAll(),
          subjectService.findAll(),
          batchService.findAll(),
        ]);
        setCourses(cRes.courses || []);
        setSubjects(Array.isArray(sRes) ? sRes : []);
        setBatches(bRes.batches || []);
      } catch (err) {
        console.error('Failed to load academic meta:', err);
      }
    };
    fetchMeta();
  }, []);

  // Load Exams
  const loadExams = useCallback(async () => {
    try {
      setLoading(true);
      const res = await liveExamService.findAll();
      setExams(res.items || []);
    } catch (err: any) {
      toast(err.message || 'Failed to load exams.', undefined, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  // Load Questions
  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true);
      const res = await liveExamService.findAllQuestions();
      setQuestions(res.items || []);
    } catch (err: any) {
      toast(err.message || 'Failed to load question bank.', undefined, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (activeTab === 'EXAMS') {
      loadExams();
    } else {
      loadQuestions();
    }
  }, [activeTab, loadExams, loadQuestions]);

  // Handle Create Exam
  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!examForm.courseId || !examForm.subjectId || examForm.batchIds.length === 0) {
        toast('Please select Course, Subject, and at least one Batch.', undefined, 'error');
        return;
      }
      const payload = {
        ...examForm,
        startAt: examForm.startAt ? new Date(examForm.startAt).toISOString() : '',
        endAt: examForm.endAt ? new Date(examForm.endAt).toISOString() : '',
      };
      await liveExamService.create(payload);
      toast('Live Exam created successfully!', undefined, 'success');
      setShowCreateExamModal(false);
      loadExams();
    } catch (err: any) {
      toast(err.message || 'Failed to create exam.', undefined, 'error');
    }
  };

  // Handle Create Question
  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!questionForm.courseId || !questionForm.subjectId || !questionForm.questionText.trim()) {
        toast('Please fill all mandatory question fields.', undefined, 'error');
        return;
      }

      let correctAnswerPayload: Record<string, any> = {};
      if (
        questionForm.questionType === 'SINGLE_CHOICE' ||
        questionForm.questionType === 'TRUE_FALSE'
      ) {
        correctAnswerPayload = { selectedOptionIds: [questionForm.correctOptionId] };
      } else if (questionForm.questionType === 'MULTIPLE_CHOICE') {
        correctAnswerPayload = { selectedOptionIds: questionForm.correctOptionsMultiple };
      } else if (questionForm.questionType === 'NUMERICAL') {
        correctAnswerPayload = {
          numericalValue: questionForm.numericalAnswer,
          tolerance: questionForm.numericalTolerance,
        };
      }

      await liveExamService.createQuestion({
        courseId: questionForm.courseId,
        subjectId: questionForm.subjectId,
        questionText: questionForm.questionText,
        questionType: questionForm.questionType,
        marks: Number(questionForm.marks),
        negativeMarks: Number(questionForm.negativeMarks),
        explanation: questionForm.explanation,
        difficulty: questionForm.difficulty,
        options: questionForm.options.filter((o) => o.text.trim().length > 0),
        correctAnswer: correctAnswerPayload,
      });

      toast('Question saved to Question Bank!', undefined, 'success');
      setShowCreateQuestionModal(false);
      loadQuestions();
    } catch (err: any) {
      toast(err.message || 'Failed to add question.', undefined, 'error');
    }
  };

  const handlePublish = async (examId: string) => {
    try {
      await liveExamService.publish(examId);
      toast('Exam published and batches notified!', undefined, 'success');
      loadExams();
    } catch (err: any) {
      toast(err.message || 'Failed to publish exam.', undefined, 'error');
    }
  };

  const handleOpenAnalytics = async (exam: LiveExam) => {
    setSelectedExam(exam);
    setShowAnalyticsModal(true);
    try {
      const [analytics, submissions] = await Promise.all([
        liveExamService.getAnalytics(exam.id),
        liveExamService.getSubmissions(exam.id),
      ]);
      setExamAnalytics(analytics);
      setExamSubmissions(submissions?.data || (Array.isArray(submissions) ? submissions : []));
    } catch (err: any) {
      toast(err.message || 'Error loading analytics.', undefined, 'error');
    }
  };

  const handleAddQuestionToExam = async (questionId: string) => {
    if (!selectedExam) return;
    try {
      await liveExamService.addQuestionToExam(selectedExam.id, { questionId });
      toast('Question added to exam!', undefined, 'success');
      const updated = await liveExamService.findOne(selectedExam.id);
      setSelectedExam(updated);
      loadExams();
    } catch (err: any) {
      toast(err.message || 'Failed to add question to exam.', undefined, 'error');
    }
  };

  const handleRemoveQuestionFromExam = async (questionId: string) => {
    if (!selectedExam) return;
    try {
      await liveExamService.removeQuestionFromExam(selectedExam.id, questionId);
      toast('Question removed from exam.', undefined, 'info');
      const updated = await liveExamService.findOne(selectedExam.id);
      setSelectedExam(updated);
      loadExams();
    } catch (err: any) {
      toast(err.message || 'Failed to remove question.', undefined, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-indigo-600" />
            Teacher Live Exams & Question Bank
          </h2>
          <p className="text-xs text-slate-500">
            Create online exams, manage your question repository, and review student attempt
            analytics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'EXAMS' ? (
            <Button size="sm" onClick={() => setShowCreateExamModal(true)}>
              <Plus className="w-4 h-4 mr-1" />
              New Live Exam
            </Button>
          ) : (
            <Button size="sm" onClick={() => setShowCreateQuestionModal(true)}>
              <Plus className="w-4 h-4 mr-1" />
              New Question
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('EXAMS')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            activeTab === 'EXAMS'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          My Live Exams ({exams.length})
        </button>

        <button
          onClick={() => setActiveTab('QUESTION_BANK')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            activeTab === 'QUESTION_BANK'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Question Bank ({questions.length})
        </button>
      </div>

      {/* Content */}
      {activeTab === 'EXAMS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {exams.map((exam) => (
            <Card
              key={exam.id}
              className="p-4 flex flex-col justify-between hover:shadow-md transition-shadow border-slate-200 dark:border-slate-800"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between">
                  <Badge
                    variant={
                      exam.dynamicStatus === 'LIVE'
                        ? 'success'
                        : exam.status === 'PUBLISHED'
                          ? 'primary'
                          : 'neutral'
                    }
                  >
                    {exam.dynamicStatus || exam.status}
                  </Badge>
                  <span className="text-xs text-slate-400 font-mono">
                    {exam.durationMinutes} mins
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    {exam.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {exam.course?.name} • {exam.subject?.name}
                  </p>
                </div>

                <div className="text-xs bg-slate-50 dark:bg-slate-800/40 p-2 rounded space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Questions:</span>
                    <span className="font-semibold">{exam.questionCount || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Submissions:</span>
                    <span className="font-semibold">{exam.submissionCount || 0}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const full = await liveExamService.findOne(exam.id);
                    setSelectedExam(full);
                    setShowManageQuestionsModal(true);
                  }}
                >
                  Questions ({exam.questionCount || 0})
                </Button>

                <div className="flex items-center gap-1">
                  {exam.status === 'DRAFT' && (
                    <Button size="sm" onClick={() => handlePublish(exam.id)}>
                      Publish
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenEditExam(exam)}
                    title="Edit Live Exam"
                    className="text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800"
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteExam(exam.id, exam.title)}
                    title="Delete Live Exam"
                    className="text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="w-4 h-4 text-rose-500" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleOpenAnalytics(exam)}>
                    <BarChart3 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {activeTab === 'QUESTION_BANK' && (
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <Card key={q.id} className="p-3.5 flex items-center justify-between text-xs">
              <div className="space-y-1 flex-1 pr-4">
                <div className="flex items-center gap-2">
                  <Badge variant="neutral">
                    {q.questionType}
                  </Badge>
                  <span className="text-slate-400">+{q.marks} Mark</span>
                </div>
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {idx + 1}. {q.questionText}
                </p>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  if (confirm('Delete this question?')) {
                    await liveExamService.removeQuestion(q.id);
                    toast('Question removed.', undefined, 'info');
                    loadQuestions();
                  }
                }}
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
              </Button>
            </Card>
          ))}
        </div>
      )}

      {/* MODAL: CREATE EXAM */}
      {showCreateExamModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-xl w-full p-5 bg-white dark:bg-slate-900 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-base">Create Live Exam</h3>
            <form onSubmit={handleCreateExam} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Title *</label>
                <Input
                  required
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                  placeholder="Exam title"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Course *</label>
                  <select
                    required
                    value={examForm.courseId}
                    onChange={(e) => setExamForm({ ...examForm, courseId: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white dark:bg-slate-800"
                  >
                    <option value="">Select Course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Subject *</label>
                  <select
                    required
                    value={examForm.subjectId}
                    onChange={(e) => setExamForm({ ...examForm, subjectId: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white dark:bg-slate-800"
                  >
                    <option value="">Select Subject</option>
                    {subjects
                      .filter((s) => !examForm.courseId || s.courseId === examForm.courseId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Batches *</label>
                <div className="grid grid-cols-2 gap-1 border p-2 rounded max-h-24 overflow-y-auto">
                  {batches
                    .filter((b) => !examForm.courseId || b.courseId === examForm.courseId)
                    .map((b) => (
                      <label key={b.id} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={examForm.batchIds.includes(b.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setExamForm({ ...examForm, batchIds: [...examForm.batchIds, b.id] });
                            } else {
                              setExamForm({
                                ...examForm,
                                batchIds: examForm.batchIds.filter((id) => id !== b.id),
                              });
                            }
                          }}
                        />
                        <span>{b.name}</span>
                      </label>
                    ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Duration (Mins)</label>
                  <Input
                    type="number"
                    value={examForm.durationMinutes}
                    onChange={(e) =>
                      setExamForm({ ...examForm, durationMinutes: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Passing Marks</label>
                  <Input
                    type="number"
                    value={examForm.passingMarks}
                    onChange={(e) =>
                      setExamForm({ ...examForm, passingMarks: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Start Time *</label>
                  <Input
                    type="datetime-local"
                    required
                    value={examForm.startAt}
                    onChange={(e) => setExamForm({ ...examForm, startAt: e.target.value })}
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">End Time *</label>
                  <Input
                    type="datetime-local"
                    required
                    value={examForm.endAt}
                    onChange={(e) => setExamForm({ ...examForm, endAt: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateExamModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Save Exam
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL: EDIT EXAM */}
      {showEditExamModal && selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-xl w-full p-5 bg-white dark:bg-slate-900 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-base">Edit Live Exam: {selectedExam.title}</h3>
              <Badge variant={selectedExam.status === 'PUBLISHED' ? 'primary' : 'neutral'}>
                {selectedExam.status}
              </Badge>
            </div>
            <form onSubmit={handleUpdateExam} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Title *</label>
                <Input
                  required
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                  placeholder="Exam title"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Course *</label>
                  <select
                    required
                    value={examForm.courseId}
                    onChange={(e) => setExamForm({ ...examForm, courseId: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white dark:bg-slate-800"
                  >
                    <option value="">Select Course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Subject *</label>
                  <select
                    required
                    value={examForm.subjectId}
                    onChange={(e) => setExamForm({ ...examForm, subjectId: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white dark:bg-slate-800"
                  >
                    <option value="">Select Subject</option>
                    {subjects
                      .filter((s) => !examForm.courseId || s.courseId === examForm.courseId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Batches *</label>
                <div className="grid grid-cols-2 gap-1 border p-2 rounded max-h-24 overflow-y-auto">
                  {batches
                    .filter((b) => !examForm.courseId || b.courseId === examForm.courseId)
                    .map((b) => (
                      <label key={b.id} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={examForm.batchIds.includes(b.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setExamForm({ ...examForm, batchIds: [...examForm.batchIds, b.id] });
                            } else {
                              setExamForm({
                                ...examForm,
                                batchIds: examForm.batchIds.filter((id) => id !== b.id),
                              });
                            }
                          }}
                        />
                        <span>{b.name}</span>
                      </label>
                    ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Duration (Mins)</label>
                  <Input
                    type="number"
                    value={examForm.durationMinutes}
                    onChange={(e) =>
                      setExamForm({ ...examForm, durationMinutes: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Passing Marks</label>
                  <Input
                    type="number"
                    value={examForm.passingMarks}
                    onChange={(e) =>
                      setExamForm({ ...examForm, passingMarks: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Start Time *</label>
                  <Input
                    type="datetime-local"
                    required
                    value={examForm.startAt}
                    onChange={(e) => setExamForm({ ...examForm, startAt: e.target.value })}
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">End Time *</label>
                  <Input
                    type="datetime-local"
                    required
                    value={examForm.endAt}
                    onChange={(e) => setExamForm({ ...examForm, endAt: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowEditExamModal(false);
                    setSelectedExam(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Update Exam
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL: CREATE QUESTION */}
      {showCreateQuestionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-xl w-full p-5 bg-white dark:bg-slate-900 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-base">New Question Bank Item</h3>
            <form onSubmit={handleCreateQuestion} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Course *</label>
                  <select
                    required
                    value={questionForm.courseId}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, courseId: e.target.value })
                    }
                    className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                  >
                    <option value="">Select Course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Subject *</label>
                  <select
                    required
                    value={questionForm.subjectId}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, subjectId: e.target.value })
                    }
                    className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                  >
                    <option value="">Select Subject</option>
                    {subjects
                      .filter((s) => !questionForm.courseId || s.courseId === questionForm.courseId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Question Type</label>
                <select
                  value={questionForm.questionType}
                  onChange={(e) =>
                    setQuestionForm({
                      ...questionForm,
                      questionType: e.target.value as QuestionType,
                    })
                  }
                  className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                >
                  <option value="SINGLE_CHOICE">Single Choice</option>
                  <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="NUMERICAL">Numerical</option>
                </select>
              </div>

              <div>
                <label className="font-semibold block mb-1">Question Statement *</label>
                <textarea
                  required
                  rows={2}
                  value={questionForm.questionText}
                  onChange={(e) =>
                    setQuestionForm({ ...questionForm, questionText: e.target.value })
                  }
                  className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                />
              </div>

              {/* Options */}
              {(questionForm.questionType === 'SINGLE_CHOICE' ||
                questionForm.questionType === 'MULTIPLE_CHOICE' ||
                questionForm.questionType === 'TRUE_FALSE') && (
                <div className="space-y-1.5 border p-2 rounded">
                  <label className="font-semibold block text-[11px]">Options & Answer Key</label>
                  {questionForm.options.map((opt, idx) => (
                    <div key={opt.id} className="flex items-center gap-1.5">
                      <input
                        type={
                          questionForm.questionType === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'
                        }
                        name="correctOptTeacher"
                        checked={
                          questionForm.questionType === 'MULTIPLE_CHOICE'
                            ? questionForm.correctOptionsMultiple.includes(opt.id)
                            : questionForm.correctOptionId === opt.id
                        }
                        onChange={() =>
                          setQuestionForm({ ...questionForm, correctOptionId: opt.id })
                        }
                      />
                      <span className="font-bold w-3">{String.fromCharCode(65 + idx)}</span>
                      <input
                        type="text"
                        required={idx < 2}
                        value={opt.text}
                        onChange={(e) => {
                          const updated = [...questionForm.options];
                          updated[idx].text = e.target.value;
                          setQuestionForm({ ...questionForm, options: updated });
                        }}
                        className="flex-1 p-1 border rounded text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Marks</label>
                  <Input
                    type="number"
                    value={questionForm.marks}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, marks: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Difficulty</label>
                  <select
                    value={questionForm.difficulty}
                    onChange={(e) =>
                      setQuestionForm({
                        ...questionForm,
                        difficulty: e.target.value as QuestionDifficulty,
                      })
                    }
                    className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateQuestionModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Save Question
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL: MANAGE QUESTIONS */}
      {showManageQuestionsModal && selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-3xl w-full p-5 bg-white dark:bg-slate-900 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b">
              <h3 className="font-bold text-sm">Exam Questions: {selectedExam.title}</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowManageQuestionsModal(false)}
              >
                Close
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <h4 className="font-bold text-indigo-600">Active Questions in Exam</h4>
                <div className="max-h-60 overflow-y-auto space-y-1">
                  {selectedExam.questions?.map((eq, idx) => (
                    <div
                      key={eq.id}
                      className="p-2 border rounded flex items-center justify-between"
                    >
                      <span className="truncate">
                        Q{idx + 1}. {eq.question.questionText}
                      </span>
                      <button
                        onClick={() => handleRemoveQuestionFromExam(eq.questionId)}
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-500">Add from Question Bank</h4>
                <div className="max-h-60 overflow-y-auto space-y-1">
                  {questions
                    .filter(
                      (q) =>
                        q.courseId === selectedExam.courseId &&
                        q.subjectId === selectedExam.subjectId &&
                        !selectedExam.questions?.some((eq) => eq.questionId === q.id),
                    )
                    .map((q) => (
                      <div
                        key={q.id}
                        className="p-2 border rounded flex items-center justify-between"
                      >
                        <span className="truncate">{q.questionText}</span>
                        <Button
                          size="sm"
                          onClick={() => handleAddQuestionToExam(q.id)}
                        >
                          Add
                        </Button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* MODAL: ANALYTICS & SUBMISSIONS */}
      {showAnalyticsModal && selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-3xl w-full p-5 bg-white dark:bg-slate-900 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between pb-2 border-b">
              <h3 className="font-bold text-sm">Exam Results: {selectedExam.title}</h3>
              <Button variant="ghost" size="sm" onClick={() => setShowAnalyticsModal(false)}>
                Close
              </Button>
            </div>

            {examAnalytics && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded">
                  <span className="text-slate-400 block">Submissions</span>
                  <span className="font-bold text-sm">
                    {examAnalytics.submitted + examAnalytics.autoSubmitted}
                  </span>
                </div>
                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded">
                  <span className="text-slate-400 block">Average Score</span>
                  <span className="font-bold text-sm">{examAnalytics.averageScore}</span>
                </div>
                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded">
                  <span className="text-slate-400 block">Tab Switches</span>
                  <span className="font-bold text-sm">{examAnalytics.totalTabSwitches}</span>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <h4 className="font-bold">Student Submissions</h4>
              <div className="border rounded-lg overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800 p-2 border-b">
                    <tr>
                      <th className="p-2">Student</th>
                      <th className="p-2">Batch</th>
                      <th className="p-2">Score</th>
                      <th className="p-2">Status</th>
                      <th className="p-2">Tab Switches</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {examSubmissions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="p-2 font-medium">{sub.student.name}</td>
                        <td className="p-2">{sub.student.batch.name}</td>
                        <td className="p-2 font-bold">{sub.score !== null ? sub.score : '--'}</td>
                        <td className="p-2">
                          <Badge
                            variant={
                              sub.status === 'SUBMITTED'
                                ? 'success'
                                : sub.status === 'AUTO_SUBMITTED'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {sub.status}
                          </Badge>
                        </td>
                        <td className="p-2">{sub.tabSwitchCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
