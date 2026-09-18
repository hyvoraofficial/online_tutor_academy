import { API_BASE_URL, getSubdomain, getAuthToken } from '@/config/api.config';

export interface InstitutionInfo {
  id: string;
  name: string;
  subdomain: string;
  branchName: string;
  branchCode: string;
}

export interface StudentBiodata {
  id: string;
  name: string;
  admissionNumber: string;
  rollNumber: string;
  gender: string;
  parentName: string;
  parentPhone: string;
  email: string;
  courseName: string;
  courseCode: string;
  batchName: string;
  batchCode: string;
  academicYear: string;
}

export interface AcademicSummary {
  totalMaxMarks: number;
  totalObtainedMarks: number;
  averagePercentage: number;
  cgpa: number;
  finalGrade: string;
  resultStatus: 'PASSED' | 'FAILED';
  division: string;
  attendancePercentage: number;
  totalSubjects: number;
  issueDate: string;
}

export interface ReportSubjectCard {
  id: string;
  subjectCode: string;
  subjectName: string;
  examTitle: string;
  maxMarks: number;
  passingMarks: number;
  obtainedMarks: number;
  percentage: number;
  status: 'pass' | 'fail';
  gradeLetter: string;
  remarks: string;
}

export interface StudentReportCard {
  institution: InstitutionInfo;
  student: StudentBiodata;
  academicSummary: AcademicSummary;
  reportDetails: ReportSubjectCard[];
}

export const examService = {
  /**
   * Fetch personal student report card for authenticated student
   */
  async getMyReportCard(examId?: string): Promise<StudentReportCard> {
    const token = getAuthToken();
    const query = examId ? `?examId=${encodeURIComponent(examId)}` : '';
    const res = await fetch(`${API_BASE_URL}/exams/reports/me${query}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Academy-Subdomain': getSubdomain(),
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch personal student report card.');
    }

    const json = await res.json();
    return json.data;
  },

  /**
   * Fetch student report card by student ID (accessible by Admin, Teacher, Student)
   */
  async getStudentReportCard(
    studentId: string,
    examId?: string,
  ): Promise<StudentReportCard> {
    const token = getAuthToken();
    const query = examId ? `?examId=${encodeURIComponent(examId)}` : '';
    const res = await fetch(
      `${API_BASE_URL}/exams/reports/student/${encodeURIComponent(studentId)}${query}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Academy-Subdomain': getSubdomain(),
        },
      },
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch student report card.');
    }

    const json = await res.json();
    return json.data;
  },
};
