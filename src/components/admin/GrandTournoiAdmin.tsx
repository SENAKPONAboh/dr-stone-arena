'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import GrandTournoiBracket from '@/components/tournoi/GrandTournoiBracket';
import type { BracketView } from '@/lib/grand-tournoi';

const STATUS: Record<string, string> = { BROUILLON: '📝 Brouillon (invisible pour les joueurs)', PUBLIE: '🟢 Publié, en cours', TERMINE: '👑 Terminé' };

export default function GrandTournoiAdmin({ view, ready, defaultDay, participants, drawSeasonLabel, viewSeasonLabel, canDrawNew }: {
  view: BracketView | null; ready: boolean; defaultDay: string;
  participants: { direct: number; thirds: number };
  drawSeasonLabel: string | null; viewSeasonLabel: string | null; canDrawNew: boolean;
}) {
  const router = useRouter();
  const [day, setDay] = useState(view?.config.startDay ?? defaultDay);
  const [prize, setPrize] = useState(view?.config.prize ?? '');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const shownStatus = view?.config.status;
  // Tournoi précédent terminé + nouvelle saison clôturée : on repart d'un tirage neuf
  const status = canDrawNew && shownStatus === 'TERMINE' ? undefined : shownStatus;

  const call = async (payload: Record<string, unknown>, label: string, okMsg: string) => {
    setBusy(label); setMsg('');
    try {
      const res = await fetch('/api/admin/grand-tournoi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) { setMsg('❌ ' + (data.error || 'Erreur')); return; }
      setMsg(okMsg + (typeof data.decided === 'number' ? ` (${data.decided} match(s) clos, ${data.filled} place(s) remplie(s))` : ''));
      router.refresh();
    } catch { setMsg('❌ Erreur de connexion.'); } finally { setBusy(''); }
  };

  if (!ready) {
    return (
      <div className="rounded-3xl border-2 border-red-100 bg-red-50 p-5 text-sm text-red-700">
        🔧 <b>Les tables du Grand Tournoi n'existent pas encore.</b> Exécute une fois cette commande dans le terminal du projet, puis recharge cette page :
        <pre className="mt-2 overflow-x-auto rounded-xl bg-white p-3 text-xs text-gray-800">npx.cmd prisma db execute --file prisma/sql/2026-12-grand-tournoi.sql</pre>
      </div>
    );
  }

  return (
    <section className="space-y-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
      <div>
        <h2 className="font-extrabold text-gray-800">👑 Grand Tournoi · élimination directe</h2>
        <p className="mt-1 text-xs leading-relaxed text-gray-500">
          À la fin de chaque saison, une fois la saison clôturée. Prochain tirage : saison <b>{drawSeasonLabel ?? '— (aucune saison clôturée)'}</b>.
          Qualifiés : les 2 premiers de chaque promotion ({participants.direct}/14). Repêchage : les 3es ({participants.thirds}/7) — jour 1 : 3 matchs, le 3e
          qui a le plus d'XP est exempté ; jour 2 : 2 matchs → 2 repêchés. Puis 8es (jour 3), quarts (4), demies (5), finale (6). Matchs de 8 h à 23 h, 10 cas MOYEN / DIFFICILE
          inédits de la promotion de chaque joueur (au tirage, une réserve de cas jamais vus est mise de côté pour chaque promotion et retirée des autres modes jusqu'à la fin du tournoi). Le passage au tour suivant et les notifications se font tout seuls à 23 h 05.
        </p>
        {shownStatus && <p className="mt-2 inline-block rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-700">Saison {viewSeasonLabel} · {STATUS[shownStatus]}</p>}
      </div>

      {(!status || status === 'BROUILLON') && (
        <div className="space-y-3 rounded-2xl bg-gray-50 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-bold text-gray-700">Premier jour (repêchage tour 1)
              <input type="date" value={day} onChange={e => setDay(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-normal" />
            </label>
            <label className="text-sm font-bold text-gray-700">Prix (facultatif, affiché aux joueurs)
              <input value={prize} onChange={e => setPrize(e.target.value)} placeholder="Ex. 25 000 FCFA pour le champion" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-normal" />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button disabled={!!busy} onClick={() => call({ action: 'draw', startDay: day, prize }, 'draw', status ? '🎲 Nouveau tirage fait.' : '🎲 Tirage fait.')}
              className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              {busy === 'draw' ? 'Tirage…' : status ? '🎲 Refaire le tirage' : '🎲 Faire le tirage'}
            </button>
            {status === 'BROUILLON' && (
              <>
                <button disabled={!!busy} onClick={() => confirm('Publier le Grand Tournoi ? Les 21 joueurs voient le tableau et reçoivent une notification. Le tirage ne pourra plus être refait.') && call({ action: 'publish' }, 'publish', '✅ Publié, joueurs prévenus.')}
                  className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  {busy === 'publish' ? 'Publication…' : '📣 Publier'}
                </button>
                <button disabled={!!busy} onClick={() => confirm('Supprimer ce brouillon ?') && call({ action: 'reset' }, 'reset', '🗑️ Brouillon supprimé.')}
                  className="rounded-xl bg-gray-200 px-4 py-2.5 text-sm font-bold text-gray-700 disabled:opacity-50">Supprimer le brouillon</button>
              </>
            )}
          </div>
        </div>
      )}

      {status === 'PUBLIE' && (
        <button disabled={!!busy} onClick={() => call({ action: 'advance' }, 'advance', '🔄 Tableau mis à jour.')}
          className="rounded-xl bg-gray-800 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
          {busy === 'advance' ? 'Mise à jour…' : '🔄 Clore les matchs finis et passer au tour suivant maintenant'}
        </button>
      )}

      {msg && <p className="rounded-xl bg-gray-50 p-3 text-sm font-bold text-gray-700">{msg}</p>}

      {view && (
        <div className="rounded-3xl bg-stone p-4">
          <GrandTournoiBracket view={view} />
        </div>
      )}
    </section>
  );
}
