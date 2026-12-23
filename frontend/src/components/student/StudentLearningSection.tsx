'use client';

import * as React from 'react';
import Link from 'next/link';
import { BookOpenCheck, CheckCircle2, ShoppingBag, Clock, Tag, ArrowRight } from 'lucide-react';
import { walletEcoApi, formatInrMinor } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

interface StudentLearningSectionProps {
  showCatalog?: boolean;
  compactHeader?: boolean;
}

export function StudentLearningSection({
  showCatalog = false,
  compactHeader = false,
}: StudentLearningSectionProps) {
  const { showToast } = useToast();
  const [enrollments, setEnrollments] = React.useState<any[]>([]);
  const [catalogCourses, setCatalogCourses] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    const tasks: Promise<any>[] = [walletEcoApi.listMyEnrollments()];
    if (showCatalog) {
      tasks.push(walletEcoApi.listProducts({ type: 'COURSE' }));
    }
    Promise.all(tasks)
      .then(([enr, prods]) => {
        if (!active) return;
        setEnrollments(enr || []);
        if (showCatalog) setCatalogCourses(prods || []);
      })
      .catch((e) => {
        if (active) showToast(e.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showCatalog, showToast]);

  const enrolledCourseIds = new Set(
    enrollments
      .filter((e) => e.status === 'ACTIVE' || e.status === 'COMPLETED')
      .map((e) => e.courseId || e.course?.id),
  );

  return (
    <div className="space-y-6">
      {/* My Enrolled Courses & Skill Labs */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {compactHeader ? (
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#323f44]">
                <BookOpenCheck className="h-5 w-5 text-[#ff006e]" /> My Enrolled Courses &amp; Skill Labs
              </h2>
            ) : (
              <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
                <BookOpenCheck className="h-5 w-5 text-[#ff006e]" /> My Enrolled Courses &amp; Skill Labs
              </h1>
            )}
            <p className="text-xs text-slate-500">
              {showCatalog
                ? 'Track your active enrolled courses and explore available ScholarB courses with pricing.'
                : 'Your active enrolled courses, skill labs, and completion progress.'}
            </p>
          </div>
          <Link
            href="/student/marketplace"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-4 py-2 text-xs font-semibold text-white transition-colors"
          >
            <ShoppingBag className="h-3.5 w-3.5" /> Open Marketplace
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs font-semibold text-slate-500">
            Loading your enrolled courses...
          </div>
        ) : enrollments.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            You have not enrolled in any courses yet.
            {showCatalog
              ? ' Browse available courses below and pay via your ScholarB Wallet or direct UPI / bank transfer.'
              : ' Visit the Marketplace or Dashboard to explore available courses.'}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {enrollments.map((e) => (
              <div key={e.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-[#fff0f6] border border-[#ffc2dc] px-2.5 py-0.5 text-[10px] font-bold text-[#ff006e]">
                      {e.course?.category || 'COURSE'}
                    </span>
                    <h3 className="mt-1.5 text-base font-bold text-[#323f44]">{e.course?.name}</h3>
                    <p className="text-xs text-slate-500">
                      {e.course?.deliveryMode || 'ONLINE'}
                      {e.course?.duration ? ` · ${e.course.duration}` : ''}
                      {' · '}Enrolled {new Date(e.enrolledAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" /> {e.status}
                  </span>
                </div>
                {e.course?.priceMinor !== undefined && (
                  <div className="text-xs font-bold text-[#323f44]">
                    Course Fee:{' '}
                    <span className="text-[#ff006e]">{formatInrMinor(e.course.priceMinor, e.course.currency)}</span>
                  </div>
                )}
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-500">Course Progress</span>
                    <span className="font-bold text-[#323f44]">{e.progressPercent}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#ff006e]"
                      style={{ width: `${Math.min(100, e.progressPercent || 0)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Optional Catalogue (rendered on Dashboard only) */}
      {showCatalog && catalogCourses.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-[#323f44]">Explore Available Courses &amp; Pricing</h2>
            <p className="text-xs text-slate-500">
              Buy with sponsored ScholarB Wallet credits or your own money (UPI / Bank Transfer) if credits are insufficient.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {catalogCourses.map((p) => {
              const isEnrolled = p.courseId && enrolledCourseIds.has(p.courseId);
              const skills: string[] = Array.isArray(p.course?.skillTags) ? p.course.skillTags : [];
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#ff006e] transition-colors shadow-xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#fff0f6] border border-[#ffc2dc] px-2.5 py-0.5 text-[10px] font-bold text-[#ff006e]">
                        {p.category?.name || 'COURSE'}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-slate-500">
                        {p.course?.deliveryMode || 'ONLINE'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#323f44] leading-snug">{p.name}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{p.description}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                      {p.course?.duration && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5">
                          <Clock className="h-3 w-3" /> {p.course.duration}
                        </span>
                      )}
                      {skills.slice(0, 3).map((sk) => (
                        <span
                          key={sk}
                          className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-[#323f44]"
                        >
                          <Tag className="h-2.5 w-2.5 text-[#ff006e]" /> {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Price</span>
                      <span className="text-base font-black text-[#323f44]">
                        {formatInrMinor(p.priceMinor, p.currency)}
                      </span>
                    </div>
                    {isEnrolled ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Enrolled
                      </span>
                    ) : (
                      <Link
                        href="/student/marketplace"
                        className="inline-flex items-center gap-1 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-3.5 py-1.5 text-xs font-bold text-white transition-colors"
                      >
                        Buy Course <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
