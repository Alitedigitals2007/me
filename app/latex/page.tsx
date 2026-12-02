import LatexEditor from '@/components/academy/LatexEditor';

export default function LatexPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">LaTeX Editor</h1>
        <p className="text-muted text-sm mt-1">Write full LaTeX documents (Overleaf-style) and compile to PDF.</p>
      </div>
      <LatexEditor initialSource={undefined} />
    </div>
  );
}
