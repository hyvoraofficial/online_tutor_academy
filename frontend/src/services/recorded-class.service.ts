import { API_BASE_URL, getAuthToken, getSubdomain, getApiErrorMessage } from '@/config/api.config';

export type RecordedClassStatus =
  | 'draft'
  | 'processing'
  | 'ready'
  | 'published'
  | 'unpublished'
  | 'archived'
  | 'failed';

export interface RecordedClassResource {
  id: string;
  recordedClassId?: string;
  title: string;
  resourceType: 'pdf' | 'notes' | 'link';
  url?: string | null;
  mediaFileId?: string | null;
}

export interface RecordedClassProgress {
  id: string;
  recordedClassId: string;
  studentId: string;
  lastPositionSeconds: number;
  watchedSeconds: number;
  progressPercentage: number | string;
  completed: boolean;
  completedAt?: string | null;
  lastWatchedAt: string;
}

export interface RecordedClass {
  id: string;
  academyId: string;
  courseId: string;
  course?: {
    id: string;
    name: string;
    code: string;
  };
  batchId: string;
  batch?: {
    id: string;
    name: string;
    code: string;
  };
  subjectId: string;
  subject?: {
    id: string;
    name: string;
    code: string;
    subjectType?: string;
  };
  teacherId: string;
  teacher?: {
    id: string;
    employeeNumber?: string;
    user?: {
      firstName: string;
      lastName: string;
      email?: string;
    };
  };
  liveClassId?: string | null;
  liveClass?: {
    id: string;
    title: string;
    scheduledStartTime: string;
    status: string;
  } | null;
  title: string;
  description?: string | null;
  chapter?: string | null;
  topic?: string | null;
  videoSource: 'upload' | 'live_class' | 'external' | 'storage' | string;
  videoUrl?: string | null;
  playbackUrl?: string | null;
  storagePath?: string | null;
  thumbnailUrl?: string | null;
  durationSeconds: number;
  status: RecordedClassStatus;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  resources?: RecordedClassResource[];
  progress?: RecordedClassProgress[];
  studentProgress?: RecordedClassProgress | null;
  _count?: {
    progress: number;
  };
}

export interface CreateRecordedClassPayload {
  courseId: string;
  batchId: string;
  subjectId: string;
  teacherId?: string;
  liveClassId?: string;
  title: string;
  description?: string;
  chapter?: string;
  topic?: string;
  videoSource?: string;
  videoUrl?: string;
  storagePath?: string;
  mediaFileId?: string;
  thumbnailUrl?: string;
  thumbnailId?: string;
  durationSeconds?: number;
  status?: RecordedClassStatus;
  resources?: {
    title: string;
    resourceType: string;
    url?: string;
    mediaFileId?: string;
  }[];
}

export interface UpdateRecordedClassPayload extends Partial<CreateRecordedClassPayload> {}

export interface RecordedClassFilterParams {
  courseId?: string;
  batchId?: string;
  subjectId?: string;
  teacherId?: string;
  liveClassId?: string;
  status?: string;
  search?: string;
  chapter?: string;
  page?: number;
  limit?: number;
  view?: 'all' | 'recent' | 'continue_watching' | 'completed';
}

export interface PaginatedRecordedClasses {
  items: RecordedClass[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface LectureAnalytics {
  recordedClassId: string;
  title: string;
  totalEnrolled: number;
  totalViews: number;
  completedCount: number;
  incompleteCount: number;
  completionRate: number;
  averageProgress: number;
  studentBreakdown: {
    studentId: string;
    studentName: string;
    email: string;
    admissionNumber: string;
    watchedSeconds: number;
    progressPercentage: number | string;
    completed: boolean;
    completedAt?: string | null;
    lastWatchedAt?: string;
  }[];
}

export const recordedClassService = {
  create: async (payload: CreateRecordedClassPayload): Promise<RecordedClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to create recorded class.'));
    }
    return body.data;
  },

  findAll: async (filters: RecordedClassFilterParams = {}): Promise<PaginatedRecordedClasses> => {
    const token = getAuthToken();
    const query = new URLSearchParams();
    if (filters.courseId && filters.courseId !== 'all') query.append('courseId', filters.courseId);
    if (filters.batchId && filters.batchId !== 'all') query.append('batchId', filters.batchId);
    if (filters.subjectId && filters.subjectId !== 'all') query.append('subjectId', filters.subjectId);
    if (filters.teacherId && filters.teacherId !== 'all') query.append('teacherId', filters.teacherId);
    if (filters.liveClassId) query.append('liveClassId', filters.liveClassId);
    if (filters.status && filters.status !== 'all') query.append('status', filters.status);
    if (filters.search && filters.search.trim()) query.append('search', filters.search.trim());
    if (filters.chapter) query.append('chapter', filters.chapter);
    if (filters.view && filters.view !== 'all') query.append('view', filters.view);
    if (filters.page) query.append('page', String(filters.page));
    if (filters.limit) query.append('limit', String(filters.limit));

    try {
      const response = await fetch(`${API_BASE_URL}/recorded-classes?${query.toString()}`, {
        method: 'GET',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      });
      const body = await response.json();
      if (!response.ok || !body.success) {
        return { items: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 1 } };
      }
      return {
        items: body.data?.items || (Array.isArray(body.data) ? body.data : []),
        pagination: body.data?.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 },
      };
    } catch (err) {
      console.error('recordedClassService.findAll error:', err);
      return { items: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 1 } };
    }
  },

  findOne: async (id: string): Promise<RecordedClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}`, {
      method: 'GET',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to fetch recorded class details.'));
    }
    return body.data;
  },

  update: async (id: string, data: UpdateRecordedClassPayload): Promise<RecordedClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}`, {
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
      throw new Error(getApiErrorMessage(body, 'Failed to update recorded class.'));
    }
    return body.data;
  },

  publish: async (id: string): Promise<RecordedClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}/publish`, {
      method: 'PATCH',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to publish lecture.'));
    }
    return body.data;
  },

  unpublish: async (id: string): Promise<RecordedClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}/unpublish`, {
      method: 'PATCH',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to unpublish lecture.'));
    }
    return body.data;
  },

  archive: async (id: string): Promise<RecordedClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}/archive`, {
      method: 'PATCH',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to archive lecture.'));
    }
    return body.data;
  },

  remove: async (id: string): Promise<void> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to delete recorded class.'));
    }
  },

  getUploadUrl: async (payload: {
    filename: string;
    purpose: 'video' | 'thumbnail' | 'resource';
    contentType?: string;
  }): Promise<{
    storagePath: string;
    bucket: string;
    signedUrl: string | null;
    token?: string | null;
    publicOrResolvedUrl: string;
  }> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/upload-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to generate direct upload URL.'));
    }
    return body.data;
  },

  uploadDirect: async (
    signedUrl: string,
    file: File | Blob,
    contentType: string,
  ): Promise<void> => {
    const response = await fetch(signedUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType || 'application/octet-stream',
      },
      body: file,
    });
    if (!response.ok) {
      throw new Error(`Direct storage upload failed with status ${response.status}`);
    }
  },

  updateProgress: async (
    id: string,
    data: {
      lastPositionSeconds: number;
      watchedSeconds: number;
      completed?: boolean;
    },
  ): Promise<RecordedClassProgress> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}/progress`, {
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
      throw new Error(getApiErrorMessage(body, 'Failed to sync watch progress.'));
    }
    return body.data;
  },

  getProgress: async (id: string): Promise<RecordedClassProgress | null> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}/progress`, {
      method: 'GET',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      return null;
    }
    return body.data;
  },

  getAnalytics: async (id: string): Promise<LectureAnalytics> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/recorded-classes/${id}/analytics`, {
      method: 'GET',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to retrieve lecture analytics.'));
    }
    return body.data;
  },
};
