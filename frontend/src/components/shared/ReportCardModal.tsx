'use client';

import React, { useRef } from 'react';
import {
  Award,
  Download,
  Printer,
  X,
  Building2,
  Calendar,
  User,
  GraduationCap,
  CheckCircle2,
  XCircle,
  FileCheck,
  ShieldCheck,
  Percent,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { StudentReportCard } from '@/services/exam.service';

interface ReportCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportCard: StudentReportCard | null;
  loading?: boolean;
}

export function ReportCardModal({
  isOpen,
  onClose,
  reportCard,
  loading = false,
}: ReportCardModalProps) {
  const printAreaRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto print:p-0 print:bg-white print:static">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl flex flex-col print:border-none print:shadow-none print:max-h-none print:max-w-none print:w-full print:rounded-none">
        
        {/* Sticky Control Topbar - Hidden on Print */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 leading-tight">
                Official Student Report Card
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {reportCard?.student?.name ? `${reportCard.student.name} • ${reportCard.student.admissionNumber}` : 'Academic Transcript'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={handlePrint}
              disabled={loading || !reportCard}
              className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-9 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Download / Print PDF
            </Button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Report Card Content Body */}
        <div className="p-6 sm:p-10 space-y-8 flex-1" ref={printAreaRef}>
          {loading || !reportCard ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-10 h-10 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-700">Generating Official Academic Report Card...</p>
              <p className="text-xs text-slate-500">Retrieving subject scores, attendance metrics, and transcript verification records.</p>
            </div>
          ) : (
            <div className="space-y-8 print:space-y-6">
              
              {/* 1. INSTITUTION HEADER */}
              <div className="border-b-2 border-slate-900 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-center sm:text-left">
                <div className="flex items-center gap-4 justify-center sm:justify-start">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-2xl shadow-sm border border-indigo-700">
                    {reportCard.institution.name.charAt(0)}
                  </div>
                  <div>
                    <h1 className="text-2xl font-black text-slate-950 tracking-tight uppercase">
                      {reportCard.institution.name}
                    </h1>
                    <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
                      Center of Academic Excellence • {reportCard.institution.branchName}
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Portal: {reportCard.institution.subdomain}.scholarb.com • Academic Year {reportCard.student.academicYear}
                    </p>
                  </div>
                </div>

                <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                  <span className="inline-block px-3 py-1 bg-slate-100 text-slate-800 text-[11px] font-black uppercase tracking-widest rounded-lg border border-slate-200">
                    Official Grade Transcript
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium mt-1">
                    Issued: {reportCard.academicSummary.issueDate}
                  </p>
                </div>
              </div>

              {/* 2. STUDENT BIODATA GRID */}
              <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Student Name</span>
                  <span className="text-sm font-black text-slate-950 block mt-0.5">{reportCard.student.name}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Admission / Roll No</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">{reportCard.student.admissionNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Course Program</span>
                  <span className="font-bold text-slate-900 block mt-0.5">{reportCard.student.courseName}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Batch & Section</span>
                  <span className="font-bold text-indigo-700 block mt-0.5">{reportCard.student.batchName} ({reportCard.student.batchCode})</span>
                </div>

                <div className="border-t border-slate-200/80 pt-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Parent / Guardian</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{reportCard.student.parentName}</span>
                </div>
                <div className="border-t border-slate-200/80 pt-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Student Contact</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{reportCard.student.email}</span>
                </div>
                <div className="border-t border-slate-200/80 pt-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Term Attendance</span>
                  <span className="font-black text-emerald-700 block mt-0.5">{reportCard.academicSummary.attendancePercentage}% (Satisfactory)</span>
                </div>
                <div className="border-t border-slate-200/80 pt-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Campus Branch</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{reportCard.institution.branchName}</span>
                </div>
              </div>

              {/* 3. SUBJECT-WISE MARKSHEET TABLE */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4 text-indigo-600" />
                    Subject-Wise Academic Performance Record
                  </h3>
                  <span className="text-xs font-bold text-slate-500">
                    Total Enrolled Subjects: {reportCard.academicSummary.totalSubjects}
                  </span>
                </div>

                <div className="border border-slate-300 rounded-2xl overflow-hidden shadow-2xs">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-extrabold uppercase text-[11px]">
                        <th className="py-3 px-4">Subject & Code</th>
                        <th className="py-3 px-4">Exam Assessment</th>
                        <th className="py-3 px-3 text-center">Max Marks</th>
                        <th className="py-3 px-3 text-center">Pass Marks</th>
                        <th className="py-3 px-3 text-center">Marks Obtained</th>
                        <th className="py-3 px-3 text-center">Percentage</th>
                        <th className="py-3 px-3 text-center">Grade</th>
                        <th className="py-3 px-4 text-center">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-medium">
                      {reportCard.reportDetails.map((sub, idx) => (
                        <tr key={sub.id || idx} className="hover:bg-slate-50/50">
                          <td className="py-3.5 px-4 font-bold text-slate-950">
                            <div>{sub.subjectName}</div>
                            <div className="text-[10px] font-mono text-slate-500">{sub.subjectCode}</div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-700 font-medium">
                            {sub.examTitle}
                          </td>
                          <td className="py-3.5 px-3 text-center font-bold text-slate-600">
                            {sub.maxMarks}
                          </td>
                          <td className="py-3.5 px-3 text-center font-medium text-slate-500">
                            {sub.passingMarks}
                          </td>
                          <td className="py-3.5 px-3 text-center font-black text-slate-950 text-sm">
                            {sub.obtainedMarks}
                          </td>
                          <td className="py-3.5 px-3 text-center font-bold text-indigo-700">
                            {sub.percentage}%
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full font-black text-[11px] ${
                              sub.gradeLetter.startsWith('A')
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : sub.gradeLetter === 'B' || sub.gradeLetter === 'C'
                                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                : 'bg-rose-100 text-rose-800 border border-rose-200'
                            }`}>
                              {sub.gradeLetter}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {sub.status === 'pass' ? (
                              <span className="inline-flex items-center gap-1 font-bold text-emerald-700 text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Pass
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-bold text-rose-700 text-[11px]">
                                <XCircle className="w-3.5 h-3.5 text-rose-600" /> Fail
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 4. SUMMARY STATS BANNER */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-4 text-center">
                <div>
                  <span className="text-[10px] font-extrabold text-indigo-800 uppercase tracking-wider block">Grand Total</span>
                  <span className="text-lg font-black text-slate-900 block mt-0.5">
                    {reportCard.academicSummary.totalObtainedMarks} <span className="text-xs text-slate-500 font-bold">/ {reportCard.academicSummary.totalMaxMarks}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-indigo-800 uppercase tracking-wider block">Aggregate Percentage</span>
                  <span className="text-lg font-black text-indigo-700 block mt-0.5">
                    {reportCard.academicSummary.averagePercentage}%
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-indigo-800 uppercase tracking-wider block">Cumulative GPA (CGPA)</span>
                  <span className="text-lg font-black text-emerald-700 block mt-0.5">
                    {reportCard.academicSummary.cgpa} / 10.0
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-indigo-800 uppercase tracking-wider block">Final Classification</span>
                  <span className="text-xs font-black text-slate-950 block mt-1.5 uppercase bg-white py-1 px-2 rounded-lg border border-indigo-200">
                    {reportCard.academicSummary.division}
                  </span>
                </div>
              </div>

              {/* 5. GRADING SCALE & VERIFICATION FOOTER */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200 text-xs">
                {/* Grading Scale */}
                <div className="space-y-1.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-800 uppercase text-[10px] tracking-wider block">
                    Grading System Reference
                  </span>
                  <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-600 font-medium">
                    <div>A+: 90 - 100%</div>
                    <div>A: 80 - 89%</div>
                    <div>B: 70 - 79%</div>
                    <div>C: 60 - 69%</div>
                    <div>D: 50 - 59%</div>
                    <div>F: Below 50%</div>
                  </div>
                </div>

                {/* Faculty Signature */}
                <div className="flex flex-col justify-end text-center pt-8">
                  <div className="border-t border-slate-400 mx-4 pt-1 font-bold text-slate-800 text-xs">
                    Class Teacher / Faculty Advisor
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5">Signature & Date</span>
                </div>

                {/* Principal / Director Signature & Seal */}
                <div className="flex flex-col justify-end text-center pt-8">
                  <div className="border-t border-slate-400 mx-4 pt-1 font-bold text-slate-900 text-xs flex items-center justify-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    Principal / Academic Director
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5">Official Institution Seal</span>
                </div>
              </div>

            </div>
          )}
        </div>

        {/* Bottom Action Footer - Hidden on Print */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between rounded-b-3xl print:hidden">
          <span className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Digitally certified ScholarB Academy Academic Transcript
          </span>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs font-semibold text-slate-700 border-slate-300 hover:bg-slate-100 cursor-pointer"
            >
              Close
            </Button>
            <Button
              size="sm"
              onClick={handlePrint}
              disabled={loading || !reportCard}
              className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download / Print PDF
            </Button>
          </div>
        </div>

      </div>
    </div>
  );
}
