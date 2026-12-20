'use client';

import { useState, useRef, useCallback } from 'react';

export default function LatexEditor({ initialSource }: { initialSource?: string }) {
  const [source, setSource] = useState(initialSource || '');
  const [compiling, setCompiling] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<string | null>(null);
  const revokeRef = useRef<(() => void) | null>(null);

  const compile = useCallback(async () => {
    setCompiling(true);
    setError(null);
    setLog(null);
    if (revokeRef.current) { revokeRef.current(); revokeRef.current = null; }
    setPdfUrl(null);

    try {
      const res = await fetch('/api/latex/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source })
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        revokeRef.current = () => URL.revokeObjectURL(url);
        setPdfUrl(url);
      } else {
        const data = await res.json();
        setError(data.error || 'Compilation failed');
        setLog(data.log || null);
      }
    } catch (e: any) {
      setError(e instanceof Error ? e.message : 'Compilation failed');
    } finally {
      setCompiling(false);
    }
  }, [source]);

  const documentTemplate = `\\documentclass{article}
\\usepackage[utf8]{inputenc}
\\usepackage{amsmath,amssymb}
\\usepackage{geometry}
\\geometry{a4paper, margin=1in}

\\title{Document}
\\author{}
\\date{}

\\begin{document}

\\maketitle

Your content here. Inline math: $\\frac{a}{b}$ and display math:
\\[
  E = mc^2
\\]

\\end{document}`;

  return (
    <div className="flex flex-col h-full gap-4">
      <div className="flex items-center gap-2">
        <label htmlFor="latex-source" className="text-sm font-semibold text-ink">LaTeX source (Overleaf-style)</label>
        <button
          type="button"
          onClick={() => setSource(documentTemplate)}
          className="text-xs text-muted hover:text-accent underline underline-offset-2"
        >
          Use sample document
        </button>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-[400px]">
        <div className="flex-1 flex flex-col border border-line rounded-lg bg-paper">
          <div className="flex items-center justify-between border-b border-line px-3 py-2 bg-muted/50">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted">Source (.tex)</span>
            <span className="text-xs text-muted">{source.length} chars</span>
          </div>
          <textarea
            id="latex-source"
            className="flex-1 w-full font-mono text-xs text-ink bg-transparent p-3 resize-none outline-none"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            spellCheck={false}
          />
          <div className="flex justify-end border-t border-line px-3 py-2 gap-2">
            <button
              type="button"
              disabled={compiling}
              onClick={compile}
              className="inline-flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold bg-accent text-accent-foreground disabled:opacity-50 disabled:pointer-events-none"
            >
              {compiling ? 'Compiling…' : 'Compile to PDF'}
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col border border-line rounded-lg bg-paper">
          <div className="flex items-center justify-between border-b border-line px-3 py-2 bg-muted/50">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted">PDF preview</span>
          </div>
          <div className="flex-1 relative min-h-0 flex items-center justify-center p-2 overflow-auto">
            {compiling && (
              <div className="flex flex-col items-center gap-2 animate-pulse">
                <span className="text-xs text-muted">Compiling LaTeX…</span>
              </div>
            )}
            {error && (
              <div className="rounded bg-destructive/10 border border-destructive/20 p-3 text-left text-[11px]">
                <div className="text-xs font-bold text-destructive mb-1">Compile error</div>
                <div className="font-mono text-xs text-destructive/90 whitespace-pre-wrap break-all">{error}</div>
                {log && (
                  <div className="mt-2 text-[10px] font-mono text-muted whitespace-pre-wrap break-all">{log}</div>
                )}
              </div>
            )}
            {pdfUrl && (
              <div className="w-full h-full flex items-center justify-center border border-line rounded bg-white">
                <embed src={pdfUrl} type="application/pdf" className="w-full h-full" />
              </div>
            )}
            {!compiling && !error && !pdfUrl && (
              <div className="flex flex-col items-center gap-2 text-muted text-xs">
                <span>Click "Compile to PDF" to render</span>
                <span className="text-[10px]">Requires a LaTeX engine (pdflatex) on the server</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-muted">
        Write full LaTeX documents with <code className="font-mono text-accent">\\documentclass</code>, packages,{' '}
        <code className="font-mono text-accent">\\begin{'{'}document{'}'}</code> …{' '}
        <code className="font-mono text-accent">\\end{'{'}document{'}'}</code>.
        Math can be <code className="font-mono text-accent">$…$</code> inline or <code className="font-mono text-accent">\\[ … \\]</code> /{' '}
        <code className="font-mono text-accent">$$…$$</code> display blocks.
      </p>
    </div>
  );
}
