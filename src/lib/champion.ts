// ===== GRAND TOURNOI : CÉLÉBRATION DES CHAMPIONS (réutilisable à chaque édition, rien n'est écrit en dur pour un joueur) =====
// Sources (aucune nouvelle table) :
//  - LeagueSetting « grand-tournoi:<édition> »  : statut + championId (écrit par le moteur, lib/grand-tournoi.ts)
//  - GrandTournoiMatch / GrandTournoiSeat       : finale, finaliste, scores, temps, parcours
//  - LeagueSetting « gt-celebration:<édition> » : récompenses remises + date de publication de l'annonce (écrit ici)
//  - LeagueSetting « vu:gt-celebration:<édition>:<userId> » : annonce déjà vue par ce joueur
//  - LeagueSetting « gt-presence:<édition> »    : dernière présence du champion en titre (au plus 1 écriture / 5 min)
// Trois statuts à ne pas confondre :
//  - champion HISTORIQUE : vainqueur d'une édition (titre « Champion du Grand Tournoi » gardé à vie, Temple, trophées) ;
//  - champion EN TITRE   : vainqueur de la DERNIÈRE édition terminée (seul à porter le cadre « Couronne du Grand Champion ») ;
//  - FINALISTE           : perdant de la finale d'une édition (titre « Finaliste du Grand Tournoi » gardé à vie).
import prisma from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import { CHAMPION_TITLE_KEY, FINALIST_TITLE_KEY, CHAMPION_FRAME_KEY } from '@/lib/personnalisation-data';

type Tx = Prisma.TransactionClient;

export const CELEBRATION_DAYS = 14;   // fenêtre d'annonce + bannière d'accueil, à compter de la publication
export const PRESENCE_DAYS = 7;       // « le Grand Champion est dans l'Arène », à compter de la finale
export const PRESENCE_FRESH_MIN = 15; // vu il y a moins de 15 min = présent
export const PRESENCE_WRITE_MIN = 5;  // au plus une écriture toutes les 5 min
export const DEFAULT_CHAMPION_UA = 100_000;
export const DEFAULT_FINALIST_UA = 50_000;

const GT_PREFIX = 'grand-tournoi:';
const celebrationKey = (edition: string) => `gt-celebration:${edition}`;
const seenKey = (edition: string, userId: string) => `vu:gt-celebration:${edition}:${userId}`;
const presenceKey = (edition: string) => `gt-presence:${edition}`;
export const uaReference = (edition: string, who: 'CHAMPION' | 'FINALIST') => `GT-${edition}-${who}`;

const DAY = 86400000;

// ---------- Éditions couronnées ----------
export type CrownedEdition = {
  edition: string;
  championId: string;
  finalistId: string | null;
  crownedAt: Date;              // fin de la journée de finale (heure de fermeture du match)
  final: { championScore: number; championTime: number; finalistScore: number | null; finalistTime: number | null; decidedBy: string | null };
};

/** Toutes les éditions terminées avec un champion, de la plus récente à la plus ancienne. */
export async function getCrownedEditions(): Promise<CrownedEdition[]> {
  try {
    const rows = await prisma.leagueSetting.findMany({ where: { key: { startsWith: GT_PREFIX } } });
    const crowned = rows.flatMap((r) => {
      const edition = r.key.slice(GT_PREFIX.length);
      if (!/^\d{4}-\d{2}$/.test(edition)) return [];
      try {
        const v = JSON.parse(r.value);
        return v?.status === 'TERMINE' && typeof v.championId === 'string' ? [{ edition, championId: v.championId as string }] : [];
      } catch { return []; }
    });
    if (crowned.length === 0) return [];
    const finals = await prisma.grandTournoiMatch.findMany({
      where: { edition: { in: crowned.map((c) => c.edition) }, round: 'F' },
      include: { seats: { select: { userId: true, score: true, totalTime: true } } },
    });
    return crowned.map((c) => {
      const f = finals.find((m) => m.edition === c.edition);
      const me = f?.seats.find((s) => s.userId === c.championId);
      const other = f?.seats.find((s) => s.userId !== c.championId) ?? null;
      return {
        edition: c.edition,
        championId: c.championId,
        finalistId: other?.userId ?? null,
        crownedAt: f?.closesAt ?? new Date(0),
        final: { championScore: me?.score ?? 0, championTime: me?.totalTime ?? 0, finalistScore: other?.score ?? null, finalistTime: other?.totalTime ?? null, decidedBy: f?.decidedBy ?? null },
      };
    }).sort((a, b) => b.edition.localeCompare(a.edition));
  } catch {
    return [];
  }
}

/** Champion EN TITRE : celui de la dernière édition terminée (ou null). */
export async function getReigningChampion(): Promise<CrownedEdition | null> {
  return (await getCrownedEditions())[0] ?? null;
}

// ---------- État de la célébration (récompenses + publication) ----------
export type RewardLine = { userId: string; ua: number; uaReference: string; uaAt: string | null; uaAlready?: boolean };
export type CelebrationState = {
  rewards?: {
    at: string;
    by: string;
    champion: RewardLine & { premiumUntil: string | null; premiumTier: number | null; premiumAt: string | null };
    finalist: (RewardLine & { titleAt: string | null }) | null;
  };
  publishedAt?: string;
  notified?: number;
};

export async function getCelebrationState(edition: string, db: Tx | typeof prisma = prisma): Promise<CelebrationState> {
  try {
    const row = await db.leagueSetting.findUnique({ where: { key: celebrationKey(edition) } });
    return row ? (JSON.parse(row.value) as CelebrationState) : {};
  } catch {
    return {};
  }
}

async function saveCelebrationState(edition: string, state: CelebrationState, db: Tx) {
  const value = JSON.stringify(state);
  await db.leagueSetting.upsert({ where: { key: celebrationKey(edition) }, create: { key: celebrationKey(edition), value }, update: { value } });
}

// ---------- Distinctions (non financières) : appliquées automatiquement au couronnement ----------
async function itemIdByKey(key: string, db: Tx | typeof prisma = prisma): Promise<string | null> {
  const item = await db.shopItem.findFirst({ where: { effectKey: key }, select: { id: true } });
  return item?.id ?? null;
}

/**
 * Cadre du champion EN TITRE + titre du finaliste. Idempotent : peut être relancé sans effet de bord.
 * - le cadre n'est transféré que si `edition` est bien la dernière édition terminée (on ne le rend jamais à un ancien champion) ;
 * - le cadre est retiré (inventaire + équipement) à tout autre joueur : un seul porteur à la fois ;
 * - le titre de finaliste est donné, et équipé seulement si le finaliste n'a encore aucun titre (on n'écrase pas son choix).
 */
export async function applyCrowningHonors(edition: string): Promise<{ frame: boolean; finalistTitle: boolean }> {
  const { getOrCreatePersonalisationCatalog } = await import('@/lib/personnalisation');
  await getOrCreatePersonalisationCatalog(); // crée les nouveaux objets exclusifs s'ils manquent (invisibles en boutique)
  const reigning = await getReigningChampion();
  const all = await getCrownedEditions();
  const ed = all.find((e) => e.edition === edition);
  if (!ed) return { frame: false, finalistTitle: false };

  const [frameId, finalistTitleId] = await Promise.all([itemIdByKey(CHAMPION_FRAME_KEY), itemIdByKey(FINALIST_TITLE_KEY)]);
  let frame = false, finalistTitle = false;

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'gt-honors'}))`;
    if (frameId && reigning?.edition === edition) {
      // Un seul porteur : on retire le cadre aux autres (l'ancien champion garde son titre, ses trophées et le Temple)
      await tx.userInventory.deleteMany({ where: { itemId: frameId, userId: { not: ed.championId } } });
      await tx.user.updateMany({ where: { activeFrameId: CHAMPION_FRAME_KEY, id: { not: ed.championId } }, data: { activeFrameId: null } });
      await tx.userInventory.upsert({
        where: { userId_itemId: { userId: ed.championId, itemId: frameId } },
        create: { userId: ed.championId, itemId: frameId, quantity: 1 },
        update: {},
      });
      await tx.user.update({ where: { id: ed.championId }, data: { activeFrameId: CHAMPION_FRAME_KEY } });
      frame = true;
    }
    if (finalistTitleId && ed.finalistId) {
      await tx.userInventory.upsert({
        where: { userId_itemId: { userId: ed.finalistId, itemId: finalistTitleId } },
        create: { userId: ed.finalistId, itemId: finalistTitleId, quantity: 1 },
        update: {},
      });
      await tx.user.updateMany({ where: { id: ed.finalistId, activeTitleId: null }, data: { activeTitleId: FINALIST_TITLE_KEY } });
      finalistTitle = true;
    }
  }, { timeout: 30000 });
  return { frame, finalistTitle };
}

// ---------- Récompenses (UA de boutique + Premium) : action admin, une seule fois par édition et par bénéficiaire ----------
export type RewardPlan = {
  edition: string;
  champion: { userId: string; name: string; ua: number; premiumTier: number | null; premiumExpiresAt: string | null; isPremium: boolean };
  finalist: { userId: string; name: string; ua: number } | null;
  premiumUntilDefault: string; // AAAA-MM-JJ proposé (fin d'abonnement actuelle + 30 jours, ou aujourd'hui + 30 jours)
};

const niameyDay = (d: Date) => new Date(d.getTime() + 3600000).toISOString().slice(0, 10);
/** Fin de journée (23:59:59, heure de Niamey) d'un jour « AAAA-MM-JJ ». */
export const endOfNiameyDay = (day: string) => new Date(`${day}T23:59:59+01:00`);

export async function getRewardPlan(edition: string): Promise<RewardPlan | null> {
  const ed = (await getCrownedEditions()).find((e) => e.edition === edition);
  if (!ed) return null;
  const users = await prisma.user.findMany({
    where: { id: { in: [ed.championId, ...(ed.finalistId ? [ed.finalistId] : [])] } },
    select: { id: true, pseudo: true, prenom: true, nom: true, isPremium: true, premiumTier: true, premiumExpiresAt: true },
  });
  const c = users.find((u) => u.id === ed.championId);
  if (!c) return null;
  const f = ed.finalistId ? users.find((u) => u.id === ed.finalistId) ?? null : null;
  const active = c.isPremium && c.premiumExpiresAt && c.premiumExpiresAt.getTime() > Date.now();
  // Prolongation d'un mois : on part de la date de fin affichée (jour UTC de l'échéance actuelle), sinon d'aujourd'hui
  const baseDay = active ? c.premiumExpiresAt!.toISOString().slice(0, 10) : niameyDay(new Date());
  const premiumUntilDefault = new Date(Date.parse(`${baseDay}T12:00:00Z`) + 30 * DAY).toISOString().slice(0, 10);
  return {
    edition,
    champion: { userId: c.id, name: c.pseudo || `${c.prenom} ${c.nom}`, ua: DEFAULT_CHAMPION_UA, premiumTier: c.premiumTier, premiumExpiresAt: c.premiumExpiresAt?.toISOString() ?? null, isPremium: !!active },
    finalist: f ? { userId: f.id, name: f.pseudo || `${f.prenom} ${f.nom}`, ua: DEFAULT_FINALIST_UA } : null,
    premiumUntilDefault,
  };
}

export type RewardResult = { ok: true; state: CelebrationState; credited: { champion: boolean; finalist: boolean; premium: boolean }; honors: { frame: boolean; finalistTitle: boolean } | null } | { ok: false; message: string };

/**
 * Remet les récompenses d'une édition. Sûr contre le double clic, le rafraîchissement et les requêtes simultanées :
 * verrou advisory par édition (attente, pas d'échec) + vérification dans l'historique UaLedger de la référence
 * « GT-<édition>-CHAMPION / FINALIST » pour CE bénéficiaire avant tout versement. UA de BOUTIQUE uniquement
 * (LeagueProfile.ua via creditUa) : le portefeuille Élite (User.uaBalance) n'est jamais touché.
 */
export async function grantTournamentRewards(input: {
  edition: string; adminId: string; championUa: number; finalistUa: number; premiumUntil: string;
}): Promise<RewardResult> {
  const { edition, adminId } = input;
  const championUa = Math.round(input.championUa);
  const finalistUa = Math.round(input.finalistUa);
  if (!Number.isFinite(championUa) || championUa < 0 || championUa > 1_000_000) return { ok: false, message: 'Montant champion invalide.' };
  if (!Number.isFinite(finalistUa) || finalistUa < 0 || finalistUa > 1_000_000) return { ok: false, message: 'Montant finaliste invalide.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.premiumUntil)) return { ok: false, message: 'Date de fin Premium invalide.' };

  const ed = (await getCrownedEditions()).find((e) => e.edition === edition);
  if (!ed) return { ok: false, message: "Cette édition n'est pas terminée ou n'a pas de champion." };

  const { creditUa } = await import('@/lib/league-profile');
  const credited = { champion: false, finalist: false, premium: false };
  const now = new Date();
  let premiumMessage: string | null = null;

  const state = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'gt-rewards:' + edition}))`;

    // Le résultat officiel est relu SOUS le verrou : le champion doit être le vainqueur de la finale
    const config = await tx.leagueSetting.findUnique({ where: { key: GT_PREFIX + edition } });
    const v = config ? JSON.parse(config.value) : null;
    const final = await tx.grandTournoiMatch.findFirst({ where: { edition, round: 'F' }, include: { seats: { select: { userId: true } } } });
    if (!v || v.status !== 'TERMINE' || v.championId !== ed.championId || !final || final.status !== 'TERMINE' || final.winnerId !== ed.championId) {
      throw new Error('RESULTAT_INCOHERENT');
    }
    const finalistId = final.seats.find((s) => s.userId !== ed.championId)?.userId ?? null;

    const st = await getCelebrationState(edition, tx);
    const refC = uaReference(edition, 'CHAMPION');
    const refF = uaReference(edition, 'FINALIST');
    const [doneC, doneF] = await Promise.all([
      tx.uaLedger.findFirst({ where: { userId: ed.championId, reference: refC } }),
      finalistId ? tx.uaLedger.findFirst({ where: { userId: finalistId, reference: refF } }) : Promise.resolve(null),
    ]);

    // UA champion
    let champUaAt = doneC?.createdAt.toISOString() ?? null;
    if (!doneC && championUa > 0) {
      await creditUa(ed.championId, championUa, 'TOURNOI', refC, tx);
      champUaAt = now.toISOString(); credited.champion = true;
    }
    // UA finaliste
    let finUaAt = doneF?.createdAt.toISOString() ?? null;
    if (finalistId && !doneF && finalistUa > 0) {
      await creditUa(finalistId, finalistUa, 'TOURNOI', refF, tx);
      finUaAt = now.toISOString(); credited.finalist = true;
    }

    // Premium du champion : une seule fois, on prolonge sans jamais raccourcir ni baisser le niveau
    let premiumUntil = st.rewards?.champion.premiumUntil ?? null;
    let premiumTier = st.rewards?.champion.premiumTier ?? null;
    let premiumAt = st.rewards?.champion.premiumAt ?? null;
    if (!premiumAt) {
      const u = await tx.user.findUnique({ where: { id: ed.championId }, select: { isPremium: true, premiumTier: true, premiumExpiresAt: true } });
      if (!u) throw new Error('CHAMPION_INTROUVABLE');
      const target = endOfNiameyDay(input.premiumUntil);
      const current = u.isPremium && u.premiumExpiresAt ? u.premiumExpiresAt : null;
      if (target.getTime() <= now.getTime()) throw new Error('PREMIUM_PASSE');
      const until = current && current.getTime() > target.getTime() ? current : target; // jamais plus court qu'aujourd'hui
      const tier = u.isPremium && u.premiumTier ? u.premiumTier : 3;                      // même niveau (III par défaut)
      await tx.user.update({ where: { id: ed.championId }, data: { isPremium: true, premiumTier: tier, premiumExpiresAt: until } });
      premiumUntil = until.toISOString(); premiumTier = tier; premiumAt = now.toISOString(); credited.premium = true;
      premiumMessage = `Premium ${['', 'I', 'II', 'III'][tier] ?? tier} prolongé jusqu'au ${until.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Porto-Novo' })}`;
    }

    const next: CelebrationState = {
      ...st,
      rewards: {
        at: st.rewards?.at ?? now.toISOString(),
        by: st.rewards?.by ?? adminId,
        champion: { userId: ed.championId, ua: doneC?.amount ?? (credited.champion ? championUa : 0), uaReference: refC, uaAt: champUaAt, uaAlready: !!doneC, premiumUntil, premiumTier, premiumAt },
        finalist: finalistId ? { userId: finalistId, ua: doneF?.amount ?? (credited.finalist ? finalistUa : 0), uaReference: refF, uaAt: finUaAt, uaAlready: !!doneF, titleAt: st.rewards?.finalist?.titleAt ?? now.toISOString() } : null,
      },
    };
    await saveCelebrationState(edition, next, tx);

    // Message personnel dans la cloche, seulement pour ce qui vient VRAIMENT d'être versé
    const lines: string[] = [];
    if (credited.champion) lines.push(`+${championUa.toLocaleString('fr-FR')} UA de boutique`);
    if (premiumMessage) lines.push(premiumMessage);
    if (lines.length) await tx.notification.create({ data: { userId: ed.championId, icon: '👑', message: `👑 Récompenses du Grand Champion : ${lines.join(' · ')}. Ton cadre « Couronne du Grand Champion » est équipé !` } });
    if (credited.finalist && finalistId) await tx.notification.create({ data: { userId: finalistId, icon: '🥈', message: `🥈 Récompense du finaliste du Grand Tournoi : +${finalistUa.toLocaleString('fr-FR')} UA de boutique et le titre « Finaliste du Grand Tournoi ». Bravo pour ton parcours !` } });
    return next;
  }, { timeout: 60000 }).catch((e: any) => {
    const map: Record<string, string> = {
      RESULTAT_INCOHERENT: "Le résultat officiel ne correspond pas (champion ≠ vainqueur de la finale). Rien n'a été versé.",
      CHAMPION_INTROUVABLE: "Compte du champion introuvable. Rien n'a été versé.",
      PREMIUM_PASSE: "La date de fin Premium est déjà passée. Rien n'a été versé.",
    };
    return { error: map[e?.message] ?? `Erreur serveur : ${e?.message ?? e}. Rien n'a été versé.` };
  });

  if ('error' in state) return { ok: false, message: String(state.error) };

  // Distinctions (cadre du champion en titre, titre du finaliste) : idempotentes, hors transaction financière
  const honors = await applyCrowningHonors(edition).catch((e) => { console.error('Distinctions du Grand Tournoi (non bloquant) :', e); return null; });
  return { ok: true, state, credited, honors };
}

// ---------- Annonce officielle : une seule fois par édition ----------
export const officialMessage = (championName: string) =>
  `👑 ${championName} est le grand champion du Grand Tournoi de Dr Stone Arena ! Découvrez son parcours exceptionnel.`;

/**
 * Publie l'annonce : date de publication + notification dans la cloche de TOUS les étudiants validés, dans une seule
 * transaction verrouillée (jamais deux fois). Renvoie la liste des destinataires pour l'envoi push, à faire en arrière-plan.
 */
export async function publishCelebration(edition: string): Promise<{ ok: true; already: boolean; recipients: string[]; message: string } | { ok: false; message: string }> {
  const ed = (await getCrownedEditions()).find((e) => e.edition === edition);
  if (!ed) return { ok: false, message: "Cette édition n'est pas terminée." };
  const champ = await prisma.user.findUnique({ where: { id: ed.championId }, select: { pseudo: true, prenom: true, nom: true } });
  if (!champ) return { ok: false, message: 'Champion introuvable.' };
  const message = officialMessage(champ.pseudo || `${champ.prenom} ${champ.nom}`);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'gt-publish:' + edition}))`;
    const st = await getCelebrationState(edition, tx);
    if (st.publishedAt) return { ok: true as const, already: true, recipients: [], message };
    const students = await tx.user.findMany({ where: { role: 'ETUDIANT', statut: 'VALIDE' }, select: { id: true } });
    const ids = students.map((s) => s.id);
    if (ids.length) await tx.notification.createMany({ data: ids.map((userId) => ({ userId, icon: '👑', message })) });
    await saveCelebrationState(edition, { ...st, publishedAt: new Date().toISOString(), notified: ids.length }, tx);
    return { ok: true as const, already: false, recipients: ids, message };
  }, { timeout: 60000 });
}

// ---------- Fenêtre de célébration (accueil) ----------
export type CelebrationWindow = { edition: string; publishedAt: Date; until: Date };

/** Célébration en cours (publiée il y a moins de 14 jours, pour la dernière édition) ou null. */
export async function getActiveCelebration(): Promise<CelebrationWindow | null> {
  const reigning = await getReigningChampion();
  if (!reigning) return null;
  const st = await getCelebrationState(reigning.edition);
  if (!st.publishedAt) return null;
  const publishedAt = new Date(st.publishedAt);
  const until = new Date(publishedAt.getTime() + CELEBRATION_DAYS * DAY);
  return Date.now() < until.getTime() ? { edition: reigning.edition, publishedAt, until } : null;
}

export async function hasSeenCelebration(edition: string, userId: string): Promise<boolean> {
  const row = await prisma.leagueSetting.findUnique({ where: { key: seenKey(edition, userId) }, select: { key: true } }).catch(() => null);
  return !!row;
}

export async function markCelebrationSeen(edition: string, userId: string) {
  await prisma.leagueSetting.createMany({ data: [{ key: seenKey(edition, userId), value: new Date().toISOString() }], skipDuplicates: true });
}

// ---------- Récit d'une édition (Temple, fenêtre, bannière) ----------
export type PathMatch = { round: string; label: string; date: Date; score: number; time: number; opponentId: string | null; opponentName: string; opponentScore: number | null; opponentTime: number | null; won: boolean; decidedBy: string | null };
export type PlayerCard = { userId: string; name: string; imageUrl: string | null; pays: string | null; anneeEtude: number | null; universite: string | null; faculte: string | null; activeFrameId: string | null; activeTitleId: string | null };
export type EditionStory = CrownedEdition & {
  champion: PlayerCard; finalist: PlayerCard | null;
  championPath: PathMatch[]; finalistPath: PathMatch[];
  championPromo: number | null; finalistPromo: number | null; // promotion AU MOMENT du tournoi (place enregistrée)
  championTotal: { good: number; max: number }; finalistTotal: { good: number; max: number };
};

const CARD_SELECT = { id: true, pseudo: true, prenom: true, nom: true, imageUrl: true, pays: true, anneeEtude: true, universite: true, faculte: true, activeFrameId: true, activeTitleId: true } as const;
const toCard = (u: { id: string; pseudo: string | null; prenom: string; nom: string; imageUrl: string | null; pays: string | null; anneeEtude: number | null; universite: string | null; faculte: string | null; activeFrameId: string | null; activeTitleId: string | null }): PlayerCard =>
  ({ userId: u.id, name: u.pseudo || `${u.prenom} ${u.nom}`, imageUrl: u.imageUrl, pays: u.pays, anneeEtude: u.anneeEtude, universite: u.universite, faculte: u.faculte, activeFrameId: u.activeFrameId, activeTitleId: u.activeTitleId });

async function playerPath(edition: string, userId: string, names: Map<string, string>): Promise<PathMatch[]> {
  const { roundOf } = await import('@/lib/grand-tournoi');
  const seats = await prisma.grandTournoiSeat.findMany({
    where: { userId, match: { edition } },
    include: { match: { include: { seats: { select: { userId: true, score: true, totalTime: true } } } } },
  });
  return seats
    .filter((s) => s.match.status === 'TERMINE' && s.match.seats.length === 2) // les exemptions (pas d'adversaire) ne sont pas des matchs
    .map((s) => {
      const o = s.match.seats.find((x) => x.userId !== userId) ?? null;
      return {
        round: s.match.round, label: roundOf(s.match.round).label, date: s.match.opensAt, score: s.score, time: s.totalTime,
        opponentId: o?.userId ?? null, opponentName: o ? names.get(o.userId) ?? 'Adversaire' : '—', opponentScore: o?.score ?? null, opponentTime: o?.totalTime ?? null,
        won: s.match.winnerId === userId, decidedBy: s.match.decidedBy,
      };
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

export async function getEditionStory(edition: string): Promise<EditionStory | null> {
  const ed = (await getCrownedEditions()).find((e) => e.edition === edition);
  if (!ed) return null;
  const users = await prisma.user.findMany({ where: { id: { in: [ed.championId, ...(ed.finalistId ? [ed.finalistId] : [])] } }, select: CARD_SELECT });
  const c = users.find((u) => u.id === ed.championId);
  if (!c) return null;
  const f = ed.finalistId ? users.find((u) => u.id === ed.finalistId) ?? null : null;
  const seatUsers = await prisma.grandTournoiSeat.findMany({ where: { match: { edition } }, select: { userId: true, anneeEtude: true } });
  const promoOf = (id: string | null) => (id ? seatUsers.find((x) => x.userId === id)?.anneeEtude ?? null : null);
  const { playerNames } = await import('@/lib/grand-tournoi');
  const names = await playerNames(seatUsers.map((s) => s.userId));
  const [championPath, finalistPath] = await Promise.all([playerPath(edition, ed.championId, names), f ? playerPath(edition, f.id, names) : Promise.resolve([])]);
  const total = (p: PathMatch[]) => ({ good: p.reduce((n, m) => n + m.score, 0), max: p.length * 10 });
  return { ...ed, champion: toCard(c), finalist: f ? toCard(f) : null, championPath, finalistPath, championPromo: promoOf(ed.championId), finalistPromo: promoOf(ed.finalistId), championTotal: total(championPath), finalistTotal: total(finalistPath) };
}

// ---------- Présence du champion en titre (7 jours après la finale) ----------
/**
 * Appelée quand un joueur ouvre une page. Le champion en titre « signe » sa présence (au plus 1 écriture / 5 min) ;
 * pour les autres, renvoie true si le champion a été vu il y a moins de 15 min. Hors des 7 jours : rien.
 */
export type PresenceAnswer = { role: 'off' | 'champion' | 'other'; show: boolean; championName?: string; edition?: string };

export async function touchPresence(userId: string): Promise<PresenceAnswer> {
  const reigning = await getReigningChampion();
  if (!reigning || Date.now() > reigning.crownedAt.getTime() + PRESENCE_DAYS * DAY) return { role: 'off', show: false };
  if (!(await getCelebrationState(reigning.edition)).publishedAt) return { role: 'off', show: false }; // pas avant l'annonce officielle
  const key = presenceKey(reigning.edition);
  const row = await prisma.leagueSetting.findUnique({ where: { key } }).catch(() => null);
  const last = row ? Date.parse(row.value) : 0;

  if (userId === reigning.championId) {
    if (Date.now() - last > PRESENCE_WRITE_MIN * 60000) { // au plus une écriture toutes les 5 min
      const value = new Date().toISOString();
      await prisma.leagueSetting.upsert({ where: { key }, create: { key, value }, update: { value } }).catch(() => null);
    }
    return { role: 'champion', show: false };
  }
  if (!last || Date.now() - last > PRESENCE_FRESH_MIN * 60000) return { role: 'other', show: false };
  const c = await prisma.user.findUnique({ where: { id: reigning.championId }, select: { pseudo: true, prenom: true, nom: true } });
  return c ? { role: 'other', show: true, championName: c.pseudo || `${c.prenom} ${c.nom}`, edition: reigning.edition } : { role: 'other', show: false };
}

// ---------- Données de la fenêtre d'annonce (accueil) ----------
/** La fenêtre « Grand Champion » à montrer à ce joueur (publiée, < 14 jours, pas encore vue), sinon null. */
export async function getCelebrationPopup(userId: string) {
  try {
    const active = await getActiveCelebration();
    if (!active || (await hasSeenCelebration(active.edition, userId))) return null;
    const story = await getEditionStory(active.edition);
    if (!story) return null;
    const { seasonLabel } = await import('@/lib/seasons');
    return {
      edition: story.edition,
      editionLabel: seasonLabel(story.edition),
      champion: {
        name: story.champion.name, imageUrl: story.champion.imageUrl,
        frameKey: story.champion.activeFrameId,
        score: story.final.championScore, time: story.final.championTime, good: story.championTotal.good, max: story.championTotal.max,
      },
      finalist: story.finalist ? {
        name: story.finalist.name, imageUrl: story.finalist.imageUrl, score: story.final.finalistScore, time: story.final.finalistTime,
        good: story.finalistTotal.good, max: story.finalistTotal.max,
      } : null,
      decidedBy: story.final.decidedBy,
      me: userId === story.championId ? 'CHAMPION' as const : userId === story.finalistId ? 'FINALIST' as const : null,
    };
  } catch (e) {
    console.error('Fenêtre Grand Champion (non bloquant) :', e);
    return null;
  }
}

/** Bannière d'accueil (14 jours après la publication) : champion, photo, cadre, lien vers son parcours. */
export async function getCelebrationBanner() {
  try {
    const active = await getActiveCelebration();
    if (!active) return null;
    const reigning = await getReigningChampion();
    if (!reigning) return null;
    const c = await prisma.user.findUnique({ where: { id: reigning.championId }, select: { pseudo: true, prenom: true, nom: true, imageUrl: true, activeFrameId: true } });
    if (!c) return null;
    const { seasonLabel } = await import('@/lib/seasons');
    return { edition: active.edition, editionLabel: seasonLabel(active.edition), name: c.pseudo || `${c.prenom} ${c.nom}`, imageUrl: c.imageUrl, frameKey: c.activeFrameId };
  } catch {
    return null;
  }
}
