'use client';

// « Comment avoir des vies ? » : le petit + à côté des cœurs du HUD ouvre un panneau qui explique
// les deux moyens d'avoir des vies : 1) le Premium (vies qui reviennent plus vite), 2) inviter des amis
// avec son lien (+3 vies par ami inscrit qui joue son 1er cas). Aucune logique de vies ici : affichage seul.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import HudPill from '@/components/ui/HudPill';
import Icon from '@/components/ui/Icon';
import InviteForLives from '@/components/dashboard/InviteForLives';
import { hasBetterPlan } from '@/components/premium/PremiumOfferSheet';

type InviteInfo = { code: string | null; joined: number; rewarded: number };

/** Pastille des vies du HUD + petit « + » qui ouvre le panneau. */
export function LivesPillWithPlus({ lives, premiumTier }: { lives: number; premiumTier: number | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Comment avoir des vies ?" title="Comment avoir des vies ?"
        className="relative rounded-full transition-transform active:scale-95">
        <HudPill kind="lives" value={lives} className="pr-4" />
        <span aria-hidden
          className="absolute -right-1.5 -top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-mala text-stone shadow-[0_2px_0_#0f7a4f] motion-safe:animate-pulse">
          <svg viewBox="0 0 12 12" width="10" height="10"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
        </span>
      </button>
      <LivesWaysSheet open={open} onClose={() => setOpen(false)} premiumTier={premiumTier} />
    </>
  );
}

/** Panneau qui monte du bas : les deux moyens d'avoir des vies. */
export function LivesWaysSheet({ open, onClose, premiumTier }: { open: boolean; onClose: () => void; premiumTier: number | null }) {
  const reduce = useReducedMotion();
  const [invite, setInvite] = useState<InviteInfo | null>(null);

  // Le lien d'invitation n'est chargé qu'à la première ouverture (pas de requête à chaque page).
  useEffect(() => {
    if (!open || invite) return;
    fetch('/api/invite/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setInvite(d ? { code: d.code ?? null, joined: d.joined ?? 0, rewarded: d.rewarded ?? 0 } : { code: null, joined: 0, rewarded: 0 }))
      .catch(() => setInvite({ code: null, joined: 0, rewarded: 0 }));
  }, [open, invite]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const canUpgrade = hasBetterPlan(premiumTier);

  // Rendu dans <body> : la barre du haut a un flou (backdrop-filter) qui enfermait le panneau
  // « fixed » dans la barre elle-même au lieu de couvrir tout l'écran.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="lives-ways" className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 sm:items-center"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-labelledby="lives-ways-title"
            className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-heart/30 bg-slab p-5 pb-8 text-left sm:rounded-3xl"
            initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }} onClick={(e) => e.stopPropagation()}>
            <button onClick={onClose} aria-label="Fermer" className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-slab-2 text-mute">
              <Icon name="close" size={18} />
            </button>

            <LivesWaysContent premiumTier={premiumTier} canUpgrade={canUpgrade} invite={invite} onNavigate={onClose} titleId="lives-ways-title" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Contenu commun au panneau et à la fenêtre d'annonce. */
export function LivesWaysContent({ premiumTier, canUpgrade, invite, onNavigate, titleId, heading = 'Comment avoir des vies ?' }: {
  premiumTier: number | null; canUpgrade: boolean; invite: InviteInfo | null; onNavigate?: () => void; titleId?: string; heading?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <>
      <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center">
        <motion.div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-heart/15 text-heart"
          animate={reduce ? undefined : { scale: [1, 1.15, 1, 1.1, 1] }} transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 0.6 }}>
          <Icon name="heart" size={34} />
          <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-mala text-stone">
            <svg viewBox="0 0 12 12" width="12" height="12"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </span>
        </motion.div>
      </div>
      <h2 id={titleId} className="text-center font-display text-xl font-extrabold text-ink">{heading}</h2>
      <p className="mt-1 text-center text-sm text-mute">Deux moyens de ne plus attendre pour continuer ta garde.</p>

      {/* 1. Premium */}
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.1 }}
        className="mt-5 rounded-2xl border border-gold/40 bg-gold/10 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold/20 font-display text-sm font-extrabold text-gold">1</span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-display text-sm font-bold text-ink"><span className="text-gold"><Icon name="crown" size={16} /></span> Passer Premium</p>
            <p className="text-xs leading-snug text-mute">Tes vies reviennent beaucoup plus vite. Tu n&apos;attends plus demain pour finir tes cas.</p>
          </div>
        </div>
        {canUpgrade ? (
          <Link href="/etudiant/premium" onClick={onNavigate}
            className="mt-3 block rounded-xl bg-gold px-3 py-2.5 text-center font-display text-xs font-bold uppercase tracking-wide text-stone shadow-[0_4px_0_#9a6a12] transition-[transform,box-shadow] duration-75 active:translate-y-1 active:shadow-[0_1px_0_#9a6a12]">
            {premiumTier ? 'Passer au plan supérieur' : 'Voir l’offre Premium'}
          </Link>
        ) : (
          <p className="mt-2 text-xs font-bold text-gold">Tu as déjà le meilleur plan Premium.</p>
        )}
      </motion.div>

      {/* 2. Inviter des amis */}
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.18 }}
        className="mt-3 rounded-2xl border border-line bg-slab-2 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mala/20 font-display text-sm font-extrabold text-mala">2</span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-ink">Inviter des amis</p>
            <p className="text-xs leading-snug text-mute">Envoie ton lien. Chaque ami qui s&apos;inscrit et joue son 1er cas te donne <b className="text-ink">+3 vies</b>.</p>
          </div>
        </div>
        {invite === null ? (
          <div className="mt-3 h-24 animate-pulse rounded-2xl bg-slab" aria-label="Chargement du lien" />
        ) : invite.code ? (
          <InviteForLives code={invite.code} joined={invite.joined} rewarded={invite.rewarded} compact />
        ) : (
          <p className="mt-3 text-xs text-mute">Ton lien d&apos;invitation n&apos;est pas disponible pour le moment. Réessaie plus tard.</p>
        )}
      </motion.div>

      <p className="mt-4 text-center text-[11px] text-mute">Sinon, tes vies reviennent toutes seules avec le temps.</p>
    </>
  );
}
