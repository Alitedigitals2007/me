import katex from 'katex';

const MATH_PATTERN = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^\n$]+?)\$|\\\(([\s\S]+?)\\\)/g;

const DOC_CMD = /\\(section|subsection|subsubsection|paragraph|textbf|textit|emph|underline|texttt|text|begin\{(itemize|enumerate|center|quote)\}|end\{(itemize|enumerate|center|quote)\}|item|newline|documentclass|begin\{document\}|end\{document\})/;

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

function latexToHtml(text: string): string {
  const mathParts: string[] = [];
  let processed = text.replace(MATH_PATTERN, (match) => {
    const id = `\x00MATH_${mathParts.length}\x00`;
    mathParts.push(match);
    return id;
  });

  processed = escapeHtml(processed);

  processed = processed.replace(/\\subsubsection\{(.*?)\}/gs, '<h4 class="font-semibold text-ink mt-3 mb-1">$1</h4>');
  processed = processed.replace(/\\subsection\{(.*?)\}/gs, '<h3 class="font-semibold text-ink mt-3 mb-1">$1</h3>');
  processed = processed.replace(/\\section\{(.*?)\}/gs, '<h2 class="font-semibold text-ink mt-4 mb-1 border-b border-line pb-1">$1</h2>');
  processed = processed.replace(/\\paragraph\{(.*?)\}/gs, '<p class="font-bold text-ink mt-2 mb-1">$1</p>');

  processed = processed.replace(/\\textbf\{(.*?)\}/gs, '<strong>$1</strong>');
  processed = processed.replace(/\\textit\{(.*?)\}/gs, '<em>$1</em>');
  processed = processed.replace(/\\emph\{(.*?)\}/gs, '<em>$1</em>');
  processed = processed.replace(/\\underline\{(.*?)\}/gs, '<u>$1</u>');
  processed = processed.replace(/\\texttt\{(.*?)\}/gs, '<code class="font-mono text-xs">$1</code>');
  processed = processed.replace(/\\text\{(.*?)\}/gs, '$1');

  processed = processed.replace(/\\begin\{itemize\}/gs, '<ul class="list-disc pl-5 my-2">');
  processed = processed.replace(/\\end\{itemize\}/gs, '</ul>');
  processed = processed.replace(/\\begin\{enumerate\}/gs, '<ol class="list-decimal pl-5 my-2">');
  processed = processed.replace(/\\end\{enumerate\}/gs, '</ol>');
  processed = processed.replace(/\\item\b/gs, '<li>');

  processed = processed.replace(/\\begin\{center\}/gs, '<div class="text-center my-2">');
  processed = processed.replace(/\\end\{center\}/gs, '</div>');
  processed = processed.replace(/\\begin\{quote\}/gs, '<blockquote class="border-l-2 border-accent pl-3 italic my-2">');
  processed = processed.replace(/\\end\{quote\}/gs, '</blockquote>');

  processed = processed.replace(/\\newline/g, '<br>');
  processed = processed.replace(/\\\\/g, '<br>');

  processed = processed.replace(/\\%/g, '%');
  processed = processed.replace(/\\\$/g, '$');
  processed = processed.replace(/\\&/g, '&amp;');
  processed = processed.replace(/\\#/g, '#');
  processed = processed.replace(/\\_/g, '_');
  processed = processed.replace(/\\{/g, '{');
  processed = processed.replace(/\\}/g, '}');

  processed = processed.replace(/\n\n+/g, '</p><p>');
  processed = processed.replace(/\n/g, '<br>');
  processed = '<p>' + processed + '</p>';

  processed = processed.replace(/\x00MATH_(\d+)\x00/g, (_, i) => {
    const match = mathParts[parseInt(i)];
    const display = match.startsWith('$$') || match.startsWith('\\[');
    let tex: string;
    if (match.startsWith('$$')) tex = match.slice(2, -2);
    else if (match.startsWith('\\[')) tex = match.slice(2, -2);
    else if (match.startsWith('\\(')) tex = match.slice(2, -2);
    else tex = match.slice(1, -1);
    return renderMath(tex, display, match);
  });

  return processed;
}

export default function LatexText({ text, className = '' }: { text: string; className?: string }) {
  if (!text) return null;
  const html = DOC_CMD.test(text) ? latexToHtml(text) : null;
  if (html) {
    return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
  }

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
