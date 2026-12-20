'use client';

import * as React from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Settings, Save, Check } from 'lucide-react';
import { useToast } from '@/providers/ToastProvider';
import { API_BASE_URL, getAuthHeaders, getApiErrorMessage } from '@/config/api.config';

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [academyName, setAcademyName] = React.useState('');
  const [primaryColor, setPrimaryColor] = React.useState('#4f46e5');
  const [secondaryColor, setSecondaryColor] = React.useState('#06b6d4');
  const [timezone, setTimezone] = React.useState('UTC');
  const [currency, setCurrency] = React.useState('INR');
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSaved, setIsSaved] = React.useState(false);

  React.useEffect(() => {
    const loadSettings = async () => {
      setIsLoading(true);
      try {
        const storedUser =
          typeof window !== 'undefined'
            ? sessionStorage.getItem('auth-user') || localStorage.getItem('auth-user')
            : null;
        if (storedUser) {
          try {
            const parsed = JSON.parse(storedUser);
            if (parsed.academyName) setAcademyName(parsed.academyName);
          } catch {}
        }

        const res = await fetch(`${API_BASE_URL}/academy/settings`, {
          headers: getAuthHeaders(),
        });
        const body = await res.json();
        if (!res.ok || !body.success) {
          throw new Error(getApiErrorMessage(body, 'Failed to load academy settings.'));
        }
        const s = body.data || {};
        if (s.primaryColor) setPrimaryColor(s.primaryColor);
        if (s.secondaryColor) setSecondaryColor(s.secondaryColor);
        if (s.timezone) setTimezone(s.timezone);
        if (s.currency) setCurrency(s.currency);
      } catch (err: any) {
        toast('Failed to Load Settings', err.message || 'Unable to reach backend.', 'error');
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, [toast]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/academy/settings`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          primaryColor,
          secondaryColor,
          timezone: timezone.trim() || 'UTC',
          currency: currency.trim().toUpperCase() || 'INR',
        }),
      });
      const body = await res.json();
      if (!res.ok || !body.success) {
        throw new Error(getApiErrorMessage(body, 'Failed to save settings.'));
      }
      setIsSaved(true);
      toast('Settings Saved', 'Academy ERP settings updated in database.', 'success');
      setTimeout(() => setIsSaved(false), 2500);
    } catch (err: any) {
      toast('Save Failed', err.message || 'Unable to update settings.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in select-none">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">ERP Portal Settings</h1>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">Customize branding theme, timezone, and currency parameters.</p>
        </div>
        <Button onClick={handleSave} disabled={isLoading || isSaving} className="gap-2 h-10">
          {isSaved ? <Check className="w-4 h-4 text-emerald-400" /> : <Save className="w-4 h-4" />}
          {isSaving ? 'Saving...' : isSaved ? 'Saved!' : 'Save System Settings'}
        </Button>
      </div>

      <Card className="max-w-2xl space-y-4 p-6">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <Settings className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-bold text-slate-900">Branding & System Parameters</h3>
        </div>

        {academyName && (
          <Input
            label="Academy Display Name"
            value={academyName}
            disabled
            onChange={() => {}}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">Brand Primary Accent Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-10 h-10 rounded-xl border border-slate-200 cursor-pointer"
              />
              <span className="font-mono text-xs font-bold text-slate-700">{primaryColor}</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">Brand Secondary Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="w-10 h-10 rounded-xl border border-slate-200 cursor-pointer"
              />
              <span className="font-mono text-xs font-bold text-slate-700">{secondaryColor}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          />
          <Input
            label="Currency Code"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          />
        </div>
      </Card>
    </div>
  );
}
