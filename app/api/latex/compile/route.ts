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

    const texCmd = process.env.LATEX_COMMAND || 'pdflatex';
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'latex-'));
    const texFile = path.join(workDir, 'document.tex');
    fs.writeFileSync(texFile, source);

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
