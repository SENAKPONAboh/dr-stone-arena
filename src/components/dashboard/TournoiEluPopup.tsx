'use client';

// Fenêtre montrée UNE fois aux 14 qualifiés du Grand Tournoi de la saison 1 (2 premiers de chaque promotion).
// Elle ne peut pas être fermée avant 10 secondes (pas de croix, clic à côté sans effet) pour qu'ils la lisent.
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Icon from '@/components/ui/Icon';

const GOLD = '#f4c95d';
const BLOOD = '#e0193a';
const WAIT = 10;

export default function TournoiEluPopup({ name, place, promo, imageUrl }: { name: string; place: number; promo: string; imageUrl: string | null }) {
  const [open, setOpen] = useState(true);
  const [left, setLeft] = useState(WAIT);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const close = () => {
    if (left > 0) return;
    setOpen(false);
    fetch('/api/tournoi/annonce-elus-vue', { method: 'POST' }).catch(() => {});
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="tournoi-elu" className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-black/85 p-4"
          role="dialog" aria-modal="true" aria-label="Sélectionné pour le Grand Tournoi"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            initial={{ scale: 0.85, y: 24, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            className="relative my-auto w-full max-w-sm overflow-hidden rounded-[2rem] border-2 text-center text-white"
            style={{ borderColor: GOLD, background: 'radial-gradient(120% 70% at 50% 0%, #3a0a12 0%, #140406 50%, #030203 100%)', boxShadow: `0 0 90px ${BLOOD}55` }}>
            <span aria-hidden className="pointer-events-none absolute left-1/2 top-24 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl motion-safe:animate-pulse" style={{ background: `${BLOOD}66` }} />
            <div className="relative px-6 pb-7 pt-6">
              {/* Couronne + photo dans un anneau doré */}
              <motion.div initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 220, damping: 14 }}
                className="mx-auto flex w-fit flex-col items-center">
                <span style={{ color: GOLD, filter: `drop-shadow(0 0 10px ${GOLD})` }}><Icon name="crown" size={40} /></span>
                <div className="-mt-1 grid h-24 w-24 place-items-center overflow-hidden rounded-full border-[3px]"
                  style={{ borderColor: GOLD, boxShadow: `0 0 0 4px ${BLOOD}55, 0 0 40px ${GOLD}88`, background: '#1a0b0d' }}>
                  {imageUrl
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                    : <span className="font-display text-4xl font-black" style={{ color: GOLD }}>{name.charAt(0).toUpperCase()}</span>}
                </div>
              </motion.div>

              <h2 className="mt-4 font-display text-2xl font-black uppercase leading-tight tracking-wide" style={{ color: GOLD, textShadow: `0 0 18px ${GOLD}88` }}>
                Tu es sélectionné(e)
              </h2>
              <p className="mt-1 text-xs font-extrabold uppercase tracking-[0.25em]" style={{ color: '#ff4d6a' }}>Grand Tournoi de la Saison 1</p>

              <p className="mt-4 text-sm leading-relaxed text-white/90">
                Félicitations <b>{name}</b> ! Tu as terminé <b style={{ color: GOLD }}>n°{place} de ta promotion ({promo})</b> à la saison 1.
                Tu fais partie des <b style={{ color: GOLD }}>14 élus</b> qui vont s&apos;affronter dans le Grand Tournoi, <b>dès la semaine prochaine</b>.
              </p>

              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-left text-sm">
                <p className="mb-2 font-display text-xs font-extrabold uppercase tracking-wider" style={{ color: GOLD }}>Ce qu&apos;on attend de toi</p>
                <ul className="space-y-2 text-white/90">
                  <li className="flex gap-2"><span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: BLOOD }} />
                    <span><b>Sois régulier(e)</b> : connecte-toi chaque jour, car les affrontements vont s&apos;enchaîner.</span></li>
                  <li className="flex gap-2"><span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: BLOOD }} />
                    <span><b>Suis le groupe WhatsApp de très près</b> : c&apos;est là qu&apos;on annoncera contre qui tu vas jouer, et quand.</span></li>
                </ul>
              </div>

              <p className="mt-4 font-display text-sm font-bold italic text-white/80">Montre à tout le monde pourquoi tu as été choisi(e).</p>

              <button onClick={close} disabled={left > 0} aria-live="polite"
                className="mt-5 block w-full rounded-2xl py-3 font-display text-sm font-bold uppercase tracking-wide transition-transform active:translate-y-1 disabled:cursor-not-allowed disabled:active:translate-y-0"
                style={left > 0
                  ? { background: '#2a2224', color: 'rgba(255,255,255,.55)', boxShadow: '0 5px 0 #161112' }
                  : { background: GOLD, color: '#1a0b0d', boxShadow: '0 5px 0 #a8801f' }}>
                {left > 0 ? `Lis bien… ${left}` : "J'ai compris, je suis prêt(e)"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
