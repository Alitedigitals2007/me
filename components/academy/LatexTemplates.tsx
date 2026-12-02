'use client';

import { useRef, useState } from 'react';
import katex from 'katex';

type FieldEl = HTMLTextAreaElement | HTMLInputElement;

interface TexItem {
  name: string;
  tex: string;
  wrap: 'inline' | 'block';
}

const t = (name: string, tex: string): TexItem => ({ name, tex, wrap: 'inline' });
const b = (name: string, tex: string): TexItem => ({ name, tex, wrap: 'block' });

const GROUPS: { label: string; items: TexItem[] }[] = [
  {
    label: 'Basics',
    items: [
      t('Power', 'x^{2}'),
      t('Subscript', 'a_{n}'),
      t('Fraction', '\\frac{a}{b}'),
      t('Square root', '\\sqrt{x}'),
      t('nth root', '\\sqrt[n]{x}'),
      t('Plus-minus', '\\pm 5'),
      t('Multiply', 'a \\times b'),
      t('Divide', 'a \\div b'),
      t('Percent', '85\\%')
    ]
  },
  {
    label: 'Greek letters',
    items: [
      t('Alpha', '\\alpha'),
      t('Beta', '\\beta'),
      t('Gamma', '\\gamma'),
      t('Delta', '\\delta'),
      t('Theta', '\\theta'),
      t('Pi', '\\pi'),
      t('Mu', '\\mu'),
      t('Sigma', '\\sigma'),
      t('Omega', '\\omega'),
      t('Phi', '\\phi'),
      t('Delta cap', '\\Delta'),
      t('Sigma cap', '\\Sigma'),
      t('Omega cap', '\\Omega')
    ]
  },
  {
    label: 'Calculus & series',
    items: [
      t('Sum', '\\sum_{i=1}^{n} a_i'),
      t('Product', '\\prod_{i=1}^{n} a_i'),
      t('Limit', '\\lim_{x \\to \\infty} f(x)'),
      t('Integral', '\\int_{a}^{b} f(x)\\,dx'),
      t('Double integral', '\\iint_{D} f(x,y)\\,dA'),
      t('Derivative', '\\frac{dy}{dx}'),
      t('Partial', '\\frac{\\partial f}{\\partial x}'),
      t('Nabla', '\\nabla f'),
      t('Second deriv', "f''(x)")
    ]
  },
  {
    label: 'Relations & logic',
    items: [
      t('Less or equal', 'a \\leq b'),
      t('Greater or equal', 'a \\geq b'),
      t('Not equal', 'a \\neq b'),
      t('Approx', 'a \\approx b'),
      t('Equivalent', 'a \\equiv b'),
      t('Infinity', '\\infty'),
      t('Element of', 'x \\in A'),
      t('Not in', 'x \\notin A'),
      t('Subset', 'A \\subset B'),
      t('Union', 'A \\cup B'),
      t('Intersection', 'A \\cap B'),
      t('For all', '\\forall x'),
      t('Exists', '\\exists x'),
      t('Implies', 'P \\Rightarrow Q'),
      t('Arrow', 'x \\to y')
    ]
  },
  {
    label: 'Structures',
    items: [
      b('Aligned equations', '\\begin{aligned} f(x) &= x^2 + 2x \\\\ &= x(x + 2) \\end{aligned}'),
      b('Cases', '\\begin{cases} x^2, & x \\geq 0 \\\\ -x^2, & x < 0 \\end{cases}'),
      b('Matrix', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'),
      t('Binomial', '\\binom{n}{k}'),
      t('Overbrace', '\\overbrace{a + b}^{total}'),
      t('Underbrace', '\\underbrace{a + b}_{total}'),
      t('Text inside', '\\text{where } x > 0'),
      t('Quadratic formula', 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'),
      t('Pythagoras', 'a^2 + b^2 = c^2')
    ]
  },
  {
    label: 'Physics & sets',
    items: [
      t('Vector', '\\vec{v}'),
      t('Unit vector', '\\hat{n}'),
      t('Dot derivative', '\\dot{x}'),
      t('h-bar', '\\hbar'),
      t('Degree', '45^\\circ'),
      t('Angle', '\\angle ABC'),
      t('Triangle', '\\triangle ABC'),
      t('Perpendicular', 'AB \\perp CD'),
      t('Parallel', 'AB \\parallel CD'),
      t('Empty set', '\\emptyset'),
      t('Real numbers', '\\mathbb{R}'),
      t('Natural numbers', '\\mathbb{N}')
    ]
  }
];

function render(tex: string, block: boolean) {
  try {
    return katex.renderToString(tex, { throwOnError: false, displayMode: block, output: 'html' });
  } catch {
    return tex;
  }
}

function code(item: TexItem) {
  return item.wrap === 'inline' ? `$${item.tex}$` : `$$${item.tex}$$`;
}

export default function LatexTemplates({
  textareaRef,
  onValueChange,
  className = ''
}: {
  textareaRef: React.RefObject<FieldEl | null>;
  onValueChange: (next: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function insert(item: TexItem) {
    const el = textareaRef.current;
    const snippet = code(item);
    if (!el) {
      navigator.clipboard?.writeText(snippet).catch(() => {});
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, start) + snippet + el.value.slice(end);
    onValueChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  }

  async function copyRaw(item: TexItem) {
    try {
      await navigator.clipboard.writeText(item.tex);
      setCopied(item.tex);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className={`rounded-xl bg-paper ring-1 ring-line overflow-hidden ${className}`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left"
      >
        <span className="text-xs font-bold text-accent flex items-center gap-2">
          <span className="text-sm leading-none">∑</span> Math templates
          <span className="font-normal text-muted normal-case tracking-normal">— click to insert, ⧉ to copy</span>
        </span>
        <span className={`text-muted text-xs transition-transform ${open ? 'rotate-180' : ''}`}>▼</span>
      </button>

      {open && (
        <div className="px-3.5 pb-3.5 space-y-3">
          <p className="text-[11px] text-muted">
            Click <span className="font-mono text-accent">insert</span> to add wrapped maths ({'$…$'} inline / {'$$…$$'} block) that renders here.{' '}
            <span className="font-mono text-accent">⧉</span> copies the raw LaTeX source — paste it directly into Overleaf.
          </p>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <div className="rounded bg-success/10 border border-success/20 p-1.5">
              <p className="text-[10px] text-success font-bold mb-1">Write like this</p>
              <p className="text-[10px] font-mono text-ink mb-0">$x^2 + y^2 = z^2$</p>
              <p className="text-[10px] font-mono text-ink">$a \\div b$</p>
            </div>
            <div className="rounded bg-destructive/10 border border-destructive/20 p-1.5">
              <p className="text-[10px] text-destructive font-bold mb-1">Not like this</p>
              <p className="text-[10px] font-mono text-ink mb-0">x^2 + y^2 = z^2</p>
              <p className="text-[10px] font-mono text-ink">a ÷ b</p>
            </div>
          </div>
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p className="text-[10px] font-black uppercase tracking-widest text-muted mb-1.5">{group.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <div
                    key={`${group.label}-${item.name}`}
                    className="relative group inline-flex items-stretch rounded-lg bg-card ring-1 ring-line hover:ring-accent/50 transition-all overflow-hidden"
                    title={`Insert: ${code(item)}`}
                  >
                    <button
                      type="button"
                      onClick={() => insert(item)}
                      className="flex flex-col items-center justify-center gap-1 pl-3 pr-2 py-1.5 min-w-14"
                    >
                      <span
                        className="text-[13px] leading-none overflow-hidden max-w-40"
                        dangerouslySetInnerHTML={{ __html: render(item.tex, item.wrap === 'block') }}
                      />
                      <span className="text-[9px] font-bold uppercase tracking-wide text-muted">{item.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyRaw(item)}
                      title={copied === item.tex ? 'Copied LaTeX source' : 'Copy LaTeX source (Overleaf-ready)'}
                      className={`grid place-items-center px-2 text-[11px] border-l border-line transition-colors ${
                        copied === item.tex ? 'bg-success/15 text-success' : 'text-muted hover:text-accent hover:bg-accent/5'
                      }`}
                    >
                      {copied === item.tex ? '✓' : '⧉'}
                    </button>
                    <p className="text-[9px] font-mono text-muted leading-tight max-w-[60px] truncate">{item.tex}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
