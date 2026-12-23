import type { Metadata } from 'next';
import './globals.css';
import { QueryProvider } from '@/providers/QueryProvider';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { TenantProvider } from '@/providers/TenantProvider';
import { AuthProvider } from '@/providers/AuthProvider';
import { BranchProvider } from '@/providers/BranchProvider';
import { ToastProvider } from '@/providers/ToastProvider';
import { UiThemeProvider } from '@/providers/UiThemeProvider';

export const metadata: Metadata = {
  title: 'ScholarB — 1-on-1 Online Tutoring & Academic Management',
  description:
    'Empowering Middle & High School students to excel in every subject with personalized 1-on-1 online tutoring.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-ui-theme="scholarb" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Roboto:wght@100;300;400;500;700;900&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{localStorage.removeItem('scholarb-ui-theme');var t=localStorage.getItem('scholarb-ui-theme-v2');var v=(t==='ice'||t==='water'||t==='scholarb')?t:'scholarb';document.documentElement.setAttribute('data-ui-theme',v);}catch(e){document.documentElement.setAttribute('data-ui-theme','scholarb');}`,
          }}
        />
      </head>
      <body className="font-sans antialiased bg-[#f7f7f7] text-black">
        <QueryProvider>
          <UiThemeProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="light"
              enableSystem={false}
              disableTransitionOnChange
            >
              <TenantProvider>
                <AuthProvider>
                  <BranchProvider>
                    <ToastProvider>{children}</ToastProvider>
                  </BranchProvider>
                </AuthProvider>
              </TenantProvider>
            </ThemeProvider>
          </UiThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
