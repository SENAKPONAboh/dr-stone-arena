'use client';

// 👑 « LE GRAND CHAMPION EST DANS L'ARÈNE ! » — bannière dorée discrète, au plus une fois par jour et par joueur,
// seulement pendant les 7 jours qui suivent la finale. Jamais pendant un cas, un match ou une épreuve chronométrée.
// Pas de sondage : un appel au plus toutes les 4 min, à l'ouverture d'une page ; arrêt pour la journée dès que c'est inutile.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';

const BUSY = ['/etudiant/challenge', '/etudiant/tournoi/jouer', '/etudiant/tournoi/grand/', '/etudiant/duel/', '/etudiant/monetise/jouer', '/etudiant/monetise/rush'];
const MIN_GAP = 4 * 60000;
const day = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10); // jour de Niamey

export default function ChampionPresence({ userKey }: { userKey: string }) {
  const pathname = usePathname() || '';
  const [banner, setBanner] = useState<{ name: string; edition: string } | null>(null);

  useEffect(() => {
    if (BUSY.some((p) => pathname.startsWith(p))) return;
    let stop = false;
    try {
      const doneKey = `gt-presence-done:${userKey}:${day()}`;
      if (localStorage.getItem(doneKey)) return;                       // déjà montrée aujourd'hui, ou inutile aujourd'hui
      const last = Number(sessionStorage.getItem('gt-presence-at') || 0);
      if (Date.now() - last < MIN_GAP) return;
      sessionStorage.setItem('gt-presence-at', String(Date.now()));
      fetch('/api/tournoi/presence', { method: 'POST' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (stop || !d) return;
          if (d.role === 'off') { localStorage.setItem(doneKey, 'off'); return; }
          if (d.role === 'other' && d.show && d.championName) {
            localStorage.setItem(doneKey, 'shown');
            setBanner({ name: d.championName, edition: d.edition });
          }
        })
        .catch(() => {});
    } catch { /* stockage indisponible : on ne montre rien */ }
    return () => { stop = true; };
  }, [pathname, userKey]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 7000);
    return () => clearTimeout(t);
  }, [banner]);

  return (
    <AnimatePresence>
      {banner && (
        <motion.div key="gt-presence" role="status" aria-live="polite"
          className="fixed inset-x-3 top-3 z-[90] mx-auto max-w-md md:left-60"
          initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
          <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl px-4 py-3"
            style={{ background: 'linear-gradient(135deg, #0a0806, #2a1f08)', border: '1.5px solid #f2c14e', boxShadow: '0 10px 30px rgba(0,0,0,0.5), 0 0 24px rgba(242,193,78,0.3)' }}>
            <span className="text-2xl">👑</span>
            <Link href={`/etudiant/tournoi/temple/${banner.edition}`} onClick={() => setBanner(null)} className="min-w-0 flex-1">
              <span className="block font-display text-[11px] font-black uppercase tracking-wide text-[#f2c14e]">Le Grand Champion est dans l&apos;Arène !</span>
              <span className="block truncate text-xs text-white/80">{banner.name} est connecté en ce moment.</span>
            </Link>
            <button onClick={() => setBanner(null)} aria-label="Fermer" className="px-1 text-lg leading-none text-white/60">×</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
