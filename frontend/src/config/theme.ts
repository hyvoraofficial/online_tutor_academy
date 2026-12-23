export interface ThemeBranding {
  name: string;
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor: string;
  primaryHoverColor: string;
  secondaryColor: string;
  darkTheme: boolean;
}

// EXACT live theme tokens extracted from https://scholarb.com/
export const PLATFORM_BRANDING: ThemeBranding = {
  name: 'ScholarB',
  primaryColor: '#ff006e',
  primaryHoverColor: '#e50063',
  secondaryColor: '#323f44',
  darkTheme: false,
};

export const DEFAULT_ACADEMY_BRANDING: ThemeBranding = {
  ...PLATFORM_BRANDING,
};
