'use client';

import { useEffect, useState } from 'react';
import { PageHeader, Panel, Badge, EmptyState, ui } from '@/components/app/UiKit';

type Photo = {
  id: number;
  url: string;
  alt: string;
  isDrive: boolean;
};

type Settings = {
  birthday_date: string;
  title: string;
  subtitle: string;
  google_drive_folder: string;
  use_drive_photos: boolean;
};

type ApiPhoto = {
  url: string;
  alt: string;
  is_drive: boolean;
};

async function fetchApi(path: string, opts?: RequestInit) {
  const res = await fetch(path, opts);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export default function AdminBirthday() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await fetchApi('/api/birthday');
        setSettings(data.settings);
        setPhotos((data.photos || []).map((p: ApiPhoto, i: number) => ({
          id: i + 1, url: p.url, alt: p.alt, isDrive: p.is_drive
        })));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData(e.currentTarget);
      fd.append('action', 'update_settings');
      await fetchApi('/api/admin/birthday', { method: 'POST', body: fd });
      const data = await fetchApi('/api/birthday');
      setSettings(data.settings);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('action', 'add_photo');
        fd.append('file', file);
        await fetchApi('/api/admin/birthday', { method: 'POST', body: fd });
      }
      const data = await fetchApi('/api/birthday');
      setPhotos((data.photos || []).map((p: ApiPhoto, i: number) => ({
        id: i + 1, url: p.url, alt: p.alt, isDrive: p.is_drive
      })));
    } catch (e) {
      console.error(e);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (url: string) => {
    if (!confirm('Delete this photo?')) return;
    try {
      const fd = new FormData();
      fd.append('action', 'delete_photo');
      fd.append('url', url);
      await fetchApi('/api/admin/birthday', { method: 'POST', body: fd });
      const data = await fetchApi('/api/birthday');
      setPhotos((data.photos || []).map((p: ApiPhoto, i: number) => ({
        id: i + 1, url: p.url, alt: p.alt, isDrive: p.is_drive
      })));
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <PageHeader eyebrow="Content" title="Birthday settings" subtitle="Loading celebration content…" />
        <Panel>
          <p className="text-sm text-muted">Loading...</p>
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Content"
        title="Birthday settings"
        subtitle={`${photos.length} photo${photos.length === 1 ? '' : 's'} on the birthday page · celebration copy and Google Drive integration`}
      />

      <Panel title="Settings" subtitle="Celebration date, page copy and photo source">
        <form onSubmit={handleSaveSettings} className="grid gap-4 max-w-xl">
          <div>
            <label className="block text-sm font-medium text-ink-soft mb-1">Birthday Date</label>
            <input type="date" name="birthday_date" className={ui.input}
              defaultValue={settings?.birthday_date || '2026-10-30'} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-soft mb-1">Title</label>
            <input type="text" name="title" className={ui.input} defaultValue={settings?.title || ''} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-soft mb-1">Subtitle</label>
            <input type="text" name="subtitle" className={ui.input} defaultValue={settings?.subtitle || ''} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-soft mb-1">Google Drive Folder ID</label>
            <input type="text" name="google_drive_folder" className={ui.input}
              defaultValue={settings?.google_drive_folder || ''} required />
            <p className="text-xs text-muted mt-1 truncate">
              Folder: https://drive.google.com/drive/folders/{settings?.google_drive_folder || '1Ck8R9eLPfv3CvvjRBI9jwNjUWhbKAKrs'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" name="use_drive_photos" id="use_drive_photos"
              defaultChecked={settings?.use_drive_photos !== false} className="rounded" />
            <label htmlFor="use_drive_photos" className="text-sm font-medium text-ink-soft">
              Load photos from Google Drive folder
            </label>
          </div>
          <button type="submit" disabled={saving} className={`${ui.btn} w-fit`}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      </Panel>

      <Panel title="Upload photos" subtitle="Add pictures from your device">
        <input type="file" accept="image/*" multiple onChange={handleUpload} disabled={uploading}
          className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-accent/10 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-accent hover:file:bg-accent/15 transition-all" />
        {uploading && <p className="text-sm text-muted mt-2">Uploading...</p>}
      </Panel>

      <Panel title="Add Google Drive photos" subtitle="Add 5 photos directly from Google Drive">
        <form id="add-drive-form" onSubmit={async (e) => {
          e.preventDefault();
          const urls = (document.getElementById('drive-urls') as HTMLTextAreaElement).value
            .split('\n').map(s => s.trim()).filter(Boolean);
          for (const url of urls) {
            const fd = new FormData();
            fd.append('action', 'add_drive_photo');
            fd.append('url', url);
            fd.append('is_drive', 'true');
            await fetchApi('/api/admin/birthday', { method: 'POST', body: fd });
          }
          const data = await fetchApi('/api/birthday');
          setPhotos((data.photos || []).map((p: ApiPhoto, i: number) => ({
            id: i + 1, url: p.url, alt: p.alt, isDrive: p.is_drive
          })));
          (document.getElementById('drive-urls') as HTMLTextAreaElement).value = '';
        }} className="space-y-3 max-w-xl">
          <div>
            <label className="block text-sm font-medium text-ink-soft mb-1">
              Google Drive Photo URLs (one per line - 5 photos)
            </label>
            <textarea id="drive-urls" placeholder="https://drive.google.com/uc?export=view&id=FILE_ID"
              className={`${ui.input} h-24`} required />
          </div>
          <button type="submit" className={ui.btn}>Add Drive Photos</button>
        </form>
      </Panel>

      <Panel title="Manage photos" subtitle={`${photos.length} photo${photos.length === 1 ? '' : 's'} live on the birthday page`}>
        {photos.length === 0 ? (
          <EmptyState icon="🖼️" title="No photos yet" hint="Upload some above or paste Google Drive links." />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {photos.map((photo) => (
              <div key={photo.id} className="rounded-2xl bg-paper ring-1 ring-line overflow-hidden hover:ring-accent/40 hover:shadow-lift transition-all">
                <img src={photo.url} alt={photo.alt} className="w-full h-32 object-cover" />
                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <Badge tone={photo.isDrive ? 'cyan' : 'accent'}>{photo.isDrive ? 'Drive' : 'Upload'}</Badge>
                    <span className="text-[11px] text-muted font-mono truncate min-w-0">{photo.url.substring(0, 40)}...</span>
                  </div>
                  <button onClick={() => handleDelete(photo.url)}
                    className={`${ui.dangerBtn} w-full text-center`}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
