'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { formatMoney } from '@/lib/utils';

type Plan = { id: string; title: string; price: number; description: string; features: string[] };
type Domain = { id: string; tld: string; price: number; };
type Hosting = { id: string; title: string; price: number; resources: string[]; };
type Service = { id: string; title: string; price: number; description: string; };

interface PackageWizardProps {
  onComplete: (config: {
    plan: Plan;
    domain?: Domain;
    hosting?: Hosting;
    services: Service[];
    quantity: number;
    total: number;
    customData: Record<string, string>;
  }) => void;
  plans: Plan[];
  domains: Domain[];
  hostings: Hosting[];
  services: Service[];
  className?: string;
}

export default function PackageWizard({
  onComplete,
  plans,
  domains,
  hostings,
  services,
  className,
}: PackageWizardProps) {
  const [step, setStep] = useState(1);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [domain, setDomain] = useState<Domain | undefined>(undefined);
  const [hosting, setHosting] = useState<Hosting | undefined>(undefined);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [customData, setCustomData] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const total = (plan?.price || 0)
    + (domain?.price || 0)
    + (hosting?.price || 0)
    + selectedServices.reduce((s, id) => s + (services.find(s => s.id === id)?.price || 0), 0)
    * quantity;

  const nextStep = () => setStep(s => Math.min(s + 1, 5));
  const prevStep = () => setStep(s => Math.max(s - 1, 1));

  const toggleService = (id: string) => {
    setSelectedServices(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan) return;
    setLoading(true);
    try {
      onComplete({
        plan,
        domain,
        hosting,
        services: selectedServices.map(id => services.find(s => s.id === id)).filter(Boolean) as Service[],
        quantity,
        total,
        customData,
      });
    } finally {
      setLoading(false);
    }
  };

  const stepLabel = (n: number) => {
    switch (n) {
      case 1: return 'Choose Plan';
      case 2: return 'Choose Domain';
      case 3: return 'Choose Hosting';
      case 4: return 'Add Services';
      case 5: return 'Review & Add';
      default: return 'Review';
    }
  };

  return (
    <div className={`rounded-3xl bg-card ring-1 ring-line shadow-card p-6 md:p-8 ${className || ''}`}>
      <div className="mb-6">
        <h2 className="font-display font-extrabold text-2xl md:text-3xl text-ink">Build Your Package</h2>
        <p className="text-muted text-sm mt-1">Select your plan, domain, hosting, and extras below.</p>
      </div>

      {/* Progress steps */}
      <div className="flex gap-2 mb-6">
        {[1, 2, 3, 4, 5].map((n) => {
          const isActive = step >= n;
          const isConnected = step > n;
          return (
            <div key={n} className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                isActive ? 'bg-accent text-white' : 'bg-paper text-muted ring-1 ring-line'
              }`}>{n}</div>
              {n < 5 && <div className={`h-0.5 flex-1 ${isConnected ? 'bg-accent' : 'bg-line'}`} />}
              <span className={`text-xs font-semibold ${step === n ? 'text-accent' : 'text-muted'}`}>{stepLabel(n)}</span>
            </div>
          );
        })}
      </div>

      {/* Step content */}
      <div className="space-y-6">
        {step === 1 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map((p) => (
              <button
                key={p.id}
                onClick={() => setPlan(p)}
                className={`rounded-xl p-4 flex flex-col gap-3 transition-all border-2 ${
                  plan?.id === p.id
                    ? 'bg-accent/5 text-accent border-accent'
                    : 'bg-paper border-line text-ink hover:border-accent/40'
                }`}
              >
                <div className="font-display font-bold text-lg">{p.title}</div>
                <div className="font-display font-bold text-xl">{formatMoney(p.price)}</div>
                <p className="text-xs text-muted leading-relaxed flex-1">{p.description}</p>
                <ul className="text-xs text-muted space-y-1">
                  {p.features.map(f => (
                    <li key={f} className="flex items-center gap-1.5">✓ {f}</li>
                  ))}
                </ul>
              </button>
            ))}
          </div>
        )}

        {step === 2 && domains.length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              onClick={() => setDomain(undefined)}
              className={`rounded-xl p-4 flex flex-col gap-3 transition-all border-2 ${
                !domain
                  ? 'bg-accent/5 text-accent border-accent'
                  : 'bg-paper border-line text-ink hover:border-accent/40'
              }`}
            >
              <div className="font-display font-bold text-lg">No Domain</div>
              <div className="font-display font-bold text-xl">₦0</div>
            </button>
            {domains.map((d) => (
              <button
                key={d.id}
                onClick={() => setDomain(d)}
                className={`rounded-xl p-4 flex flex-col gap-3 transition-all border-2 ${
                  domain?.id === d.id
                    ? 'bg-accent/5 text-accent border-accent'
                    : 'bg-paper border-line text-ink hover:border-accent/40'
                }`}
              >
                <div className="font-display font-bold text-lg">{d.tld}</div>
                <div className="font-display font-bold text-xl">{formatMoney(d.price)}</div>
              </button>
            ))}
          </div>
        )}

        {step === 2 && domains.length === 0 && (
          <p className="text-muted">No domain packages configured.</p>
        )}

        {step === 3 && hostings.length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              onClick={() => setHosting(undefined)}
              className={`rounded-xl p-4 flex flex-col gap-3 transition-all border-2 ${
                !hosting
                  ? 'bg-accent/5 text-accent border-accent'
                  : 'bg-paper border-line text-ink hover:border-accent/40'
              }`}
            >
              <div className="font-display font-bold text-lg">No Hosting</div>
              <div className="font-display font-bold text-xl">₦0</div>
            </button>
            {hostings.map((h) => (
              <button
                key={h.id}
                onClick={() => setHosting(h)}
                className={`rounded-xl p-4 flex flex-col gap-3 transition-all border-2 ${
                  hosting?.id === h.id
                    ? 'bg-accent/5 text-accent border-accent'
                    : 'bg-paper border-line text-ink hover:border-accent/40'
                }`}
              >
                <div className="font-display font-bold text-lg">{h.title}</div>
                <div className="font-display font-bold text-xl">{formatMoney(h.price)}</div>
                <p className="text-xs text-muted leading-relaxed flex-1">{h.resources.join(' • ')}</p>
              </button>
            ))}
          </div>
        )}

        {step === 3 && hostings.length === 0 && (
          <p className="text-muted">No hosting packages configured.</p>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-ink">Select additional services:</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {services.map((s) => {
                const isSelected = selectedServices.includes(s.id);
                return (
                  <label key={s.id} className={`flex items-center gap-3 rounded-xl p-3 cursor-pointer transition-all border-2 ${
                    isSelected
                      ? 'bg-accent/5 text-accent border-accent'
                      : 'bg-paper border-line text-ink hover:border-accent/40'
                  }`}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleService(s.id)}
                      className={`w-5 h-5 rounded ${
                        isSelected ? 'bg-accent border-accent' : 'bg-paper border-line'
                      }`}
                    />
                    <div>
                      <div className="font-semibold text-sm">{s.title}</div>
                      <div className="text-xs text-muted">{formatMoney(s.price)}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="bg-paper rounded-xl p-5 ring-1 ring-line">
            <h3 className="font-display font-bold text-lg mb-4">Your Package Summary</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Plan</span>
                <span className="font-semibold">{plan?.title}</span>
              </div>
              {domain && (
                <div className="flex justify-between">
                  <span className="text-muted">Domain</span>
                  <span className="font-semibold">{domain.tld}</span>
                </div>
              )}
              {hosting && (
                <div className="flex justify-between">
                  <span className="text-muted">Hosting</span>
                  <span className="font-semibold">{hosting.title}</span>
                </div>
              )}
              {selectedServices.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">Services</span>
                  <span className="font-semibold">{selectedServices.map(id => services.find(s => s.id === id)?.title).join(', ')}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted">Quantity</span>
                <span className="font-semibold">{quantity}</span>
              </div>
              <div className="flex justify-between border-t border-line pt-3 font-display font-bold text-lg">
                <span>Total</span>
                <span className="text-accent">{formatMoney(total)}</span>
              </div>
            </div>

            <div className="mt-5 grid sm:grid-cols-2 gap-3">
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl bg-paper px-3 py-2 ring-1 ring-line outline-none focus:ring-2 focus:ring-accent/50"
              />
              <button
                onClick={handleSubmit}
                disabled={loading || !plan}
                className={`rounded-xl px-5 py-2.5 text-sm font-bold transition-all disabled:opacity-50 ${
                  loading ? 'bg-line text-muted' : 'bg-gradient-cta text-white hover:opacity-90'
                }`}
              >
                {loading ? 'Adding…' : `Add to Cart · ${formatMoney(total)}`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation buttons */}
      {step > 1 && step < 5 && (
        <div className="mt-8 flex justify-between">
          <button onClick={prevStep} className="rounded-xl px-5 py-2.5 text-sm font-bold text-muted ring-1 ring-line hover:bg-paper">
            ← Back
          </button>
          <button onClick={nextStep} disabled={step === 2 && !domains.length && !domain} className="rounded-xl px-5 py-2.5 text-sm font-bold bg-gradient-cta text-white hover:opacity-90">
            Continue →
          </button>
        </div>
      )}
      {step === 5 && (
        <div className="mt-8 flex justify-end">
          <button onClick={prevStep} className="rounded-xl px-5 py-2.5 text-sm font-bold text-muted ring-1 ring-line hover:bg-paper mr-3">
            ← Edit
          </button>
        </div>
      )}
    </div>
  );
}
