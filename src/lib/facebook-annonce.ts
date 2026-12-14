// Fenêtre « Abonne-toi à notre page Facebook » : montrée UNE fois à chaque joueur, puis plus jamais
// (clé « vu » enregistrée côté serveur, même méthode que les autres annonces de l'accueil).
import prisma from '@/lib/prisma';

const KEY = (userId: string) => `vu:facebook-page:${userId}`;

export async function shouldShowFacebookAnnouncement(userId: string): Promise<boolean> {
  try {
    const seen = await prisma.leagueSetting.findUnique({ where: { key: KEY(userId) }, select: { key: true } });
    return !seen;
  } catch {
    return false;
  }
}

export async function markFacebookAnnouncementSeen(userId: string) {
  await prisma.leagueSetting.createMany({ data: [{ key: KEY(userId), value: new Date().toISOString() }], skipDuplicates: true });
}
