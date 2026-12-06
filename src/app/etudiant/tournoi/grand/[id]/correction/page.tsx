import { redirect } from 'next/navigation';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { readAnswers } from '@/lib/tournoi';
import { roundOf, playerNames } from '@/lib/grand-tournoi';

const fmtTime = (s: number) => `${Math.floor(s / 60)}′${String(s % 60).padStart(2, '0')}″`;

// Grand Tournoi : corrections d'un match TERMINÉ, visibles par les deux joueurs du match.
export default async function GrandTournoiCorrectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect('/api/auth/logout');

  const match = await prisma.grandTournoiMatch.findUnique({ where: { id }, include: { seats: true } }).catch(() => null);
  const mine = match?.seats.find(s => s.userId === user.id);
  if (!match || match.status !== 'TERMINE' || !mine) redirect('/etudiant/tournoi');
  const other = match.seats.find(s => s.userId !== user.id);
  const names = await playerNames(match.seats.map(s => s.userId));

  const cases = await prisma.clinicalCase.findMany({ where: { id: { in: mine.caseIds } } });
  const byId = new Map(cases.map(c => [c.id, c]));
  const answers = readAnswers(mine.answers);
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const won = match.winnerId === user.id;

  return (
    <div className="space-y-4">
      <div>
        <Link href="/etudiant/tournoi" className="text-xs font-bold text-mala">← Tournoi</Link>
        <h1 className="mt-1 font-display text-lg font-black text-ink">Corrections · {roundOf(match.round).label}</h1>
      </div>

      <section className={`rounded-3xl border p-5 text-center ${won ? 'border-gold/60 bg-gold/10' : 'border-line bg-slab'}`}>
        <p className="text-3xl">{won ? '🏆' : '🩺'}</p>
        <p className="mt-1 font-display text-base font-black text-ink">{won ? 'Victoire !' : 'Défaite'}</p>
        <div className="mt-3 flex items-center justify-center gap-4 font-display tabular-nums">
          <div><p className="text-xs font-bold text-mala">Toi</p><p className="text-2xl font-black text-ink">{mine.score}</p><p className="text-[10px] text-mute">{fmtTime(mine.totalTime)}</p></div>
          <span className="text-mute">–</span>
          <div><p className="max-w-[9rem] truncate text-xs font-bold text-mute">{other ? names.get(other.userId) : '—'}</p><p className="text-2xl font-black text-ink">{other?.score ?? 0}</p><p className="text-[10px] text-mute">{other ? fmtTime(other.totalTime) : ''}</p></div>
        </div>
      </section>

      {mine.caseIds.map((cid, i) => {
        const c = byId.get(cid);
        if (!c) return null;
        const my = answers.find(a => a.caseId === cid);
        return (
          <section key={cid} className="rounded-3xl border border-line bg-slab p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-mute">Cas {i + 1} · {c.difficulty}</p>
            <h2 className="font-display text-base font-extrabold text-ink">{c.title}</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">{c.statement}</p>
            <div className="mt-3 space-y-1.5">
              {c.options.map((o, k) => {
                const right = o.trim().toLowerCase() === c.correctAnswer.trim().toLowerCase();
                const chosen = my && my.answer.trim().toLowerCase() === o.trim().toLowerCase();
                return (
                  <p key={k} className={`rounded-xl border px-3 py-2 text-sm ${right ? 'border-mala bg-mala/10 font-bold text-ink' : chosen ? 'border-heart bg-heart/10 text-ink' : 'border-line text-mute'}`}>
                    <b>{letters[k]}.</b> {o} {right && '✓'} {chosen && !right && '← ta réponse'}
                  </p>
                );
              })}
            </div>
            {!my && <p className="mt-2 text-xs font-bold text-heart">Cas non joué</p>}
            <p className="mt-3 whitespace-pre-line rounded-xl bg-slab-2 p-3 text-sm leading-relaxed text-ink"><b>💡 Explication :</b> {c.explanation}</p>
          </section>
        );
      })}
    </div>
  );
}
