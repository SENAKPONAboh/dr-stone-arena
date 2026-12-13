// Schéma du Grand Tournoi : repêchage → 8es → quarts → demies → finale.
// Composant d'affichage pur (sans état) : utilisé dans le panel admin et dans l'onglet Tournoi des joueurs.
// Sur téléphone, le tableau défile horizontalement DANS son cadre (la page, elle, ne défile pas de côté).
import Link from 'next/link';
import type { BracketView, BracketMatch } from '@/lib/grand-tournoi';
import GoldAvatar from '@/components/ui/GoldAvatar';

const fmtTime = (s: number) => `${Math.floor(s / 60)}′${String(s % 60).padStart(2, '0')}″`;
const WHY: Record<string, string> = { FORFAIT: 'forfait', TEMPS: 'au temps', XP: 'aux XP', HASARD: 'tirage', SCORE: '' };

function MatchCard({ m, meId }: { m: BracketMatch; meId?: string }) {
  const live = m.phase === 'EN_COURS';
  const mine = !!meId && m.sides.some(s => s.userId === meId);
  return (
    <div className={`relative w-full rounded-xl border bg-slab text-[11px] ${mine ? 'border-mala/70 shadow-[0_0_14px_rgb(47_210_138/0.25)]' : live ? 'border-sky/60' : 'border-line'}`}>
      {live && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full bg-sky" aria-label="Match en cours" />}
      {m.sides.map((s, i) => (
        <div key={i} className={`flex items-center gap-1.5 px-2 py-1.5 ${i === 0 ? 'border-b border-line/70' : ''} ${s.winner ? 'bg-gold/10' : ''}`}>
          <div className="min-w-0 flex-1">
            <p className={`truncate font-bold ${s.placeholder ? 'italic text-mute' : s.winner ? 'text-gold' : m.status === 'TERMINE' && !m.exempt ? 'text-mute line-through decoration-heart/50' : 'text-ink'} ${s.userId && s.userId === meId ? '!text-mala' : ''}`}>
              {s.winner && '👑 '}{s.name}
            </p>
            {s.promo && <p className="truncate text-[9px] font-bold uppercase tracking-wide text-mute">{s.promo}</p>}
          </div>
          {s.score !== null && (
            <span className="text-right font-display tabular-nums">
              <b className={s.winner ? 'text-gold' : 'text-ink'}>{s.played ? s.score : '–'}</b>
              {s.played && s.time !== null && <span className="block text-[9px] text-mute">{fmtTime(s.time)}</span>}
            </span>
          )}
        </div>
      ))}
      {m.status === 'TERMINE' && m.decidedBy && WHY[m.decidedBy] && (
        <p className="px-2 pb-1 text-[9px] font-bold uppercase tracking-wide text-flame">Décidé {WHY[m.decidedBy]}</p>
      )}
    </div>
  );
}

export default function GrandTournoiBracket({ view, meId }: { view: BracketView; meId?: string }) {
  const rep = view.rounds.filter(r => r.key === 'REP1' || r.key === 'REP2');
  const main = view.rounds.filter(r => r.key !== 'REP1' && r.key !== 'REP2');

  const column = (r: BracketView['rounds'][number]) => (
    <div key={r.key} className="flex w-40 shrink-0 snap-start flex-col">
      <div className="mb-2 text-center">
        <p className="font-display text-[11px] font-extrabold uppercase tracking-wide text-ink">{r.label}</p>
        <p className="text-[10px] font-bold capitalize text-mute">{r.date} · 8 h–23 h</p>
      </div>
      <div className="flex flex-1 flex-col justify-around gap-2">
        {r.matches.map(m => <MatchCard key={m.id} m={m} meId={meId} />)}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {view.championName && (
        <Link href={`/etudiant/tournoi/temple/${view.edition}`} className="block rounded-2xl p-4 text-center transition-transform active:scale-[0.98]"
          style={{ background: 'radial-gradient(120% 90% at 50% 0%, #2a1f08 0%, #0f0b05 60%, #050403 100%)', border: '1.5px solid #f2c14e', boxShadow: 'inset 0 0 0 1px rgba(215,218,223,0.25), 0 0 30px rgba(242,193,78,0.25)' }}>
          <div className="mx-auto w-fit pt-3">
            <GoldAvatar imageUrl={view.championImage} initials={view.championName!.slice(0, 2).toUpperCase()} frameKey={view.championFrame} premium size={72} />
          </div>
          <p className="mt-2 font-display text-[11px] font-extrabold uppercase tracking-[0.25em] text-gold">👑 Grand Champion</p>
          <p className="font-display text-xl font-black text-[#fff6d6]">{view.championName}</p>
          <p className="mt-1 text-[11px] font-bold text-[#d7dadf]">Voir son parcours →</p>
        </Link>
      )}

      <div>
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-mute">Repêchage des 3es · 2 places pour les 8es</p>
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">{rep.map(column)}</div>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-mute">Tableau final · 16 joueurs</p>
        <div className="-mx-1 flex min-h-[640px] snap-x gap-3 overflow-x-auto px-1 pb-2">{main.map(column)}</div>
      </div>
    </div>
  );
}
