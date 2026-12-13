import Link from 'next/link';
import prisma from '@/lib/prisma';
import Countdown from './Countdown';
import { currentEdition, getGTConfig, matchPhase, roundOf } from '@/lib/grand-tournoi';
import { getCelebrationBanner } from '@/lib/champion';
import GoldAvatar from '@/components/ui/GoldAvatar';

/** Grand Tournoi : le prochain match du joueur (s'il est encore en lice), sinon null. */
async function getMyGrandMatch(userId: string) {
  try {
    const edition = await currentEdition();
    const config = edition ? await getGTConfig(edition) : null;
    if (!edition || !config || config.status !== 'PUBLIE') return null;
    return await prisma.grandTournoiSeat.findFirst({
      where: { userId, match: { edition, status: 'A_VENIR' } },
      include: { match: true },
      orderBy: { match: { opensAt: 'asc' } },
    });
  } catch {
    return null;
  }
}

// Carte de l'accueil : met en avant le prochain match du Grand Tournoi, sinon présente simplement le Grand Tournoi.
export default async function TournoiHomeCard({ userId }: { userId: string }) {
  const grand = await getMyGrandMatch(userId);
  if (grand) {
    const m = grand.match;
    const phase = matchPhase(m);
    const done = !!grand.finishedAt || (grand.caseIds.length > 0 && grand.currentIndex >= grand.caseIds.length);
    return (
      <Link href="/etudiant/tournoi" className="relative block overflow-hidden rounded-3xl border-2 border-gold/70 bg-gold/10 p-5 shadow-[0_0_28px_rgb(var(--gold-rgb)/0.25)] transition-transform active:scale-[0.98]">
        <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-white/10 animate-shimmer" />
        <div className="relative flex items-center gap-4">
          <span className="text-4xl">👑</span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-extrabold text-gold">Grand Tournoi · {roundOf(m.round).label}</p>
            <p className="mt-0.5 text-xs text-ink">
              {phase === 'A_VENIR' && <>Ton match ouvre dans <Countdown to={m.opensAt.toISOString()} className="font-bold" /></>}
              {phase === 'EN_COURS' && !done && <>À jouer avant 23 h ! Il reste <Countdown to={m.closesAt.toISOString()} className="font-bold" /></>}
              {phase === 'EN_COURS' && done && 'Tu as joué. Résultat après 23 h.'}
              {phase === 'FERME' && 'Résultat dans quelques minutes.'}
            </p>
          </div>
          <span className="font-display text-lg font-extrabold text-gold">→</span>
        </div>
      </Link>
    );
  }

  // 👑 Célébration du Grand Champion : 14 jours après l'annonce officielle, puis la carte redevient normale toute seule
  const champ = await getCelebrationBanner();
  if (champ) {
    return (
      <Link href={`/etudiant/tournoi/temple/${champ.edition}`} aria-label={`Félicitations à ${champ.name}, Grand Champion. Voir son parcours`}
        className="relative block overflow-hidden rounded-3xl p-5 transition-transform active:scale-[0.98]"
        style={{ background: 'radial-gradient(120% 90% at 0% 0%, #2a1f08 0%, #0f0b05 55%, #050403 100%)', border: '1.5px solid #f2c14e', boxShadow: 'inset 0 0 0 1px rgba(215,218,223,0.2), 0 0 28px rgba(242,193,78,0.22)' }}>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-[#fff6d6]/10 animate-shimmer" />
        <div className="relative flex items-center gap-4">
          <div className="shrink-0 pt-2"><GoldAvatar imageUrl={champ.imageUrl} initials={champ.name.slice(0, 2).toUpperCase()} frameKey={champ.frameKey} premium size={54} /></div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#d7dadf]">Grand Tournoi · {champ.editionLabel}</p>
            <p className="mt-1 font-display text-[15px] font-black uppercase leading-snug"
              style={{ background: 'linear-gradient(180deg, #fff6d6 0%, #f2c14e 55%, #b8860b 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
              Félicitations à {champ.name}, Grand Champion !
            </p>
            <p className="mt-1 text-xs text-white/75">Découvrez son parcours et son sacre au Grand Tournoi de {champ.editionLabel}.</p>
          </div>
          <span className="font-display text-lg font-extrabold text-[#f2c14e]">→</span>
        </div>
      </Link>
    );
  }

  return (
    <Link href="/etudiant/tournoi" className="block rounded-3xl border border-line bg-slab p-5 transition-transform active:scale-[0.98]">
      <div className="flex items-center gap-4">
        <span className="text-3xl">👑</span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-extrabold text-ink">Grand Tournoi</p>
          <p className="mt-0.5 text-xs text-mute">À chaque fin de saison, les 2 premiers de chaque promotion (et 2 repêchés parmi les 3es) s'affrontent en élimination directe. Vois le tableau.</p>
        </div>
        <span className="font-display text-lg font-extrabold text-mala">→</span>
      </div>
    </Link>
  );
}
