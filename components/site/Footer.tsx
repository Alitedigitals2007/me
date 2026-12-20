import Link from 'next/link';
import type { Settings } from '@/lib/types';
import { getSocialAccounts } from '@/lib/data';
import SocialIcon from '@/components/site/SocialIcon';

export default async function Footer({ settings }: { settings: Settings }) {
  const accounts = await getSocialAccounts();
  const settingsSocials: Array<[string, string]> = [
    ['X (Twitter)', settings.social_twitter],
    ['GitHub', settings.social_github],
    ['LinkedIn', settings.social_linkedin],
    ['Instagram', settings.social_instagram]
  ].filter(([, u]) => !!u) as Array<[string, string]>;

  const socials = [...accounts.map((a) => [a.platform, a.url] as [string, string]), ...settingsSocials];
  const seen = new Set<string>();
  const merged = socials.filter(([label, u]) => {
    const key = `${label.trim().toLowerCase()}|${u}`;
    const byPlatform = label.trim().toLowerCase();
    if (seen.has(key) || seen.has(`platform:${byPlatform}`)) return false;
    seen.add(key);
    seen.add(`platform:${byPlatform}`);
    return true;
  });

  const year = new Date().getFullYear();

  return (
    <footer className="relative border-t border-line bg-card">
      <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
      <div className="mx-auto max-w-6xl px-5 py-12">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
          <div>
            <p className="font-display font-bold text-xl">
              ALITE<span className="text-gradient">_</span>
            </p>
            <p className="text-sm text-muted mt-1 max-w-sm">{settings.tagline}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-6 sm:gap-14">
            <div className="flex flex-col gap-2 text-sm">
              <span className="text-xs uppercase tracking-widest text-muted font-semibold">Explore</span>
              <Link href="/portfolio" className="text-ink-soft hover:text-accent transition-colors">Portfolio</Link>
              <Link href="/blog" className="text-ink-soft hover:text-accent transition-colors">Blog</Link>
              <Link href="/marketplace" className="text-ink-soft hover:text-accent transition-colors">Marketplace</Link>
              <Link href="/rate-card" className="text-ink-soft hover:text-accent transition-colors">Services Rate Card</Link>
              <Link href="/configurator" className="text-ink-soft hover:text-accent transition-colors">Website Configurator</Link>
              <Link href="/affiliates" className="text-ink-soft hover:text-accent transition-colors">Affiliates</Link>
              <Link href="/track-order" className="text-ink-soft hover:text-accent transition-colors">Track Order</Link>
              <Link href="/awards" className="text-ink-soft hover:text-accent transition-colors">🏆 Award Wall</Link>
              <Link href="/advertise" className="text-ink-soft hover:text-accent transition-colors">Place your advert</Link>
              <Link href="/login?mode=signup&role=writer" className="text-ink-soft hover:text-accent transition-colors">
                Want to be a writer?
              </Link>
            </div>
            <div className="flex flex-col gap-2 text-sm">
              <span className="text-xs uppercase tracking-widest text-muted font-semibold">Connect</span>
              {merged.map(([label, url]) => (
                <a key={`${label}-${url}`} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-ink-soft hover:text-accent transition-all hover:translate-x-0.5">
                  <span className="text-accent"><SocialIcon platform={label} size={14} /></span>
                  {label}
                </a>
              ))}
              {settings.contact_whatsapp && (
                <a href={`https://wa.me/${settings.contact_whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-ink-soft hover:text-accent transition-all hover:translate-x-0.5">
                  <span className="text-accent"><SocialIcon platform="WhatsApp" size={14} /></span>
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted">
          <p>© {year} {settings.site_name}. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <a href="/sitemap.xml" className="hover:text-ink transition-colors">Sitemap</a>
            <Link href="/login" className="hover:text-ink transition-colors">Log in</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
