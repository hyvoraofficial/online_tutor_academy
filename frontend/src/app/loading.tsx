import { ScholarBLogo } from '@/components/shared/ScholarBLogo';

export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8fafc] gap-4">
      <ScholarBLogo />
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <span className="h-4 w-4 rounded-full border-2 border-teal-600 border-t-transparent animate-spin" />
        Loading workspace...
      </div>
    </div>
  );
}
