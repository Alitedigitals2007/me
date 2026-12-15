'use client';

import { useEffect, useRef, useState } from 'react';

export default function ImageUploader({
  name,
  label,
  defaultValue = '',
  folder = 'general',
  value,
  onChange
}: {
  name?: string;
  label?: string;
  defaultValue?: string;
  folder?: string;
  value?: string;
  onChange?: (url: string) => void;
}) {
  const [internal, setInternal] = useState(defaultValue);
  const url = value !== undefined ? value : internal;
  const setUrl = (u: string) => {
    setInternal(u);
    onChange?.(u);
  };
  const [busy, setBusy] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [showUrl, setShowUrl] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [url]);
  const [urlDraft, setUrlDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Some phones/browsers report no MIME type for photos — fall back to the extension.
    const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
    const looksLikeImage =
      file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp)$/i.test(file.name);
    if (isSvg || !looksLikeImage) {
      window.alert('Choose an image file (JPG, PNG, WEBP, GIF, AVIF or HEIC). SVG is not supported.');
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', folder);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Upload failed');
      if (!data?.url) throw new Error('Upload did not return an image URL');
      setUrl(data.url);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div>
      {label && <span className="text-xs font-semibold text-ink-soft">{label}</span>}
      {name && <input type="hidden" name={name} value={url} />}
      <div className="mt-1 flex flex-wrap items-center gap-3">
        {url ? (
          imgError ? (
            <span className="grid h-20 w-28 place-items-center rounded-lg bg-paper px-2 text-center text-[11px] font-semibold text-muted ring-1 ring-line">
              Uploaded ✓<br />preview unavailable
            </span>
          ) : (
            <img src={url} alt="Selected preview" className="w-28 h-20 rounded-lg object-cover ring-1 ring-line bg-paper" onError={() => setImgError(true)} />
          )
        ) : (
          <span className="w-28 h-20 rounded-lg bg-paper ring-1 ring-line grid place-items-center text-xs text-muted text-center px-2">
            no image yet
          </span>
        )}
        <div className="flex flex-col items-start gap-2">
          <label className="px-4 py-2 rounded-lg text-sm font-semibold bg-paper ring-1 ring-line text-ink-soft hover:ring-accent/50 cursor-pointer focus-within:ring-2 focus-within:ring-accent">
            {busy ? 'Uploading…' : url ? 'Change image' : 'Upload image'}
            <input ref={inputRef} type="file" aria-label="Upload image" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif,.heic,.heif" onChange={onFile} className="sr-only" />
          </label>
          <button type="button" onClick={() => setShowUrl((s) => !s)} className="text-xs font-semibold text-accent hover:underline">
            {showUrl ? 'Hide URL field' : 'Paste an image URL instead'}
          </button>
          {url && (
            <button type="button" onClick={() => setUrl('')} className="text-xs font-semibold text-danger">
              Remove image
            </button>
          )}
        </div>
      </div>
      {showUrl && (
        <div className="mt-2 flex gap-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://… or /api/image/…"
            className="rounded-xl bg-paper ring-1 ring-line px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-accent flex-1"
          />
          <button
            type="button"
            onClick={() => { setUrl(urlDraft.trim()); setUrlDraft(''); }}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-paper ring-1 ring-line hover:ring-accent/50"
          >
            Use URL
          </button>
        </div>
      )}
      {url && <p className="text-[11px] text-muted mt-2 break-all">Saved URL: {url}</p>}
    </div>
  );
}
