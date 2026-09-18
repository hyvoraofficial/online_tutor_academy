'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Film,
  Plus,
  Search,
  BookOpen,
  Layers,
  Users,
  Clock,
  Edit2,
  Trash2,
  Play,
  CheckCircle2,
  XCircle,
  Eye,
  BarChart3,
  RefreshCw,
  UploadCloud,
  FileText,
  Radio,
  Archive,
  AlertCircle,
  Info,
  X,
  User,
} from 'lucide-react';
import {
  recordedClassService,
  RecordedClass,
  LectureAnalytics,
} from '@/services/recorded-class.service';
import { courseService, Course } from '@/services/course.service';
import { batchService, Batch } from '@/services/batch.service';
import { subjectService, Subject } from '@/services/subject.service';
import { teacherService, Teacher } from '@/services/teacher.service';
import { liveClassService, LiveClass } from '@/services/live-class.service';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatsCard } from '@/components/shared/StatsCard';
import { useToast } from '@/providers/ToastProvider';
import { RecordedClassPlayerModal } from '@/components/recorded-classes/RecordedClassPlayerModal';

function AdminRecordedClassesContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const queryLiveClassId = searchParams ? searchParams.get('liveClassId') : null;
  const autoOpenedRef = React.useRef(false);

  // Data states
  const [classes, setClasses] = React.useState<RecordedClass[]>([]);
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [batches, setBatches] = React.useState<Batch[]>([]);
  const [teachers, setTeachers] = React.useState<Teacher[]>([]);
  const [liveClasses, setLiveClasses] = React.useState<LiveClass[]>([]);

  // Filter & Pagination States
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [courseFilter, setCourseFilter] = React.useState<string>('');
  const [batchFilter, setBatchFilter] = React.useState<string>('');
  const [subjectFilter, setSubjectFilter] = React.useState<string>('');
  const [isLoading, setIsLoading] = React.useState(true);

  // Modal States
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = React.useState(false);
  const [isPlayerOpen, setIsPlayerOpen] = React.useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = React.useState(false);
  const [selectedClass, setSelectedClass] = React.useState<RecordedClass | null>(null);
  const [analyticsData, setAnalyticsData] = React.useState<LectureAnalytics | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<string | null>(null);

  // Create Form State
  const [sourceType, setSourceType] = React.useState<'upload' | 'external'>('upload');
  const [selectedLiveClassId, setSelectedLiveClassId] = React.useState('');
  const [formCourseId, setFormCourseId] = React.useState('');
  const [formBatchId, setFormBatchId] = React.useState('');
  const [formSubjectId, setFormSubjectId] = React.useState('');
  const [formTeacherId, setFormTeacherId] = React.useState('');
  const [formTitle, setFormTitle] = React.useState('');
  const [formDescription, setFormDescription] = React.useState('');
  const [formChapter, setFormChapter] = React.useState('');
  const [formTopic, setFormTopic] = React.useState('');
  const [formVideoUrl, setFormVideoUrl] = React.useState('');
  const [formDurationMinutes, setFormDurationMinutes] = React.useState('45');
  const [formPublishNow, setFormPublishNow] = React.useState(true);
  const [videoFile, setVideoFile] = React.useState<File | null>(null);
  const [resources, setResources] = React.useState<{ title: string; resourceType: string; url: string }[]>([]);

  // Load dropdown references
  React.useEffect(() => {
    const fetchReferences = async () => {
      try {
        const [resCourses, resBatches, resTeachers, resLive] = await Promise.all([
          courseService.findAll('', '', 'active', 1, 100),
          batchService.findAll('', '', '', 'active', 1, 100),
          teacherService.findAll('', 'active', 1, 100),
          liveClassService.findAll({ limit: 100 }),
        ]);
        setCourses(resCourses.courses);
        setBatches(resBatches.batches);
        setTeachers(resTeachers.teachers);
        setLiveClasses(resLive.items);
      } catch (err: any) {
        console.error('Failed to load references:', err);
      }
    };
    fetchReferences();
  }, []);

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

  // Fetch recorded classes list
  const fetchClasses = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await recordedClassService.findAll({
        search,
        status: statusFilter,
        courseId: courseFilter,
        batchId: batchFilter,
        subjectId: subjectFilter,
        limit: 100,
      });
      setClasses(res.items);
    } catch (err: any) {
      toast('Failed to load recorded classes', err.message || 'Server error', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, courseFilter, batchFilter, subjectFilter, toast]);

  React.useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  // Stats calculation
  const stats = React.useMemo(() => {
    const published = classes.filter((c) => c.status === 'published').length;
    const drafts = classes.filter((c) => c.status === 'draft').length;
    const archived = classes.filter((c) => c.status === 'archived').length;
    return { total: classes.length, published, drafts, archived };
  }, [classes]);

  // When an associated live class is selected in create modal, auto fill organizational metadata
  const handleSelectLiveClass = (liveId: string) => {
    setSelectedLiveClassId(liveId);
    if (!liveId) return;
    const live = liveClasses.find((l) => l.id === liveId);
    if (live) {
      setFormCourseId(live.courseId);
      setFormBatchId(live.batchId);
      setFormSubjectId(live.subjectId);
      setFormTeacherId(live.teacherId);
      if (!formTitle || formTitle.startsWith('Lecture:')) {
        setFormTitle(`Lecture: ${live.title}`);
      }
      if (!formDescription) {
        setFormDescription(live.description || '');
      }
    }
  };

  const handleOpenCreate = () => {
    setSourceType('upload');
    setSelectedLiveClassId('');
    setFormCourseId(courses[0]?.id || '');
    setFormBatchId('');
    setFormSubjectId('');
    setFormTeacherId(teachers[0]?.id || '');
    setFormTitle('');
    setFormDescription('');
    setFormChapter('');
    setFormTopic('');
    setFormVideoUrl('');
    setFormDurationMinutes('45');
    setFormPublishNow(true);
    setVideoFile(null);
    setResources([]);
    setUploadProgress(null);
    setIsCreateOpen(true);
  };

  // Auto-open create modal if navigated with liveClassId query parameter
  React.useEffect(() => {
    if (queryLiveClassId && liveClasses.length > 0 && !autoOpenedRef.current) {
      autoOpenedRef.current = true;
      const targetLive = liveClasses.find((l) => l.id === queryLiveClassId);
      if (targetLive) {
        setSourceType('upload');
        setSelectedLiveClassId(targetLive.id);
        setFormCourseId(targetLive.courseId);
        setFormBatchId(targetLive.batchId);
        setFormSubjectId(targetLive.subjectId);
        setFormTeacherId(targetLive.teacherId);
        setFormTitle(`Lecture: ${targetLive.title}`);
        setFormDescription(targetLive.description || '');
        setFormChapter('');
        setFormTopic('');
        setFormVideoUrl('');
        setFormDurationMinutes('45');
        setFormPublishNow(true);
        setVideoFile(null);
        setResources([]);
        setUploadProgress(null);
        setIsCreateOpen(true);
      }
    }
  }, [queryLiveClassId, liveClasses]);

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCourseId || !formBatchId || !formSubjectId || !formTeacherId || !formTitle) {
      toast('Missing Details', 'Please fill in all mandatory fields.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      let storagePath: string | undefined = undefined;
      let finalVideoUrl = formVideoUrl;

      // Handle direct video upload
      if (sourceType === 'upload') {
        if (!videoFile) {
          toast('Video Required', 'Please select a video file to upload.', 'warning');
          setIsSubmitting(false);
          return;
        }

        setUploadProgress('Preparing secure direct upload to storage...');
        const uploadUrlData = await recordedClassService.getUploadUrl({
          filename: videoFile.name,
          purpose: 'video',
          contentType: videoFile.type || 'video/mp4',
        });

        storagePath = uploadUrlData.storagePath;

        if (uploadUrlData.signedUrl) {
          setUploadProgress('Uploading video directly to storage...');
          await recordedClassService.uploadDirect(
            uploadUrlData.signedUrl,
            videoFile,
            videoFile.type || 'video/mp4',
          );
        }
      }

      setUploadProgress('Saving lecture metadata...');
      const durationSeconds = Math.max(0, parseInt(formDurationMinutes, 10) * 60 || 2700);

      await recordedClassService.create({
        courseId: formCourseId,
        batchId: formBatchId,
        subjectId: formSubjectId,
        teacherId: formTeacherId,
        liveClassId: selectedLiveClassId ? selectedLiveClassId : undefined,
        title: formTitle,
        description: formDescription,
        chapter: formChapter || undefined,
        topic: formTopic || undefined,
        videoSource: sourceType,
        videoUrl: sourceType === 'external' ? (finalVideoUrl || undefined) : undefined,
        storagePath: sourceType === 'upload' ? storagePath : undefined,
        durationSeconds,
        status: formPublishNow ? 'published' : 'draft',
        resources: resources.filter((r) => r.title.trim() && r.url.trim()),
      });

      toast('Success', 'Recorded class created and added to library!', 'success');
      setIsCreateOpen(false);
      fetchClasses();
    } catch (err: any) {
      toast('Creation Failed', err.message || 'Could not save recorded class.', 'error');
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleOpenEdit = (cls: RecordedClass) => {
    setSelectedClass(cls);
    setFormTitle(cls.title);
    setFormDescription(cls.description || '');
    setFormChapter(cls.chapter || '');
    setFormTopic(cls.topic || '');
    setFormDurationMinutes(String(Math.round((cls.durationSeconds || 0) / 60)));
    setIsEditOpen(true);
  };

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass) return;

    setIsSubmitting(true);
    try {
      await recordedClassService.update(selectedClass.id, {
        title: formTitle,
        description: formDescription,
        chapter: formChapter || undefined,
        topic: formTopic || undefined,
        durationSeconds: parseInt(formDurationMinutes, 10) * 60,
      });
      toast('Updated Successfully', 'Lecture metadata updated.', 'success');
      setIsEditOpen(false);
      fetchClasses();
    } catch (err: any) {
      toast('Update Failed', err.message || 'Error updating lecture.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePublish = async (cls: RecordedClass) => {
    try {
      if (cls.status === 'published') {
        await recordedClassService.unpublish(cls.id);
        toast('Unpublished', `"${cls.title}" is now hidden from students.`, 'info');
      } else {
        await recordedClassService.publish(cls.id);
        toast('Published', `"${cls.title}" is now available to students.`, 'success');
      }
      fetchClasses();
    } catch (err: any) {
      toast('Action Failed', err.message || 'Error occurred', 'error');
    }
  };

  const handleArchive = async (cls: RecordedClass) => {
    try {
      await recordedClassService.archive(cls.id);
      toast('Archived', `"${cls.title}" has been moved to archive.`, 'info');
      fetchClasses();
    } catch (err: any) {
      toast('Failed to archive', err.message || 'Error occurred', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedClass) return;
    setIsSubmitting(true);
    try {
      await recordedClassService.remove(selectedClass.id);
      toast('Deleted', 'Recorded lecture removed.', 'success');
      setIsDeleteConfirmOpen(false);
      fetchClasses();
    } catch (err: any) {
      toast('Deletion Failed', err.message || 'Error occurred', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenAnalytics = async (cls: RecordedClass) => {
    setSelectedClass(cls);
    setIsAnalyticsOpen(true);
    setIsLoadingAnalytics(true);
    try {
      const data = await recordedClassService.getAnalytics(cls.id);
      setAnalyticsData(data);
    } catch (err: any) {
      toast('Analytics Failed', err.message || 'Could not load analytics.', 'error');
      setAnalyticsData(null);
    } finally {
      setIsLoadingAnalytics(false);
    }
  };

  const handleOpenPlayer = (cls: RecordedClass) => {
    setSelectedClass(cls);
    setIsPlayerOpen(true);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hrs > 0) return `${hrs}h ${remMins}m`;
    return `${mins} mins`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'published':
        return <Badge variant="success" className="bg-emerald-50 text-emerald-700 border-emerald-200">Published</Badge>;
      case 'draft':
        return <Badge variant="neutral" className="bg-slate-100 text-slate-700">Draft</Badge>;
      case 'archived':
        return <Badge variant="neutral" className="bg-amber-50 text-amber-700 border-amber-200">Archived</Badge>;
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
            <Film className="w-8 h-8 text-primary" />
            Recorded Classes Library
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Manage on-demand recorded video lectures, attach study resources, and monitor student watch progress.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="cursor-pointer gap-2 font-bold shadow-md self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          Add Recorded Lecture
        </Button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Total Recordings" value={stats.total} icon={<Film className="w-5 h-5 text-primary" />} />
        <StatsCard title="Published Lectures" value={stats.published} icon={<CheckCircle2 className="w-5 h-5 text-primary" />} />
        <StatsCard title="Drafts & Unlisted" value={stats.drafts} icon={<Clock className="w-5 h-5 text-primary" />} />
        <StatsCard title="Archived Lectures" value={stats.archived} icon={<Archive className="w-5 h-5 text-primary" />} />
      </div>

      {/* Filter Control Bar */}
      <Card className="p-4 border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <Input
              placeholder="Search by title, chapter, topic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published Only</option>
            <option value="draft">Drafts Only</option>
            <option value="archived">Archived Only</option>
          </select>

          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setBatchFilter('all');
            }}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
            ))}
          </select>

          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All Batches</option>
            {batches
              .filter((b) => courseFilter === 'all' || b.courseId === courseFilter)
              .map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
          </select>
        </div>
      </Card>

      {/* Main Classes Data Table */}
      <Card className="border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4">Lecture Title & Chapter</th>
                <th className="py-3 px-4">Course & Batch</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Teacher</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-primary mb-2" />
                    Loading recordings library...
                  </td>
                </tr>
              ) : classes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-500">
                    <Film className="w-10 h-10 mx-auto text-slate-400 mb-2" />
                    <p className="font-bold text-sm text-slate-700">No Recorded Lectures Found</p>
                    <p className="text-xs text-slate-500 mt-1">Upload a video lecture or link an ended live class.</p>
                  </td>
                </tr>
              ) : (
                classes.map((cls) => (
                  <tr key={cls.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div className="flex flex-col">
                        <span className="truncate max-w-[240px] text-slate-950 font-bold">{cls.title}</span>
                        {(cls.chapter || cls.topic) && (
                          <span className="text-[11px] text-indigo-700 font-semibold truncate max-w-[240px]">
                            {cls.chapter ? `${cls.chapter} • ` : ''}{cls.topic || ''}
                          </span>
                        )}
                        {cls.liveClassId && (
                          <span className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                            From Live Class
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-900">{cls.course?.name || '-'}</span>
                        <span className="text-[10px] text-slate-500 font-medium">Batch: {cls.batch?.name || '-'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-700">{cls.subject?.name || '-'}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-medium">
                          {cls.teacher?.user ? `${cls.teacher.user.firstName} ${cls.teacher.user.lastName || ''}`.trim() : 'Instructor'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-600">
                      {formatDuration(cls.durationSeconds || 0)}
                    </td>
                    <td className="py-3.5 px-4 text-center">{getStatusBadge(cls.status)}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenPlayer(cls)}
                          title="Watch Lecture Player"
                          className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </button>
                        <button
                          onClick={() => handleOpenAnalytics(cls)}
                          title="View Student Watch Analytics"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleTogglePublish(cls)}
                          title={cls.status === 'published' ? 'Unpublish' : 'Publish'}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            cls.status === 'published'
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          {cls.status === 'published' ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => handleOpenEdit(cls)}
                          title="Edit Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedClass(cls);
                            setIsDeleteConfirmOpen(true);
                          }}
                          title="Delete Lecture"
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* CREATE MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Film className="w-5 h-5 text-primary" />
                Upload Recorded Class
              </h3>
              <button onClick={() => setIsCreateOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Helper Banner */}
            <div className="p-3 mb-4 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Manual Recording Upload Workflow</p>
                <p className="text-blue-800 text-[11px] mt-0.5">
                  Download the class recording from your meeting platform (Google Meet, Microsoft Teams, Zoom, OBS) or upload a video recorded in the classroom, then add it here for students to watch.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitCreate} className="space-y-4">
              {/* Video Source Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Video Source *</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'upload', label: 'Upload Video File', icon: <UploadCloud className="w-4 h-4" /> },
                    { id: 'external', label: 'External Video URL', icon: <Play className="w-4 h-4" /> },
                  ].map((src) => (
                    <button
                      type="button"
                      key={src.id}
                      onClick={() => setSourceType(src.id as any)}
                      className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        sourceType === src.id
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-xs'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {src.icon} {src.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* If Upload Video */}
              {sourceType === 'upload' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Video File * (MP4, WebM, MOV - Max 2GB)</label>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setVideoFile(file);
                      if (file && !formTitle) {
                        const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
                        setFormTitle(nameWithoutExt.replace(/[-_]/g, ' '));
                      }
                    }}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    For best browser compatibility, MP4 (H.264/AAC) is recommended.
                  </p>
                </div>
              )}

              {/* If External URL */}
              {sourceType === 'external' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">External Video URL (YouTube, Vimeo, Stream URL) *</label>
                  <Input
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={formVideoUrl}
                    onChange={(e) => setFormVideoUrl(e.target.value)}
                    required
                    className="text-xs"
                  />
                </div>
              )}

              {/* Associated Live Class (Optional) */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                <label className="block text-xs font-bold text-slate-800 flex items-center justify-between">
                  <span>Associated Live Class (Optional)</span>
                  <span className="text-[10px] font-normal text-slate-500">Auto-populates session metadata</span>
                </label>
                <select
                  value={selectedLiveClassId}
                  onChange={(e) => handleSelectLiveClass(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium"
                >
                  <option value="">-- None / Not Associated with a Live Session --</option>
                  {liveClasses.map((lc) => (
                    <option key={lc.id} value={lc.id}>
                      {lc.title} ({new Date(lc.scheduledStartTime).toLocaleDateString()}) - {lc.course?.name || ''} ({lc.batch?.name || ''})
                    </option>
                  ))}
                </select>
                {selectedLiveClassId && (
                  <p className="text-[10px] text-emerald-700 font-semibold mt-1">
                    ✓ Course, Batch, Subject, and Instructor are locked to this Live Class.
                  </p>
                )}
              </div>

              {/* Course & Batch Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Course *</label>
                  <select
                    value={formCourseId}
                    onChange={(e) => {
                      setFormCourseId(e.target.value);
                      setFormBatchId('');
                      setFormSubjectId('');
                    }}
                    required
                    disabled={!!selectedLiveClassId}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="">-- Choose Course --</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target Batch *</label>
                  <select
                    value={formBatchId}
                    onChange={(e) => setFormBatchId(e.target.value)}
                    required
                    disabled={!formCourseId || !!selectedLiveClassId}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="">-- Choose Batch --</option>
                    {formFilteredBatches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Subject & Teacher Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
                  <select
                    value={formSubjectId}
                    onChange={(e) => setFormSubjectId(e.target.value)}
                    required
                    disabled={!formCourseId || !!selectedLiveClassId}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="">-- Choose Subject --</option>
                    {formSubjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Instructor / Teacher *</label>
                  <select
                    value={formTeacherId}
                    onChange={(e) => setFormTeacherId(e.target.value)}
                    required
                    disabled={!!selectedLiveClassId}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="">-- Select Teacher --</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.user ? `${t.user.firstName} ${t.user.lastName || ''}`.trim() : t.employeeNumber}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Lecture Title *</label>
                <Input
                  placeholder="e.g. Chapter 2: Electrostatics Principles & Applications"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>

              {/* Chapter & Topic */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Chapter</label>
                  <Input
                    placeholder="Chapter 2"
                    value={formChapter}
                    onChange={(e) => setFormChapter(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Topic</label>
                  <Input
                    placeholder="Electric Fields"
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Duration (Mins)</label>
                  <Input
                    type="number"
                    min="1"
                    value={formDurationMinutes}
                    onChange={(e) => setFormDurationMinutes(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description / Notes</label>
                <textarea
                  placeholder="Comprehensive lecture syllabus walkthrough..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              {/* Attached Resource Link */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-primary" />
                    Attached PDF Notes / Resources
                  </label>
                  <button
                    type="button"
                    onClick={() => setResources([...resources, { title: '', resourceType: 'pdf', url: '' }])}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                  >
                    + Add Resource
                  </button>
                </div>
                {resources.map((res, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <Input
                      placeholder="Resource Title (e.g. Formula Sheet)"
                      value={res.title}
                      onChange={(e) => {
                        const newR = [...resources];
                        newR[idx].title = e.target.value;
                        setResources(newR);
                      }}
                      className="text-xs flex-1"
                    />
                    <Input
                      placeholder="Link / URL"
                      value={res.url}
                      onChange={(e) => {
                        const newR = [...resources];
                        newR[idx].url = e.target.value;
                        setResources(newR);
                      }}
                      className="text-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => setResources(resources.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Publish Toggle */}
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="publishCheck"
                  checked={formPublishNow}
                  onChange={(e) => setFormPublishNow(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="publishCheck" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Publish immediately to enrolled batch students
                </label>
              </div>

              {uploadProgress && (
                <div className="p-3 bg-indigo-50 text-indigo-800 rounded-xl text-xs font-semibold animate-pulse">
                  {uploadProgress}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="font-bold">
                  {isSubmitting ? 'Saving...' : 'Save Lecture'}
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
            <h3 className="text-lg font-black text-slate-900 mb-4">Edit Lecture Details</h3>
            <form onSubmit={handleSubmitEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Lecture Title *</label>
                <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} required className="text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Chapter</label>
                  <Input value={formChapter} onChange={(e) => setFormChapter(e.target.value)} className="text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Topic</label>
                  <Input value={formTopic} onChange={(e) => setFormTopic(e.target.value)} className="text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Duration (Mins)</label>
                <Input
                  type="number"
                  value={formDurationMinutes}
                  onChange={(e) => setFormDurationMinutes(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="font-bold">
                  {isSubmitting ? 'Updating...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ANALYTICS MODAL */}
      {isAnalyticsOpen && selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  Watch Analytics: {selectedClass.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Batch: {selectedClass.batch?.name} • Subject: {selectedClass.subject?.name}</p>
              </div>
              <button onClick={() => setIsAnalyticsOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {isLoadingAnalytics ? (
              <div className="py-12 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-primary mb-2" />
                Calculating metrics...
              </div>
            ) : analyticsData ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Students</span>
                    <span className="text-lg font-black text-slate-900">{analyticsData.totalEnrolled}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-100 text-center">
                    <span className="text-[10px] uppercase font-bold text-indigo-600 block">Watched</span>
                    <span className="text-lg font-black text-indigo-700">{analyticsData.totalViews}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-center">
                    <span className="text-[10px] uppercase font-bold text-emerald-600 block">Completed</span>
                    <span className="text-lg font-black text-emerald-700">{analyticsData.completedCount}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-100 text-center">
                    <span className="text-[10px] uppercase font-bold text-sky-600 block">Avg Progress</span>
                    <span className="text-lg font-black text-sky-700">{analyticsData.averageProgress}%</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Student Watch Breakdown</h4>
                  {analyticsData.studentBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center italic">No student view records yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
                      {analyticsData.studentBreakdown.map((s) => (
                        <div key={s.studentId} className="p-3 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-bold text-slate-900">{s.studentName}</p>
                            <p className="text-[10px] text-slate-500">Roll: {s.admissionNumber || 'N/A'}</p>
                          </div>
                          <div className="text-right">
                            <span className={`font-extrabold ${s.completed ? 'text-emerald-600' : 'text-slate-700'}`}>
                              {Math.round(Number(s.progressPercentage))}% {s.completed ? '✓' : ''}
                            </span>
                            <span className="text-[10px] text-slate-400 block">
                              Last: {s.lastWatchedAt ? new Date(s.lastWatchedAt).toLocaleDateString() : 'N/A'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* DELETE CONFIRM */}
      {isDeleteConfirmOpen && selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="text-base font-black text-slate-900 mb-2">Delete Recorded Lecture</h3>
            <p className="text-xs text-slate-600 mb-4">
              Are you sure you want to remove &quot;{selectedClass.title}&quot;? This action can be reversed by system admins.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={() => setIsDeleteConfirmOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleConfirmDelete} disabled={isSubmitting} className="bg-rose-600 hover:bg-rose-700 font-bold">
                {isSubmitting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* VIDEO PLAYER MODAL */}
      <RecordedClassPlayerModal
        isOpen={isPlayerOpen}
        onClose={() => setIsPlayerOpen(false)}
        recordedClass={selectedClass}
        isStudent={false}
      />
    </div>
  );
}

export default function AdminRecordedClassesPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-slate-500 text-sm">Loading recordings...</div>}>
      <AdminRecordedClassesContent />
    </React.Suspense>
  );
}
