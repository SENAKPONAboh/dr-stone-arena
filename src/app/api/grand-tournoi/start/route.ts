import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUserCore } from '@/lib/auth';
import { caseDuration } from '@/lib/case-duration';
import { getGTConfig, matchPhase, settleSeat } from '@/lib/grand-tournoi';

// Grand Tournoi : le joueur commence (ou reprend) le cas en cours ; le serveur note l'heure de départ (chrono serveur).
export async function POST(request: Request) {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });

  try {
    const body = await request.json();
    const matchId = typeof body?.tournamentId === 'string' ? body.tournamentId : '';
    const config = await getGTConfig();
    if (!config || config.status !== 'PUBLIE') throw new Error('NOT_OPEN');

    const result = await prisma.$transaction(async (tx) => {
      try {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'grand' + matchId + user.id}))`;
      } catch (lockErr) {
        console.error('Verrou advisory indisponible (non bloquant) :', lockErr);
      }
      const seat = await tx.grandTournoiSeat.findFirst({ where: { matchId, userId: user.id }, include: { match: true } });
      if (!seat) throw new Error('NOT_PLAYER');
      if (matchPhase(seat.match) !== 'EN_COURS' || seat.caseIds.length === 0) throw new Error('NOT_OPEN');

      await settleSeat(tx, seat.id);
      let fresh = await tx.grandTournoiSeat.findUnique({ where: { id: seat.id } });
      if (!fresh) throw new Error('NOT_PLAYER');
      if (fresh.finishedAt || fresh.currentIndex >= fresh.caseIds.length) return { done: true as const };

      if (!fresh.caseStartedAt) {
        fresh = await tx.grandTournoiSeat.update({
          where: { id: seat.id },
          data: { caseStartedAt: new Date(), ...(fresh.startedAt ? {} : { startedAt: new Date() }) },
        });
      }
      const c = await tx.clinicalCase.findUnique({ where: { id: fresh.caseIds[fresh.currentIndex] }, select: { difficulty: true, durationMax: true } });
      const max = caseDuration(c?.difficulty, c?.durationMax ?? 60);
      const elapsed = (Date.now() - (fresh.caseStartedAt as Date).getTime()) / 1000;
      return { done: false as const, index: fresh.currentIndex, remaining: Math.max(0, Math.ceil(max - elapsed)) };
    });
    return NextResponse.json(result);
  } catch (e: any) {
    if (e?.message === 'NOT_PLAYER') return NextResponse.json({ error: "Tu ne joues pas ce match." }, { status: 403 });
    if (e?.message === 'NOT_OPEN') return NextResponse.json({ error: "Ce match n'est pas ouvert en ce moment." }, { status: 403 });
    console.error(e);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
