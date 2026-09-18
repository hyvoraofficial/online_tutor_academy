import { API_BASE_URL, getAuthToken, getSubdomain, getApiErrorMessage } from '@/config/api.config';

export type LiveClassStatus = 'scheduled' | 'live' | 'completed' | 'cancelled';

export interface LiveClass {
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
    employeeNumber: string;
    user?: {
      firstName: string;
      lastName: string;
      email: string;
    };
  };
  title: string;
  description?: string | null;
  scheduledStartTime: string;
  scheduledEndTime?: string | null;
  actualStartTime?: string | null;
  actualEndTime?: string | null;
  status: LiveClassStatus;
  meetingProvider: string;
  meetingRoomId?: string | null;
  meetingPassword?: string | null;
  joinUrl?: string | null;
  hostUrl?: string | null;
  recordingUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    attendances: number;
  };
  recordedClasses?: {
    id: string;
    title: string;
    status: string;
    durationSeconds: number;
  }[];
  attendances?: LiveClassAttendanceItem[];
}

export interface LiveClassAttendanceItem {
  id: string;
  studentId: string;
  student?: {
    id: string;
    admissionNumber: string;
    rollNumber?: string;
    user?: {
      firstName: string;
      lastName: string;
      email: string;
    };
  };
  joinedAt: string;
  leftAt?: string | null;
  durationSeconds: number;
}

export interface CreateLiveClassPayload {
  courseId: string;
  batchId: string;
  subjectId: string;
  teacherId?: string;
  title: string;
  description?: string;
  scheduledStartTime: string;
  scheduledEndTime?: string;
  meetingProvider?: string;
  meetingRoomId?: string;
  meetingPassword?: string;
  joinUrl?: string;
  hostUrl?: string;
}

export interface UpdateLiveClassPayload extends Partial<CreateLiveClassPayload> {}

export interface PaginatedLiveClasses {
  items: LiveClass[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface LiveClassFilterParams {
  courseId?: string;
  batchId?: string;
  subjectId?: string;
  teacherId?: string;
  status?: string;
  date?: string;
  search?: string;
  timeFilter?: 'all' | 'upcoming' | 'today' | 'live' | 'past';
  page?: number;
  limit?: number;
}

export interface ClassroomFeatures {
  screenShare: boolean;
  chat: boolean;
  raiseHand: boolean;
  tileView: boolean;
  recording: boolean;
  muteOthers: boolean;
}

export interface ClassroomSession {
  provider: string;
  roomId: string;
  roomName: string;
  domain: string;
  jwtToken?: string;
  isHost: boolean;
  displayName: string;
  userEmail?: string;
  meetingPassword?: string | null;
  subject?: string;
  features: ClassroomFeatures;
}

export interface HostAccessResponse {
  liveClass: LiveClass;
  classroom: ClassroomSession;
}

export interface JoinClassroomResponse {
  liveClass: LiveClass;
  attendance?: LiveClassAttendanceItem | null;
  classroom: ClassroomSession;
}

export const liveClassService = {
  create: async (data: CreateLiveClassPayload): Promise<LiveClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes`, {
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
      throw new Error(getApiErrorMessage(body, 'Failed to schedule live class.'));
    }
    return body.data;
  },

  findAll: async (filters: LiveClassFilterParams = {}): Promise<PaginatedLiveClasses> => {
    const token = getAuthToken();
    const query = new URLSearchParams();
    if (filters.courseId && filters.courseId !== 'all') query.append('courseId', filters.courseId);
    if (filters.batchId && filters.batchId !== 'all') query.append('batchId', filters.batchId);
    if (filters.subjectId && filters.subjectId !== 'all') query.append('subjectId', filters.subjectId);
    if (filters.teacherId && filters.teacherId !== 'all') query.append('teacherId', filters.teacherId);
    if (filters.status && filters.status !== 'all') query.append('status', filters.status);
    if (filters.date) query.append('date', filters.date);
    if (filters.search && filters.search.trim()) query.append('search', filters.search.trim());
    if (filters.timeFilter && filters.timeFilter !== 'all') query.append('timeFilter', filters.timeFilter);
    if (filters.page) query.append('page', String(filters.page));
    if (filters.limit) query.append('limit', String(filters.limit));

    try {
      const response = await fetch(`${API_BASE_URL}/live-classes?${query.toString()}`, {
        method: 'GET',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'X-Academy-Subdomain': getSubdomain(),
        },
      });
      const body = await response.json();
      if (!response.ok || !body.success) {
        return { items: [], meta: { total: 0, page: 1, limit: 50, totalPages: 1 } };
      }
      return {
        items: body.data?.items || (Array.isArray(body.data) ? body.data : []),
        meta: body.data?.meta || { total: 0, page: 1, limit: 50, totalPages: 1 },
      };
    } catch (err) {
      console.error('liveClassService.findAll error:', err);
      return { items: [], meta: { total: 0, page: 1, limit: 50, totalPages: 1 } };
    }
  },

  findOne: async (id: string): Promise<LiveClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}`, {
      method: 'GET',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to fetch live class details.'));
    }
    return body.data;
  },

  update: async (id: string, data: UpdateLiveClassPayload): Promise<LiveClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}`, {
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
      throw new Error(getApiErrorMessage(body, 'Failed to update live class.'));
    }
    return body.data;
  },

  startClass: async (id: string): Promise<LiveClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}/start`, {
      method: 'PATCH',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to start live class.'));
    }
    return body.data;
  },

  completeClass: async (id: string): Promise<LiveClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}/complete`, {
      method: 'PATCH',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to complete live class.'));
    }
    return body.data;
  },

  cancelClass: async (id: string, reason?: string): Promise<LiveClass> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}/cancel`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
      body: JSON.stringify({ reason }),
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to cancel live class.'));
    }
    return body.data;
  },

  remove: async (id: string): Promise<void> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to delete live class.'));
    }
  },

  getHostAccess: async (id: string): Promise<HostAccessResponse> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}/host`, {
      method: 'POST',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to get host classroom access.'));
    }
    return body.data;
  },

  joinClassroom: async (id: string): Promise<JoinClassroomResponse> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}/join`, {
      method: 'POST',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
    const body = await response.json();
    if (!response.ok || !body.success) {
      throw new Error(getApiErrorMessage(body, 'Failed to join live classroom.'));
    }
    return body.data;
  },

  joinAttendance: async (id: string): Promise<JoinClassroomResponse | void> => {
    return liveClassService.joinClassroom(id);
  },

  leaveAttendance: async (id: string): Promise<void> => {
    const token = getAuthToken();
    await fetch(`${API_BASE_URL}/live-classes/${id}/leave`, {
      method: 'POST',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-Academy-Subdomain': getSubdomain(),
      },
    });
  },

  getAttendance: async (id: string): Promise<LiveClassAttendanceItem[]> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}/attendance`, {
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

  getAssociatedRecording: async (id: string): Promise<any | null> => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/live-classes/${id}/recording`, {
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
    return body.data || null;
  },
};

