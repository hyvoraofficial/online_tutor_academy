'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { 
  Video, Plus, Search, Calendar, Users, Clock, Edit2, Trash2, 
  Play, CheckCircle2, XCircle, Eye, AlertCircle, RefreshCw, Layers, BookOpen, User, Film, UploadCloud
} from 'lucide-react';
import { liveClassService, LiveClass, LiveClassAttendanceItem } from '@/services/live-class.service';
import { LiveClassroomModal } from '@/components/live-classroom/LiveClassroomModal';
import { courseService, Course } from '@/services/course.service';
import { batchService, Batch } from '@/services/batch.service';
import { subjectService, Subject } from '@/services/subject.service';
import { teacherService, Teacher } from '@/services/teacher.service';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatsCard } from '@/components/shared/StatsCard';
import { useToast } from '@/providers/ToastProvider';

export default function AdminLiveClassesPage() {
  const router = useRouter();
  const { toast } = useToast();

  // Data states
  const [classes, setClasses] = React.useState<LiveClass[]>([]);
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [batches, setBatches] = React.useState<Batch[]>([]);
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [teachers, setTeachers] = React.useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  // Filter states
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [courseFilter, setCourseFilter] = React.useState('all');
  const [batchFilter, setBatchFilter] = React.useState('all');
  const [subjectFilter, setSubjectFilter] = React.useState('all');
  const [timeFilter, setTimeFilter] = React.useState<'all' | 'upcoming' | 'today' | 'live' | 'past'>('all');
  const [dateFilter, setDateFilter] = React.useState('');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [isViewOpen, setIsViewOpen] = React.useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = React.useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = React.useState(false);

  const [selectedClass, setSelectedClass] = React.useState<LiveClass | null>(null);
  const [attendanceList, setAttendanceList] = React.useState<LiveClassAttendanceItem[]>([]);
  const [cancelReason, setCancelReason] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Admin Classroom Modal State
  const [isAdminClassroomOpen, setIsAdminClassroomOpen] = React.useState(false);
  const [adminClassroomId, setAdminClassroomId] = React.useState<string | null>(null);
  const [adminClassroomClass, setAdminClassroomClass] = React.useState<LiveClass | null>(null);

  // Form states
  const [formCourseId, setFormCourseId] = React.useState('');
  const [formBatchId, setFormBatchId] = React.useState('');
  const [formSubjectId, setFormSubjectId] = React.useState('');
  const [formTeacherId, setFormTeacherId] = React.useState('');
  const [formTitle, setFormTitle] = React.useState('');
  const [formDescription, setFormDescription] = React.useState('');
  const [formStartTime, setFormStartTime] = React.useState('');
  const [formEndTime, setFormEndTime] = React.useState('');
  const [formProvider, setFormProvider] = React.useState('in_app');

  // Load dropdown references
  React.useEffect(() => {
    const fetchReferences = async () => {
      try {
        const [resCourses, resBatches, resTeachers] = await Promise.all([
          courseService.findAll('', '', 'active', 1, 100),
          batchService.findAll('', '', '', 'active', 1, 100),
          teacherService.findAll('', 'active', 1, 100),
        ]);
        setCourses(resCourses.courses);
        setBatches(resBatches.batches);
        setTeachers(resTeachers.teachers);
      } catch (err: any) {
        console.error('Failed to load live class references:', err);
      }
    };
    fetchReferences();
  }, []);

  // Filter dependent batches and subjects for form
  const formFilteredBatches = React.useMemo(() => {
    if (!formCourseId) return [];
    return batches.filter((b) => b.courseId === formCourseId);
  }, [batches, formCourseId]);

  const [formSubjects, setFormSubjects] = React.useState<Subject[]>([]);
  React.useEffect(() => {
    if (!formCourseId) {
      setFormSubjects([]);
      return;
    }
    const fetchSubjects = async () => {
      try {
        const list = await subjectService.findAll(formCourseId);
        setFormSubjects(list);
      } catch (err) {
        console.error('Failed to fetch subjects for course:', err);
      }
    };
    fetchSubjects();
  }, [formCourseId]);

  // Fetch live classes list
  const fetchClasses = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await liveClassService.findAll({
        search,
        status: statusFilter,
        courseId: courseFilter,
        batchId: batchFilter,
        subjectId: subjectFilter,
        timeFilter,
        date: dateFilter,
        limit: 100,
      });
      setClasses(res.items);
    } catch (err: any) {
      toast('Failed to load live classes', err.message || 'Server error', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, courseFilter, batchFilter, subjectFilter, timeFilter, dateFilter, toast]);

  React.useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  // Stats calculation
  const stats = React.useMemo(() => {
    const liveNow = classes.filter((c) => c.status === 'live').length;
    const scheduled = classes.filter((c) => c.status === 'scheduled').length;
    const completed = classes.filter((c) => c.status === 'completed').length;
    return { liveNow, scheduled, completed, total: classes.length };
  }, [classes]);

  // Open Create Modal
  const handleOpenCreate = () => {
    setFormCourseId(courses[0]?.id || '');
    setFormBatchId('');
    setFormSubjectId('');
    setFormTeacherId(teachers[0]?.id || '');
    setFormTitle('');
    setFormDescription('');
    const now = new Date(Date.now() + 3600000); // 1 hour ahead
    setFormStartTime(now.toISOString().substring(0, 16));
    const end = new Date(Date.now() + 7200000); // 2 hours ahead
    setFormEndTime(end.toISOString().substring(0, 16));
    setFormProvider('in_app');
    setIsCreateOpen(true);
  };

  // Submit Create
  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCourseId || !formBatchId || !formSubjectId || !formTeacherId || !formTitle || !formStartTime) {
      toast('Missing Details', 'Please fill in all required fields including Course, Batch, Subject, Teacher, and Start Time.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await liveClassService.create({
        courseId: formCourseId,
        batchId: formBatchId,
        subjectId: formSubjectId,
        teacherId: formTeacherId,
        title: formTitle,
        description: formDescription,
        scheduledStartTime: new Date(formStartTime).toISOString(),
        scheduledEndTime: formEndTime ? new Date(formEndTime).toISOString() : undefined,
        meetingProvider: formProvider,
      });
      toast('Live Class Scheduled', 'The class has been created and mapped to students successfully.', 'success');
      setIsCreateOpen(false);
      fetchClasses();
    } catch (err: any) {
      toast('Scheduling Failed', err.message || 'Could not schedule live class.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (cls: LiveClass) => {
    setSelectedClass(cls);
    setFormTitle(cls.title);
    setFormDescription(cls.description || '');
    setFormStartTime(new Date(cls.scheduledStartTime).toISOString().substring(0, 16));
    setFormEndTime(cls.scheduledEndTime ? new Date(cls.scheduledEndTime).toISOString().substring(0, 16) : '');
    setIsEditOpen(true);
  };

  // Submit Edit
  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass) return;

    setIsSubmitting(true);
    try {
      await liveClassService.update(selectedClass.id, {
        title: formTitle,
        description: formDescription,
        scheduledStartTime: new Date(formStartTime).toISOString(),
        scheduledEndTime: formEndTime ? new Date(formEndTime).toISOString() : undefined,
      });
      toast('Updated Successfully', 'Live class details updated.', 'success');
      setIsEditOpen(false);
      fetchClasses();
    } catch (err: any) {
      toast('Update Failed', err.message || 'Could not update live class.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Lifecycle actions
  const handleStartClass = async (cls: LiveClass) => {
    try {
      await liveClassService.startClass(cls.id);
      toast('Class is Now LIVE', `Session "${cls.title}" has transitioned to LIVE status.`, 'success');
      fetchClasses();
    } catch (err: any) {
      toast('Failed to start class', err.message || 'Error occurred', 'error');
    }
  };

  const handleCompleteClass = async (cls: LiveClass) => {
    try {
      await liveClassService.completeClass(cls.id);
      toast('Class Completed', `Session "${cls.title}" has been marked as completed.`, 'success');
      fetchClasses();
    } catch (err: any) {
      toast('Failed to complete class', err.message || 'Error occurred', 'error');
    }
  };

  const handleOpenCancel = (cls: LiveClass) => {
    setSelectedClass(cls);
    setCancelReason('');
    setIsCancelConfirmOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!selectedClass) return;
    setIsSubmitting(true);
    try {
      await liveClassService.cancelClass(selectedClass.id, cancelReason);
      toast('Class Cancelled', `Live Class "${selectedClass.title}" has been cancelled.`, 'info');
      setIsCancelConfirmOpen(false);
      fetchClasses();
    } catch (err: any) {
      toast('Cancellation Failed', err.message || 'Error occurred', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDelete = (cls: LiveClass) => {
    setSelectedClass(cls);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedClass) return;
    setIsSubmitting(true);
    try {
      await liveClassService.remove(selectedClass.id);
      toast('Deleted', 'Live Class record deleted.', 'success');
      setIsDeleteConfirmOpen(false);
      fetchClasses();
    } catch (err: any) {
      toast('Deletion Failed', err.message || 'Error occurred', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewDetails = async (cls: LiveClass) => {
    setSelectedClass(cls);
    setIsViewOpen(true);
    try {
      const att = await liveClassService.getAttendance(cls.id);
      setAttendanceList(att);
    } catch (e) {
      setAttendanceList([]);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'live':
        return <Badge variant="success" className="animate-pulse bg-emerald-500 text-white font-bold">🔴 LIVE NOW</Badge>;
      case 'scheduled':
        return <Badge variant="info" className="bg-sky-100 text-sky-700 font-semibold border-sky-200">Scheduled</Badge>;
      case 'completed':
        return <Badge variant="neutral" className="bg-slate-100 text-slate-700 font-semibold">Completed</Badge>;
      case 'cancelled':
        return <Badge variant="error" className="bg-rose-100 text-rose-700 font-semibold border-rose-200">Cancelled</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <Video className="w-8 h-8 text-primary" />
            Live Classes
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Schedule, manage, and monitor real-time virtual classrooms across courses & batches.
          </p>
        </div>
        <Button 
          onClick={handleOpenCreate} 
          className="cursor-pointer gap-2 font-bold shadow-md self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Schedule Live Class
        </Button>
      </div>

      {/* KPI Stats Widgets */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Sessions"
          value={stats.total}
          icon={<Layers className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Live Right Now"
          value={stats.liveNow}
          icon={<Video className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Upcoming Scheduled"
          value={stats.scheduled}
          icon={<Calendar className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Completed Classes"
          value={stats.completed}
          icon={<CheckCircle2 className="w-5 h-5 text-primary" />}
        />
      </div>

      {/* Filter Control Bar */}
      <Card className="p-4 border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-600" />
            <Input
              placeholder="Search by class title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled Only</option>
            <option value="live">🔴 Live Now Only</option>
            <option value="completed">Completed Only</option>
            <option value="cancelled">Cancelled Only</option>
          </select>

          {/* Time Filter */}
          <select
            value={timeFilter}
            onChange={(e: any) => setTimeFilter(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">All Timelines</option>
            <option value="today">Today's Sessions</option>
            <option value="upcoming">Upcoming Future</option>
            <option value="past">Past / Completed</option>
          </select>

          {/* Date Picker */}
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="text-xs"
          />
        </div>

        {/* Secondary Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setBatchFilter('all');
            }}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
            ))}
          </select>

          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All Batches</option>
            {batches
              .filter((b) => courseFilter === 'all' || b.courseId === courseFilter)
              .map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setCourseFilter('all');
              setBatchFilter('all');
              setSubjectFilter('all');
              setTimeFilter('all');
              setDateFilter('');
            }}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 self-center"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1" />
            Reset Filters
          </Button>
        </div>
      </Card>

      {/* Main Classes Data Table */}
      <Card className="border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4">Live Class Title</th>
                <th className="py-3 px-4">Course & Batch</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Teacher</th>
                <th className="py-3 px-4">Schedule Time</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Attendees</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-600">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-primary mb-2" />
                    Loading live classes...
                  </td>
                </tr>
              ) : classes.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-600">
                    <Video className="w-10 h-10 mx-auto text-slate-600 mb-2" />
                    <p className="font-bold text-sm text-slate-700">No Live Classes Found</p>
                    <p className="text-xs text-slate-600 mt-1">Schedule a new live class session to get started.</p>
                  </td>
                </tr>
              ) : (
                classes.map((cls) => {
                  const startTime = new Date(cls.scheduledStartTime);
                  const isScheduled = cls.status === 'scheduled';
                  const isLive = cls.status === 'live';
                  const isCompleted = cls.status === 'completed';

                  return (
                    <tr key={cls.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        <div className="flex flex-col">
                          <span className="truncate max-w-[220px]">{cls.title}</span>
                          {cls.description && (
                            <span className="text-[10px] text-slate-600 font-normal truncate max-w-[220px]">
                              {cls.description}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900">{cls.course?.name || '-'}</span>
                          <span className="text-[10px] text-slate-600 font-medium">Batch: {cls.batch?.name || '-'}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-700">
                        {cls.subject?.name || '-'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-600" />
                          <span className="font-medium">
                            {cls.teacher?.user ? `${cls.teacher.user.firstName} ${cls.teacher.user.lastName || ''}`.trim() : 'Assigned Teacher'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900">
                            {startTime.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                          <span className="text-[10px] text-slate-600 font-medium flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {getStatusBadge(cls.status)}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                        {cls._count?.attendances || 0}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isScheduled && (
                            <button
                              onClick={() => {
                                setAdminClassroomId(cls.id);
                                setAdminClassroomClass(cls);
                                setIsAdminClassroomOpen(true);
                              }}
                              title="Start & Enter Classroom"
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                          )}
                          {isLive && (
                            <button
                              onClick={() => {
                                setAdminClassroomId(cls.id);
                                setAdminClassroomClass(cls);
                                setIsAdminClassroomOpen(true);
                              }}
                              title="Enter Live Classroom (Host/Monitor)"
                              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer animate-pulse"
                            >
                              <Video className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isLive && (
                            <button
                              onClick={() => handleCompleteClass(cls)}
                              title="Mark as Completed"
                              className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isCompleted && (
                            <>
                              {cls.recordedClasses && cls.recordedClasses.length > 0 ? (
                                <button
                                  onClick={() => router.push(`/admin/recorded-classes?search=${encodeURIComponent(cls.title)}`)}
                                  title="Recording Available - View in Library"
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold transition-colors cursor-pointer border border-indigo-200/60"
                                >
                                  <Film className="w-3.5 h-3.5 text-indigo-600" />
                                  <span className="hidden xl:inline">Recording Available</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => router.push(`/admin/recorded-classes?liveClassId=${cls.id}`)}
                                  title="Upload Class Recording"
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold transition-colors cursor-pointer border border-blue-200/60"
                                >
                                  <UploadCloud className="w-3.5 h-3.5 text-blue-600" />
                                  <span className="hidden xl:inline">Upload Recording</span>
                                </button>
                              )}
                            </>
                          )}
                          <button
                            onClick={() => handleViewDetails(cls)}
                            title="View Class Info & Attendance"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isScheduled && (
                            <>
                              <button
                                onClick={() => handleOpenEdit(cls)}
                                title="Edit Schedule"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleOpenCancel(cls)}
                                title="Cancel Class"
                                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => handleOpenDelete(cls)}
                            title="Delete Record"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* CREATE MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 my-8">
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-4">
              <Video className="w-5 h-5 text-primary" />
              Schedule Live Class
            </h3>

            <form onSubmit={handleSubmitCreate} className="space-y-4">
              {/* Course Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Course *</label>
                <select
                  value={formCourseId}
                  onChange={(e) => {
                    setFormCourseId(e.target.value);
                    setFormBatchId('');
                    setFormSubjectId('');
                  }}
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">-- Choose Course --</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                  ))}
                </select>
              </div>

              {/* Batch & Subject Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target Batch *</label>
                  <select
                    value={formBatchId}
                    onChange={(e) => setFormBatchId(e.target.value)}
                    required
                    disabled={!formCourseId}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-primary/20 disabled:bg-slate-100"
                  >
                    <option value="">-- Choose Batch --</option>
                    {formFilteredBatches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
                  <select
                    value={formSubjectId}
                    onChange={(e) => setFormSubjectId(e.target.value)}
                    required
                    disabled={!formCourseId}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-primary/20 disabled:bg-slate-100"
                  >
                    <option value="">-- Choose Subject --</option>
                    {formSubjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Teacher Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Teacher *</label>
                <select
                  value={formTeacherId}
                  onChange={(e) => setFormTeacherId(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">-- Select Teacher --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.user ? `${t.user.firstName} ${t.user.lastName || ''}`.trim() : t.employeeNumber} ({t.employeeNumber})
                    </option>
                  ))}
                </select>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Class Title *</label>
                <Input
                  placeholder="e.g. Chapter 4: Calculus Derivatives Deep Dive"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Topic / Description</label>
                <textarea
                  placeholder="Brief overview of concepts covered..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>

              {/* Timing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Date & Time *</label>
                  <Input
                    type="datetime-local"
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    required
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Estimated End Time</label>
                  <Input
                    type="datetime-local"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>

              {/* Provider info notice */}
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl flex items-start gap-2 text-[11px] text-indigo-800">
                <AlertCircle className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  Online classroom allocates secure real-time audio, video, screen share, and chat channels.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsCreateOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="font-bold"
                >
                  {isSubmitting ? 'Scheduling...' : 'Schedule Class'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {isEditOpen && selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="text-lg font-black text-slate-900 mb-4">Edit Live Class Schedule</h3>
            <form onSubmit={handleSubmitEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Class Title *</label>
                <Input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Start Time *</label>
                <Input
                  type="datetime-local"
                  value={formStartTime}
                  onChange={(e) => setFormStartTime(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">End Time</label>
                <Input
                  type="datetime-local"
                  value={formEndTime}
                  onChange={(e) => setFormEndTime(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>Save Changes</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW & ATTENDANCE MODAL */}
      {isViewOpen && selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900">{selectedClass.title}</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedClass.course?.name} • Batch: {selectedClass.batch?.name} • Subject: {selectedClass.subject?.name}
                </p>
              </div>
              {getStatusBadge(selectedClass.status)}
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
              {/* Quick Enter Live Classroom for Admin */}
              {(selectedClass.status === 'live' || selectedClass.status === 'scheduled') && (
                <Button
                  onClick={() => {
                    setIsViewOpen(false);
                    setAdminClassroomId(selectedClass.id);
                    setAdminClassroomClass(selectedClass);
                    setIsAdminClassroomOpen(true);
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-xs"
                >
                  <Video className="w-4 h-4" />
                  Enter Live Classroom (Monitor / Host)
                </Button>
              )}

              {/* Recording Status & Upload CTA for Completed Class */}
              {selectedClass.status === 'completed' && (
                <div className="p-3.5 rounded-xl border border-indigo-100 bg-indigo-50/70 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-indigo-600 text-white rounded-lg">
                      <Film className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-indigo-950">
                        {selectedClass.recordedClasses && selectedClass.recordedClasses.length > 0
                          ? 'Recording Available'
                          : 'Class Recording Not Uploaded'}
                      </p>
                      <p className="text-[11px] text-indigo-700">
                        {selectedClass.recordedClasses && selectedClass.recordedClasses.length > 0
                          ? 'This session has an associated recording in the library.'
                          : 'Upload a manual recording from meeting platform or physical session.'}
                      </p>
                    </div>
                  </div>

                  {selectedClass.recordedClasses && selectedClass.recordedClasses.length > 0 ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        setIsViewOpen(false);
                        router.push(`/admin/recorded-classes?search=${encodeURIComponent(selectedClass.title)}`);
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      View in Library
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => {
                        setIsViewOpen(false);
                        router.push(`/admin/recorded-classes?liveClassId=${selectedClass.id}`);
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-1.5"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      Upload Recording
                    </Button>
                  )}
                </div>
              )}

              {/* Session Meta */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl text-xs">
                <div>
                  <span className="text-[10px] text-slate-600 font-bold uppercase">Scheduled</span>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {new Date(selectedClass.scheduledStartTime).toLocaleString()}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-600 font-bold uppercase">Teacher</span>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {selectedClass.teacher?.user ? `${selectedClass.teacher.user.firstName} ${selectedClass.teacher.user.lastName || ''}`.trim() : 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-600 font-bold uppercase">Provider</span>
                  <p className="font-semibold text-slate-800 mt-0.5 capitalize">
                    {selectedClass.meetingProvider}
                  </p>
                </div>
              </div>

              {/* Attendance Log Table */}
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-primary" />
                  Recorded Attendance ({attendanceList.length})
                </h4>

                {attendanceList.length === 0 ? (
                  <div className="p-6 text-center bg-slate-50 rounded-xl text-xs text-slate-600">
                    No student attendance records captured yet for this session.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                        <tr>
                          <th className="py-2 px-3">Student</th>
                          <th className="py-2 px-3">Admission #</th>
                          <th className="py-2 px-3">Joined At</th>
                          <th className="py-2 px-3">Left At</th>
                          <th className="py-2 px-3 text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {attendanceList.map((att) => (
                          <tr key={att.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-semibold text-slate-800">
                              {att.student?.user ? `${att.student.user.firstName} ${att.student.user.lastName || ''}`.trim() : '-'}
                            </td>
                            <td className="py-2 px-3 text-slate-600">{att.student?.admissionNumber || '-'}</td>
                            <td className="py-2 px-3 text-slate-600">{new Date(att.joinedAt).toLocaleTimeString()}</td>
                            <td className="py-2 px-3 text-slate-600">
                              {att.leftAt ? new Date(att.leftAt).toLocaleTimeString() : <Badge variant="success" className="text-[10px]">In Class</Badge>}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-slate-700">
                              {att.durationSeconds > 0 ? `${Math.round(att.durationSeconds / 60)} min` : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <Button variant="outline" onClick={() => setIsViewOpen(false)}>Close</Button>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL CONFIRM MODAL */}
      {isCancelConfirmOpen && selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="text-base font-black text-slate-900 mb-2">Cancel Live Class</h3>
            <p className="text-xs text-slate-600 mb-3">
              Are you sure you want to cancel "{selectedClass.title}"? Enrolled students will be notified.
            </p>
            <Input
              placeholder="Reason for cancellation (optional)"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="text-xs mb-4"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsCancelConfirmOpen(false)}>Back</Button>
              <Button variant="danger" size="sm" onClick={handleConfirmCancel} disabled={isSubmitting}>
                Confirm Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {isDeleteConfirmOpen && selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="text-base font-black text-rose-600 mb-2">Delete Live Class</h3>
            <p className="text-xs text-slate-600 mb-4">
              Are you sure you want to delete "{selectedClass.title}"? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsDeleteConfirmOpen(false)}>Back</Button>
              <Button variant="danger" size="sm" onClick={handleConfirmDelete} disabled={isSubmitting}>
                Delete Class
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN LIVE CLASSROOM MODAL (MONITOR / HOST) */}
      {isAdminClassroomOpen && adminClassroomId && (
        <LiveClassroomModal
          isOpen={isAdminClassroomOpen}
          onClose={() => {
            setIsAdminClassroomOpen(false);
            setAdminClassroomId(null);
            setAdminClassroomClass(null);
            fetchClasses();
          }}
          liveClassId={adminClassroomId}
          isHost={true}
          initialClass={adminClassroomClass}
          onClassCompleted={() => {
            fetchClasses();
          }}
        />
      )}
    </div>
  );
}
