'use client';

// Fenêtre « Abonne-toi à notre page Facebook », montrée UNE fois à chaque joueur.
// « S'abonner » ouvre la page dans un nouvel onglet ; « Plus tard » ou « S'abonner » : elle ne revient plus.
// Le bouton permanent reste en bas de l'accueil, à côté de celui de la communauté WhatsApp.
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FACEBOOK_PAGE_URL } from '@/lib/community';
import FacebookIcon from '@/components/ui/FacebookIcon';

const FB = '#1877f2';

export default function FacebookFollowPopup() {
  const [open, setOpen] = useState(true);
  const close = () => {
    setOpen(false);
    fetch('/api/facebook/annonce-vue', { method: 'POST' }).catch(() => {});
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="facebook-follow" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4"
          role="dialog" aria-modal="true" aria-labelledby="facebook-follow-title"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            initial={{ scale: 0.85, y: 24, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className="relative w-full max-w-sm overflow-hidden rounded-[2rem] border-2 bg-slab p-6 text-center text-ink"
            style={{ borderColor: `${FB}88`, boxShadow: `0 0 80px ${FB}40` }}>
            <span aria-hidden className="pointer-events-none absolute left-1/2 top-10 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl" style={{ background: `${FB}40` }} />
            <motion.div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full text-white"
              style={{ background: FB, boxShadow: `0 6px 0 #0d4fa8, 0 0 30px ${FB}88` }}
              initial={{ rotate: -12, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 220, damping: 12 }}>
              <FacebookIcon size={44} />
            </motion.div>

            <p className="relative mt-5 text-xs font-extrabold uppercase tracking-[0.28em]" style={{ color: FB }}>Nouveau</p>
            <h2 id="facebook-follow-title" className="relative mt-1 font-display text-xl font-black leading-tight">Abonne-toi à notre page Facebook</h2>
            <p className="relative mt-3 text-sm leading-relaxed text-mute">
              Annonces des tournois, résultats, champions, nouveautés de l&apos;Arène : suis <b className="text-ink">Dr Stone Arena</b> sur Facebook
              et aide-nous à faire connaître l&apos;Arène à d&apos;autres étudiants en médecine.
            </p>

            <a href={FACEBOOK_PAGE_URL} target="_blank" rel="noopener noreferrer" onClick={close}
              className="relative mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 font-display text-sm font-bold uppercase tracking-wide text-white transition-[transform,box-shadow] duration-75 active:translate-y-1"
              style={{ background: FB, boxShadow: '0 5px 0 #0d4fa8' }}>
              <FacebookIcon size={18} /> S&apos;abonner à la page
            </a>
            <button onClick={close} className="relative mt-3 block w-full rounded-2xl py-2.5 text-xs font-bold text-mute">
              Plus tard (le bouton reste en bas de l&apos;accueil)
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
