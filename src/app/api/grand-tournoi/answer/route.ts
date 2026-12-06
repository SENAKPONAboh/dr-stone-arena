import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUserCore } from '@/lib/auth';
import { caseDuration } from '@/lib/case-duration';
import { readAnswers, TOURNOI_LATE_GRACE } from '@/lib/tournoi';
import { getTournoiCasePayload } from '@/lib/tournoi-case';
import { getGTConfig, matchPhase, settleSeat, seatProgress } from '@/lib/grand-tournoi';

const normalize = (s: string) => s.trim().toLowerCase();

// Grand Tournoi : réponse d'un joueur. Aucune correction renvoyée : tout est dévoilé à la fin de la journée du match.
export async function POST(request: Request) {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });

  try {
    const body = await request.json();
    const matchId = typeof body?.tournamentId === 'string' ? body.tournamentId : '';
    const caseId = typeof body?.caseId === 'string' ? body.caseId : '';
    const answer = typeof body?.answer === 'string' ? body.answer.slice(0, 1000) : '';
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
      const fresh = await tx.grandTournoiSeat.findUnique({ where: { id: seat.id } });
      if (!fresh) throw new Error('NOT_PLAYER');
      const total = fresh.caseIds.length;
      if (fresh.finishedAt || fresh.currentIndex >= total) return { done: true as const, next: null };

      const expected = fresh.caseIds[fresh.currentIndex];
      if (caseId !== expected) throw new Error('OUT_OF_SYNC');
      if (!fresh.caseStartedAt) throw new Error('NOT_STARTED');

      const c = await tx.clinicalCase.findUnique({ where: { id: expected } });
      if (!c) throw new Error('NO_CASE');
      const max = caseDuration(c.difficulty, c.durationMax);
      const elapsed = (Date.now() - fresh.caseStartedAt.getTime()) / 1000;
      const late = elapsed > max + TOURNOI_LATE_GRACE;
      const isCorrect = !late && !!answer && normalize(answer) === normalize(c.correctAnswer);
      const timeSpent = Math.min(max, Math.max(0, Math.round(elapsed)));

      const answers = [...readAnswers(fresh.answers), { caseId: expected, answer: late ? 'Aucune réponse (Temps écoulé)' : answer, isCorrect, timeSpent }];
      const index = fresh.currentIndex + 1;
      await tx.grandTournoiSeat.update({ where: { id: fresh.id }, data: seatProgress(answers, index, null, total) });

      const finished = index >= total;
      const next = finished ? null : await getTournoiCasePayload(tx, fresh.caseIds[index]);
      return { done: finished, index, total, next };
    });
    return NextResponse.json(result);
  } catch (e: any) {
    const map: Record<string, [string, number]> = {
      NOT_PLAYER: ['Tu ne joues pas ce match.', 403],
      NOT_OPEN: ["Ce match n'est pas ouvert en ce moment.", 403],
      OUT_OF_SYNC: ["Ton écran n'était plus à jour. Recharge la page.", 409],
      NOT_STARTED: ["Le chrono de ce cas n'a pas démarré. Recharge la page.", 409],
      NO_CASE: ['Cas introuvable.', 404],
    };
    const known = map[e?.message];
    if (known) return NextResponse.json({ error: known[0] }, { status: known[1] });
    console.error(e);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
