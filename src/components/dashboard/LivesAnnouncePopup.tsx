'use client';

// Fenêtre d'annonce montrée UNE fois à chaque joueur : « Nouveau : le + à côté de tes vies ».
// Fermée, elle ne revient plus (POST /api/invite/annonce-vue).
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LivesWaysContent } from '@/components/dashboard/LivesWays';
import { hasBetterPlan } from '@/components/premium/PremiumOfferSheet';
import Icon from '@/components/ui/Icon';

export default function LivesAnnouncePopup({ premiumTier, code, joined, rewarded }: {
  premiumTier: number | null; code: string | null; joined: number; rewarded: number;
}) {
  const [open, setOpen] = useState(true);
  const close = () => {
    setOpen(false);
    fetch('/api/invite/annonce-vue', { method: 'POST' }).catch(() => {});
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="lives-announce" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4"
          role="dialog" aria-modal="true" aria-labelledby="lives-announce-title"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            initial={{ scale: 0.85, y: 24, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className="relative max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-[2rem] border-2 border-heart/40 bg-slab p-5 text-left text-ink shadow-[0_0_80px_rgba(255,84,112,0.25)]">
            <p className="mb-2 text-center text-xs font-extrabold uppercase tracking-[0.28em] text-mala">Nouveau</p>
            <LivesWaysContent premiumTier={premiumTier} canUpgrade={hasBetterPlan(premiumTier)} invite={{ code, joined, rewarded }}
              onNavigate={close} titleId="lives-announce-title" heading="Gagne des vies !" />

            {/* Où retrouver ce panneau ensuite */}
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-mala/30 bg-mala/10 p-3">
              <span className="relative inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-slab px-3 py-1.5 font-display text-sm font-bold text-heart">
                <Icon name="heart" size={18} />
                <span className="absolute -right-1.5 -top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-mala text-stone motion-safe:animate-bounce">
                  <svg viewBox="0 0 12 12" width="10" height="10"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
                </span>
              </span>
              <p className="text-xs leading-snug text-ink">Retrouve ces deux moyens à tout moment : touche le <b className="text-mala">+</b> à côté de tes cœurs, en haut de l&apos;écran.</p>
            </div>

            <button onClick={close}
              className="mt-4 block w-full rounded-2xl bg-mala py-3 font-display text-sm font-bold uppercase tracking-wide text-stone shadow-[0_5px_0_#0f7a4f] transition-[transform,box-shadow] duration-75 active:translate-y-1 active:shadow-[0_1px_0_#0f7a4f]">
              J&apos;ai compris
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
