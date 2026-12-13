'use client';

// 👑 Grande annonce officielle du Grand Champion : montrée UNE fois à chaque joueur (clé « vu » enregistrée côté serveur),
// pendant les 14 jours qui suivent la publication. Noir profond, or métallique, filets chromés.
// Animations : transform / opacity uniquement, 18 grains d'or maximum, aucune boucle si « animations réduites ».
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import GoldAvatar from '@/components/ui/GoldAvatar';

export type CelebrationData = {
  edition: string; editionLabel: string;
  champion: { name: string; imageUrl: string | null; frameKey: string | null; score: number; time: number; good: number; max: number };
  finalist: { name: string; imageUrl: string | null; score: number | null; time: number | null; good: number; max: number } | null;
  decidedBy: string | null;
  me: 'CHAMPION' | 'FINALIST' | null;
};

const GOLD = '#f2c14e';
const CHROME = '#d7dadf';

function CrownMark({ size = 46 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.69} viewBox="0 0 32 22" aria-hidden style={{ filter: `drop-shadow(0 0 12px ${GOLD})` }}>
      <defs>
        <linearGradient id="cc-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff6d6" /><stop offset="45%" stopColor={GOLD} /><stop offset="100%" stopColor="#9a6a12" />
        </linearGradient>
      </defs>
      <path d="M2 20 L4 6 L11 12 L16 2 L21 12 L28 6 L30 20 Z" fill="url(#cc-gold)" stroke="#0a0806" strokeWidth="1" strokeLinejoin="round" />
      <rect x="2" y="17.5" width="28" height="3.5" rx="1" fill="#0a0806" stroke={CHROME} strokeWidth="0.8" />
      <circle cx="16" cy="2.6" r="1.8" fill="#fff6d6" /><circle cx="4" cy="6" r="1.4" fill="#fff6d6" /><circle cx="28" cy="6" r="1.4" fill="#fff6d6" />
    </svg>
  );
}

export default function ChampionCelebrationPopup({ data }: { data: CelebrationData }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(true);
  const c = data.champion;
  const f = data.finalist;
  const gap = f?.time != null ? f.time - c.time : null;
  const byTime = data.decidedBy === 'TEMPS' && gap != null && gap > 0;

  const dust = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    left: `${(i * 37) % 100}%`, size: 2 + (i % 3), delay: (i % 6) * 0.6, dur: 5 + (i % 5),
  })), []);

  const markSeen = () => fetch('/api/tournoi/celebration-vue', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edition: data.edition }) }).catch(() => {});
  const close = () => { setOpen(false); markSeen(); };
  const discover = async () => { setOpen(false); await markSeen(); router.push(`/etudiant/tournoi/temple/${data.edition}`); };

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="gt-champion" role="dialog" aria-modal="true" aria-label={`${c.name} est le Grand Champion`}
          className="fixed inset-0 z-[96] flex items-center justify-center overflow-y-auto bg-black/90 p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>

          {/* Balayage doré d'ouverture */}
          {!reduce && (
            <motion.div aria-hidden className="pointer-events-none fixed inset-y-0 w-1/2 -skew-x-12"
              style={{ background: `linear-gradient(90deg, transparent, ${GOLD}55, #fff6d688, ${GOLD}55, transparent)` }}
              initial={{ x: '-120vw' }} animate={{ x: '140vw' }} transition={{ duration: 1.1, ease: 'easeInOut', delay: 0.1 }} />
          )}

          <motion.div
            initial={{ scale: 0.9, y: 24, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 22, delay: reduce ? 0 : 0.35 }}
            className="relative my-auto w-full max-w-md overflow-hidden rounded-[2rem] text-center text-white"
            style={{ background: 'radial-gradient(120% 60% at 50% 0%, #2a1f08 0%, #0f0b05 45%, #050403 100%)', border: `1.5px solid ${GOLD}`, boxShadow: `inset 0 0 0 1px ${CHROME}33, 0 0 80px ${GOLD}40` }}>

            {/* Halo + poussière d'or (décor) */}
            <span aria-hidden className="pointer-events-none absolute left-1/2 top-28 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl" style={{ background: `${GOLD}30` }} />
            {!reduce && dust.map((d, i) => (
              <motion.span key={i} aria-hidden className="pointer-events-none absolute bottom-0 rounded-full"
                style={{ left: d.left, width: d.size, height: d.size, background: i % 4 === 0 ? CHROME : GOLD, boxShadow: `0 0 6px ${GOLD}` }}
                initial={{ y: 0, opacity: 0 }} animate={{ y: -520, opacity: [0, 0.9, 0] }}
                transition={{ duration: d.dur, delay: d.delay, repeat: Infinity, ease: 'easeOut' }} />
            ))}

            <div className="relative px-6 pb-7 pt-7">
              <p className="font-display text-[10px] font-extrabold uppercase tracking-[0.35em]" style={{ color: CHROME }}>Grand Tournoi · {data.editionLabel}</p>

              <motion.div className="mx-auto mt-3 flex w-fit flex-col items-center"
                initial={reduce ? false : { y: -20, opacity: 0, rotate: -8 }} animate={{ y: 0, opacity: 1, rotate: 0 }}
                transition={{ delay: 0.7, type: 'spring', stiffness: 200, damping: 12 }}>
                <CrownMark />
              </motion.div>
              <motion.div className="mx-auto mt-2 w-fit" initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.85, type: 'spring', stiffness: 180, damping: 14 }}>
                <GoldAvatar imageUrl={c.imageUrl} initials={c.name.slice(0, 2).toUpperCase()} frameKey={c.frameKey} premium size={112} />
              </motion.div>

              <motion.h2 initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05 }}
                className="mt-5 font-display text-[1.35rem] font-black uppercase leading-tight tracking-wide"
                style={{ background: 'linear-gradient(180deg, #fff6d6 0%, #f2c14e 55%, #b8860b 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
                {c.name} est le Grand Champion de Dr Stone Arena !
              </motion.h2>
              {data.me === 'CHAMPION' && <p className="mt-1 font-display text-sm font-extrabold" style={{ color: GOLD }}>C&apos;est toi. Toute l&apos;Arène le sait maintenant.</p>}
              <motion.p initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-2 text-sm leading-relaxed text-white/80">
                Une finale exceptionnelle. {byTime ? 'Une victoire décidée au chronomètre. ' : ''}Une nouvelle page de l&apos;histoire de l&apos;arène.
              </motion.p>

              {/* Tableau de la finale */}
              <motion.div initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.35 }}
                className="mt-5 overflow-hidden rounded-2xl text-left text-sm" style={{ border: `1px solid ${CHROME}40`, background: 'rgba(255,255,255,0.04)' }}>
                <p className="px-4 pt-3 font-display text-[10px] font-extrabold uppercase tracking-[0.25em]" style={{ color: GOLD }}>La finale</p>
                <div className="flex items-center justify-between px-4 py-2">
                  <span className="font-bold">👑 {c.name}</span>
                  <span className="font-display font-extrabold tabular-nums" style={{ color: GOLD }}>{c.score}/10 · {c.time} s</span>
                </div>
                {f && (
                  <div className="flex items-center justify-between px-4 pb-2">
                    <span className="font-bold text-white/85">🥈 {f.name}</span>
                    <span className="font-display font-extrabold tabular-nums" style={{ color: CHROME }}>{f.score ?? '—'}/10 · {f.time ?? '—'} s</span>
                  </div>
                )}
                {byTime && <p className="border-t px-4 py-2 text-xs text-white/75" style={{ borderColor: `${CHROME}25` }}>Victoire de {c.name} avec <b style={{ color: GOLD }}>{gap} seconde{gap! > 1 ? 's' : ''} d&apos;avance</b>.</p>}
                <div className="grid grid-cols-2 border-t text-center text-xs" style={{ borderColor: `${CHROME}25` }}>
                  <div className="px-2 py-2.5"><p className="font-display text-base font-extrabold tabular-nums" style={{ color: GOLD }}>{c.good}/{c.max}</p><p className="text-white/60">{c.name} · tournoi</p></div>
                  {f && <div className="border-l px-2 py-2.5" style={{ borderColor: `${CHROME}25` }}><p className="font-display text-base font-extrabold tabular-nums" style={{ color: CHROME }}>{f.good}/{f.max}</p><p className="text-white/60">{f.name} · tournoi</p></div>}
                </div>
              </motion.div>

              {f && (
                <p className="mt-4 text-xs leading-relaxed text-white/75">
                  {data.me === 'FINALIST' ? <b style={{ color: CHROME }}>C&apos;est toi. </b> : null}
                  Félicitations à <b style={{ color: CHROME }}>{f.name}</b>, finaliste exceptionnel{f.good === f.max && f.max > 0 ? `, auteur d'un parcours parfait de ${f.good} bonnes réponses sur ${f.max}` : ''}.
                </p>
              )}

              <button onClick={discover} className="mt-6 block w-full rounded-2xl py-3.5 font-display text-sm font-extrabold uppercase tracking-wide text-[#1a1308] transition-transform active:translate-y-1"
                style={{ background: 'linear-gradient(180deg, #fff1c2, #f2c14e 60%, #c99a2e)', boxShadow: '0 5px 0 #9a6a12' }}>
                Découvrir le parcours du champion
              </button>
              <button onClick={close} className="mt-3 block w-full rounded-2xl py-3 font-display text-xs font-bold uppercase tracking-wide transition-transform active:translate-y-0.5"
                style={{ color: CHROME, border: `1px solid ${CHROME}55`, background: 'rgba(255,255,255,0.03)' }}>
                Continuer
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
