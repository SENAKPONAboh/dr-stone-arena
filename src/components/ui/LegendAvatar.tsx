// Photo de profil d'un joueur qui a terminé au moins une saison « Légende Immortelle » :
// l'insigne de Légende (avec ses éclairs) est posé en bas à droite de la photo, avec « ×N ».
// Pour les autres joueurs, la photo est affichée telle quelle.
import GradeInsignia from '@/components/ui/GradeInsignia';
import { TOP_GRADE } from '@/lib/grades';

export default function LegendAvatar({ count, size, children, className = '' }: {
  count?: number; size: number; children: React.ReactNode; className?: string;
}) {
  if (!count || count < 1) return <>{children}</>;
  const badge = Math.max(16, Math.round(size * 0.46));
  const big = size >= 64;
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {children}
      <span className="pointer-events-none absolute flex items-end" style={{ right: -badge * 0.45, bottom: -badge * 0.12 }}
        title={`Légende Immortelle atteinte ${count} fois en fin de saison`}>
        <GradeInsignia grade={TOP_GRADE} size={badge} animated={big} />
        <span className={`-ml-1 rounded-full font-display font-black leading-none text-white ${big ? 'px-1.5 py-0.5 text-[11px]' : 'px-1 py-px text-[8px]'}`}
          style={{ background: 'linear-gradient(135deg, #5b21b6, #8b5cf6)', boxShadow: '0 0 6px rgba(139,92,246,0.9)' }}>
          ×{count}
        </span>
      </span>
    </span>
  );
}
