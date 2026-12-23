'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';

export function Breadcrumb() {
  const pathname = usePathname();
  const paths = pathname.split('/').filter(Boolean);
  if (paths.length === 0) return null;

  return (
    <nav className="flex items-center gap-1.5 text-xs text-slate-600 font-bold mb-6 select-none">
      <Link
        href="/"
        className="hover:text-[#ff006e] flex items-center gap-1 transition-colors"
      >
        <Home className="w-3.5 h-3.5 text-slate-500 hover:text-[#ff006e]" />
      </Link>

      {paths.map((p, idx) => {
        const href = '/' + paths.slice(0, idx + 1).join('/');
        const isLast = idx === paths.length - 1;
        const title = p.replace(/-/g, ' ');

        return (
          <React.Fragment key={href}>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {isLast ? (
              <span className="text-[#323f44] font-extrabold capitalize truncate">
                {title}
              </span>
            ) : (
              <Link
                href={href}
                className="hover:text-[#ff006e] transition-colors capitalize"
              >
                {title}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
