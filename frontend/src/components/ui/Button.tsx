import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', asChild = false, variant = 'primary', size = 'md', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    
    // Core base style classes aligned with ScholarB Academy live theme (#ff006e / #323f44 / pill buttons)
    const baseClass = 'inline-flex items-center justify-center font-semibold rounded-full transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer';
    
    const variants = {
      primary: 'bg-[#ff006e] hover:bg-[#e50063] text-white shadow-xs',
      secondary: 'bg-slate-100 hover:bg-slate-200 text-[#323f44] border border-slate-300 shadow-xs',
      outline: 'border border-slate-300 text-[#323f44] hover:border-[#ff006e] hover:text-[#ff006e] hover:bg-[#fff0f6] shadow-xs bg-white',
      ghost: 'text-[#323f44] hover:bg-[#fff0f6] hover:text-[#ff006e]',
      danger: 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
    };

    const sizes = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2.5 text-sm',
      lg: 'px-5 py-3 text-base'
    };

    return (
      <Comp
        className={`${baseClass} ${variants[variant]} ${sizes[size]} ${className}`}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
