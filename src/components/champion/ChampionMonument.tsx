import Link from 'next/link';
import { getReigningChampion } from '@/lib/champion';
import { seasonLabel } from '@/lib/seasons';
import prisma from '@/lib/prisma';

// 🗿 Monument du Grand Champion EN TITRE, dans l'Arène : piédestal, couronne, médaillon, nom, édition.
// Permanent ; il change tout seul au prochain sacre (lu dans les vraies finales). SVG statique + un reflet CSS léger.
const GOLD = '#f2c14e';
const CHROME = '#d7dadf';

export default async function ChampionMonument() {
  const reigning = await getReigningChampion();
  if (!reigning) return null;
  const c = await prisma.user.findUnique({ where: { id: reigning.championId }, select: { pseudo: true, prenom: true, nom: true, imageUrl: true } }).catch(() => null);
  if (!c) return null;
  const name = c.pseudo || `${c.prenom} ${c.nom}`;
  const label = seasonLabel(reigning.edition);
  const initials = name.slice(0, 2).toUpperCase();

  return (
    <Link href={`/etudiant/tournoi/temple/${reigning.edition}`} aria-label={`Monument de ${name}, Grand Champion du Grand Tournoi de ${label}. Voir son parcours`}
      className="relative block overflow-hidden rounded-3xl transition-transform active:scale-[0.98]"
      style={{ background: 'radial-gradient(110% 80% at 50% 10%, #2a1f08 0%, #0f0b05 55%, #050403 100%)', border: `1.5px solid ${GOLD}`, boxShadow: `inset 0 0 0 1px ${CHROME}26, 0 0 30px ${GOLD}22` }}>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-[#fff6d6]/10 animate-shimmer" />
      <div className="relative flex items-center gap-3 p-4">
        <svg viewBox="0 0 120 150" className="h-[150px] w-[120px] shrink-0" role="img" aria-hidden>
          <defs>
            <linearGradient id="mn-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff6d6" /><stop offset="45%" stopColor={GOLD} /><stop offset="100%" stopColor="#8a5c10" />
            </linearGradient>
            <linearGradient id="mn-chrome" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6b7077" /><stop offset="50%" stopColor="#f4f5f7" /><stop offset="100%" stopColor="#6b7077" />
            </linearGradient>
            <linearGradient id="mn-stone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e1a14" /><stop offset="100%" stopColor="#07060a" />
            </linearGradient>
            <clipPath id="mn-medal"><circle cx="60" cy="58" r="27" /></clipPath>
            <radialGradient id="mn-halo"><stop offset="0%" stopColor={GOLD} stopOpacity="0.45" /><stop offset="100%" stopColor={GOLD} stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="60" cy="58" r="52" fill="url(#mn-halo)" />
          {/* Couronne */}
          <path d="M40 26 L43 10 L51 18 L60 4 L69 18 L77 10 L80 26 Z" fill="url(#mn-gold)" stroke="#0a0806" strokeWidth="1" strokeLinejoin="round" />
          <rect x="40" y="24" width="40" height="5" rx="1.5" fill="#0a0806" stroke="url(#mn-chrome)" strokeWidth="1" />
          <circle cx="60" cy="5" r="2" fill="#fff6d6" />
          {/* Médaillon */}
          <circle cx="60" cy="58" r="31" fill="url(#mn-gold)" />
          <circle cx="60" cy="58" r="29" fill="#0a0806" stroke="url(#mn-chrome)" strokeWidth="1.2" />
          {c.imageUrl
            ? <image href={c.imageUrl} x="33" y="31" width="54" height="54" clipPath="url(#mn-medal)" preserveAspectRatio="xMidYMid slice" />
            : <text x="60" y="66" textAnchor="middle" fontSize="22" fontWeight="900" fill={GOLD}>{initials}</text>}
          {/* Piédestal */}
          <path d="M34 94 H86 L82 104 H38 Z" fill="url(#mn-gold)" />
          <rect x="30" y="104" width="60" height="30" rx="2" fill="url(#mn-stone)" stroke={GOLD} strokeWidth="1" />
          <rect x="33" y="107" width="54" height="24" rx="1" fill="none" stroke="url(#mn-chrome)" strokeWidth="0.6" opacity="0.7" />
          <text x="60" y="117" textAnchor="middle" fontSize="6.5" fontWeight="800" letterSpacing="1" fill={GOLD}>GRAND</text>
          <text x="60" y="126" textAnchor="middle" fontSize="6.5" fontWeight="800" letterSpacing="1" fill={GOLD}>CHAMPION</text>
          <rect x="24" y="134" width="72" height="8" rx="1.5" fill="url(#mn-gold)" />
          <rect x="18" y="142" width="84" height="6" rx="1.5" fill="#0a0806" stroke={GOLD} strokeWidth="0.8" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[10px] font-extrabold uppercase tracking-[0.25em]" style={{ color: CHROME }}>Monument de l&apos;Arène</p>
          <p className="mt-1 font-display text-lg font-black leading-tight"
            style={{ background: 'linear-gradient(180deg, #fff6d6 0%, #f2c14e 55%, #b8860b 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
            {name}
          </p>
          <p className="mt-1 text-xs font-bold" style={{ color: GOLD }}>Champion du Grand Tournoi</p>
          <p className="text-xs capitalize text-white/65">Édition {label}</p>
          <p className="mt-2 text-[11px] font-bold" style={{ color: CHROME }}>Voir son parcours →</p>
        </div>
      </div>
    </Link>
  );
}
