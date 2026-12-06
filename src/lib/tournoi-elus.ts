// ===== GRAND TOURNOI DE LA SAISON 1 : FENÊTRE « TU ES SÉLECTIONNÉ(E) » =====
// Les 2 premiers de chaque promotion de la saison 1 (SeasonResult « 2026-11 ») voient UNE fois, à la connexion,
// une fenêtre qui leur annonce leur qualification (fermeture possible seulement après 10 secondes).
// Même tri que la vidéo « Les 14 élus » : xp desc puis rang asc, xp > 0, ETUDIANT, VALIDE.
// Aucune nouvelle table : la fermeture est notée dans LeagueSetting (clé « vu:… »). Tout est NON BLOQUANT.
import prisma from '@/lib/prisma';

export const ELUS_SEASON = '2026-11';
const ELUS_PER_PROMO = 2;
const SHOW_UNTIL = new Date('2027-01-01T00:00:00+01:00'); // après cette date, la fenêtre ne s'ouvre plus
const SEEN_PREFIX = `vu:annonce-tournoi-elus:${ELUS_SEASON}:`;

export type TournoiElu = { place: number; anneeEtude: number; imageUrl: string | null };

/** La place (1 ou 2) du joueur dans sa promotion s'il est qualifié et n'a pas encore fermé la fenêtre, sinon null. */
export async function getTournoiEluAnnouncement(userId: string, anneeEtude: number | null): Promise<TournoiElu | null> {
  try {
    if (!anneeEtude || Date.now() >= SHOW_UNTIL.getTime()) return null;
    const seen = await prisma.leagueSetting.findUnique({ where: { key: `${SEEN_PREFIX}${userId}` }, select: { key: true } });
    if (seen) return null;
    const top = await prisma.seasonResult.findMany({
      where: { season: ELUS_SEASON, xp: { gt: 0 }, user: { anneeEtude, role: 'ETUDIANT', statut: 'VALIDE' } },
      orderBy: [{ xp: 'desc' }, { rank: 'asc' }],
      take: ELUS_PER_PROMO,
      select: { userId: true },
    });
    const i = top.findIndex((r) => r.userId === userId);
    if (i === -1) return null;
    const me = await prisma.user.findUnique({ where: { id: userId }, select: { imageUrl: true } }); // photo lue seulement pour les 14 qualifiés
    return { place: i + 1, anneeEtude, imageUrl: me?.imageUrl ?? null };
  } catch {
    return null;
  }
}

export async function markTournoiEluSeen(userId: string) {
  await prisma.leagueSetting.createMany({ data: [{ key: `${SEEN_PREFIX}${userId}`, value: new Date().toISOString() }], skipDuplicates: true });
}
