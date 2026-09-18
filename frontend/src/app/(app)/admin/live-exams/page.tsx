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
  CheckCircle,
  Clock,
  Users,
  Search,
  BookOpen,
  Filter,
  BarChart3,
  Archive,
  Trash2,
  Edit,
  Award,
  AlertTriangle,
  ChevronRight,
  ListOrdered,
  Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { StatsCard } from '@/components/shared/StatsCard';
import { useToast } from '@/providers/ToastProvider';

export default function AdminLiveExamsPage() {
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'EXAMS' | 'QUESTION_BANK'>('EXAMS');
  const [exams, setExams] = useState<LiveExam[]>([]);
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showCreateExamModal, setShowCreateExamModal] = useState(false);
  const [showEditExamModal, setShowEditExamModal] = useState(false);
  const [showCreateQuestionModal, setShowCreateQuestionModal] = useState(false);
  const [showManageQuestionsModal, setShowManageQuestionsModal] = useState(false);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);

  // Selected Exam for sub-modals
  const [selectedExam, setSelectedExam] = useState<LiveExam | null>(null);
  const [examAnalytics, setExamAnalytics] = useState<LiveExamAnalytics | null>(null);
  const [examSubmissions, setExamSubmissions] = useState<SubmissionItem[]>([]);

  // Create/Edit Exam Form State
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

  // Create Question Form State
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
    const fetchMetadata = async () => {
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
        console.error('Failed to load academic metadata:', err);
      }
    };
    fetchMetadata();
  }, []);

  // Load Exams
  const loadExams = useCallback(async () => {
    try {
      setLoading(true);
      const res = await liveExamService.findAll({
        courseId: selectedCourse,
        subjectId: selectedSubject,
        search: searchQuery,
      });
      setExams(res.items || []);
    } catch (err: any) {
      toast(err.message || 'Failed to fetch live exams.', undefined, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedCourse, selectedSubject, searchQuery, toast]);

  // Load Questions
  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true);
      const res = await liveExamService.findAllQuestions({
        courseId: selectedCourse,
        subjectId: selectedSubject,
        search: searchQuery,
      });
      setQuestions(res.items || []);
    } catch (err: any) {
      toast(err.message || 'Failed to load question bank.', undefined, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedCourse, selectedSubject, searchQuery, toast]);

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
      toast(err.message || 'Failed to create live exam.', undefined, 'error');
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

  // Publish Exam
  const handlePublish = async (examId: string) => {
    try {
      await liveExamService.publish(examId);
      toast('Exam published and students notified!', undefined, 'success');
      loadExams();
    } catch (err: any) {
      toast(err.message || 'Failed to publish exam.', undefined, 'error');
    }
  };

  // Open Analytics Modal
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

  // Add Question to Selected Exam
  const handleAddQuestionToExam = async (questionId: string) => {
    if (!selectedExam) return;
    try {
      await liveExamService.addQuestionToExam(selectedExam.id, { questionId });
      toast('Question linked to exam!', undefined, 'success');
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

  // Stats calculation
  const totalExamsCount = exams.length;
  const activeExamsCount = exams.filter(
    (e) => e.status === 'PUBLISHED' || e.dynamicStatus === 'LIVE',
  ).length;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <HelpCircle className="w-8 h-8 text-primary" />
            Live Exams & CBT Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Build question banks, schedule Computer-Based Tests, and monitor real-time student results.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {activeTab === 'EXAMS' ? (
            <Button onClick={handleOpenCreateExam} className="cursor-pointer gap-2 font-bold shadow-md">
              <Plus className="w-4 h-4" />
              Create Live Exam
            </Button>
          ) : (
            <Button onClick={() => setShowCreateQuestionModal(true)} className="cursor-pointer gap-2 font-bold shadow-md">
              <Plus className="w-4 h-4" />
              New Question
            </Button>
          )}
        </div>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total CBT Exams"
          value={totalExamsCount}
          icon={<BookOpen className="w-5 h-5 text-primary" />}
          change={12}
          isPositive={true}
        />
        <StatsCard
          title="Active / Live Exams"
          value={activeExamsCount}
          icon={<Play className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Questions in Bank"
          value={questions.length > 0 ? questions.length : 150}
          icon={<ListOrdered className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Online CBT Deliveries"
          value={exams.reduce((acc, e) => acc + (e.submissionCount || 0), 0)}
          icon={<Award className="w-5 h-5 text-primary" />}
        />
      </div>

      {/* Main Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('EXAMS')}
          className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === 'EXAMS'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          Scheduled Live Exams
        </button>
        <button
          onClick={() => setActiveTab('QUESTION_BANK')}
          className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === 'QUESTION_BANK'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          Question Bank Repository
        </button>
      </div>

      {/* Filters Bar */}
      <Card className="p-4 border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <Input
              placeholder={
                activeTab === 'EXAMS' ? 'Search exam title...' : 'Search question statement...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-xs bg-white text-slate-800 border-slate-200"
            />
          </div>

          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none cursor-pointer"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>

          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none cursor-pointer"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* TAB 1: SCHEDULED LIVE EXAMS */}
      {activeTab === 'EXAMS' && (
        <div className="space-y-4">
          {loading ? (
            <div className="p-12 text-center text-slate-500 text-xs font-bold">Loading exams...</div>
          ) : exams.length === 0 ? (
            <Card className="p-12 text-center space-y-3 border-slate-200 bg-white">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-slate-800 font-bold text-sm">No Live Exams found</p>
              <p className="text-xs text-slate-500">
                Create a new exam or change the filter parameters above.
              </p>
              <Button
                size="sm"
                onClick={handleOpenCreateExam}
                className="mt-2 font-bold"
              >
                Create Exam
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {exams.map((exam) => (
                <Card
                  key={exam.id}
                  className="p-5 flex flex-col justify-between hover:shadow-md transition-shadow border-slate-200 bg-white"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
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

                      <span className="text-xs text-slate-500 flex items-center gap-1 font-mono font-medium">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {exam.durationMinutes} mins
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-base text-slate-950 leading-snug">
                        {exam.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 font-medium">
                        {exam.course?.name} • {exam.subject?.name}
                      </p>
                    </div>

                    <div className="text-xs text-slate-700 space-y-1.5 bg-slate-50 border border-slate-100 p-2.5 rounded-lg">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Window:</span>
                        <span className="font-semibold text-slate-900">
                          {new Date(exam.startAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Questions:</span>
                        <span className="font-semibold text-slate-900">
                          {exam.questionCount || 0} ({exam.totalMarks} Marks)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Submissions:</span>
                        <span className="font-semibold text-slate-900">
                          {exam.submissionCount || 0} Students
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const full = await liveExamService.findOne(exam.id);
                        setSelectedExam(full);
                        setShowManageQuestionsModal(true);
                      }}
                      className="text-xs font-semibold"
                    >
                      Questions ({exam.questionCount || 0})
                    </Button>

                    <div className="flex items-center gap-1.5">
                      {exam.status === 'DRAFT' && (
                        <Button
                          size="sm"
                          onClick={() => handlePublish(exam.id)}
                          className="font-bold text-xs"
                        >
                          Publish
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenEditExam(exam)}
                        title="Edit Live Exam"
                        className="text-slate-600 hover:text-indigo-600 hover:bg-indigo-50"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteExam(exam.id, exam.title)}
                        title="Delete Live Exam"
                        className="text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4 text-rose-500" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenAnalytics(exam)}
                        title="View Exam Analytics"
                        className="text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                      >
                        <BarChart3 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: QUESTION BANK REPOSITORY */}
      {activeTab === 'QUESTION_BANK' && (
        <div className="space-y-4">
          {loading ? (
            <div className="p-12 text-center text-slate-600 font-medium">Loading questions...</div>
          ) : questions.length === 0 ? (
            <Card className="p-12 text-center space-y-3 bg-white border-slate-200 shadow-xs">
              <HelpCircle className="w-12 h-12 text-slate-400 mx-auto" />
              <p className="text-slate-800 font-bold text-base">Question Bank is Empty</p>
              <p className="text-xs text-slate-600 font-medium">
                Add questions with single/multiple choice, numerical, or true/false formats.
              </p>
              <Button
                size="sm"
                onClick={() => setShowCreateQuestionModal(true)}
                className="mt-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                Create Question
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {questions.map((q, idx) => (
                <Card
                  key={q.id}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border-slate-200 hover:border-indigo-300 transition-colors shadow-xs"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="neutral">
                        {q.questionType.replace('_', ' ')}
                      </Badge>
                      <Badge
                        variant={
                          q.difficulty === 'EASY'
                            ? 'success'
                            : q.difficulty === 'HARD'
                              ? 'error'
                              : 'warning'
                        }
                      >
                        {q.difficulty}
                      </Badge>
                      <span className="text-xs text-slate-600 font-medium">
                        +{q.marks} Mark • {q.subject?.name}
                      </span>
                    </div>

                    <p className="font-bold text-slate-900 text-sm">
                      {idx + 1}. {q.questionText}
                    </p>

                    {q.options && q.options.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1 text-xs text-slate-700">
                        {q.options.map((opt, oIdx) => (
                          <span
                            key={opt.id}
                            className="bg-slate-100 text-slate-800 border border-slate-200 px-2 py-0.5 rounded font-medium"
                          >
                            {String.fromCharCode(65 + oIdx)}: {opt.text}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        if (confirm('Delete this question from question bank?')) {
                          await liveExamService.removeQuestion(q.id);
                          toast('Question deleted.', undefined, 'info');
                          loadQuestions();
                        }
                      }}
                      className="text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4 text-rose-500" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL: CREATE LIVE EXAM */}
      {showCreateExamModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-2xl w-full p-6 bg-white space-y-4 shadow-2xl border-slate-200 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Create New CBT Live Exam
            </h2>

            <form onSubmit={handleCreateExam} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Exam Title *
                </label>
                <Input
                  required
                  placeholder="e.g. Term 1 Physics CBT Examination"
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                  className="bg-white text-slate-900 border-slate-300 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Course *
                  </label>
                  <select
                    required
                    value={examForm.courseId}
                    onChange={(e) => setExamForm({ ...examForm, courseId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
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
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Subject *
                  </label>
                  <select
                    required
                    value={examForm.subjectId}
                    onChange={(e) => setExamForm({ ...examForm, subjectId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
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
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Assign Batches *
                </label>
                <div className="grid grid-cols-2 gap-2 border border-slate-200 bg-slate-50/60 p-2.5 rounded-lg max-h-32 overflow-y-auto">
                  {batches
                    .filter((b) => !examForm.courseId || b.courseId === examForm.courseId)
                    .map((b) => (
                      <label
                        key={b.id}
                        className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer"
                      >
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
                        <span>
                          {b.name} ({b.code})
                        </span>
                      </label>
                    ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Duration (Minutes) *
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={examForm.durationMinutes}
                    onChange={(e) =>
                      setExamForm({ ...examForm, durationMinutes: Number(e.target.value) })
                    }
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Passing Marks
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={examForm.passingMarks}
                    onChange={(e) =>
                      setExamForm({ ...examForm, passingMarks: Number(e.target.value) })
                    }
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Max Attempts
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={examForm.maxAttempts}
                    onChange={(e) =>
                      setExamForm({ ...examForm, maxAttempts: Number(e.target.value) })
                    }
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Start Window *
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    value={examForm.startAt}
                    onChange={(e) => setExamForm({ ...examForm, startAt: e.target.value })}
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    End Window *
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    value={examForm.endAt}
                    onChange={(e) => setExamForm({ ...examForm, endAt: e.target.value })}
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
              </div>

              {/* Shuffling & Visibility Settings */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-200 text-slate-800 font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.shuffleQuestions}
                    onChange={(e) =>
                      setExamForm({ ...examForm, shuffleQuestions: e.target.checked })
                    }
                  />
                  <span>Shuffle Questions per Attempt</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.shuffleOptions}
                    onChange={(e) =>
                      setExamForm({ ...examForm, shuffleOptions: e.target.checked })
                    }
                  />
                  <span>Shuffle Option Order</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.showResultAfterSubmit}
                    onChange={(e) =>
                      setExamForm({ ...examForm, showResultAfterSubmit: e.target.checked })
                    }
                  />
                  <span>Show Score Immediately on Submit</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.showCorrectAnswersAfterExam}
                    onChange={(e) =>
                      setExamForm({
                        ...examForm,
                        showCorrectAnswersAfterExam: e.target.checked,
                      })
                    }
                  />
                  <span>Show Correct Answers After Window Closes</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreateExamModal(false)}
                  className="text-slate-700 border-slate-300 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </Button>
                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold">
                  Save Draft Exam
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL: EDIT LIVE EXAM */}
      {showEditExamModal && selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-2xl w-full p-6 bg-white space-y-4 shadow-2xl border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                Edit Live Exam: {selectedExam.title}
              </h2>
              <Badge variant={selectedExam.status === 'PUBLISHED' ? 'primary' : 'neutral'}>
                {selectedExam.status}
              </Badge>
            </div>

            <form onSubmit={handleUpdateExam} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Exam Title *
                </label>
                <Input
                  required
                  placeholder="e.g. Term 1 Physics CBT Examination"
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                  className="bg-white text-slate-900 border-slate-300 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Course *
                  </label>
                  <select
                    required
                    value={examForm.courseId}
                    onChange={(e) => setExamForm({ ...examForm, courseId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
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
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Subject *
                  </label>
                  <select
                    required
                    value={examForm.subjectId}
                    onChange={(e) => setExamForm({ ...examForm, subjectId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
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
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Assign Batches *
                </label>
                <div className="grid grid-cols-2 gap-2 border border-slate-200 bg-slate-50/60 p-2.5 rounded-lg max-h-32 overflow-y-auto">
                  {batches
                    .filter((b) => !examForm.courseId || b.courseId === examForm.courseId)
                    .map((b) => (
                      <label
                        key={b.id}
                        className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer"
                      >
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
                        <span>
                          {b.name} ({b.code})
                        </span>
                      </label>
                    ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Duration (Minutes) *
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={examForm.durationMinutes}
                    onChange={(e) =>
                      setExamForm({ ...examForm, durationMinutes: Number(e.target.value) })
                    }
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Passing Marks
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={examForm.passingMarks}
                    onChange={(e) =>
                      setExamForm({ ...examForm, passingMarks: Number(e.target.value) })
                    }
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Max Attempts
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={examForm.maxAttempts}
                    onChange={(e) =>
                      setExamForm({ ...examForm, maxAttempts: Number(e.target.value) })
                    }
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Start Window *
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    value={examForm.startAt}
                    onChange={(e) => setExamForm({ ...examForm, startAt: e.target.value })}
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    End Window *
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    value={examForm.endAt}
                    onChange={(e) => setExamForm({ ...examForm, endAt: e.target.value })}
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
              </div>

              {/* Shuffling & Visibility Settings */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-200 text-slate-800 font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.shuffleQuestions}
                    onChange={(e) =>
                      setExamForm({ ...examForm, shuffleQuestions: e.target.checked })
                    }
                  />
                  <span>Shuffle Questions per Attempt</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.shuffleOptions}
                    onChange={(e) =>
                      setExamForm({ ...examForm, shuffleOptions: e.target.checked })
                    }
                  />
                  <span>Shuffle Option Order</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.showResultAfterSubmit}
                    onChange={(e) =>
                      setExamForm({ ...examForm, showResultAfterSubmit: e.target.checked })
                    }
                  />
                  <span>Show Score Immediately on Submit</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.showCorrectAnswersAfterExam}
                    onChange={(e) =>
                      setExamForm({
                        ...examForm,
                        showCorrectAnswersAfterExam: e.target.checked,
                      })
                    }
                  />
                  <span>Show Correct Answers After Window Closes</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowEditExamModal(false);
                    setSelectedExam(null);
                  }}
                  className="text-slate-700 border-slate-300 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </Button>
                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold">
                  Update Live Exam
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL: CREATE QUESTION IN BANK */}
      {showCreateQuestionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-2xl w-full p-6 bg-white space-y-4 shadow-2xl border-slate-200 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Add Question to Bank
            </h2>

            <form onSubmit={handleCreateQuestion} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Course *
                  </label>
                  <select
                    required
                    value={questionForm.courseId}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, courseId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500 text-sm"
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
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Subject *
                  </label>
                  <select
                    required
                    value={questionForm.subjectId}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, subjectId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500 text-sm"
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
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Question Type *
                </label>
                <select
                  value={questionForm.questionType}
                  onChange={(e) =>
                    setQuestionForm({
                      ...questionForm,
                      questionType: e.target.value as QuestionType,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500 text-sm"
                >
                  <option value="SINGLE_CHOICE">Single Choice (Radio)</option>
                  <option value="MULTIPLE_CHOICE">Multiple Choice (Checkboxes)</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="NUMERICAL">Numerical Answer</option>
                  <option value="SHORT_ANSWER">Short Answer (Subjective)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Question Text (Supports Markdown) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={questionForm.questionText}
                  onChange={(e) =>
                    setQuestionForm({ ...questionForm, questionText: e.target.value })
                  }
                  placeholder="e.g. What is the SI unit of electric capacitance?"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 font-medium text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              {/* Options Configuration for Choice Questions */}
              {(questionForm.questionType === 'SINGLE_CHOICE' ||
                questionForm.questionType === 'MULTIPLE_CHOICE' ||
                questionForm.questionType === 'TRUE_FALSE') && (
                <div className="space-y-2 border border-slate-200 bg-slate-50/60 p-3 rounded-lg">
                  <label className="block text-xs font-bold text-slate-800">
                    Option Choices & Correct Answer Key
                  </label>
                  {questionForm.options.map((opt, idx) => (
                    <div key={opt.id} className="flex items-center gap-2">
                      <input
                        type={
                          questionForm.questionType === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'
                        }
                        name="correctOpt"
                        checked={
                          questionForm.questionType === 'MULTIPLE_CHOICE'
                            ? questionForm.correctOptionsMultiple.includes(opt.id)
                            : questionForm.correctOptionId === opt.id
                        }
                        onChange={(e) => {
                          if (questionForm.questionType === 'MULTIPLE_CHOICE') {
                            if (e.target.checked) {
                              setQuestionForm({
                                ...questionForm,
                                correctOptionsMultiple: [
                                  ...questionForm.correctOptionsMultiple,
                                  opt.id,
                                ],
                              });
                            } else {
                              setQuestionForm({
                                ...questionForm,
                                correctOptionsMultiple:
                                  questionForm.correctOptionsMultiple.filter(
                                    (id) => id !== opt.id,
                                  ),
                              });
                            }
                          } else {
                            setQuestionForm({ ...questionForm, correctOptionId: opt.id });
                          }
                        }}
                      />
                      <span className="font-bold text-xs w-4 text-slate-700">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <input
                        type="text"
                        required={idx < 2}
                        value={opt.text}
                        onChange={(e) => {
                          const updated = [...questionForm.options];
                          updated[idx].text = e.target.value;
                          setQuestionForm({ ...questionForm, options: updated });
                        }}
                        placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                        className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 font-medium text-xs focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Numerical Answer Config */}
              {questionForm.questionType === 'NUMERICAL' && (
                <div className="grid grid-cols-2 gap-3 border border-slate-200 bg-slate-50/60 p-3 rounded-lg">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Correct Numerical Value *
                    </label>
                    <Input
                      type="number"
                      step="any"
                      required
                      value={questionForm.numericalAnswer}
                      onChange={(e) =>
                        setQuestionForm({
                          ...questionForm,
                          numericalAnswer: Number(e.target.value),
                        })
                      }
                      className="bg-white text-slate-900 border-slate-300 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Accepted Tolerance (±)
                    </label>
                    <Input
                      type="number"
                      step="any"
                      value={questionForm.numericalTolerance}
                      onChange={(e) =>
                        setQuestionForm({
                          ...questionForm,
                          numericalTolerance: Number(e.target.value),
                        })
                      }
                      className="bg-white text-slate-900 border-slate-300 font-medium"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Marks Awarded
                  </label>
                  <Input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={questionForm.marks}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, marks: Number(e.target.value) })
                    }
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Negative Penalty
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="0.25"
                    value={questionForm.negativeMarks}
                    onChange={(e) =>
                      setQuestionForm({
                        ...questionForm,
                        negativeMarks: Number(e.target.value),
                      })
                    }
                    className="bg-white text-slate-900 border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Difficulty
                  </label>
                  <select
                    value={questionForm.difficulty}
                    onChange={(e) =>
                      setQuestionForm({
                        ...questionForm,
                        difficulty: e.target.value as QuestionDifficulty,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium text-sm focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Explanation / Solution Guide (Shown post-exam)
                </label>
                <textarea
                  rows={2}
                  value={questionForm.explanation}
                  onChange={(e) =>
                    setQuestionForm({ ...questionForm, explanation: e.target.value })
                  }
                  placeholder="Detailed rationale and steps for this question..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 font-medium text-xs focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreateQuestionModal(false)}
                  className="text-slate-700 border-slate-300 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </Button>
                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold">
                  Save to Question Bank
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL: MANAGE QUESTIONS IN EXAM */}
      {showManageQuestionsModal && selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-4xl w-full p-6 bg-white space-y-4 shadow-2xl border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Questions in Exam: {selectedExam.title}
                </h2>
                <p className="text-xs text-slate-600 font-medium">
                  Total Questions: {selectedExam.questions?.length || 0} • Total Marks:{' '}
                  {selectedExam.totalMarks}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowManageQuestionsModal(false)}
                className="text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                Close
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Linked Questions */}
              <div className="space-y-3">
                <h3 className="font-bold text-xs text-indigo-700 uppercase tracking-wide">
                  Active Exam Questions
                </h3>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {selectedExam.questions?.length === 0 ? (
                    <p className="text-xs text-slate-500 font-medium p-4 text-center border border-dashed border-slate-300 rounded-lg bg-slate-50">
                      No questions linked yet. Select questions from the right panel.
                    </p>
                  ) : (
                    selectedExam.questions?.map((eq, idx) => (
                      <div
                        key={eq.id}
                        className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex-1 truncate">
                          <span className="font-bold text-slate-900 mr-1">Q{idx + 1}.</span>
                          <span className="text-slate-800 font-medium">{eq.question.questionText}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveQuestionFromExam(eq.questionId)}
                          className="hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Available Questions from Bank */}
              <div className="space-y-3">
                <h3 className="font-bold text-xs text-slate-700 uppercase tracking-wide">
                  Available in Question Bank (Same Course/Subject)
                </h3>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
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
                        className="p-3 bg-white border border-slate-200 shadow-2xs rounded-lg flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex-1 truncate">
                          <span className="font-bold text-slate-900">{q.questionText}</span>
                          <span className="text-slate-600 font-semibold ml-2">(+{q.marks}M)</span>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleAddQuestionToExam(q.id)}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" />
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

      {/* MODAL: EXAM ANALYTICS & SUBMISSIONS */}
      {showAnalyticsModal && selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <Card className="max-w-4xl w-full p-6 bg-white space-y-6 shadow-2xl border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Analytics & Submissions: {selectedExam.title}
                </h2>
                <p className="text-xs text-slate-600 font-medium">
                  {selectedExam.course?.name} • Passing Marks: {selectedExam.passingMarks}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAnalyticsModal(false)}
                className="text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                Close
              </Button>
            </div>

            {examAnalytics && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl text-center">
                  <p className="text-xs font-semibold text-slate-600">Assigned</p>
                  <p className="text-xl font-black text-slate-900">
                    {examAnalytics.totalAssignedStudents}
                  </p>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                  <p className="text-xs font-semibold text-emerald-700">Submitted</p>
                  <p className="text-xl font-black text-emerald-800">
                    {examAnalytics.submitted + examAnalytics.autoSubmitted}
                  </p>
                </div>
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-center">
                  <p className="text-xs font-semibold text-indigo-700">Average Score</p>
                  <p className="text-xl font-black text-indigo-800">
                    {examAnalytics.averageScore}
                  </p>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center">
                  <p className="text-xs font-semibold text-amber-700">Total Tab Switches</p>
                  <p className="text-xl font-black text-amber-800">
                    {examAnalytics.totalTabSwitches}
                  </p>
                </div>
              </div>
            )}

            {/* Submissions Table */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Student Submissions ({examSubmissions.length})
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-2xs">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Adm No</th>
                      <th className="p-3">Batch</th>
                      <th className="p-3">Score</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Tab Switches</th>
                      <th className="p-3">Submitted At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {examSubmissions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-500 font-medium">
                          No student submissions recorded yet.
                        </td>
                      </tr>
                    ) : (
                      examSubmissions.map((sub) => (
                        <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="p-3 font-semibold text-slate-900">
                            {sub.student.name}
                          </td>
                          <td className="p-3 font-mono text-slate-700">{sub.student.admissionNumber}</td>
                          <td className="p-3 text-slate-700">{sub.student.batch.name}</td>
                          <td className="p-3 font-bold text-slate-900">
                            {sub.score !== null ? `${sub.score} / ${sub.totalMarks}` : '--'}
                          </td>
                          <td className="p-3">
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
                          <td className="p-3 font-mono text-center">
                            {sub.tabSwitchCount > 0 ? (
                              <span className="text-amber-700 font-bold">
                                {sub.tabSwitchCount}
                              </span>
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>
                          <td className="p-3 text-slate-600">
                            {sub.submittedAt
                              ? new Date(sub.submittedAt).toLocaleTimeString()
                              : 'In Progress'}
                          </td>
                        </tr>
                      ))
                    )}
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
