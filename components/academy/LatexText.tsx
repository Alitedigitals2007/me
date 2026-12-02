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

function stripCommentLines(text: string): string {
  return text.replace(/%[^\n]*/g, '');
}

function stripPreambleCommands(text: string): string {
  let t = text;

  // Document class / package loading
  t = t.replace(/\\(documentclass|usepackage|RequirePackage)(?:\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\}/g, '');

  // Length / geometry / stretch / indent / skip
  t = t.replace(/\\(geometry|setstretch|setlength|setparindent|addtolength)\s*\{[^}]*\}/g, '');
  t = t.replace(/\\(top|bottom|left|right|textwidth|textheight|headheight|headsep|footskip)\s*=[^,}]*/g, '');

  // Colors
  t = t.replace(/\\(definecolor|color|pagecolor|columncolor)\s*(\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\}/g, '');

  // Hyperref / header-footer setup
  t = t.replace(/\\(hypersetup|pagestyle|fancyhf|lhead|rhead|chead|cfoot|head|foot)\s*(?:\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
  t = t.replace(/\\(lhead|rhead|chead|lfoot|cfoot|rfoot)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');

  // Section formatting
  t = t.replace(/\\(titleformat|titlespacing)\s*(\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\}/g, '');

  // tcolorbox definitions
  t = t.replace(/\\newtcolorbox\s*\{(?:[^{}]|\{[^{}]*\})*\}\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');

  // thepage / pageref / ref / cite placeholders
  t = t.replace(/\\(thepage|pageref|ref|cite)\s*(?:\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\}/g, '');

  return t;
}

function formatInline(str: string): string {
  str = str.replace(/\\textbf\{(.*?)\}/gs, '<strong>$1</strong>');
  str = str.replace(/\\textit\{(.*?)\}/gs, '<em>$1</em>');
  str = str.replace(/\\emph\{(.*?)\}/gs, '<em>$1</em>');
  str = str.replace(/\\underline\{(.*?)\}/gs, '<u>$1</u>');
  str = str.replace(/\\texttt\{(.*?)\}/gs, '<code class="font-mono text-xs">$1</code>');
  str = str.replace(/\\textsl\{(.*?)\}/gs, '<span class="italic">$1</span>');
  str = str.replace(/\\textsc\{(.*?)\}/gs, '<span class="font-semibold uppercase">$1</span>');
  str = str.replace(/\\textsf\{(.*?)\}/gs, '<span class="font-sans">$1</span>');
  str = str.replace(/\\textrm\{(.*?)\}/gs, '$1');
  str = str.replace(/\\text\{(.*?)\}/gs, '$1');
  str = str.replace(/\\Huge\{(.*?)\}/gs, '<span class="text-4xl font-bold">$1</span>');
  str = str.replace(/\\LARGE\{(.*?)\}/gs, '<span class="text-3xl font-bold">$1</span>');
  str = str.replace(/\\Large\{(.*?)\}/gs, '<span class="text-2xl font-bold">$1</span>');
  str = str.replace(/\\large\{(.*?)\}/gs, '<span class="text-xl">$1</span>');
  str = str.replace(/\\normalsize\{(.*?)\}/gs, '$1');
  str = str.replace(/\\small\{(.*?)\}/gs, '<span class="text-sm">$1</span>');
  str = str.replace(/\\footnotesize\{(.*?)\}/gs, '<span class="text-xs">$1</span>');
  str = str.replace(/\\bfseries/g, '');
  str = str.replace(/\\mdseries/g, '');
  str = str.replace(/\\color\{(.*?)\}/g, '<span class="text-ink">$1</span>');
  str = str.replace(/\\par/g, '');
  str = str.replace(/\\centering/g, '');
  str = str.replace(/\\vspace\s*\{[^}]*\}/g, '<br>');
  str = str.replace(/\\vfill/g, '<br><br>');
  str = str.replace(/\\rule\s*(\[[^\]]*\])?\s*\{[^}]*\}\s*\{[^}]*\}/g, '<hr class="my-2 border-line">');
  str = str.replace(/\\today/g, new Date().toLocaleDateString());
  str = str.replace(/\\label\{(.*?)\}/gs, '');
  str = str.replace(/\\ref\{(.*?)\}/gs, '$1');
  str = str.replace(/\\pageref\{(.*?)\}/gs, '$1');
  str = str.replace(/\\cite\{(.*?)\}/gs, '$1');
  str = str.replace(/\\selectlanguage\{(.*?)\}/gs, '');
  str = str.replace(/\\foreignlanguage\{(.*?)\}\{(.*?)\}/gs, '$2');
  str = str.replace(/\\~/g, '&nbsp;');
  str = str.replace(/\\ /g, '&nbsp;');
  str = str.replace(/\\&amp;/g, '&').replace(/\\&/g, '&');
  str = str.replace(/\\%/g, '%');
  str = str.replace(/\\\$/g, '$');
  str = str.replace(/\\#/g, '#');
  str = str.replace(/\\_/g, '_');
  str = str.replace(/\\{/g, '{').replace(/\\}/g, '}');
  str = str.replace(/\\\^/g, '^');
  // close any open color span
  return str;
}

function makeTable(body: string): string {
  const rows = body.split('\\\\').map((r) => r.trim()).filter((r) => r.length > 0 && r.trim() !== '\\hline');
  if (rows.length === 0) return '';
  let html = '<div class="overflow-x-auto my-2"><table class="min-w-full border border-collapse border border-line text-left text-sm">';
  for (const row of rows) {
    const cells = row.split('&');
    html += '<tr>';
    for (const cell of cells) {
      let c = escapeHtml(cell.trim());
      c = formatInline(c);
      html += `<td class="border border-line p-2">${c}</td>`;
    }
    html += '</tr>';
  }
  html += '</table></div>';
  return html;
}

function latexToHtml(text: string): string {
  let processed = stripCommentLines(text);
  processed = stripPreambleCommands(processed);

  const mathParts: string[] = [];
  processed = processed.replace(MATH_PATTERN, (match) => {
    const id = `\x00MATH_${mathParts.length}\x00`;
    mathParts.push(match);
    return id;
  });

  const blockParts: string[] = [];
  const block = (html: string) => {
    const id = `\x00BLOCK_${blockParts.length}\x00`;
    blockParts.push(html);
    return id;
  };

  // Table environments
  processed = processed.replace(/\\begin\s*\{table\}(?:\s*\[[^\]]*\])?/g, '');
  processed = processed.replace(/\\end\s*\{table\}/g, '');

  // Tabular -> HTML table blocks
  processed = processed.replace(
    /\\begin\s*\{tabular\}(?:\s*\[[^\]]*\])?\s*\{(?:[^{}]|\{[^{}]*\})*\}((?:.|\n)*?)\\end\s*\{tabular\}/g,
    (match, body) => block(makeTable(body))
  );

  processed = escapeHtml(processed);

  // Document scaffolding
  processed = processed.replace(/\\(begin\{document\}|end\{document\})/g, '');
  processed = processed.replace(/\\(begin\{titlepage\}|end\{titlepage\})/g, '');
  processed = processed.replace(/\\tableofcontents/g, '');
  processed = processed.replace(/\\newpage/g, '<div class="page-break"></div>');
  processed = processed.replace(/\\clearpage/g, '<div class="page-break"></div>');

  // Headings (starred and unstarred)
  processed = processed.replace(/\\subsubsection\*?\{(.*?)\}/gs, (_, t) => `<h4 class="font-semibold text-ink mt-3 mb-1">${formatInline(t)}</h4>`);
  processed = processed.replace(/\\subsection\*?\{(.*?)\}/gs, (_, t) => `<h3 class="font-semibold text-ink mt-3 mb-1">${formatInline(t)}</h3>`);
  processed = processed.replace(/\\section\*?\{(.*?)\}/gs, (_, t) => `<h2 class="font-semibold text-ink mt-4 mb-1 border-b border-line pb-1">${formatInline(t)}</h2>`);
  processed = processed.replace(/\\paragraph\{(.*?)\}/gs, (_, t) => `<p class="font-bold text-ink mt-2 mb-1">${formatInline(t)}</p>`);

  // Title page / centering blocks
  processed = processed.replace(/\\centering/g, '<div class="text-center">');
  processed = processed.replace(/\\end\{center\}/g, '</div>');

  // Lists
  processed = processed.replace(/\\begin\s*\{itemize\}\s*((?:.|\n)*?)\\end\s*\{itemize\}/gs, (_, body) => {
    const items = body.split(/\\item\s*/).filter((s: string) => s.trim().length > 0);
    const lis = items.map((i: string) => `<li>${formatInline(i.trim())}</li>`).join('');
    return `<ul class="list-disc pl-5 my-2">${lis}</ul>`;
  });
  processed = processed.replace(/\\begin\s*\{enumerate\}\s*((?:.|\n)*?)\\end\s*\{enumerate\}/gs, (_, body) => {
    const items = body.split(/\\item\s*/).filter((s: string) => s.trim().length > 0);
    const lis = items.map((i: string) => `<li>${formatInline(i.trim())}</li>`).join('');
    return `<ol class="list-decimal pl-5 my-2">${lis}</ol>`;
  });

  // Environments
  processed = processed.replace(/\\begin\s*\{importantbox\}\s*((?:.|\n)*?)\\end\s*\{importantbox\}/gs, (_, b) => `<div class="important-box my-2 p-3 border border-accent bg-accent/5 rounded text-sm">${formatInline(b)}</div>`);
  processed = processed.replace(/\\begin\s*\{definitionbox\}\s*((?:.|\n)*?)\\end\s*\{definitionbox\}/gs, (_, b) => `<div class="definition-box my-2 p-3 border border-accent bg-accent/5 rounded text-sm"><div class="font-bold text-accent mb-1">Key Definition</div>${formatInline(b)}</div>`);
  processed = processed.replace(/\\begin\s*\{examplebox\}\s*((?:.|\n)*?)\\end\s*\{examplebox\}/gs, (_, b) => `<div class="example-box my-2 p-3 border border-success bg-success/5 rounded text-sm"><div class="font-bold text-success mb-1">Practical Example</div>${formatInline(b)}</div>`);
  processed = processed.replace(/\\begin\s*\{center\}\s*((?:.|\n)*?)\\end\s*\{center\}/gs, (_, b) => `<div class="text-center my-2">${formatInline(b)}</div>`);
  processed = processed.replace(/\\begin\s*\{quote\}\s*((?:.|\n)*?)\\end\s*\{quote\}/gs, (_, b) => `<blockquote class="border-l-2 border-accent pl-3 italic my-2">${formatInline(b)}</blockquote>`);
  processed = processed.replace(/\\begin\s*\{abstract\}\s*((?:.|\n)*?)\\end\s*\{abstract\}/gs, (_, b) => `<div class="my-2 p-3 bg-muted/50 rounded italic text-sm">${formatInline(b)}</div>`);
  processed = processed.replace(/\\begin\s*\{figure\}\s*((?:.|\n)*?)\\end\s*\{figure\}/gs, (_, b) => `<div class="my-3 text-center">${formatInline(b)}</div>`);
  processed = processed.replace(/\\begin\s*\{verbatim\}\s*((?:.|\n)*?)\\end\s*\{verbatim\}/gs, (_, b) => `<pre class="my-2 p-3 bg-muted rounded text-xs overflow-auto">${b}</pre>`);

  // Captions & line breaks
  processed = processed.replace(/\\caption\{(.*?)\}/gs, (_, t) => `<div class="caption text-xs text-muted text-center my-1">${formatInline(t)}</div>`);
  processed = processed.replace(/\\newline/g, '<br>');
  processed = processed.replace(/\\\\/g, '<br>');

  // Inline formatting across everything
  processed = formatInline(processed);

  // Close any unclosed centering divs
  processed = processed.replace(/<\/div>\s*$/, '</div>');

  // Paragraphs / line breaks
  processed = processed.replace(/\n\n+/g, '<br><br>');
  processed = processed.replace(/\n/g, '<br>');

  // Restore blocks then math
  processed = processed.replace(/\x00BLOCK_(\d+)\x00/g, (_, i) => blockParts[parseInt(i)]);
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
  const html = latexToHtml(text);
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
