// Onglet Tournoi : bloc du Grand Tournoi (mon match du jour + schéma du tableau). Composant serveur.
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { getNiveauLabel } from '@/lib/niveau';
import { readAnswers } from '@/lib/tournoi';
import { GT_EDITION, advanceIfDue, getBracketView, matchPhase, roundOf, dayLabel, playerNames } from '@/lib/grand-tournoi';
import GrandTournoiBracket from '@/components/tournoi/GrandTournoiBracket';
import Countdown from '@/components/tournoi/Countdown';
import ArenaButton from '@/components/ui/ArenaButton';

export default async function GrandTournoiSection({ userId }: { userId: string }) {
  await advanceIfDue();
  const view = await getBracketView();
  if (!view || view.config.status === 'BROUILLON') return null;

  const mySeats = await prisma.grandTournoiSeat.findMany({
    where: { userId, match: { edition: GT_EDITION } },
    include: { match: { include: { seats: true } } },
    orderBy: { match: { opensAt: 'asc' } },
  });
  const current = mySeats.find(s => s.match.status === 'A_VENIR');
  const played = mySeats.filter(s => s.match.status === 'TERMINE' && s.match.decidedBy !== 'EXEMPT');
  const lastLost = [...played].reverse().find(s => s.match.winnerId !== userId);
  const names = await playerNames(mySeats.flatMap(s => s.match.seats.map(x => x.userId)));

  let card: React.ReactNode = null;
  if (current) {
    const m = current.match;
    const phase = matchPhase(m);
    const other = m.seats.find(s => s.userId !== userId);
    const done = !!current.finishedAt || (current.caseIds.length > 0 && current.currentIndex >= current.caseIds.length);
    card = (
      <section className="rounded-3xl border-2 border-gold/60 bg-gold/10 p-6 text-center shadow-[0_0_30px_rgb(242_193_78/0.2)]">
        <p className="font-display text-xs font-extrabold uppercase tracking-[0.25em] text-gold">Ton match · {roundOf(m.round).label}</p>
        <p className="mt-2 font-display text-lg font-black text-ink">
          {other ? <>contre {names.get(other.userId)}</> : <>Adversaire connu ce soir</>}
        </p>
        {other && <p className="text-xs font-bold uppercase tracking-wide text-mute">{getNiveauLabel(other.anneeEtude)}</p>}

        {phase === 'A_VENIR' && (
          <p className="mt-4 text-sm text-ink"><span className="capitalize">{dayLabel(m.opensAt)}</span>, de 8 h à 23 h<br />
            <Countdown to={m.opensAt.toISOString()} prefix="Ouverture dans " className="font-display text-xl font-extrabold text-gold" />
          </p>
        )}
        {phase === 'EN_COURS' && !done && current.caseIds.length > 0 && (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-ink">Ferme à 23 h · <Countdown to={m.closesAt.toISOString()} prefix="il reste " className="font-bold text-gold" /></p>
            <Link href={`/etudiant/tournoi/grand/${m.id}`} className="block">
              <ArenaButton full variant="gold">{current.currentIndex > 0 ? `Reprendre (cas ${current.currentIndex + 1}/${current.caseIds.length})` : 'Jouer mon match'}</ArenaButton>
            </Link>
            <p className="text-xs text-mute">10 cas de ta promotion · une seule tentative · si tu ne joues pas, tu perds</p>
          </div>
        )}
        {phase === 'EN_COURS' && !done && current.caseIds.length === 0 && <p className="mt-4 text-sm text-mute">Tes cas sont en préparation, reviens dans un instant.</p>}
        {phase === 'EN_COURS' && done && <p className="mt-4 text-sm text-ink">✅ Tu as joué ({readAnswers(current.answers).length}/{current.caseIds.length} cas). Résultat et corrections après 23 h.</p>}
        {phase === 'FERME' && <p className="mt-4 text-sm text-ink">La journée est finie : le résultat arrive dans quelques minutes.</p>}
      </section>
    );
  } else if (view.championId === userId) {
    card = null; // la bannière du champion s'affiche dans le schéma
  } else if (lastLost) {
    card = (
      <section className="rounded-3xl border border-line bg-slab p-5 text-center">
        <p className="text-sm text-ink">Ton aventure s'est arrêtée en <b>{roundOf(lastLost.match.round).label.toLowerCase()}</b>. Bravo pour ton parcours ! Suis la suite du tournoi ci-dessous.</p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-gold/40 bg-slab p-6 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-4xl">👑</div>
        <h1 className="font-display text-xl font-black text-ink">Grand Tournoi · Saison 1</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-mute">
          Les 2 meilleurs de chaque promotion + 2 repêchés parmi les 3es. Élimination directe, un tour par jour : 10 cas inédits par match,
          le meilleur score gagne (puis le plus rapide).
        </p>
        {view.config.prize && <p className="mt-3 inline-block rounded-xl bg-gold/10 px-3 py-2 text-xs font-bold text-gold">🎁 {view.config.prize}</p>}
      </section>

      {card}

      {played.length > 0 && (
        <section className="rounded-3xl border border-line bg-slab p-4">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-mute">Mes matchs joués</p>
          <div className="space-y-1.5">
            {played.map(s => {
              const other = s.match.seats.find(x => x.userId !== userId);
              const won = s.match.winnerId === userId;
              return (
                <Link key={s.id} href={`/etudiant/tournoi/grand/${s.match.id}/correction`} className="flex items-center gap-2 rounded-xl bg-slab-2 px-3 py-2 text-sm">
                  <span>{won ? '🏆' : '❌'}</span>
                  <span className="min-w-0 flex-1 truncate font-bold text-ink">{roundOf(s.match.round).label} · {other ? names.get(other.userId) : ''}</span>
                  <span className="font-display text-xs font-bold tabular-nums text-ink">{s.score}-{other?.score ?? 0}</span>
                  <span className="text-xs font-bold text-mala">Corrections →</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-slab p-4">
        <GrandTournoiBracket view={view} meId={userId} />
      </section>
    </div>
  );
}
