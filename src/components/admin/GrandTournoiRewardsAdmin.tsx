'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { RewardPlan, CelebrationState } from '@/lib/champion';

// 👑 Panneau admin « RÉCOMPENSES DU GRAND TOURNOI » : récapitulatif → confirmation → résultat RÉEL renvoyé par le serveur.
// Rien n'est annoncé comme versé tant que le serveur ne l'a pas confirmé.
const fmt = (n: number) => n.toLocaleString('fr-FR');
const dateFr = (iso: string | null | undefined) => iso
  ? new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Porto-Novo' })
  : null;
const dayFr = (iso: string | null | undefined) => iso
  ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Porto-Novo' })
  : '—';
const TIER = ['', 'I', 'II', 'III'];

export default function GrandTournoiRewardsAdmin({ plan, state, editionLabel, finalScore }: {
  plan: RewardPlan; state: CelebrationState; editionLabel: string; finalScore: string;
}) {
  const router = useRouter();
  const [championUa, setChampionUa] = useState(plan.champion.ua);
  const [finalistUa, setFinalistUa] = useState(plan.finalist?.ua ?? 0);
  const [premiumUntil, setPremiumUntil] = useState(state.rewards?.champion.premiumUntil?.slice(0, 10) ?? plan.premiumUntilDefault);
  const [step, setStep] = useState<'idle' | 'confirm-rewards' | 'confirm-publish'>('idle');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const r = state.rewards;
  const champUaDone = !!r?.champion.uaAt;
  const finUaDone = !!r?.finalist?.uaAt;
  const premiumDone = !!r?.champion.premiumAt;
  const allDone = champUaDone && premiumDone && (!plan.finalist || finUaDone);

  const post = async (payload: Record<string, unknown>) => {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch('/api/admin/grand-tournoi/recompenses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edition: plan.edition, ...payload }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ ok: false, text: '❌ ' + (data.error || 'Erreur') + ' — rien n\'a été modifié.' }); return; }
      if (payload.action === 'rewards') {
        const c = data.credited ?? {};
        const done: string[] = [];
        if (c.champion) done.push(`${plan.champion.name} : +${fmt(championUa)} UA de boutique`);
        if (c.finalist && plan.finalist) done.push(`${plan.finalist.name} : +${fmt(finalistUa)} UA de boutique`);
        if (c.premium) done.push(`Premium de ${plan.champion.name} prolongé jusqu'au ${dayFr(data.state?.rewards?.champion?.premiumUntil)}`);
        const h = data.honors;
        const honorsText = !h ? ' ⚠️ Cadre / titre du finaliste : échec, clique à nouveau sur « Remettre » (aucun UA ne sera reversé).'
          : ` Cadre du champion : ${h.frame ? '✅' : '❌'} · titre du finaliste : ${h.finalistTitle ? '✅' : '❌'}.`;
        setMsg({ ok: !!h && h.frame && (!plan.finalist || h.finalistTitle), text: (done.length ? '✅ Versé maintenant : ' + done.join(' · ') + '.' : 'ℹ️ UA et Premium déjà remis : rien n\'a été versé une deuxième fois.') + honorsText });
      } else {
        setMsg({ ok: true, text: data.already ? 'ℹ️ L\'annonce avait déjà été publiée : rien n\'a été renvoyé.' : `✅ Annonce publiée : ${fmt(data.notified)} joueurs prévenus (cloche maintenant, téléphones en arrière-plan).` });
      }
      router.refresh();
    } catch {
      setMsg({ ok: false, text: '❌ Erreur de connexion. Recharge la page pour voir l\'état réel avant de réessayer.' });
    } finally {
      setBusy(false); setStep('idle');
    }
  };

  const Status = ({ done, at, label }: { done: boolean; at?: string | null; label?: string }) => (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
      {done ? `✅ ${label ?? 'Remis'}${at ? ' le ' + dateFr(at) : ''}` : '⏳ À remettre'}
    </span>
  );

  return (
    <section className="space-y-4 rounded-3xl border-2 border-amber-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="font-extrabold text-gray-800">👑 RÉCOMPENSES DU GRAND TOURNOI — {editionLabel.toUpperCase()}</h2>
        <p className="mt-1 text-xs text-gray-500">Finale : {finalScore}. UA de <b>boutique</b> uniquement (jamais retirables). Le portefeuille Élite n&apos;est pas touché. Une seule remise possible par édition et par joueur, même en cas de double clic.</p>
      </div>

      {/* Champion */}
      <div className="space-y-2 rounded-2xl bg-amber-50 p-4 text-sm text-gray-700">
        <p className="font-extrabold text-gray-800">🏆 Champion : {plan.champion.name} <span className="font-mono text-[11px] text-gray-400">({plan.champion.userId})</span></p>
        <div className="flex flex-wrap items-center gap-2">
          <span>UA de boutique :</span>
          {champUaDone ? <b>{fmt(r!.champion.ua)} UA · réf. {r!.champion.uaReference}</b>
            : <input type="number" min={0} max={1000000} step={1000} value={championUa} onChange={(e) => setChampionUa(Number(e.target.value))} className="w-32 rounded-lg border border-gray-200 px-2 py-1" />}
          <Status done={champUaDone} at={r?.champion.uaAt} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span>Premium : actuellement {plan.champion.isPremium ? `Premium ${TIER[plan.champion.premiumTier ?? 0] ?? ''} jusqu'au ${dayFr(plan.champion.premiumExpiresAt)}` : 'pas Premium'} → prolonger jusqu&apos;au</span>
          {premiumDone ? <b>{dayFr(r!.champion.premiumUntil)} (Premium {TIER[r!.champion.premiumTier ?? 0]})</b>
            : <input type="date" value={premiumUntil} onChange={(e) => setPremiumUntil(e.target.value)} className="rounded-lg border border-gray-200 px-2 py-1" />}
          <Status done={premiumDone} at={r?.champion.premiumAt} label="Prolongé" />
        </div>
        <p className="text-xs text-gray-500">Titre « Champion du Grand Tournoi » : déjà donné au couronnement (conservé). Cadre « Couronne du Grand Champion » : donné et équipé, retiré à l&apos;ancien champion en titre s&apos;il y en a un.</p>
      </div>

      {/* Finaliste */}
      {plan.finalist && (
        <div className="space-y-2 rounded-2xl bg-gray-50 p-4 text-sm text-gray-700">
          <p className="font-extrabold text-gray-800">🥈 Finaliste : {plan.finalist.name} <span className="font-mono text-[11px] text-gray-400">({plan.finalist.userId})</span></p>
          <div className="flex flex-wrap items-center gap-2">
            <span>UA de boutique :</span>
            {finUaDone ? <b>{fmt(r!.finalist!.ua)} UA · réf. {r!.finalist!.uaReference}</b>
              : <input type="number" min={0} max={1000000} step={1000} value={finalistUa} onChange={(e) => setFinalistUa(Number(e.target.value))} className="w-32 rounded-lg border border-gray-200 px-2 py-1" />}
            <Status done={finUaDone} at={r?.finalist?.uaAt} />
          </div>
          <p className="text-xs text-gray-500">Titre exclusif « Finaliste du Grand Tournoi » 🥈 (équipé seulement s&apos;il n&apos;a aucun titre, sinon disponible dans sa boutique).</p>
        </div>
      )}

      {/* Actions */}
      {step !== 'confirm-rewards' && (
        <button disabled={busy} onClick={() => setStep('confirm-rewards')} className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
          {allDone ? '🔁 Réappliquer le cadre et le titre (sans reverser d\'UA)…' : '🎁 Remettre les récompenses…'}
        </button>
      )}
      {step === 'confirm-rewards' && (
        <div className="space-y-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-gray-800">
          <p className="font-extrabold">Récapitulatif avant validation</p>
          <ul className="list-disc space-y-1 pl-5">
            {!champUaDone && <li><b>{plan.champion.name}</b> : +{fmt(championUa)} UA de boutique (réf. GT-{plan.edition}-CHAMPION)</li>}
            {!premiumDone && <li><b>{plan.champion.name}</b> : Premium {TIER[plan.champion.premiumTier ?? 3] || 'III'} jusqu&apos;au {dayFr(`${premiumUntil}T12:00:00Z`)} (même niveau, sans nouveau paiement)</li>}
            {plan.finalist && !finUaDone && <li><b>{plan.finalist.name}</b> : +{fmt(finalistUa)} UA de boutique (réf. GT-{plan.edition}-FINALIST)</li>}
            <li>Cadre « Couronne du Grand Champion » à {plan.champion.name} · titre « Finaliste du Grand Tournoi » à {plan.finalist?.name ?? '—'}</li>
          </ul>
          <div className="flex gap-2">
            <button disabled={busy} onClick={() => post({ action: 'rewards', championUa, finalistUa, premiumUntil })} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              {busy ? 'Remise en cours…' : '✅ Confirmer la remise'}
            </button>
            <button disabled={busy} onClick={() => setStep('idle')} className="rounded-xl bg-gray-200 px-4 py-2.5 text-sm font-bold text-gray-700">Annuler</button>
          </div>
        </div>
      )}

      {/* Annonce officielle */}
      <div className="space-y-2 rounded-2xl bg-gray-900 p-4 text-sm text-amber-100">
        <p className="font-extrabold text-amber-300">📣 Annonce officielle à tous les joueurs</p>
        {state.publishedAt ? (
          <p>✅ Publiée le {dateFr(state.publishedAt)} · {fmt(state.notified ?? 0)} joueurs prévenus. Fenêtre et bannière d&apos;accueil visibles 14 jours.</p>
        ) : step === 'confirm-publish' ? (
          <div className="space-y-2">
            <p>Tous les étudiants validés reçoivent la notification (cloche + téléphone), puis voient une seule fois la fenêtre de célébration et, pendant 14 jours, la bannière de l&apos;accueil. <b>Impossible à annuler.</b></p>
            <div className="flex gap-2">
              <button disabled={busy} onClick={() => post({ action: 'publish' })} className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-gray-900 disabled:opacity-50">{busy ? 'Publication…' : '📣 Confirmer la publication'}</button>
              <button disabled={busy} onClick={() => setStep('idle')} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-amber-100">Annuler</button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-amber-100/70">Conseil : remets d&apos;abord les récompenses (le cadre apparaîtra déjà dans l&apos;annonce).</p>
            <button disabled={busy} onClick={() => setStep('confirm-publish')} className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-gray-900 disabled:opacity-50">📣 Publier l&apos;annonce officielle…</button>
          </>
        )}
      </div>

      {msg && <p className={`rounded-xl p-3 text-sm font-bold ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>}
    </section>
  );
}
