import { API_BASE_URL, getAuthToken, getSubdomain } from '@/config/api.config';

export interface AssignmentItem {
  id: string;
  title: string;
  description?: string;
  batchId: string;
  batch?: { id: string; name: string; code: string };
  subjectId: string;
  subject?: { id: string; name: string; code: string };
  teacherId: string;
  teacher?: { id: string; user?: { firstName: string; lastName: string } };
  maxMarks: number;
  dueDate: string;
  mediaFileId?: string;
  createdAt: string;
  _count?: { submissions: number };
}

export interface AssignmentSubmissionItem {
  id: string;
  assignmentId: string;
  studentId: string;
  student?: {
    id: string;
    admissionNumber: string;
    user?: { firstName: string; lastName: string; email: string };
  };
  submissionDate: string;
  mediaFileId?: string;
  studentRemarks?: string;
  status: 'submitted' | 'late_submission' | 'graded';
  marksObtained?: number;
  teacherRemarks?: string;
  gradedAt?: string;
}

export const assignmentService = {
  createAssignment: async (data: {
    batchId: string;
    subjectId: string;
    title: string;
    description?: string;
    maxMarks: number;
    dueDate: string;
    mediaFileId?: string;
  }): Promise<AssignmentItem> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/assignments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(body.error?.message || 'Failed to create assignment task.');
    }
    return body.data;
  },

  findAllAssignments: async (filters: { batchId?: string; subjectId?: string } = {}): Promise<AssignmentItem[]> => {
    const token = getAuthToken();
    const query = new URLSearchParams();
    if (filters.batchId) query.append('batchId', filters.batchId);
    if (filters.subjectId) query.append('subjectId', filters.subjectId);

    try {
      const response = await fetch(`${API_BASE_URL}/assignments?${query.toString()}`, {
        method: 'GET',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      });
      const body = await response.json();
      if (!response.ok || !body.success) {
        return [];
      }
      return body.data || [];
    } catch (err) {
      return [];
    }
  },

  findOneAssignment: async (id: string): Promise<AssignmentItem> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/assignments/${id}`, {
      method: 'GET',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(body.error?.message || 'Failed to fetch assignment details.');
    }
    return body.data;
  },

  removeAssignment: async (id: string): Promise<void> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/assignments/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(body.error?.message || 'Failed to delete assignment.');
    }
  },

  submitAssignment: async (assignmentId: string, data: { mediaFileId?: string; studentRemarks?: string }): Promise<AssignmentSubmissionItem> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/assignments/${assignmentId}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(body.error?.message || 'Failed to submit assignment.');
    }
    return body.data;
  },

  findSubmissions: async (assignmentId: string): Promise<AssignmentSubmissionItem[]> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/assignments/${assignmentId}/submissions`, {
      method: 'GET',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      return [];
    }
    return body.data || [];
  },

  gradeSubmission: async (submissionId: string, data: { marksObtained: number; teacherRemarks?: string }): Promise<AssignmentSubmissionItem> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/assignments/submissions/${submissionId}/grade`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(body.error?.message || 'Failed to grade submission.');
    }
    return body.data;
  },
};
