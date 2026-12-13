import { redirect } from 'next/navigation';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getCrownedEditions } from '@/lib/champion';
import { seasonLabel } from '@/lib/seasons';
import GoldAvatar from '@/components/ui/GoldAvatar';

// 🏛️ Temple des champions : une carte par édition terminée du Grand Tournoi (la plus récente en haut).
// Tout est lu dans les vraies finales : rien n'est écrit à la main.
export default async function TemplePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/api/auth/logout');
  if (user.role !== 'ETUDIANT') redirect('/login');

  const editions = await getCrownedEditions();
  const ids = Array.from(new Set(editions.flatMap((e) => [e.championId, ...(e.finalistId ? [e.finalistId] : [])])));
  const users = ids.length
    ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, pseudo: true, prenom: true, nom: true, imageUrl: true, activeFrameId: true } })
    : [];
  const who = (id: string | null) => users.find((u) => u.id === id);
  const nameOf = (id: string | null) => { const u = who(id); return u ? u.pseudo || `${u.prenom} ${u.nom}` : '—'; };

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl p-6 text-center"
        style={{ background: 'radial-gradient(120% 80% at 50% 0%, #2a1f08 0%, #0f0b05 55%, #050403 100%)', border: '1.5px solid #f2c14e' }}>
        <p className="text-4xl">🏛️</p>
        <h1 className="mt-2 font-display text-xl font-black uppercase tracking-wide"
          style={{ background: 'linear-gradient(180deg, #fff6d6 0%, #f2c14e 55%, #b8860b 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
          Temple des champions
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-white/75">Chaque Grand Tournoi y laisse son nom. Le dernier vainqueur porte la Couronne du Grand Champion jusqu&apos;au prochain sacre.</p>
      </section>

      {editions.length === 0 && (
        <p className="rounded-3xl border border-line bg-slab p-6 text-center text-sm text-mute">Aucun Grand Tournoi n&apos;est encore terminé. Le premier champion inscrira ici son nom.</p>
      )}

      {editions.map((e, i) => {
        const c = who(e.championId);
        return (
          <Link key={e.edition} href={`/etudiant/tournoi/temple/${e.edition}`}
            className="block rounded-3xl p-5 transition-transform active:scale-[0.98]"
            style={{ background: 'linear-gradient(135deg, #0a0806, #1b1408)', border: `1px solid ${i === 0 ? '#f2c14e' : 'rgba(242,193,78,0.45)'}`, boxShadow: 'inset 0 0 0 1px rgba(215,218,223,0.15)' }}>
            <div className="flex items-center gap-4">
              <div className="shrink-0 pt-2">
                <GoldAvatar imageUrl={c?.imageUrl} initials={nameOf(e.championId).slice(0, 2).toUpperCase()} frameKey={i === 0 ? c?.activeFrameId : null} premium size={60} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#d7dadf]">
                  Grand Tournoi · <span className="capitalize">{seasonLabel(e.edition)}</span>{i === 0 ? ' · en titre' : ''}
                </p>
                <p className="mt-1 truncate font-display text-lg font-black text-[#fff6d6]">👑 {nameOf(e.championId)}</p>
                <p className="text-xs text-white/65">Finale : {e.final.championScore}/10 · {e.final.championTime} s{e.finalistId ? ` contre ${nameOf(e.finalistId)} (${e.final.finalistScore ?? '—'}/10 · ${e.final.finalistTime ?? '—'} s)` : ''}</p>
              </div>
              <span className="font-display text-lg font-extrabold text-[#f2c14e]">→</span>
            </div>
          </Link>
        );
      })}

      <Link href="/etudiant/tournoi" className="block text-center text-xs font-bold text-mala">← Retour au Grand Tournoi</Link>
    </div>
  );
}
