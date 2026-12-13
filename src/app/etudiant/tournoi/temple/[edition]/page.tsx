import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getEditionStory, getReigningChampion, type PathMatch } from '@/lib/champion';
import { seasonLabel } from '@/lib/seasons';
import { getNiveauLabel } from '@/lib/niveau';
import { getCountryFlag } from '@/lib/country-flags';
import { getTitleDef } from '@/lib/personnalisation-data';
import GoldAvatar from '@/components/ui/GoldAvatar';
import TitleBadge from '@/components/ui/TitleBadge';

// 🏛️ Parcours d'un champion pour UNE édition du Grand Tournoi : route vers le titre, finale, palmarès, finaliste.
// Les chiffres du tournoi et de la saison sont historiques ; les statistiques générales sont « à ce jour » (datées).
const GOLD = '#f2c14e';
const CHROME = '#d7dadf';
const dateFr = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Porto-Novo' });

function PathList({ path, tone }: { path: PathMatch[]; tone: 'gold' | 'silver' }) {
  const color = tone === 'gold' ? GOLD : CHROME;
  return (
    <ol className="relative space-y-3 border-l pl-5" style={{ borderColor: `${color}55` }}>
      {path.map((m) => (
        <li key={m.round} className="relative">
          <span aria-hidden className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full" style={{ background: m.won ? color : '#3a3f45', boxShadow: m.won ? `0 0 8px ${color}` : 'none' }} />
          <p className="font-display text-[10px] font-extrabold uppercase tracking-[0.2em]" style={{ color }}>{m.label} · <span className="normal-case tracking-normal text-white/55">{dateFr(m.date)}</span></p>
          <div className="mt-1 flex items-center justify-between gap-3 text-sm">
            <span className="font-bold text-white/90">{m.won ? 'Victoire' : 'Défaite'} contre {m.opponentName}</span>
            <span className="shrink-0 font-display font-extrabold tabular-nums" style={{ color }}>{m.score}–{m.opponentScore ?? '—'}</span>
          </div>
          <p className="text-[11px] text-white/55">
            {m.score}/10 en {m.time} s · adversaire {m.opponentScore ?? '—'}/10 en {m.opponentTime ?? '—'} s{m.decidedBy === 'TEMPS' ? ' · départagé au chronomètre' : ''}
          </p>
        </li>
      ))}
    </ol>
  );
}

export default async function TempleEditionPage({ params }: { params: Promise<{ edition: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/api/auth/logout');
  if (user.role !== 'ETUDIANT') redirect('/login');

  const { edition } = await params;
  if (!/^\d{4}-\d{2}$/.test(edition)) notFound();
  const [story, reigning] = await Promise.all([getEditionStory(edition), getReigningChampion()]);
  if (!story) notFound();
  const isReigning = reigning?.edition === edition;
  const c = story.champion;
  const f = story.finalist;
  const label = seasonLabel(edition);

  // Palmarès : saison du tournoi (historique, figé à la clôture) + statistiques générales à ce jour (datées)
  const [season, attempts, correct, duels] = await Promise.all([
    prisma.seasonResult.findUnique({ where: { userId_season: { userId: c.userId, season: edition } }, select: { xp: true, rank: true } }).catch(() => null),
    prisma.attempt.count({ where: { userId: c.userId } }),
    prisma.attempt.count({ where: { userId: c.userId, isCorrect: true } }),
    prisma.user.findUnique({ where: { id: c.userId }, select: { duelsWon: true, duelsLost: true } }),
  ]);
  const today = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Porto-Novo' });
  const gap = story.final.finalistTime != null ? story.final.finalistTime - story.final.championTime : null;
  const titleDef = getTitleDef(c.activeTitleId);

  return (
    <div className="space-y-5">
      {/* Sacre */}
      <section className="relative overflow-hidden rounded-3xl p-6 text-center text-white"
        style={{ background: 'radial-gradient(120% 70% at 50% 0%, #2a1f08 0%, #0f0b05 50%, #050403 100%)', border: `1.5px solid ${GOLD}`, boxShadow: `inset 0 0 0 1px ${CHROME}33, 0 0 40px ${GOLD}26` }}>
        <p className="font-display text-[10px] font-extrabold uppercase tracking-[0.3em]" style={{ color: CHROME }}>Grand Tournoi · <span className="capitalize">{label}</span></p>
        <div className="mx-auto mt-4 w-fit pt-3">
          <GoldAvatar imageUrl={c.imageUrl} initials={c.name.slice(0, 2).toUpperCase()} frameKey={isReigning ? c.activeFrameId : null} premium size={104} />
        </div>
        <h1 className="mt-4 font-display text-2xl font-black uppercase leading-tight"
          style={{ background: 'linear-gradient(180deg, #fff6d6 0%, #f2c14e 55%, #b8860b 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
          {c.name}
        </h1>
        <p className="mt-1 font-display text-xs font-extrabold uppercase tracking-[0.2em]" style={{ color: GOLD }}>
          👑 {isReigning ? 'Grand Champion en titre' : 'Champion du Grand Tournoi'}
        </p>
        {titleDef && <div className="mt-2 flex justify-center"><TitleBadge title={titleDef} size="sm" /></div>}
        <p className="mt-3 text-xs text-white/70">
          {[c.pays ? `${getCountryFlag(c.pays)} ${c.pays}` : null, story.championPromo ? `${getNiveauLabel(story.championPromo)} pendant le tournoi` : null, c.universite || c.faculte].filter(Boolean).join(' · ')}
        </p>
        <p className="mt-1 text-[11px] text-white/50">Sacré le {story.crownedAt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Porto-Novo' })}</p>
      </section>

      {/* Finale */}
      <section className="rounded-3xl p-5 text-white" style={{ background: 'linear-gradient(135deg, #0a0806, #17120a)', border: `1px solid ${GOLD}66` }}>
        <h2 className="font-display text-sm font-extrabold uppercase tracking-wide" style={{ color: GOLD }}>La finale</h2>
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex items-center justify-between"><span className="font-bold">👑 {c.name}</span><span className="font-display font-extrabold tabular-nums" style={{ color: GOLD }}>{story.final.championScore}/10 · {story.final.championTime} s</span></div>
          {f && <div className="flex items-center justify-between"><span className="font-bold text-white/85">🥈 {f.name}</span><span className="font-display font-extrabold tabular-nums" style={{ color: CHROME }}>{story.final.finalistScore ?? '—'}/10 · {story.final.finalistTime ?? '—'} s</span></div>}
        </div>
        {story.final.decidedBy === 'TEMPS' && gap != null && gap > 0 && (
          <p className="mt-3 rounded-2xl px-3 py-2 text-xs text-white/80" style={{ background: 'rgba(242,193,78,0.08)' }}>
            Égalité au score : victoire au chronomètre, avec <b style={{ color: GOLD }}>{gap} seconde{gap > 1 ? 's' : ''} d&apos;avance</b>.
          </p>
        )}
      </section>

      {/* Route vers le titre */}
      <section className="rounded-3xl border border-line bg-slab p-5">
        <h2 className="font-display text-sm font-extrabold uppercase tracking-wide text-gold">La route vers le titre</h2>
        <p className="mb-4 mt-1 text-xs text-mute">{story.championTotal.good} bonnes réponses sur {story.championTotal.max} en {story.championPath.length} match{story.championPath.length > 1 ? 's' : ''}.</p>
        <PathList path={story.championPath} tone="gold" />
      </section>

      {/* Palmarès */}
      <section className="rounded-3xl border border-line bg-slab p-5">
        <h2 className="font-display text-sm font-extrabold uppercase tracking-wide text-gold">Palmarès</h2>
        <div className="mt-3 grid grid-cols-2 gap-2.5 text-center">
          {season && (
            <>
              <div className="rounded-2xl bg-slab-2 p-3"><p className="font-display text-lg font-extrabold tabular-nums text-ink">{season.xp.toLocaleString('fr-FR')}</p><p className="text-[11px] text-mute">XP · saison <span className="capitalize">{label}</span></p></div>
              <div className="rounded-2xl bg-slab-2 p-3"><p className="font-display text-lg font-extrabold tabular-nums text-ink">n°{season.rank}</p><p className="text-[11px] text-mute">Classement · saison <span className="capitalize">{label}</span></p></div>
            </>
          )}
          <div className="rounded-2xl bg-slab-2 p-3"><p className="font-display text-lg font-extrabold tabular-nums text-ink">{attempts ? Math.round((correct / attempts) * 100) : 0} %</p><p className="text-[11px] text-mute">Réussite · {correct}/{attempts} cas</p></div>
          <div className="rounded-2xl bg-slab-2 p-3"><p className="font-display text-lg font-extrabold tabular-nums text-ink">{duels?.duelsWon ?? 0}</p><p className="text-[11px] text-mute">Duels gagnés</p></div>
        </div>
        <p className="mt-2 text-[10px] text-mute">Réussite et duels : chiffres à ce jour ({today}), pas seulement pendant le tournoi.</p>
      </section>

      {/* Finaliste */}
      {f && (
        <section className="rounded-3xl p-5 text-white" style={{ background: 'linear-gradient(135deg, #14181c, #262c33)', border: '1px solid #c9ccd1' }}>
          <div className="flex items-center gap-3">
            <GoldAvatar imageUrl={f.imageUrl} initials={f.name.slice(0, 2).toUpperCase()} size={52} />
            <div className="min-w-0">
              <p className="font-display text-[10px] font-extrabold uppercase tracking-[0.2em]" style={{ color: CHROME }}>🥈 Finaliste du Grand Tournoi</p>
              <p className="truncate font-display text-lg font-black">{f.name}</p>
              <p className="text-[11px] text-white/60">{[f.pays ? `${getCountryFlag(f.pays)} ${f.pays}` : null, story.finalistPromo ? getNiveauLabel(story.finalistPromo) : null].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-white/80">
            {story.finalistTotal.good}/{story.finalistTotal.max} bonnes réponses sur l&apos;ensemble du tournoi
            {story.finalistTotal.good === story.finalistTotal.max && story.finalistTotal.max > 0
              ? story.final.decidedBy === 'TEMPS' ? ' : un parcours parfait, battu seulement au chronomètre en finale.' : ' : un parcours parfait.'
              : '.'}
          </p>
          <div className="mt-4"><PathList path={story.finalistPath} tone="silver" /></div>
          <Link href={`/etudiant/profil/${f.userId}`} className="mt-4 inline-block text-xs font-bold" style={{ color: CHROME }}>Voir son profil →</Link>
        </section>
      )}

      <div className="flex justify-between px-1 text-xs font-bold">
        <Link href="/etudiant/tournoi/temple" className="text-mala">← Temple des champions</Link>
        <Link href={`/etudiant/profil/${c.userId}`} className="text-gold">Profil du champion →</Link>
      </div>
    </div>
  );
}
