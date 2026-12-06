// ===== CLÔTURE DE SAISON (mensuelle) — logique commune au bouton du panel admin et à la tâche automatique =====
// Enregistre le grade final de chaque étudiant, notifie, offre le cadeau Légende (+10 000 UA de boutique),
// puis remet les XP à zéro. Conservé : comptes, flamme, vies, duels, badges, UA, boutique, LIGUES.
// Un même mois ne peut être clôturé qu'une seule fois.
import prisma from '@/lib/prisma';
import { getXpGrade, TOP_GRADE } from '@/lib/grades';
import { seasonLabel } from '@/lib/seasons';
import { pushMany } from '@/lib/notify';
import { creditUa } from '@/lib/league-profile';

const LEGEND_GIFT_UA = 10000;

export type CloseSeasonResult =
  | { ok: true; season: string; players: number; legends: number }
  | { ok: false; reason: 'deja-cloture'; message: string };

export async function closeSeason(season: string): Promise<CloseSeasonResult> {
  const already = await prisma.seasonResult.count({ where: { season } });
  if (already > 0) {
    return { ok: false, reason: 'deja-cloture', message: `Le mois ${seasonLabel(season)} a déjà été clôturé.` };
  }

  const students = await prisma.user.findMany({
    where: { role: 'ETUDIANT', xp: { gt: 0 } },
    orderBy: { xp: 'desc' },
    select: { id: true, xp: true },
  });

  // Classement avec égalités (mêmes XP = même rang)
  let rank = 0;
  let prevXp = -1;
  const rows = students.map((s, i) => {
    if (s.xp !== prevXp) { rank = i + 1; prevXp = s.xp; }
    const grade = getXpGrade(s.xp).current;
    return { userId: s.id, season, xp: s.xp, gradeIndex: grade.index, rank };
  });

  const label = seasonLabel(season);
  await prisma.$transaction(async (tx) => {
    if (rows.length > 0) {
      await tx.seasonResult.createMany({ data: rows, skipDuplicates: true });
      await tx.notification.createMany({
        data: rows.map(r => {
          const g = getXpGrade(r.xp).current;
          return {
            userId: r.userId,
            icon: '🏁',
            message: `Saison ${label} terminée ! Tu la termines ${g.icon} ${g.name} (n°${r.rank}). Une nouvelle saison commence : tes XP repartent à zéro, à toi de jouer !`,
          };
        }),
      });
    }
    // ⚡ Cadeau Légende : +10 000 UA de boutique (une seule fois par saison)
    for (const r of rows.filter(r => r.gradeIndex === TOP_GRADE.index)) {
      await creditUa(r.userId, LEGEND_GIFT_UA, 'LEGENDE', season, tx);
      await tx.notification.create({ data: {
        userId: r.userId, icon: '⚡',
        message: `Tu as terminé la saison ${label} Légende Immortelle ! Cadeau : +${LEGEND_GIFT_UA.toLocaleString('fr-FR')} UA dans ta boutique, et l'insigne ⚡ de Légende sur ton profil pour toujours.`,
      } });
    }
    await tx.user.updateMany({ where: { role: 'ETUDIANT' }, data: { xp: 0 } });
  }, { timeout: 60000 });

  // Même annonce sur les téléphones (après la clôture, jamais bloquant)
  await pushMany(rows.map(r => r.userId), `Saison ${label} terminée ! Découvre ton grade final. Une nouvelle saison commence : à toi de jouer !`, '🏁', { url: '/etudiant/grades' });

  return { ok: true, season, players: rows.length, legends: rows.filter(r => r.gradeIndex === TOP_GRADE.index).length };
}
