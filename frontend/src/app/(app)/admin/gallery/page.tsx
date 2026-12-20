'use client';

import * as React from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Image as ImageIcon, Plus, Trash2, X } from 'lucide-react';
import { useToast } from '@/providers/ToastProvider';
import { API_BASE_URL, getAuthHeaders, getApiErrorMessage } from '@/config/api.config';

interface GalleryAlbum {
  id: string;
  title: string;
  description?: string | null;
  isPublic: boolean;
  createdAt: string;
  images?: Array<{ id: string; mediaFileId: string; caption?: string | null }>;
}

export default function GalleryPage() {
  const { toast } = useToast();
  const [gallery, setGallery] = React.useState<GalleryAlbum[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);

  const loadAlbums = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/cms/gallery/albums`, {
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const body = await res.json();
      if (!res.ok || !body.success) {
        throw new Error(getApiErrorMessage(body, 'Failed to load gallery albums.'));
      }
      setGallery(Array.isArray(body.data) ? body.data : []);
    } catch (err: any) {
      toast('Load Failed', err.message || 'Unable to load gallery albums.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    loadAlbums();
  }, [loadAlbums]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/cms/gallery/albums`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        credentials: 'include',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          isPublic: true,
        }),
      });
      const body = await res.json();
      if (!res.ok || !body.success) {
        throw new Error(getApiErrorMessage(body, 'Failed to create gallery album.'));
      }
      toast('Album Created', `"${title.trim()}" saved to database.`, 'success');
      setTitle('');
      setDescription('');
      setIsModalOpen(false);
      await loadAlbums();
    } catch (err: any) {
      toast('Create Failed', err.message || 'Unable to create album.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, albumTitle: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/cms/gallery/albums/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const body = await res.json();
      if (!res.ok || !body.success) {
        throw new Error(getApiErrorMessage(body, 'Failed to delete album.'));
      }
      toast('Album Deleted', `"${albumTitle}" removed.`, 'success');
      await loadAlbums();
    } catch (err: any) {
      toast('Delete Failed', err.message || 'Unable to delete album.', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in select-none">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Academy Photo Gallery</h1>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">Campus event photos and event showcase albums.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)} className="gap-2 h-10">
          <Plus className="w-4 h-4" /> Create Album
        </Button>
      </div>

      {isLoading ? (
        <Card className="p-6 text-xs text-slate-500 font-semibold">Loading gallery albums...</Card>
      ) : gallery.length === 0 ? (
        <Card className="p-6 text-xs text-slate-500 font-semibold">No gallery albums created yet.</Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {gallery.map((item) => (
            <Card key={item.id} className="p-4 space-y-3">
              <div className="w-full h-40 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-400">
                <ImageIcon className="w-10 h-10" />
              </div>
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">{item.title}</h3>
                  <span className="text-[10px] text-slate-500">
                    {item.images?.length || 0} photos • {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <button
                  onClick={() => handleDelete(item.id, item.title)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Delete album"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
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
            <h3 className="text-base font-bold text-slate-900">Create Gallery Album</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <Input
                label="Album Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <Input
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? 'Creating...' : 'Create'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
