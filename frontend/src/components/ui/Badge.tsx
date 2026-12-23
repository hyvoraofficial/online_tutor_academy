import * as React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'primary' | 'secondary' | 'outline';
}

export const Badge = ({ className = '', variant = 'neutral', ...props }: BadgeProps) => {
  const baseClass = 'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full border transition-colors';
  
  const variants = {
    neutral: 'bg-slate-50 border-slate-200 text-[#323f44]',
    primary: 'bg-[#fff0f6] border-[#ffc2dc] text-[#ff006e]',
    secondary: 'bg-slate-100 border-slate-200 text-[#323f44]',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
    error: 'bg-rose-50 border-rose-200 text-rose-700',
    info: 'bg-sky-50 border-sky-200 text-sky-700',
    outline: 'bg-transparent border-slate-300 text-[#323f44]',
  };

  return (
    <span
      className={`${baseClass} ${variants[variant]} ${className}`}
      {...props}
    />
  );
};
