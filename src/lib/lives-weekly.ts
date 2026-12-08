// Chaque fin de semaine (tâche du dimanche soir, lundi 0 h 05 à Niamey) : les vies de tout le monde reviennent à 10.
// Ceux qui ont plus de 10 vies (bonus d'invitation) les gardent. Sans risque si la tâche passe deux fois.
import prisma from '@/lib/prisma';
import { MAX_LIVES } from '@/lib/lives';

export async function refillLivesWeekly(): Promise<number> {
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
