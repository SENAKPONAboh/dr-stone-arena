import { redirect } from 'next/navigation';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getNiveauLabel } from '@/lib/niveau';
import GrandTournoiSection from '@/components/tournoi/GrandTournoiSection';

// Onglet Tournoi : le Grand Tournoi de fin de saison (2 premiers de chaque promotion + repêchage des 3es).
export default async function TournoiPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/api/auth/logout');
  if (user.role !== 'ETUDIANT') redirect('/login');

  // Où en est l'étudiant dans la course à la qualification (XP de la saison en cours, dans sa promotion) ?
  const myRank = user.anneeEtude
    ? (await prisma.user.count({ where: { role: 'ETUDIANT', statut: 'VALIDE', anneeEtude: user.anneeEtude, xp: { gt: user.xp } } })) + 1
    : null;
  const second = user.anneeEtude
    ? await prisma.user.findMany({ where: { role: 'ETUDIANT', statut: 'VALIDE', anneeEtude: user.anneeEtude }, orderBy: { xp: 'desc' }, skip: 1, take: 1, select: { xp: true } })
    : [];
  const gap = myRank && myRank > 2 && second[0] ? Math.max(1, second[0].xp - user.xp + 1) : 0;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-line bg-slab p-6 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-4xl">👑</div>
        <h1 className="font-display text-xl font-black text-ink">Grand Tournoi</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-mute">
          À la fin de chaque saison, les <b className="text-ink">2 premiers de chaque promotion</b> sont qualifiés et les <b className="text-ink">3es</b> jouent un repêchage
          pour 2 dernières places. Puis élimination directe, un tour par jour : 8es, quarts, demies, finale. 10 cas inédits par match, une seule tentative.
          Le vainqueur devient <b className="text-gold">Champion du Grand Tournoi</b>.
        </p>
      </section>

      <Link href="/etudiant/tournoi/temple" className="flex items-center gap-3 rounded-3xl p-4 transition-transform active:scale-[0.98]"
        style={{ background: 'linear-gradient(135deg, #0a0806, #1b1408)', border: '1px solid rgba(242,193,78,0.6)' }}>
        <span className="text-3xl">🏛️</span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-sm font-extrabold text-[#f2c14e]">Temple des champions</span>
          <span className="block text-xs text-white/65">Les vainqueurs de chaque Grand Tournoi et leur parcours</span>
        </span>
        <span className="font-display font-extrabold text-[#f2c14e]">→</span>
      </Link>

      <GrandTournoiSection userId={user.id} />

      {user.anneeEtude && myRank && (
        <section className="rounded-3xl border border-line bg-slab p-5 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-mute">Ta qualification · {getNiveauLabel(user.anneeEtude)} · saison en cours</p>
          <p className="mt-2 font-display text-3xl font-black text-ink">n°{myRank}</p>
          <p className="mt-1 text-sm text-mute">
            {myRank <= 2
              ? <>Tu es dans le top 2 : <b className="text-mala">tu serais qualifié(e)</b> pour le prochain Grand Tournoi si la saison se terminait maintenant. Garde ta place !</>
              : myRank === 3
                ? <>Tu es 3e : <b className="text-flame">tu irais au repêchage</b>. Il te manque environ <b className="text-ink">{gap.toLocaleString('fr-FR')} XP</b> pour entrer dans le top 2.</>
                : <>Il te manque environ <b className="text-ink">{gap.toLocaleString('fr-FR')} XP</b> pour entrer dans le top 2 de ta promotion.</>}
          </p>
          <Link href="/etudiant/leaderboard?scope=niveau" className="mt-3 inline-block text-xs font-bold text-mala">Voir le classement de ma promotion →</Link>
        </section>
      )}
    </div>
  );
}
