'use client';

import * as React from 'react';
import { Sidebar } from '@/components/shared/Sidebar';
import { Navbar } from '@/components/shared/Navbar';
import { AnnouncementBanner } from '@/components/shared/AnnouncementBanner';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { useUiTheme } from '@/providers/UiThemeProvider';

interface PortalShellProps {
  children: React.ReactNode;
}

/**
 * Shared portal shell:
 * - "scholarb": exact classic flat edge-to-edge ScholarB Academy layout.
 * - "ice" / "water": exact Hyvora-One floating curved 3-panel shell
 *   (rounded-[18px] floating topbar + rounded-[20px] floating sidebar + rounded-[20px] frosted glass workspace).
 */
export function PortalShell({ children }: PortalShellProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const { uiTheme } = useUiTheme();
  const isFloating = uiTheme === 'ice' || uiTheme === 'water';

  if (isFloating) {
    return (
      <div
        className="sb-floating-frame flex h-screen w-full flex-col gap-2.5 overflow-hidden p-2.5 md:gap-3 md:p-3"
        style={{
          background:
            uiTheme === 'water'
              ? 'linear-gradient(135deg, #13314A 0%, #1C5573 48%, #13445E 100%)'
              : 'var(--frame)',
        }}
      >
        {/* Curved Floating Top Nav Bar (exact Hyvora-One rounded-[18px]) */}
        <Navbar
          onMenuClick={() => setIsMobileMenuOpen(true)}
          floatingMode={true}
        />

        {/* Mobile Floating Drawer */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <div className="relative z-50 p-2.5 animate-in slide-in-from-left duration-200">
              <Sidebar
                onClose={() => setIsMobileMenuOpen(false)}
                isMobileDrawer={true}
                floatingMode={true}
              />
            </div>
          </div>
        )}

        {/* Bottom Row: Curved Floating Sidebar + Curved Glass Workspace */}
        <div className="flex min-h-0 flex-1 gap-3">
          <div className="hidden lg:flex shrink-0 min-h-0">
            <Sidebar floatingMode={true} />
          </div>

          <div className="sb-workspace hyvora-workspace-glass flex min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] shadow-sm">
            <AnnouncementBanner />
            <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8 scrollbar-thin">
              <Breadcrumb />
              <div className="max-w-7xl mx-auto w-full">{children}</div>
            </main>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop Sidebar — classic ScholarB */}
      <div className="hidden lg:flex shrink-0">
        <Sidebar />
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative z-50 animate-in slide-in-from-left duration-200">
            <Sidebar onClose={() => setIsMobileMenuOpen(false)} isMobileDrawer={true} />
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar onMenuClick={() => setIsMobileMenuOpen(true)} />
        <AnnouncementBanner />
        <main className="sb-workspace flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8 scrollbar-thin">
          <Breadcrumb />
          <div className="max-w-7xl mx-auto w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
