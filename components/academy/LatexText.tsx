import katex from 'katex';

const MATH_PATTERN = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^\n$]+?)\$|\\\(([\s\S]+?)\\\)/g;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => (
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c] || c
  ));
}

function renderMath(tex: string, display: boolean, fallback: string): string {
  try {
    return katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      output: 'html'
    });
  } catch {
    return escapeHtml(fallback);
  }
}

export default function LatexText({ text, className = '' }: { text: string; className?: string }) {
  if (!text) return null;
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let key = 0;

  for (const match of text.matchAll(MATH_PATTERN)) {
    const at = match.index ?? 0;
    const raw = match[0];
    const tex = (match[1] ?? match[2] ?? match[3] ?? match[4] ?? '').trim();
    if (!tex) continue;
    if (at > cursor) nodes.push(<span key={key++}>{text.slice(cursor, at)}</span>);

    const display = !!(match[1] || match[2]);
    nodes.push(
      display ? (
        <span key={key++} className={`katex-block block overflow-x-auto my-3 ${className}`} dangerouslySetInnerHTML={{ __html: renderMath(tex, true, raw) }} />
      ) : (
        <span key={key++} className={`katex-inline inline-block max-w-full overflow-x-auto align-middle ${className}`} dangerouslySetInnerHTML={{ __html: renderMath(tex, false, raw) }} />
      )
    );
    cursor = at + raw.length;
  }

  if (cursor < text.length) nodes.push(<span key={key++}>{text.slice(cursor)}</span>);
  return <>{nodes}</>;
}
