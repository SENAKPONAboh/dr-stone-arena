// Chaque début de semaine (lundi 0 h 05 à Niamey) : les vies de tout le monde reviennent à 10.
// Ceux qui ont plus de 10 vies (bonus d'invitation) les gardent.
// Lancée par la tâche du dimanche ET, par sécurité, avec la clôture des ligues (première action de la semaine),
// car GitHub Actions saute parfois la tâche planifiée (nuit du 13 au 14 déc. 2026 : jamais lancée).
// Une seule fois par semaine : un réglage « lives:<semaine> » empêche de remettre les vies deux fois.
import prisma from '@/lib/prisma';
import { MAX_LIVES } from '@/lib/lives';
import { weekKey } from '@/lib/league';

export async function refillLivesWeekly(week: string = weekKey()): Promise<number> {
  const claimed = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`lives-refill:${week}`}))`;
    const done = await tx.leagueSetting.findUnique({ where: { key: `lives:${week}` } });
    if (done) return false;
    await tx.leagueSetting.create({ data: { key: `lives:${week}`, value: new Date().toISOString() } });
    return true;
  });
  if (!claimed) return 0;

  const low = await prisma.user.findMany({ where: { lives: { lt: MAX_LIVES } }, select: { id: true, role: true } });
  if (low.length === 0) return 0;
  await prisma.user.updateMany({ where: { id: { in: low.map(u => u.id) } }, data: { lives: MAX_LIVES, lastLifeLostAt: null } });
  const students = low.filter(u => u.role === 'ETUDIANT');
  if (students.length) {
    await prisma.notification.createMany({
      data: students.map(u => ({ userId: u.id, icon: '❤️', message: `Nouvelle semaine : tes vies sont revenues à ${MAX_LIVES}. Bonne garde !` })),
    });
  }
  return low.length;
}

/** Filet de sécurité : remet les vies de la semaine si ce n'est pas encore fait (appel léger, verrouillé). */
/** Renvoie true si la remise vient d'être faite pendant cet appel (relire alors les vies de l'utilisateur). */
export async function refillLivesIfNeeded(): Promise<boolean> {
  try {
    const week = weekKey();
    const done = await prisma.leagueSetting.findUnique({ where: { key: `lives:${week}` } });
    if (done) return false;
    await refillLivesWeekly(week);
    return true;
  } catch (e) {
    console.error('Vies (remise de la semaine) :', e);
    return false;
  }
}
