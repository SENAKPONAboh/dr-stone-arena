import { getCurrentUserCore } from '@/lib/auth';
import { redirect } from 'next/navigation';
import AdminHeader from '@/components/admin/ui/AdminHeader';
import prisma from '@/lib/prisma';
import GrandTournoiAdmin from '@/components/admin/GrandTournoiAdmin';
import { seasonLabel } from '@/lib/seasons';
import { getBracketView, getGTParticipants, advanceIfDue, lastClosedSeason } from '@/lib/grand-tournoi';
import GrandTournoiRewardsAdmin from '@/components/admin/GrandTournoiRewardsAdmin';
import { getReigningChampion, getRewardPlan, getCelebrationState } from '@/lib/champion';

// 👑 Grand Tournoi de fin de saison (remplace l'ancien tournoi mensuel « top 10 »).
export default async function AdminTournoiPage() {
  const user = await getCurrentUserCore();
  if (!user || user.role !== 'ADMIN') redirect('/login');

  // Tolérant si les tables n'existent pas encore
  let ready = true;
  try { await prisma.grandTournoiMatch.count(); } catch { ready = false; }
  if (ready) await advanceIfDue();
  const view = ready ? await getBracketView() : null;
  const season = await lastClosedSeason();
  const participants = season
    ? await getGTParticipants(season).then(p => ({ direct: p.direct.length, thirds: p.thirds.length })).catch(() => ({ direct: 0, thirds: 0 }))
    : { direct: 0, thirds: 0 };
  const tomorrow = new Date(Date.now() + 3600000 + 86400000).toISOString().slice(0, 10);
  // Une nouvelle saison a été clôturée depuis le dernier Grand Tournoi terminé → on peut tirer le suivant
  const canDrawNew = !!season && (!view || (view.config.status === 'TERMINE' && view.edition < season));
  // Récompenses + annonce de la dernière édition couronnée
  const reigning = ready ? await getReigningChampion() : null;
  const [rewardPlan, celebration] = reigning
    ? await Promise.all([getRewardPlan(reigning.edition), getCelebrationState(reigning.edition)])
    : [null, null];
  const f = reigning?.final;
  const finalScore = f ? `${f.championScore}/10 en ${f.championTime} s contre ${f.finalistScore ?? '—'}/10 en ${f.finalistTime ?? '—'} s${f.decidedBy === 'TEMPS' ? ' (départagé au temps)' : ''}` : '';

  return (
    <div className="min-h-screen pb-12">
      <AdminHeader title="Grand Tournoi" subtitle="Fin de chaque saison · élimination directe" icon="trophy" tone="gold" />
      <main className="mx-auto mt-6 max-w-3xl space-y-6 px-4">
        {reigning && rewardPlan && celebration && (
          <GrandTournoiRewardsAdmin plan={rewardPlan} state={celebration} editionLabel={seasonLabel(reigning.edition)} finalScore={finalScore} />
        )}
        <GrandTournoiAdmin
          view={view} ready={ready} defaultDay={tomorrow} participants={participants}
          drawSeasonLabel={season ? seasonLabel(season) : null}
          viewSeasonLabel={view ? seasonLabel(view.edition) : null}
          canDrawNew={canDrawNew}
        />
      </main>
    </div>
  );
}
