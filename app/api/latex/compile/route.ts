import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';

const execFileAsync = promisify(execFile);

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { source } = await req.json();
    if (typeof source !== 'string' || !source.trim()) {
      return NextResponse.json({ ok: false, error: 'LaTeX source is required' }, { status: 400 });
    }

    const cleaned = sanitizeLatex(source);

    const texCmd = process.env.LATEX_COMMAND || 'pdflatex';
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'latex-'));
    const texFile = path.join(workDir, 'document.tex');
    fs.writeFileSync(texFile, cleaned);

    let stdout = '';
    let stderr = '';
    let pdfBuffer: Buffer | null = null;

    try {
      const { stdout: out, stderr: err } = await execFileAsync(texCmd, [
        '-interaction=nonstopmode',
        '-halt-on-error',
        '-output-directory',
        workDir,
        texFile
      ], { timeout: 60000, maxBuffer: 10 * 1024 * 1024 });
      stdout = out;
      stderr = err;
    } catch (execErr: any) {
      stdout = execErr.stdout ?? '';
      stderr = execErr.stderr ?? '';
      const logPath = path.join(workDir, 'document.log');
      const log = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf-8') : '';
      const tail = log.slice(-2000);
      return NextResponse.json({
        ok: false,
        error: `LaTeX compilation failed${stderr ? ': ' + stderr.slice(-500) : ''}`,
        log: tail,
        stderr: stderr.slice(-1000)
      }, { status: 422 });
    }

    const pdfPath = path.join(workDir, 'document.pdf');
    if (!fs.existsSync(pdfPath)) {
      return NextResponse.json({
        ok: false,
        error: 'PDF was not produced by the LaTeX engine',
        log: stdout.slice(-2000),
        stderr: stderr.slice(-1000)
      }, { status: 422 });
    }

    pdfBuffer = fs.readFileSync(pdfPath);

    // cleanup temp dir (best effort)
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch { /* ignore */ }

    return new NextResponse(pdfBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(pdfBuffer.length),
        'Content-Disposition': 'inline; filename="document.pdf"'
      }
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'Compilation failed' }, { status: 500 });
  }
}

const JUNK_PATTERNS = [
  /ALITE\s*logo/gi,
  /ALITE_T/gi,
  /Log\s*out/gi,
  /Academy\/[^\n\\%]*/gi,
  /Lesson\s+\d+\s+of\s+\d+/gi,
  /\d+\s*completed\s*·\s*keep\s+going/gi,
  /Mobile Phone Coding Mastery/gi,
];

function sanitizeLatex(source: string): string {
  let cleaned = closeDanglingBrackets(source);
  for (const re of JUNK_PATTERNS) {
    cleaned = cleaned.replace(re, '');
  }
  const firstLatex = cleaned.search(/[%\\]/);
  if (firstLatex > 0) {
    cleaned = cleaned.slice(firstLatex);
  }
  cleaned = wrapLatexDocument(cleaned);
  return cleaned.replace(/[ \t]+$/gm, '').trim();
}

function wrapLatexDocument(source: string): string {
  if (/\\documentclass\s*\[?[^\]]*\]?\s*\{/.test(source) && /\\begin\s*\{\s*document\s*\}/.test(source)) {
    return source;
  }

  let result = source;

  if (!/\\documentclass\s*\[?[^\]]*\]?\s*\{/.test(result)) {
    const packages: string[] = [];
    if (/\\geometry/.test(result)) packages.push('\\usepackage{geometry}');
    if (/\\setstretch/.test(result)) packages.push('\\usepackage{setspace}');
    if (/\\definecolor/.test(result)) packages.push('\\usepackage{xcolor}');
    if (/\\hypersetup/.test(result)) packages.push('\\usepackage{hyperref}');
    if (/\\pagestyle|\\fancyhf|\\lhead|\\rhead|\\cfoot/.test(result)) packages.push('\\usepackage{fancyhdr}');
    if (/\\titleformat/.test(result)) packages.push('\\usepackage{titlesec}');
    if (/\\newtcolorbox/.test(result)) packages.push('\\usepackage[most]{tcolorbox}');
    result = '\\documentclass{article}\n' + packages.join('\n') + '\n' + result;
  }

  if (!/\\begin\s*\{\s*document\s*\}/.test(result)) {
    const bodyMatch = result.match(/\\(begin\{titlepage\}|tableofcontents|section\{|subsection\{|chapter\{|part\{)/);
    if (bodyMatch) {
      const idx = bodyMatch.index!;
      result = result.slice(0, idx) + '\\begin{document}\n' + result.slice(idx) + '\n\\end{document}';
    } else {
      result += '\n\\begin{document}\n\\end{document}';
    }
  }

  return result;
}

function closeDanglingBrackets(source: string): string {
  return source
    .split('\n')
    .map((line) => {
      const commentIdx = line.indexOf('%');
      const code = commentIdx === -1 ? line : line.slice(0, commentIdx);
      const rest = commentIdx === -1 ? '' : line.slice(commentIdx);
      let open = 0;
      let close = 0;
      for (const ch of code) {
        if (ch === '[') open++;
        if (ch === ']') close++;
      }
      if (open > close) {
        return code + ']' + rest;
      }
      return line;
    })
    .join('\n');
}
