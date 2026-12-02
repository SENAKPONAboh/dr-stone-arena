// ===== ANIMATION « BIENVENUE DANS LA SAISON N » =====
// Après chaque clôture de saison (panel admin → Saison), chaque étudiant voit UNE fois l'animation
// à sa première visite de l'accueil. Le numéro de saison = nombre de mois clôturés + 1
// (1re clôture, novembre 2026 → « Saison 2 »).
// Vu noté dans LeagueSetting (clé « vu:annonce-saison:<mois>:<id> »), sans nouvelle table. Non bloquant.
import prisma from '@/lib/prisma';
import { XP_GRADES } from '@/lib/grades';

export type SeasonWelcome = {
  closedSeason: string;   // mois clôturé, ex. "2026-11"
  number: number;         // numéro de la nouvelle saison
  monthLabel: string;     // « Décembre 2026 »
  legends: number;        // nombre de Légendes Immortelles du mois clôturé
  isLegend: boolean;      // ce joueur en fait partie
  leagueTier: number | null;
};

const seenKey = (season: string, userId: string) => `vu:annonce-saison:${season}:${userId}`;

function nextMonthLabel(season: string) {
  const [y, m] = season.split('-').map(Number);
  const label = new Date(Date.UTC(y, m, 1)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export async function getSeasonWelcome(userId: string): Promise<SeasonWelcome | null> {
  try {
    const seasons = await prisma.seasonResult.groupBy({ by: ['season'], orderBy: { season: 'desc' } });
    if (seasons.length === 0) return null;
    const closedSeason = seasons[0].season;
    const seen = await prisma.leagueSetting.findUnique({ where: { key: seenKey(closedSeason, userId) }, select: { key: true } });
    if (seen) return null;
    const top = XP_GRADES.length - 1;
    const [legends, mine, league] = await Promise.all([
      prisma.seasonResult.count({ where: { season: closedSeason, gradeIndex: top } }),
      prisma.seasonResult.findUnique({ where: { userId_season: { userId, season: closedSeason } }, select: { gradeIndex: true } }),
      prisma.leagueProfile.findUnique({ where: { userId }, select: { tier: true } }).catch(() => null),
    ]);
    return {
      closedSeason, number: seasons.length + 1, monthLabel: nextMonthLabel(closedSeason),
      legends, isLegend: mine?.gradeIndex === top, leagueTier: league?.tier ?? null,
    };
  } catch {
    return null;
  }
}

export async function markSeasonWelcomeSeen(userId: string, season: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(season)) return;
  await prisma.leagueSetting.createMany({ data: [{ key: seenKey(season, userId), value: new Date().toISOString() }], skipDuplicates: true });
}
