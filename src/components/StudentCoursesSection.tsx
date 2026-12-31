import React, { useEffect, useState } from 'react';
import { BookOpen, IndianRupee, ShoppingBag, User, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { api } from '../services/api';

export interface MarketplaceCourse {
  id: string;
  teacherId: string;
  teacherName: string;
  classroomId?: string;
  title: string;
  subject: string;
  priceINR: number;
  description?: string;
  salesCount?: number;
  createdAt?: string;
  enrolled?: boolean;
  enrollmentId?: string;
  enrolledAt?: string;
}

interface StudentCoursesSectionProps {
  onSelectCourse: (course: MarketplaceCourse) => void;
  onOpenEnrolled?: (course: MarketplaceCourse) => void;
  refreshKey?: number;
}

export const StudentCoursesSection: React.FC<StudentCoursesSectionProps> = ({
  onSelectCourse,
  onOpenEnrolled,
  refreshKey = 0
}) => {
  const [courses, setCourses] = useState<MarketplaceCourse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.getCourses();
        if (active && Array.isArray(res?.courses)) {
          setCourses(res.courses);
        }
      } catch {
        if (active) setCourses([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (!loading && courses.length === 0) {
    return (
      <div className="flex flex-col gap-2 my-3">
        <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
          Courses from Teachers
        </h2>
        <div className="p-4 rounded-3xl bg-white border border-dashed border-slate-200 text-xs text-slate-500 text-center">
          No courses published yet. Check back soon!
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 my-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
            Courses from Teachers
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700 inline-flex items-center gap-1 shrink-0">
            <Sparkles className="w-3 h-3" />
            {courses.length} Available
          </span>
        </div>
      </div>

      {loading ? (
        <div className="p-5 rounded-3xl bg-white border border-slate-100 text-xs text-slate-400 text-center">
          Loading courses...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {courses.map((course) => {
            const isFree = !course.priceINR || Number(course.priceINR) <= 0;
            return (
              <div
                key={course.id}
                className="p-4 rounded-3xl bg-white border border-slate-100 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold uppercase tracking-wider">
                      {course.subject || 'General'}
                    </span>
                    {course.enrolled ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Enrolled
                      </span>
                    ) : (
                      <span className="text-xs font-black text-emerald-700 inline-flex items-center">
                        {isFree ? (
                          'FREE'
                        ) : (
                          <>
                            <IndianRupee className="w-3 h-3" />
                            {course.priceINR}
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 line-clamp-1">
                    {course.title}
                  </h3>
                  {course.description && (
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {course.description}
                    </p>
                  )}
                  {course.enrolled && course.enrollmentId && (
                    <p className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/70 rounded-lg px-2 py-1 w-fit mt-0.5">
                      ID: {course.enrollmentId}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500 font-medium inline-flex items-center gap-1 mt-0.5">
                    <User className="w-3 h-3 text-slate-400" />
                    By <span className="text-slate-700 font-semibold">{course.teacherName}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-50">
                  <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    {course.enrolled
                      ? 'Active on your account'
                      : isFree
                      ? 'Instant Access'
                      : 'Pay Teacher via UPI / QR'}
                  </span>
                  {course.enrolled ? (
                    <button
                      onClick={() => onOpenEnrolled?.(course)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold transition-all shadow-xs"
                    >
                      <span>Open Course</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={() => onSelectCourse(course)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold transition-all shadow-xs"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      {isFree ? 'Enroll Free' : 'Buy Now'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
