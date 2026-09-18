import { API_BASE_URL, getAuthToken, getSubdomain, getApiErrorMessage } from '@/config/api.config';

export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'NUMERICAL'
  | 'SHORT_ANSWER';

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type LiveExamStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'LIVE'
  | 'COMPLETED'
  | 'ARCHIVED'
  | 'CANCELLED';

export type AttemptStatus =
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'AUTO_SUBMITTED'
  | 'CANCELLED';

// ==========================================
// QUESTION BANK INTERFACES
// ==========================================
export interface QuestionOption {
  id: string;
  text: string;
}

export interface QuestionBankItem {
  id: string;
  academyId: string;
  courseId: string;
  course?: { id: string; name: string; code: string };
  subjectId: string;
  subject?: { id: string; name: string; code: string };
  teacherId?: string | null;
  teacher?: {
    id: string;
    user?: { firstName: string; lastName: string };
  };
  questionText: string;
  questionType: QuestionType;
  marks: number | string;
  negativeMarks: number | string;
  explanation?: string | null;
  difficulty: QuestionDifficulty;
  options: QuestionOption[];
  correctAnswer?: Record<string, any>;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateQuestionPayload {
  courseId: string;
  subjectId: string;
  questionText: string;
  questionType: QuestionType;
  marks?: number;
  negativeMarks?: number;
  explanation?: string;
  difficulty?: QuestionDifficulty;
  options: QuestionOption[];
  correctAnswer: Record<string, any>;
  metadata?: Record<string, any>;
}

export interface UpdateQuestionPayload extends Partial<CreateQuestionPayload> {}

export interface QuestionFilterParams {
  courseId?: string;
  subjectId?: string;
  questionType?: string;
  difficulty?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// ==========================================
// LIVE EXAM INTERFACES
// ==========================================
export interface LiveExamQuestionMapping {
  id: string;
  questionId: string;
  questionOrder: number;
  marksOverride?: number | string | null;
  negativeMarksOverride?: number | string | null;
  section?: string | null;
  question: QuestionBankItem;
}

export interface LiveExamBatchMapping {
  id: string;
  batchId: string;
  batch: { id: string; name: string; code: string };
}

export interface LiveExam {
  id: string;
  academyId: string;
  title: string;
  description?: string | null;
  courseId: string;
  course?: { id: string; name: string; code: string };
  subjectId: string;
  subject?: { id: string; name: string; code: string };
  teacherId?: string | null;
  teacher?: {
    id: string;
    user?: { firstName: string; lastName: string };
  };
  durationMinutes: number;
  totalMarks: number | string;
  passingMarks: number | string;
  negativeMarkingEnabled: boolean;
  defaultNegativeMarks: number | string;
  startAt: string;
  endAt: string;
  status: LiveExamStatus;
  dynamicStatus?: string;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowQuestionReview: boolean;
  maxAttempts: number;
  showResultAfterSubmit: boolean;
  showCorrectAnswersAfterExam: boolean;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  batches?: LiveExamBatchMapping[];
  questions?: LiveExamQuestionMapping[];
  questionCount?: number;
  submissionCount?: number;
  attempts?: Array<{
    id: string;
    attemptNumber: number;
    startedAt: string;
    expiresAt: string;
    submittedAt?: string | null;
    status: AttemptStatus;
    score?: number | string | null;
  }>;
  activeAttemptId?: string | null;
}

export interface CreateLiveExamPayload {
  title: string;
  description?: string;
  courseId: string;
  subjectId: string;
  batchIds: string[];
  durationMinutes: number;
  passingMarks?: number;
  negativeMarkingEnabled?: boolean;
  defaultNegativeMarks?: number;
  startAt: string;
  endAt: string;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  allowQuestionReview?: boolean;
  maxAttempts?: number;
  showResultAfterSubmit?: boolean;
  showCorrectAnswersAfterExam?: boolean;
}

export interface UpdateLiveExamPayload extends Partial<CreateLiveExamPayload> {}

export interface LiveExamFilterParams {
  courseId?: string;
  subjectId?: string;
  batchId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// ==========================================
// CBT ATTEMPT & PLAYER INTERFACES
// ==========================================
export interface CBTQuestion {
  id: string;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  negativeMarks: number;
  difficulty?: string;
  section: string;
  options: Array<{ id: string; text: string }>;
}

export interface StudentAnswerState {
  selectedOptionIds?: string[];
  numericalAnswer?: number | null;
  textAnswer?: string | null;
  markedForReview?: boolean;
  answeredAt?: string;
}

export interface ActiveAttemptPayload {
  attemptId: string;
  liveExamId: string;
  title: string;
  description?: string | null;
  durationMinutes: number;
  totalMarks: number | string;
  serverTime: string;
  startedAt: string;
  expiresAt: string;
  status: AttemptStatus;
  allowQuestionReview: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  questions: CBTQuestion[];
  answers: Record<string, StudentAnswerState>;
  tabSwitchCount: number;
  isExpired?: boolean;
  message?: string;
}

export interface ExamResultReviewQuestion {
  id: string;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  negativeMarks: number;
  options: QuestionOption[];
  studentAnswer: {
    selectedOptionIds: string[];
    numericalAnswer?: number | null;
    textAnswer?: string | null;
    isCorrect: boolean | null;
    marksAwarded: number;
  };
  correctAnswer?: Record<string, any> | null;
  explanation?: string | null;
}

export interface ExamResultSummary {
  attemptId: string;
  examTitle: string;
  course?: { id: string; name: string; code: string };
  subject?: { id: string; name: string; code: string };
  attemptNumber: number;
  status: AttemptStatus;
  startedAt: string;
  submittedAt: string;
  durationMinutes: number;
  score: number | string;
  totalMarks: number | string;
  passingMarks: number | string;
  isPassed: boolean;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  tabSwitchCount: number;
  canViewCorrectAnswers: boolean;
  questions?: ExamResultReviewQuestion[];
  message?: string;
}

export interface SubmissionItem {
  id: string;
  attemptNumber: number;
  student: {
    id: string;
    admissionNumber: string;
    name: string;
    email: string;
    batch: { id: string; name: string; code: string };
  };
  status: AttemptStatus;
  score: number | string | null;
  totalMarks: number | string;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  tabSwitchCount: number;
  startedAt: string;
  submittedAt?: string | null;
  durationSeconds?: number | null;
}

export interface LiveExamAnalytics {
  examId: string;
  title: string;
  totalAssignedStudents: number;
  started: number;
  submitted: number;
  autoSubmitted: number;
  notAttempted: number;
  highestScore: number;
  lowestScore: number;
  averageScore: number;
  passingMarks: number;
  passCount: number;
  failCount: number;
  averageDurationSeconds: number;
  totalTabSwitches: number;
}

export interface LeaderboardEntry {
  rank: number;
  studentName: string;
  admissionNumber: string;
  batchName: string;
  score: number | string;
  totalMarks: number | string;
  durationSeconds: number;
  submittedAt: string;
}

// ==========================================
// SERVICE IMPLEMENTATION
// ==========================================
export const liveExamService = {
  // ----------------------------------------
  // QUESTION BANK
  // ----------------------------------------
  createQuestion: async (data: CreateQuestionPayload): Promise<QuestionBankItem> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to create question.'));
    }
    return body.data;
  },

  findAllQuestions: async (
    filters: QuestionFilterParams = {},
  ): Promise<{ items: QuestionBankItem[]; meta: { total: number; page: number; totalPages: number } }> => {
    const token = getAuthToken();
    const query = new URLSearchParams();
    if (filters.courseId && filters.courseId !== 'all') query.append('courseId', filters.courseId);
    if (filters.subjectId && filters.subjectId !== 'all') query.append('subjectId', filters.subjectId);
    if (filters.questionType && filters.questionType !== 'all') query.append('questionType', filters.questionType);
    if (filters.difficulty && filters.difficulty !== 'all') query.append('difficulty', filters.difficulty);
    if (filters.search?.trim()) query.append('search', filters.search.trim());
    if (filters.page) query.append('page', String(filters.page));
    if (filters.limit) query.append('limit', String(filters.limit));

    try {
      const response = await fetch(`${API_BASE_URL}/live-exams/questions?${query.toString()}`, {
        method: 'GET',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      });
      const body = await response.json();
      if (!response.ok || !body.success) {
        return { items: [], meta: { total: 0, page: 1, totalPages: 1 } };
      }
      return body.data;
    } catch (e) {
      console.error('liveExamService.findAllQuestions error:', e);
      return { items: [], meta: { total: 0, page: 1, totalPages: 1 } };
    }
  },

  findOneQuestion: async (id: string): Promise<QuestionBankItem> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/questions/${id}`, {
      method: 'GET',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to fetch question details.'));
    }
    return body.data;
  },

  updateQuestion: async (id: string, data: UpdateQuestionPayload): Promise<QuestionBankItem> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/questions/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to update question.'));
    }
    return body.data;
  },

  removeQuestion: async (id: string): Promise<void> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/questions/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to delete question.'));
    }
  },

  // ----------------------------------------
  // LIVE EXAM CRUD
  // ----------------------------------------
  create: async (data: CreateLiveExamPayload): Promise<LiveExam> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to create live exam.'));
    }
    return body.data;
  },

  findAll: async (
    filters: LiveExamFilterParams = {},
  ): Promise<{ items: LiveExam[]; meta: { total: number; page: number; totalPages: number } }> => {
    const token = getAuthToken();
    const query = new URLSearchParams();
    if (filters.courseId && filters.courseId !== 'all') query.append('courseId', filters.courseId);
    if (filters.subjectId && filters.subjectId !== 'all') query.append('subjectId', filters.subjectId);
    if (filters.batchId && filters.batchId !== 'all') query.append('batchId', filters.batchId);
    if (filters.status && filters.status !== 'all') query.append('status', filters.status);
    if (filters.search?.trim()) query.append('search', filters.search.trim());
    if (filters.page) query.append('page', String(filters.page));
    if (filters.limit) query.append('limit', String(filters.limit));

    try {
      const response = await fetch(`${API_BASE_URL}/live-exams?${query.toString()}`, {
        method: 'GET',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      });
      const body = await response.json();
      if (!response.ok || !body.success) {
        return { items: [], meta: { total: 0, page: 1, totalPages: 1 } };
      }
      return body.data;
    } catch (e) {
      console.error('liveExamService.findAll error:', e);
      return { items: [], meta: { total: 0, page: 1, totalPages: 1 } };
    }
  },

  findOne: async (id: string): Promise<LiveExam> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${id}`, {
      method: 'GET',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to fetch live exam.'));
    }
    return body.data;
  },

  update: async (id: string, data: UpdateLiveExamPayload): Promise<LiveExam> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to update live exam.'));
    }
    return body.data;
  },

  publish: async (id: string): Promise<LiveExam> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${id}/publish`, {
      method: 'PATCH',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to publish live exam.'));
    }
    return body.data;
  },

  cancel: async (id: string): Promise<LiveExam> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${id}/cancel`, {
      method: 'PATCH',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to cancel live exam.'));
    }
    return body.data;
  },

  complete: async (id: string): Promise<LiveExam> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${id}/complete`, {
      method: 'PATCH',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to mark exam complete.'));
    }
    return body.data;
  },

  archive: async (id: string): Promise<LiveExam> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${id}/archive`, {
      method: 'PATCH',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to archive live exam.'));
    }
    return body.data;
  },

  remove: async (id: string): Promise<void> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to delete live exam.'));
    }
  },

  // ----------------------------------------
  // EXAM QUESTIONS MANAGEMENT
  // ----------------------------------------
  addQuestionToExam: async (
    liveExamId: string,
    data: {
      questionId: string;
      questionOrder?: number;
      marksOverride?: number;
      negativeMarksOverride?: number;
      section?: string;
    },
  ): Promise<any> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${liveExamId}/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to add question to exam.'));
    }
    return body.data;
  },

  reorderQuestions: async (
    liveExamId: string,
    orders: Array<{ questionId: string; order: number }>,
  ): Promise<any> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${liveExamId}/questions/reorder`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify({ orders }),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to reorder questions.'));
    }
    return body.data;
  },

  removeQuestionFromExam: async (liveExamId: string, questionId: string): Promise<void> => {
    const token = getAuthToken();
    const response = await fetch(
      `${API_BASE_URL}/live-exams/${liveExamId}/questions/${questionId}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      },
    );
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to remove question from exam.'));
    }
  },

  // ----------------------------------------
  // STUDENT CBT APIS
  // ----------------------------------------
  getStudentUpcoming: async (): Promise<LiveExam[]> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/student/upcoming`, {
      method: 'GET',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) return [];
    return body.data;
  },

  getStudentLive: async (): Promise<LiveExam[]> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/student/live`, {
      method: 'GET',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) return [];
    return body.data;
  },

  getStudentCompleted: async (): Promise<LiveExam[]> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/student/completed`, {
      method: 'GET',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) return [];
    return body.data;
  },

  startExam: async (liveExamId: string): Promise<ActiveAttemptPayload> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${liveExamId}/start`, {
      method: 'POST',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to start exam.'));
    }
    return body.data;
  },

  getAttemptState: async (liveExamId: string, attemptId: string): Promise<ActiveAttemptPayload> => {
    const token = getAuthToken();
    const response = await fetch(
      `${API_BASE_URL}/live-exams/${liveExamId}/attempt/${attemptId}`,
      {
        method: 'GET',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      },
    );
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to retrieve attempt state.'));
    }
    return body.data;
  },

  saveAnswer: async (
    liveExamId: string,
    attemptId: string,
    data: {
      questionId: string;
      selectedOptionIds?: string[];
      numericalAnswer?: number;
      textAnswer?: string;
      markedForReview?: boolean;
    },
  ): Promise<any> => {
    const token = getAuthToken();
    const response = await fetch(
      `${API_BASE_URL}/live-exams/${liveExamId}/attempt/${attemptId}/answer`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
        body: JSON.stringify(data),
      },
    );
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to save answer.'));
    }
    return body.data;
  },

  saveAnswersBatch: async (
    liveExamId: string,
    attemptId: string,
    data: {
      answers: Array<{
        questionId: string;
        selectedOptionIds?: string[];
        numericalAnswer?: number;
        textAnswer?: string;
        markedForReview?: boolean;
      }>;
    },
  ): Promise<{ success: boolean; savedCount: number }> => {
    const token = getAuthToken();
    const response = await fetch(
      `${API_BASE_URL}/live-exams/${liveExamId}/attempt/${attemptId}/answers/batch`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
        body: JSON.stringify(data),
      },
    );
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to save batch answers.'));
    }
    return body.data;
  },

  markReview: async (
    liveExamId: string,
    attemptId: string,
    data: { questionId: string; markedForReview: boolean },
  ): Promise<any> => {
    const token = getAuthToken();
    const response = await fetch(
      `${API_BASE_URL}/live-exams/${liveExamId}/attempt/${attemptId}/mark-review`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
        body: JSON.stringify(data),
      },
    );
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to update review status.'));
    }
    return body.data;
  },

  logTabSwitch: async (liveExamId: string, attemptId: string): Promise<any> => {
    const token = getAuthToken();
    try {
      const response = await fetch(
        `${API_BASE_URL}/live-exams/${liveExamId}/attempt/${attemptId}/tab-switch`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: token ? `Bearer ${token}` : '',
            'X-Academy-Subdomain': getSubdomain(),
          },
          body: JSON.stringify({ reason: 'visibility_hidden' }),
        },
      );
      const body = await response.json();
      return body.data;
    } catch {
      // Ignore background telemetry errors
    }
  },

  submitExam: async (liveExamId: string, attemptId: string): Promise<ExamResultSummary> => {
    const token = getAuthToken();
    const response = await fetch(
      `${API_BASE_URL}/live-exams/${liveExamId}/attempt/${attemptId}/submit`,
      {
        method: 'POST',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      },
    );
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to submit exam.'));
    }
    return body.data;
  },

  getResult: async (liveExamId: string, attemptId: string): Promise<ExamResultSummary> => {
    const token = getAuthToken();
    const response = await fetch(
      `${API_BASE_URL}/live-exams/${liveExamId}/attempt/${attemptId}/result`,
      {
        method: 'GET',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      },
    );
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to retrieve exam result.'));
    }
    return body.data;
  },

  // ----------------------------------------
  // TEACHER / ADMIN SUBMISSIONS & ANALYTICS
  // ----------------------------------------
  getSubmissions: async (
    liveExamId: string,
    params?: { page?: number; limit?: number; search?: string; status?: string; batchId?: string },
  ): Promise<{ data: SubmissionItem[]; meta?: { total: number; page: number; limit: number; totalPages: number } }> => {
    const token = getAuthToken();
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.search) query.append('search', params.search);
    if (params?.status) query.append('status', params.status);
    if (params?.batchId) query.append('batchId', params.batchId);

    const qs = query.toString() ? `?${query.toString()}` : '';
    const response = await fetch(`${API_BASE_URL}/live-exams/${liveExamId}/submissions${qs}`, {
      method: 'GET',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to load submissions.'));
    }
    if (Array.isArray(body.data)) {
      return { data: body.data, meta: body.meta };
    }
    return { data: body.data || [], meta: body.meta };
  },

  getAnalytics: async (liveExamId: string): Promise<LiveExamAnalytics> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${liveExamId}/analytics`, {
      method: 'GET',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to load analytics.'));
    }
    return body.data;
  },

  getLeaderboard: async (liveExamId: string): Promise<LeaderboardEntry[]> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-exams/${liveExamId}/leaderboard`, {
      method: 'GET',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) return [];
    return body.data;
  },
};
