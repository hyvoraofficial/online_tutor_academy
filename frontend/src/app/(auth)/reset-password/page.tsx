'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { ScholarBLogo } from '@/components/shared/ScholarBLogo';
import { scholarbApi } from '@/services/scholarb-api';

export default function ResetPasswordPage() {
  const [mode, setMode] = React.useState<'request' | 'reset'>('request');
  const [email, setEmail] = React.useState('');
  const [token, setToken] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [status, setStatus] = React.useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [loading, setLoading] = React.useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      await scholarbApi.forgotPassword(email.trim());
      setStatus({
        type: 'ok',
        msg: 'If an active account exists for this email, a password reset link has been queued.',
      });
    } catch (err: any) {
      setStatus({ type: 'err', msg: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      await scholarbApi.resetPassword(token.trim(), newPassword);
      setStatus({ type: 'ok', msg: 'Password updated successfully. You may now sign in.' });
    } catch (err: any) {
      setStatus({ type: 'err', msg: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <ScholarBLogo />
        </div>
        <div className="sb-card p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">Account Recovery</h1>
          <p className="mt-1 text-xs text-slate-500">
            Request a recovery token or set a new password using your issued reset token.
          </p>

          <div className="mt-4 flex rounded-lg bg-slate-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode('request')}
              className={`flex-1 rounded-md py-1.5 cursor-pointer ${mode === 'request' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
            >
              Request Link
            </button>
            <button
              type="button"
              onClick={() => setMode('reset')}
              className={`flex-1 rounded-md py-1.5 cursor-pointer ${mode === 'reset' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
            >
              Enter Reset Token
            </button>
          </div>

          {status && (
            <div
              className={`mt-4 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                status.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {status.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />}
              <span>{status.msg}</span>
            </div>
          )}

          {mode === 'request' ? (
            <form onSubmit={handleRequest} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@scholarb.com"
                  className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
              <button
                disabled={loading}
                className="sb-gradient-cta w-full rounded-lg py-2.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Sending...' : 'Request Reset Link'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Reset Token</label>
                <input
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
              <button
                disabled={loading}
                className="sb-gradient-cta w-full rounded-lg py-2.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Updating...' : 'Set New Password'}
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-700">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
