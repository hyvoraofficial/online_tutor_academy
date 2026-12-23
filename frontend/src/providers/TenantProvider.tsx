'use client';

import React, { useEffect } from 'react';
import { useTenantStore } from '@/store/useTenantStore';
import { API_BASE_URL, getSubdomain } from '@/config/api.config';
import { PLATFORM_BRANDING } from '@/config/theme';

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const { setTenant } = useTenantStore();

  useEffect(() => {
    let active = true;

    const loadInstitutionConfig = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/academy/public-config`, {
          headers: { 'X-Academy-Subdomain': getSubdomain() },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const body = await res.json();
        const data = body?.data || body;
        if (!active || !data?.academy) return;

        setTenant(
          {
            id: data.academy.id,
            name: data.academy.name,
            subdomain: data.academy.subdomain,
            domain: data.academy.domain || 'scholarb.com',
            status: data.academy.status || 'active',
            createdAt: data.academy.createdAt || new Date().toISOString(),
            updatedAt: data.academy.updatedAt || new Date().toISOString(),
          },
          {
            id: data.academy.id,
            academyId: data.academy.id,
            name: data.settings?.name || data.academy.name,
            primaryColor: data.settings?.primaryColor || PLATFORM_BRANDING.primaryColor,
            secondaryColor: data.settings?.secondaryColor || PLATFORM_BRANDING.secondaryColor,
            email: data.settings?.email || undefined,
            phone: data.settings?.phone || undefined,
            address: data.settings?.address || undefined,
            socialLinks: data.settings?.socialLinks || undefined,
            seoSettings: data.settings?.seoSettings || undefined,
          } as any,
        );
      } catch {
        // Keep clean ScholarB design defaults if API is temporarily unreachable
      }
    };

    loadInstitutionConfig();
    return () => {
      active = false;
    };
  }, [setTenant]);

  return <>{children}</>;
}
