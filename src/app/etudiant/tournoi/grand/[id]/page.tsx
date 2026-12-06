import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUserCore } from '@/lib/auth';
import { getTournoiCasePayload } from '@/lib/tournoi-case';
import { getGTConfig, matchPhase, roundOf, settleSeat } from '@/lib/grand-tournoi';
import TournoiPlayClient from '@/components/tournoi/TournoiPlayClient';

// Grand Tournoi : écran de jeu d'un match (même moteur que le tournoi mensuel : chrono serveur, une seule tentative).
export default async function GrandTournoiMatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUserCore();
  if (!user) redirect('/api/auth/logout');

  const config = await getGTConfig();
  if (!config || config.status !== 'PUBLIE') redirect('/etudiant/tournoi');
  const seat = await prisma.grandTournoiSeat.findFirst({ where: { matchId: id, userId: user.id }, include: { match: true } }).catch(() => null);
  if (!seat || matchPhase(seat.match) !== 'EN_COURS' || seat.caseIds.length === 0) redirect('/etudiant/tournoi');

  // Cas dont le temps est déjà écoulé (application fermée en plein cas) : réglés avant d'afficher
  await prisma.$transaction(tx => settleSeat(tx, seat.id));
  const fresh = await prisma.grandTournoiSeat.findUnique({ where: { id: seat.id } });
  const total = seat.caseIds.length;
  const done = !fresh || !!fresh.finishedAt || fresh.currentIndex >= total;
  const payload = done ? null : await getTournoiCasePayload(prisma, seat.caseIds[fresh!.currentIndex]);

  return (
    <TournoiPlayClient
      tournamentId={seat.matchId}
      apiBase="/api/grand-tournoi"
      badge="👑 Grand Tournoi"
      title={`Grand Tournoi · ${roundOf(seat.match.round).label}`}
      total={total}
      initialIndex={fresh?.currentIndex ?? 0}
      initialCase={payload}
      closesAtLabel="23 h"
      startDone={done}
      doneTitle="Match terminé !"
      doneText="Toutes tes réponses sont enregistrées. Le résultat et les corrections arrivent après 23 h : les bonnes réponses restent secrètes d'ici là, pour que personne ne puisse les souffler à ton adversaire."
    />
  );
}
