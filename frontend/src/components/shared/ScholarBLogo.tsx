'use client';

import React from 'react';

interface ScholarBLogoProps {
  variant?: 'default' | 'light';
  compact?: boolean;
}

export function ScholarBLogo({ variant = 'default', compact = false }: ScholarBLogoProps) {
  const isLight = variant === 'light';
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-black text-white text-sm tracking-tight shadow-sm"
        style={{ backgroundColor: '#ff006e' }}
        aria-hidden="true"
      >
        SB
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`text-lg font-black tracking-tight ${
              isLight ? 'text-white' : 'text-black'
            }`}
          >
            Scholar<span style={{ color: '#ff006e' }}>B</span>
          </span>
          <span
            className={`text-[9px] font-medium uppercase tracking-[0.2em] mt-0.5 ${
              isLight ? 'text-white/70' : 'text-[#323f44]'
            }`}
          >
            Online Tutoring
          </span>
        </span>
      )}
    </span>
  );
}
