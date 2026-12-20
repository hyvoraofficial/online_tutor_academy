'use client';

import * as React from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Plus, Star, X } from 'lucide-react';
import { useToast } from '@/providers/ToastProvider';
import { API_BASE_URL, getAuthHeaders, getApiErrorMessage } from '@/config/api.config';

interface TestimonialItem {
  id: string;
  authorName: string;
  authorRole?: string;
  content: string;
  rating: number;
}

export default function TestimonialsPage() {
  const { toast } = useToast();
  const [testimonials, setTestimonials] = React.useState<TestimonialItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [authorName, setAuthorName] = React.useState('');
  const [authorRole, setAuthorRole] = React.useState('');
  const [content, setContent] = React.useState('');
  const [rating, setRating] = React.useState(5);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const loadTestimonials = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/cms/testimonials`, {
        headers: getAuthHeaders(),
      });
      const body = await res.json();
      if (!res.ok || !body.success) {
        throw new Error(getApiErrorMessage(body, 'Failed to load testimonials.'));
      }
      setTestimonials(Array.isArray(body.data) ? body.data : []);
    } catch (err: any) {
      toast('Load Failed', err.message || 'Unable to load testimonials.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    loadTestimonials();
  }, [loadTestimonials]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !content.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/cms/testimonials`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          authorName: authorName.trim(),
          authorRole: authorRole.trim() || undefined,
          content: content.trim(),
          rating: Math.min(5, Math.max(1, Number(rating) || 5)),
        }),
      });
      const body = await res.json();
      if (!res.ok || !body.success) {
        throw new Error(getApiErrorMessage(body, 'Failed to save testimonial.'));
      }
      toast('Testimonial Added', 'Published testimonial to database.', 'success');
      setAuthorName('');
      setAuthorRole('');
      setContent('');
      setRating(5);
      setIsModalOpen(false);
      await loadTestimonials();
    } catch (err: any) {
      toast('Save Failed', err.message || 'Unable to add testimonial.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in select-none">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Student & Parent Testimonials</h1>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">Reviews and success stories displayed on academy website.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)} className="gap-2 h-10">
          <Plus className="w-4 h-4" /> Add Testimonial
        </Button>
      </div>

      {isLoading ? (
        <Card className="p-6 text-xs text-slate-500 font-semibold">Loading testimonials...</Card>
      ) : testimonials.length === 0 ? (
        <Card className="p-6 text-xs text-slate-500 font-semibold">No testimonials published yet.</Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {testimonials.map((item) => (
            <Card key={item.id} className="p-5 space-y-3">
              <div className="flex items-center gap-1 text-amber-400">
                {[...Array(Math.min(5, Math.max(0, Number(item.rating) || 0)))].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <p className="text-xs text-slate-600 italic">&ldquo;{item.content}&rdquo;</p>
              <span className="text-xs font-bold text-slate-900 block pt-2 border-t border-slate-100">
                {item.authorName}{item.authorRole ? ` (${item.authorRole})` : ''}
              </span>
            </Card>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md p-6 space-y-4 relative bg-white">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-base font-bold text-slate-900">Add Testimonial</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <Input
                label="Author Name *"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                required
              />
              <Input
                label="Role / Relation (e.g. Parent, Alumni)"
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
              />
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Review *</label>
                <textarea
                  className="rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary"
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                />
              </div>
              <Input
                label="Rating (1-5)"
                type="number"
                min={1}
                max={5}
                value={String(rating)}
                onChange={(e) => setRating(Number(e.target.value))}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Publish'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
