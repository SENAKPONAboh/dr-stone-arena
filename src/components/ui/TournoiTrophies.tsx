import Link from 'next/link';
import { seasonLabel } from '@/lib/seasons';

// Trophées du Grand Tournoi : « Champion ×N », « Finaliste ×N » (calculés depuis les vraies finales)
// et nombre de Grands Tournois joués. N'affiche rien pour ceux qui n'y ont jamais participé.
type Data = { champion: { season: string }[]; finalist?: { season: string }[]; played: number };

export default function TournoiTrophies({ data }: { data: Data }) {
  const finalist = data.finalist ?? [];
  if (data.played === 0 && data.champion.length === 0 && finalist.length === 0) return null;
  const n = data.champion.length;
  const f = finalist.length;
  return (
    <div className="mt-4 space-y-2 text-left">
      {n > 0 && (
        <div className="space-y-2 rounded-2xl p-4" style={{ background: 'linear-gradient(135deg, #0a0806, #1b1408)', border: '1px solid #f2c14e', boxShadow: 'inset 0 0 0 1px rgba(215,218,223,0.25)' }}>
          <div className="flex items-center gap-3">
            <span className="text-4xl">👑</span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-extrabold" style={{ color: '#f2c14e' }}>Champion du Grand Tournoi</p>
              <p className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>Vainqueur du Grand Tournoi de fin de saison</p>
            </div>
            <span className="shrink-0 rounded-full px-3 py-1.5 font-display text-lg font-black text-[#1a1308]" style={{ background: 'linear-gradient(180deg, #fff1c2, #f2c14e)' }}>×{n}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.champion.slice(0, 8).map((c) => (
              <Link key={c.season} href={`/etudiant/tournoi/temple/${c.season}`} className="rounded-full px-3 py-1 text-xs font-bold capitalize" style={{ color: '#fff6d6', background: 'rgba(242,193,78,0.16)', border: '1px solid rgba(242,193,78,0.5)' }}>
                👑 {seasonLabel(c.season)}
              </Link>
            ))}
          </div>
        </div>
      )}
      {f > 0 && (
        <div className="space-y-2 rounded-2xl p-4" style={{ background: 'linear-gradient(135deg, #14181c, #262c33)', border: '1px solid #c9ccd1' }}>
          <div className="flex items-center gap-3">
            <span className="text-4xl">🥈</span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-extrabold" style={{ color: '#e6e8eb' }}>Finaliste du Grand Tournoi</p>
              <p className="text-xs" style={{ color: 'rgba(255,255,255,0.6)' }}>Arrivé(e) en finale du Grand Tournoi</p>
            </div>
            <span className="shrink-0 rounded-full px-3 py-1.5 font-display text-lg font-black text-[#14181c]" style={{ background: 'linear-gradient(180deg, #ffffff, #c9ccd1)' }}>×{f}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {finalist.slice(0, 8).map((c) => (
              <Link key={c.season} href={`/etudiant/tournoi/temple/${c.season}`} className="rounded-full px-3 py-1 text-xs font-bold capitalize" style={{ color: '#e6e8eb', background: 'rgba(201,204,209,0.12)', border: '1px solid rgba(201,204,209,0.45)' }}>
                🥈 {seasonLabel(c.season)}
              </Link>
            ))}
          </div>
        </div>
      )}
      {n === 0 && f === 0 && (
        <p className="rounded-2xl px-4 py-3 text-center text-sm font-bold" style={{ background: 'rgba(128,128,128,0.12)', border: '1px solid rgba(128,128,128,0.2)' }}>
          🎯 Qualifié(e) pour {data.played} Grand{data.played > 1 ? 's' : ''} Tournoi{data.played > 1 ? 's' : ''}
        </p>
      )}
    </div>
  );
}
