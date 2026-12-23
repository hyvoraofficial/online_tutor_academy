'use client';

import { MailboxPanel } from '@/components/shared/MailboxPanel';

export default function StudentMessagesPage() {
  return <MailboxPanel isAdmin={false} title="My Messages & Announcements" />;
}
