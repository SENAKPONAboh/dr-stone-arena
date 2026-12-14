// ===== LIGUES DE LA SEMAINE — Dr. Stone Arena (prisma/sql/2026-ligues.sql) =====
// Points de ligue SÉPARÉS de l'XP, remis à 0 chaque lundi (heure de Niamey, UTC+1).
// - Ligue de départ (une seule fois) selon l'XP du mois : ≥ 1 000 → Or, ≥ 500 → Argent, sinon Bronze.
// - On entre dans un groupe de ~15 joueurs de sa ligue au premier point de la semaine.
// - Cas du jour : + l'XP gagnée / − l'XP perdue (jamais sous 0). Duels : +30, +100 contre une ligue au-dessus, +5 si perdu ;
//   1 duel compté par adversaire et par semaine ; au-delà de 5 duels comptés dans la journée, points divisés par 2.
// - La clôture du dimanche (montée / descente / étoiles / coffres) est faite par la tâche planifiée (à venir).
// Tout est NON BLOQUANT : si les tables n'existent pas encore (SQL pas exécuté), rien ne casse.
import prisma from '@/lib/prisma';
import { pushOnly } from '@/lib/notify';
import { startTierFromXp, getOpenTiers, ensureProfile, creditUa, FREE_LEAGUE_DUELS, UA_DUEL_WIN, UA_DUEL_LOSS } from '@/lib/league-profile';

export { startTierFromXp, getOpenTiers };

export const LEAGUES = [
  { name: 'Bronze', color: '#e0a36a' },
  { name: 'Argent', color: '#dfe6ee' },
  { name: 'Or', color: '#f2c14e' },
  { name: 'Saphir', color: '#6f9bff' },
  { name: 'Rubis', color: '#ff5b86' },
  { name: 'Diamant', color: '#8ef0ff' },
] as const;

/** Premier lundi des ligues. Sur le vrai site (Render), rien n'est visible ni compté avant cette semaine ; en local, tout est testable. */
export const LEAGUE_START = '2026-11-09';
// « Local » = serveur de développement (next dev), quel que soit l'hébergeur (Vercel, Render…).
const IS_LOCAL = process.env.NODE_ENV !== 'production';
export const leaguesOpen = () => IS_LOCAL || weekKey() >= LEAGUE_START;

export const GROUP_SIZE = 15;      // taille visée d'un groupe
export const GROUP_MAX = 20;       // un groupe grandit jusqu'à 20 avant qu'on en ouvre un nouveau (pas de groupe de 2 ou 3)
export const GROUP_MIN = 6;        // à la clôture, un groupe plus petit est fusionné avec le plus grand de sa ligue

// Bronze (la ligue la plus peuplée) : 2 à 3 groupes chaque semaine (décision d'Arthur, 7 déc. 2026).
// Le 1er groupe prend 8 joueurs, puis le 2e s'ouvre ; ensuite chaque nouveau va dans le plus petit groupe.
// Un 3e groupe ne s'ouvre que quand les 2 premiers ont 15 joueurs chacun ; au-delà de 3 groupes, la règle normale reprend.
const BRONZE_FIRST = 8;
function bronzeGroup(groups: { groupNo: number; n: number }[], nextNo: number): number {
  if (groups.length === 0) return 1;
  const smallest = [...groups].sort((a, b) => a.n - b.n)[0];
  if (groups.length === 1) return groups[0].n < BRONZE_FIRST ? groups[0].groupNo : nextNo;
  if (smallest.n < GROUP_SIZE) return smallest.groupNo;
  if (groups.length === 2) return nextNo;
  return smallest.n < GROUP_MAX ? smallest.groupNo : nextNo;
}
export const STAR_TOP = 3;           // dans la plus haute ligue ouverte : les 3 premiers gagnent une étoile
export const DUEL_WIN = 30;
export const DUEL_WIN_HIGHER = 100;
export const DUEL_LOSS = 5;
export const DUELS_FULL_POINTS = 5;  // au-delà, points divisés par 2
const OVERTAKE_MAX_PER_DAY = 2;
const LEAGUE_ICON = '🏅';

const NIAMEY_MS = 3600000;
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Jour à l'heure de Niamey, ex. "2026-11-09". */
export function dayKey(at = new Date()) {
  return ymd(new Date(at.getTime() + NIAMEY_MS));
}
/** Semaine = date du lundi (heure de Niamey). */
export function weekKey(at = new Date()) {
  const local = new Date(at.getTime() + NIAMEY_MS);
  const dow = (local.getUTCDay() + 6) % 7; // lundi = 0
  return ymd(new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - dow)));
}
/** Fin de la semaine en cours : dimanche 23:59:59 à Niamey. */
export function weekEnd(at = new Date()) {
  const [y, m, d] = weekKey(at).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 7) - NIAMEY_MS - 1000);
}

/** Début de la semaine en cours : lundi 0 h à Niamey. */
export function weekStart(at = new Date()) {
  const [y, m, d] = weekKey(at).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - NIAMEY_MS);
}

/** Nombre de places qui montent / descendent / gagnent une étoile dans un groupe de n joueurs. */
export function zones(n: number, tier: number, openTiers: number) {
  const fifth = n >= 5 ? Math.round(n / 5) : n >= 2 ? 1 : 0;
  const isTop = tier >= openTiers - 1;
  return {
    up: isTop ? 0 : fifth,
    stars: isTop ? Math.min(STAR_TOP, Math.max(0, n - 1)) : 0,
    down: tier > 0 && n >= 4 ? fifth : 0,
  };
}

/** Clôture la semaine précédente si la tâche planifiée du dimanche ne l'a pas fait (appel léger, verrouillé). */
export async function closePreviousWeekIfNeeded() {
  try {
    const prev = weekKey(new Date(weekStart().getTime() - 3600000));
    // Les vies de la nouvelle semaine reviennent à 10 en même temps que la clôture (filet si la tâche du dimanche a sauté)
    const { refillLivesIfNeeded } = await import('@/lib/lives-weekly');
    await refillLivesIfNeeded();
    const done = await prisma.leagueSetting.findUnique({ where: { key: `closed:${prev}` } });
    if (done) return;
    const any = await prisma.leagueMember.findFirst({ where: { week: prev }, select: { id: true } });
    if (!any) return;
    const { closeWeek } = await import('@/lib/league-close');
    await closeWeek(prev);
  } catch (e) {
    console.error('Ligue (clôture) :', e);
  }
}

/** Inscrit l'étudiant dans la ligue de la semaine (crée son profil et lui trouve un groupe). */
export async function ensureMember(userId: string): Promise<{ member: Awaited<ReturnType<typeof prisma.leagueMember.create>>; created: boolean }> {
  const week = weekKey();
  const existing = await prisma.leagueMember.findUnique({ where: { userId_week: { userId, week } } });
  if (existing) return { member: existing, created: false };

  await closePreviousWeekIfNeeded();
  const profile = await ensureProfile(userId);
  const tier = profile.tier;

  // Verrou par (semaine, ligue) : deux inscriptions simultanées ne remplissent pas le même groupe au-delà de 15
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`league:${week}:${tier}`}))`;
    const again = await tx.leagueMember.findUnique({ where: { userId_week: { userId, week } } });
    if (again) return { member: again, created: false };
    const groups = await tx.leagueMember.groupBy({ by: ['groupNo'], where: { week, tier }, _count: { _all: true }, orderBy: { groupNo: 'asc' } });
    // 1) un groupe qui n'a pas encore 15 joueurs ; 2) sinon le plus petit groupe tant qu'il a moins de 20 ; 3) sinon un nouveau groupe
    const underTarget = groups.find((g) => g._count._all < GROUP_SIZE);
    const smallest = [...groups].sort((a, b) => a._count._all - b._count._all)[0];
    const nextNo = groups.length ? groups[groups.length - 1].groupNo + 1 : 1;
    const groupNo = tier === 0 ? bronzeGroup(groups.map((g) => ({ groupNo: g.groupNo, n: g._count._all })), nextNo)
      : underTarget ? underTarget.groupNo
      : smallest && smallest._count._all < GROUP_MAX ? smallest.groupNo
      : nextNo;
    const member = await tx.leagueMember.create({ data: { userId, week, tier, groupNo } });
    return { member, created: true };
  });
}

/** Ajoute (ou retire) des points de ligue. Jamais sous 0. Prévient ceux qui viennent d'être dépassés. */
export async function addLeaguePoints(user: { id: string; prenom: string; pseudo: string | null }, delta: number, source: 'case' | 'duel' = 'case') {
  if (!delta || !leaguesOpen()) return;
  try {
    const { member } = await ensureMember(user.id);
    const before = member.points;
    const rows = await prisma.$queryRaw<{ points: number }[]>`
      UPDATE "LeagueMember" SET "points" = GREATEST("points" + ${delta}, 0), "updatedAt" = NOW()
      WHERE "id" = ${member.id} RETURNING "points"`;
    const after = rows[0]?.points ?? before;
    if (after > before) await notifyLeagueOvertaken(user, member, before, after);
  } catch (e) {
    console.error('Ligue (points) :', e);
  }
}

async function notifyLeagueOvertaken(
  user: { id: string; prenom: string; pseudo: string | null },
  member: { week: string; tier: number; groupNo: number },
  before: number,
  after: number,
) {
  const today = dayKey();
  const victims = await prisma.leagueMember.findMany({
    where: { week: member.week, tier: member.tier, groupNo: member.groupNo, userId: { not: user.id }, points: { gte: before, lt: after } },
    select: { id: true, userId: true, overtakeDay: true, overtakeCount: true },
    take: 15,
  });
  const name = user.pseudo || user.prenom;
  for (const v of victims) {
    const count = v.overtakeDay === today ? v.overtakeCount : 0;
    if (count >= OVERTAKE_MAX_PER_DAY) continue;
    await prisma.leagueMember.update({ where: { id: v.id }, data: { overtakeDay: today, overtakeCount: count + 1 } });
    await pushOnly(v.userId, `${name} vient de te dépasser dans ta ligue ! Un cas réussi et tu reprends ta place.`, LEAGUE_ICON,
      { title: `${LEAGUE_ICON} Ligue ${LEAGUES[member.tier].name}`, url: '/etudiant/ligue' });
  }
}

/** Points de ligue d'un duel terminé, pour les deux joueurs (une seule fois par duel). */
export async function creditLeagueDuel(duel: { id: string; requesterId: string; opponentId: string; winnerId: string | null }) {
  if (!leaguesOpen()) return;
  try {
    const week = weekKey(), day = dayKey();
    const [ra, oa] = await Promise.all([
      prisma.user.findUnique({ where: { id: duel.requesterId }, select: { id: true, prenom: true, pseudo: true } }),
      prisma.user.findUnique({ where: { id: duel.opponentId }, select: { id: true, prenom: true, pseudo: true } }),
    ]);
    if (!ra || !oa) return;
    const [{ member: rm }, { member: om }] = await Promise.all([ensureMember(ra.id), ensureMember(oa.id)]);
    for (const [me, other, myTier, otherTier] of [[ra, oa, rm.tier, om.tier], [oa, ra, om.tier, rm.tier]] as const) {
      const already = await prisma.leagueDuelCredit.findFirst({ where: { userId: me.id, opponentId: other.id, week } });
      if (already) continue; // 1 duel compté par adversaire et par semaine
      const countedToday = await prisma.leagueDuelCredit.count({ where: { userId: me.id, day } });
      const won = duel.winnerId === me.id;
      let pts = won ? (otherTier > myTier ? DUEL_WIN_HIGHER : DUEL_WIN) : DUEL_LOSS;
      if (countedToday >= DUELS_FULL_POINTS) pts = Math.floor(pts / 2);
      try {
        await prisma.leagueDuelCredit.create({ data: { duelId: duel.id, userId: me.id, opponentId: other.id, week, day, points: pts } });
      } catch {
        continue; // déjà compté (double appel)
      }
      await addLeaguePoints(me, pts, 'duel');
      // Au-delà des 3 duels du jour (les duels « de ligue »), chaque duel rapporte aussi un peu d'UA de boutique
      if (countedToday >= FREE_LEAGUE_DUELS) await creditUa(me.id, won ? UA_DUEL_WIN : UA_DUEL_LOSS, 'DUEL', duel.id);
    }
  } catch (e) {
    console.error('Ligue (duel) :', e);
  }
}

export type LeagueRow = { userId: string; name: string; imageUrl: string | null; frameKey?: string | null; anneeEtude: number | null; points: number; tier: number; rank: number; me: boolean; stars?: number };
export type LeagueView =
  | { status: 'unavailable' }
  | { status: 'soon'; startsOn: string }
  | { status: 'waiting'; tier: number; stars: number; openTiers: number; endsAt: string; ua: number; chestUa: number; chestLabel: string | null; lastResult: string | null }
  | { status: 'active'; tier: number; stars: number; openTiers: number; endsAt: string; ua: number; chestUa: number; chestLabel: string | null; lastResult: string | null; groupNo: number; rows: LeagueRow[]; myRank: number; up: number; down: number; starZone: number };

/** Tout ce qu'il faut pour afficher la ligue de l'étudiant cette semaine. */
export async function getLeagueView(userId: string): Promise<LeagueView> {
  if (!leaguesOpen()) return { status: 'soon', startsOn: LEAGUE_START };
  try {
    const week = weekKey();
    const [openTiers, profile, member] = await Promise.all([
      getOpenTiers(),
      prisma.leagueProfile.findUnique({ where: { userId } }),
      prisma.leagueMember.findUnique({ where: { userId_week: { userId, week } } }),
    ]);
    const endsAt = weekEnd().toISOString();
    const prevWeek = weekKey(new Date(weekStart().getTime() - 3600000));
    const last = await prisma.leagueMember.findUnique({ where: { userId_week: { userId, week: prevWeek } }, select: { result: true } });
    const extra = { ua: profile?.ua ?? 0, chestUa: profile?.chestUa ?? 0, chestLabel: profile?.chestLabel ?? null, lastResult: last?.result ?? null };
    if (!member) {
      let tier = profile?.tier;
      if (tier === undefined) {
        const u = await prisma.user.findUnique({ where: { id: userId }, select: { xp: true } });
        tier = Math.min(openTiers - 1, startTierFromXp(u?.xp ?? 0));
      }
      return { status: 'waiting', tier, stars: profile?.stars ?? 0, openTiers, endsAt, ...extra };
    }
    const members = await prisma.leagueMember.findMany({
      where: { week, tier: member.tier, groupNo: member.groupNo },
      orderBy: [{ points: 'desc' }, { updatedAt: 'asc' }],
      select: { userId: true, points: true, tier: true, user: { select: { prenom: true, pseudo: true, imageUrl: true, activeFrameId: true, anneeEtude: true, leagueProfile: { select: { stars: true } } } } },
    });
    const rows: LeagueRow[] = members.map((m, i) => ({
      userId: m.userId, name: m.user.pseudo || m.user.prenom, imageUrl: m.user.imageUrl, frameKey: m.user.activeFrameId, anneeEtude: m.user.anneeEtude,
      points: m.points, tier: m.tier, rank: i + 1, me: m.userId === userId, stars: m.user.leagueProfile?.stars ?? 0,
    }));
    const z = zones(rows.length, member.tier, openTiers);
    return {
      status: 'active', tier: member.tier, stars: profile?.stars ?? 0, openTiers, endsAt, ...extra, groupNo: member.groupNo, rows,
      myRank: rows.find((r) => r.me)?.rank ?? rows.length, up: z.up, down: z.down, starZone: z.stars,
    };
  } catch {
    return { status: 'unavailable' };
  }
}

export type LeagueOverview = { tier: number; players: number; top: { userId: string; name: string; imageUrl: string | null; anneeEtude: number | null; points: number; stars?: number }[] }[];

/** Toutes les ligues ouvertes cette semaine : nombre de joueurs et les 5 meilleurs (tous groupes confondus). */
export async function getLeaguesOverview(): Promise<LeagueOverview> {
  try {
    if (!leaguesOpen()) return [];
    const week = weekKey();
    const openTiers = await getOpenTiers();
    return await Promise.all(Array.from({ length: openTiers }, async (_, tier) => {
      const [players, top] = await Promise.all([
        prisma.leagueMember.count({ where: { week, tier } }),
        prisma.leagueMember.findMany({
          where: { week, tier }, orderBy: [{ points: 'desc' }, { updatedAt: 'asc' }], take: 5,
          select: { userId: true, points: true, user: { select: { prenom: true, pseudo: true, imageUrl: true, anneeEtude: true, leagueProfile: { select: { stars: true } } } } },
        }),
      ]);
      return { tier, players, top: top.map((m) => ({ userId: m.userId, name: m.user.pseudo || m.user.prenom, imageUrl: m.user.imageUrl, anneeEtude: m.user.anneeEtude, points: m.points, stars: m.user.leagueProfile?.stars ?? 0 })) };
    }));
  } catch {
    return [];
  }
}

// ===== MODE DÉMONSTRATION (LOCAL UNIQUEMENT, ?demo=1) : données fictives pour les captures du tutoriel vidéo =====
// Rien n'est lu ni écrit en base. Impossible sur le vrai site (Render).
export const demoAllowed = (demo?: string) => IS_LOCAL && demo === '1';
const DEMO_NAMES = ['Fatima', 'Ibrahim', 'Kofi', 'Grâce', 'Moussa', 'Aïcha', 'Kossi', 'Mariam', 'Sani', 'Hamza', 'Bénédicte', 'Yacine', 'Nadia', 'Paul'];
const DEMO_POINTS = [612, 540, 498, 455, 430, 402, 377, 340, 295, 260, 210, 185, 120, 64];
export function demoLeagueView(): LeagueView {
  const rows: LeagueRow[] = DEMO_NAMES.map((name, i) => ({
    userId: `demo-${i}`, name, imageUrl: null, anneeEtude: 3, points: DEMO_POINTS[i], tier: 1, rank: i + 1, me: name === 'Kofi',
  }));
  const z = zones(rows.length, 1, 3);
  return {
    status: 'active', tier: 1, stars: 0, openTiers: 3, endsAt: weekEnd().toISOString(), ua: 12400, chestUa: 3000, chestLabel: 'Coffre de montée en Argent',
    lastResult: 'MONTE', groupNo: 1, rows, myRank: 3, up: z.up, down: z.down, starZone: z.stars,
  };
}
export function demoOverview(): LeagueOverview {
  const t = (names: string[], pts: number[]) => names.map((name, i) => ({ userId: `d-${name}`, name, imageUrl: null, anneeEtude: (i % 6) + 1, points: pts[i] }));
  return [
    { tier: 0, players: 46, top: t(['Junior', 'Inès', 'Rachid', 'Sena', 'Mariam'], [702, 655, 610, 588, 540]) },
    { tier: 1, players: 28, top: t(['Fatima', 'Ibrahim', 'Kofi', 'Grâce', 'Moussa'], [612, 540, 498, 455, 430]) },
    { tier: 2, players: 15, top: t(['Nadia', 'Yacine', 'Paul', 'Aïcha', 'Kevin'], [890, 845, 790, 760, 702]) },
  ];
}

/** Annonce « Les ligues sont ouvertes » à tous les étudiants, UNE seule fois (réglage « announced »), à la première visite après l'ouverture. */
export async function announceLeaguesOnce() {
  if (!leaguesOpen() || IS_LOCAL) return;
  try {
    const claimed = await prisma.leagueSetting.createMany({ data: [{ key: 'announced', value: new Date().toISOString() }], skipDuplicates: true });
    if (claimed.count === 0) return; // déjà annoncé
    const students = await prisma.user.findMany({ where: { role: 'ETUDIANT', statut: 'VALIDE' }, select: { id: true } });
    const { notifyMany } = await import('@/lib/notify');
    await notifyMany(students.map((s) => s.id),
      "🏅 Les ligues de la semaine sont ouvertes ! Tout le monde part de 0 : fais ta garde du jour et gagne tes duels pour monter. Ouvre « Ma ligue » pour voir ton groupe.",
      '🏅', { title: '🏅 Les ligues sont ouvertes !', url: '/etudiant/ligue' });
  } catch (e) {
    console.error('Ligue (annonce) :', e);
  }
}
