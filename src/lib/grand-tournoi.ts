// ===== GRAND TOURNOI À ÉLIMINATION DIRECTE — à la fin de CHAQUE saison (édition = mois de la saison, ex. « 2026-11 ») =====
// Qualifiés : les 2 premiers de chaque promotion (14). Les 3es de chaque promotion (7) jouent un repêchage :
//   jour 1 : 3 matchs (le 3e qui a le plus d'XP est exempté) · jour 2 : 2 matchs → 2 repêchés.
// Les 16 sont tirés au sort (toutes promotions mélangées) : 8es (jour 3), quarts (4), demies (5), finale (6).
// Un match = 10 cas MOYEN / DIFFICILE ; chaque joueur reçoit des cas de SA promotion, même difficulté à chaque position,
// jamais vus par lui (ou vus une seule fois il y a longtemps, seulement si la banque est épuisée).
// Une seule tentative, fenêtre 8 h – 23 h (heure de Niamey). Vainqueur : meilleur score, puis le plus rapide.
// Celui qui ne joue pas perd ; si personne ne joue, le meilleur XP de la saison passe.
// Réglage de l'édition (brouillon / publié / terminé) : LeagueSetting « grand-tournoi:<édition> ». Tout est tolérant.

import prisma from '@/lib/prisma';
import { caseDuration } from '@/lib/case-duration';
import { readAnswers, getReservedCaseIds, TOURNOI_LATE_GRACE, type StoredAnswer } from '@/lib/tournoi';
import { getNiveauLabel } from '@/lib/niveau';

export const GT_CASES = 10;
export const GT_CHAMPION_TITLE_KEY = 'TITRE_CHAMPION_GRAND_TOURNOI';
export const GT_CHAMPION_TITLE_NAME = 'Champion du Grand Tournoi';
const OLD_ENOUGH_MS = 30 * 86400000; // « vu une seule fois, il y a longtemps » = plus de 30 jours
const DIRECT_PER_PROMO = 2;

export type RoundKey = 'REP1' | 'REP2' | 'R16' | 'QF' | 'SF' | 'F';
export const ROUNDS: { key: RoundKey; label: string; day: number; hard: number; matches: number }[] = [
  { key: 'REP1', label: 'Repêchage · tour 1', day: 0, hard: 4, matches: 4 },
  { key: 'REP2', label: 'Repêchage · tour 2', day: 1, hard: 4, matches: 2 },
  { key: 'R16', label: '8es de finale', day: 2, hard: 4, matches: 8 },
  { key: 'QF', label: 'Quarts de finale', day: 3, hard: 4, matches: 4 },
  { key: 'SF', label: 'Demi-finales', day: 4, hard: 5, matches: 2 },
  { key: 'F', label: 'Finale', day: 5, hard: 5, matches: 1 },
];
export const roundOf = (key: string) => ROUNDS.find(r => r.key === key) ?? ROUNDS[0];

export type GTStatus = 'BROUILLON' | 'PUBLIE' | 'TERMINE';
/** reserve : par promotion, cas inédits mis de côté au tirage (retirés des autres modes jusqu'à la fin du tournoi). */
export type GTConfig = { status: GTStatus; startDay: string; prize: string | null; championId: string | null; drawnAt: string; reserve: Record<string, string[]> };
const RESERVE_PER_PROMO: Record<string, number> = { MOYEN: 35, DIFFICILE: 25 };
const CONFIG_PREFIX = 'grand-tournoi:';
const configKey = (edition: string) => `${CONFIG_PREFIX}${edition}`;

/** Édition affichée : la plus récente qui a eu un tirage (en cours ou terminée), sinon null. */
export async function currentEdition(): Promise<string | null> {
  try {
    const rows = await prisma.leagueSetting.findMany({ where: { key: { startsWith: CONFIG_PREFIX } }, select: { key: true } });
    const eds = rows.map(r => r.key.slice(CONFIG_PREFIX.length)).filter(e => /^\d{4}-\d{2}$/.test(e)).sort();
    return eds.length ? eds[eds.length - 1] : null;
  } catch {
    return null;
  }
}

/** Saison à tirer : la dernière saison clôturée (SeasonResult le plus récent). */
export async function lastClosedSeason(): Promise<string | null> {
  const row = await prisma.seasonResult.findFirst({ orderBy: { season: 'desc' }, select: { season: true } }).catch(() => null);
  return row?.season ?? null;
}

export async function getGTConfig(editionArg?: string): Promise<GTConfig | null> {
  try {
    const edition = editionArg ?? await currentEdition();
    if (!edition) return null;
    const row = await prisma.leagueSetting.findUnique({ where: { key: configKey(edition) } });
    if (!row) return null;
    const v = JSON.parse(row.value);
    if (!v || typeof v.startDay !== 'string') return null;
    return { status: v.status ?? 'BROUILLON', startDay: v.startDay, prize: v.prize ?? null, championId: v.championId ?? null, drawnAt: v.drawnAt ?? '', reserve: v.reserve && typeof v.reserve === 'object' ? v.reserve : {} };
  } catch {
    return null;
  }
}

export async function setGTConfig(config: GTConfig, client: any, edition: string) {
  const value = JSON.stringify(config);
  await client.leagueSetting.upsert({ where: { key: configKey(edition) }, create: { key: configKey(edition), value }, update: { value } });
}

// ---------- Dates (heure de Niamey = UTC+1, sans changement d'heure) ----------
/** Jour « AAAA-MM-JJ » + n jours → ouverture 8 h et fermeture 23 h, heure de Niamey. */
export function dayWindow(startDay: string, plusDays: number): { opensAt: Date; closesAt: Date } {
  const [y, m, d] = startDay.split('-').map(Number);
  const base = Date.UTC(y, m - 1, d + plusDays);
  return { opensAt: new Date(base + 7 * 3600000), closesAt: new Date(base + 22 * 3600000) };
}
export const dayLabel = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Porto-Novo' });

const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

// ---------- Participants ----------
export type GTPlayer = { userId: string; anneeEtude: number; seasonXp: number; placeInPromo: number };

/** Les 3 premiers de chaque promotion (saison de l'édition) : places 1-2 qualifiés, place 3 au repêchage. */
export async function getGTParticipants(edition: string): Promise<{ direct: GTPlayer[]; thirds: GTPlayer[] }> {
  const direct: GTPlayer[] = [];
  const thirds: GTPlayer[] = [];
  for (let level = 1; level <= 7; level++) {
    const top = await prisma.seasonResult.findMany({
      where: { season: edition, xp: { gt: 0 }, user: { anneeEtude: level, role: 'ETUDIANT', statut: 'VALIDE' } },
      orderBy: [{ xp: 'desc' }, { rank: 'asc' }],
      take: DIRECT_PER_PROMO + 1,
      select: { userId: true, xp: true },
    });
    top.forEach((r, i) => {
      const p = { userId: r.userId, anneeEtude: level, seasonXp: r.xp, placeInPromo: i + 1 };
      if (i < DIRECT_PER_PROMO) direct.push(p); else thirds.push(p);
    });
  }
  return { direct, thirds };
}

// ---------- Tirage au sort (crée tout le tableau ; refaisable tant que l'édition est en brouillon) ----------
type SeatInput = { side: 'A' | 'B'; userId: string; anneeEtude: number; seasonXp: number };
type MatchInput = { round: RoundKey; slot: number; fromA?: string; fromB?: string; seats: SeatInput[]; exempt?: boolean };

export async function drawGrandTournoi(startDay: string, prize: string | null, edition: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const config = await getGTConfig(edition);
  if (config && config.status !== 'BROUILLON') return { ok: false, message: 'Le tournoi est déjà publié : le tirage ne peut plus être refait.' };
  const cur = await currentEdition();
  if (cur && cur !== edition && (await getGTConfig(cur))?.status === 'PUBLIE') {
    return { ok: false, message: 'Le Grand Tournoi précédent est encore en cours : attends sa finale avant de tirer le suivant.' };
  }

  const { direct, thirds } = await getGTParticipants(edition);
  if (direct.length !== 14 || thirds.length !== 7) {
    return { ok: false, message: `Il faut 14 qualifiés (2 par promotion) et 7 troisièmes pour ce format. Trouvés : ${direct.length} qualifiés et ${thirds.length} troisièmes.` };
  }

  const seat = (side: 'A' | 'B', p: GTPlayer): SeatInput => ({ side, userId: p.userId, anneeEtude: p.anneeEtude, seasonXp: p.seasonXp });
  const matches: MatchInput[] = [];

  // Repêchage : le 3e qui a le plus d'XP est exempté du premier tour, les 6 autres sont tirés au sort
  const byXp = [...thirds].sort((a, b) => b.seasonXp - a.seasonXp);
  const exempt = byXp[0];
  const rest = shuffle(byXp.slice(1));
  for (let k = 0; k < 3; k++) matches.push({ round: 'REP1', slot: k + 1, seats: [seat('A', rest[2 * k]), seat('B', rest[2 * k + 1])] });
  matches.push({ round: 'REP1', slot: 4, seats: [seat('A', exempt)], exempt: true });
  matches.push({ round: 'REP2', slot: 1, fromA: 'REP1-1', fromB: 'REP1-2', seats: [] });
  matches.push({ round: 'REP2', slot: 2, fromA: 'REP1-3', fromB: 'REP1-4', seats: [seat('B', exempt)] }); // l'exempté attend déjà son adversaire

  // 8es : 14 qualifiés + 2 repêchés, tirés au sort toutes promotions mélangées
  const pool = shuffle<{ p?: GTPlayer; from?: string }>([...direct.map(p => ({ p })), { from: 'REP2-1' }, { from: 'REP2-2' }]);
  for (let k = 0; k < 8; k++) {
    const a = pool[2 * k], b = pool[2 * k + 1];
    matches.push({
      round: 'R16', slot: k + 1, fromA: a.from, fromB: b.from,
      seats: [...(a.p ? [seat('A', a.p)] : []), ...(b.p ? [seat('B', b.p)] : [])],
    });
  }
  for (let k = 1; k <= 4; k++) matches.push({ round: 'QF', slot: k, fromA: `R16-${2 * k - 1}`, fromB: `R16-${2 * k}`, seats: [] });
  for (let k = 1; k <= 2; k++) matches.push({ round: 'SF', slot: k, fromA: `QF-${2 * k - 1}`, fromB: `QF-${2 * k}`, seats: [] });
  matches.push({ round: 'F', slot: 1, fromA: 'SF-1', fromB: 'SF-2', seats: [] });

  // Réserve de cas inédits par promotion (les plus frais pour les 3 joueurs de la promotion)
  const oldSeats = await prisma.grandTournoiSeat.findMany({ where: { match: { edition } }, select: { caseIds: true } });
  const oldReserve = new Set([...Object.values(config?.reserve ?? {}).flat(), ...oldSeats.flatMap(o => o.caseIds)]); // ancien tirage : rendu
  const excluded = new Set((await getReservedCaseIds()).filter(id => !oldReserve.has(id)));
  const reserve: Record<string, string[]> = {};
  for (let level = 1; level <= 7; level++) {
    const players = [...direct, ...thirds].filter(p => p.anneeEtude === level);
    if (players.length === 0) continue;
    const stats = await Promise.all(players.map(p => getSeenStats(p.userId)));
    const pool = await prisma.clinicalCase.findMany({ where: { anneeEtude: level, difficulty: { in: ['MOYEN', 'DIFFICILE'] } }, select: { id: true, difficulty: true } });
    const now = Date.now();
    reserve[level] = (['MOYEN', 'DIFFICILE'] as const).flatMap(d => shuffle(pool.filter(c => c.difficulty === d && !excluded.has(c.id)))
      .map(c => ({ id: c.id, ...freshness(c.id, stats, now) }))
      .filter(c => c.tier <= 1)
      .sort((a, b) => a.tier - b.tier || a.last - b.last)
      .slice(0, RESERVE_PER_PROMO[d])
      .map(c => c.id));
  }

  await prisma.$transaction(async (tx) => {
    await tx.grandTournoiMatch.deleteMany({ where: { edition } });
    for (const m of matches) {
      const w = dayWindow(startDay, roundOf(m.round).day);
      await tx.grandTournoiMatch.create({
        data: {
          edition, round: m.round, slot: m.slot, fromA: m.fromA ?? null, fromB: m.fromB ?? null,
          opensAt: w.opensAt, closesAt: w.closesAt,
          ...(m.exempt ? { status: 'TERMINE', winnerId: m.seats[0].userId, decidedBy: 'EXEMPT' } : {}),
          seats: { create: m.seats },
        },
      });
    }
    await setGTConfig({ status: 'BROUILLON', startDay, prize, championId: null, drawnAt: new Date().toISOString(), reserve }, tx, edition);
  }, { timeout: 60000 });

  // Cas des matchs dont les deux joueurs sont déjà connus
  await assignMissingCases(edition);
  return { ok: true };
}

// ---------- Cas inédits ----------
type SeenStat = { count: number; last: number };

/** Pour chaque cas déjà vu par l'étudiant (tous modes + tournois) : nombre de fois et dernière date. */
export async function getSeenStats(userId: string): Promise<Map<string, SeenStat>> {
  const stats = new Map<string, SeenStat>();
  const mark = (caseId: string, at: Date | null | undefined) => {
    const t = at ? at.getTime() : 0;
    const s = stats.get(caseId);
    if (s) { s.count++; s.last = Math.max(s.last, t); } else stats.set(caseId, { count: 1, last: t });
  };
  const [attempts, elite, duels, rush, entries, seats] = await Promise.all([
    prisma.attempt.findMany({ where: { userId }, select: { clinicalCaseId: true, createdAt: true } }),
    prisma.monetiseAttempt.findMany({ where: { userId }, select: { clinicalCaseId: true, createdAt: true } }).catch(() => []),
    prisma.duel.findMany({
      where: { status: { in: ['ACCEPTE', 'TERMINE'] }, OR: [{ requesterId: userId }, { opponentId: userId }] },
      select: { caseIds: true, acceptedAt: true, createdAt: true },
    }),
    prisma.rushSession.findMany({ where: { userId }, select: { playedCaseIds: true, startedAt: true } }).catch(() => []),
    prisma.tournamentEntry.findMany({ where: { userId }, select: { answers: true, startedAt: true } }).catch(() => []),
    prisma.grandTournoiSeat.findMany({ where: { userId }, select: { caseIds: true, match: { select: { opensAt: true } } } }).catch(() => []),
  ]);
  for (const a of attempts) mark(a.clinicalCaseId, a.createdAt);
  for (const a of elite) mark(a.clinicalCaseId, a.createdAt);
  for (const d of duels) for (const c of d.caseIds) mark(c, d.acceptedAt ?? d.createdAt);
  for (const r of rush) for (const c of r.playedCaseIds) mark(c, r.startedAt);
  for (const e of entries) for (const a of readAnswers(e.answers)) mark(a.caseId, e.startedAt);
  for (const s of seats) for (const c of s.caseIds) mark(c, s.match.opensAt);
  return stats;
}

/** Fraîcheur d'un cas pour un groupe de joueurs : 0 jamais vu · 1 vu une fois il y a > 30 j · 2 vu une fois · 3 vu plusieurs fois. */
function freshness(caseId: string, groups: Map<string, SeenStat>[], now: number): { tier: number; last: number } {
  let tier = 0, last = 0;
  for (const g of groups) {
    const s = g.get(caseId);
    if (!s) continue;
    const t = s.count > 1 ? 3 : now - s.last > OLD_ENOUGH_MS ? 1 : 2;
    tier = Math.max(tier, t);
    last = Math.max(last, s.last);
  }
  return { tier, last };
}

/** Difficulté de chaque position : les MOYEN d'abord, puis les DIFFICILE (de plus en plus dur au fil des tours). */
export function roundPattern(round: string): string[] {
  const hard = roundOf(round).hard;
  return [...Array(GT_CASES - hard).fill('MOYEN'), ...Array(hard).fill('DIFFICILE')];
}

async function pickCases(level: number, pattern: string[], seen: Map<string, SeenStat>[], excluded: Set<string>, reserve: Set<string>): Promise<{ ids: string[]; notFresh: number }> {
  const pool = await prisma.clinicalCase.findMany({ where: { anneeEtude: level, difficulty: { in: ['MOYEN', 'DIFFICILE'] } }, select: { id: true, difficulty: true } });
  const now = Date.now();
  const byDiff = new Map<string, string[]>();
  for (const d of ['MOYEN', 'DIFFICILE']) {
    const need = pattern.filter(p => p === d).length;
    const ranked = shuffle(pool.filter(c => c.difficulty === d && !excluded.has(c.id)))
      .map(c => ({ id: c.id, ...freshness(c.id, seen, now) }))
      .sort((a, b) => a.tier - b.tier || Number(reserve.has(b.id)) - Number(reserve.has(a.id)) || (a.tier === 0 ? 0 : a.last - b.last));
    if (ranked.length < need) throw new Error(`Pas assez de cas ${d} pour ${getNiveauLabel(level)} (${ranked.length}/${need}).`);
    byDiff.set(d, ranked.slice(0, need).map(r => r.id));
  }
  const ids = pattern.map(d => byDiff.get(d)!.shift()!);
  const notFresh = ids.filter(id => freshness(id, seen, now).tier >= 2).length;
  return { ids, notFresh };
}

/** Choisit les cas de chaque match complet qui n'en a pas encore. Même promotion → mêmes cas pour les deux. */
export async function assignMissingCases(editionArg?: string): Promise<{ matches: number; notFresh: number }> {
  const edition = editionArg ?? await currentEdition();
  if (!edition) return { matches: 0, notFresh: 0 };
  const matches = await prisma.grandTournoiMatch.findMany({ where: { edition, status: 'A_VENIR' }, include: { seats: true } });
  const todo = matches.filter(m => m.seats.length === 2 && m.seats.some(s => s.caseIds.length === 0));
  if (todo.length === 0) return { matches: 0, notFresh: 0 };

  const used = await prisma.grandTournoiSeat.findMany({ where: { match: { edition } }, select: { caseIds: true } });
  const reserve = new Set(Object.values((await getGTConfig(edition))?.reserve ?? {}).flat());
  const excluded = new Set<string>([...(await getReservedCaseIds()).filter(id => !reserve.has(id)), ...used.flatMap(u => u.caseIds)]);
  let notFresh = 0;

  for (const m of todo) {
    const pattern = roundPattern(m.round);
    const [a, b] = [...m.seats].sort((x, y) => x.side.localeCompare(y.side));
    const [sa, sb] = await Promise.all([getSeenStats(a.userId), getSeenStats(b.userId)]);
    if (a.anneeEtude === b.anneeEtude) {
      const r = await pickCases(a.anneeEtude, pattern, [sa, sb], excluded, reserve);
      r.ids.forEach(id => excluded.add(id));
      notFresh += r.notFresh;
      await prisma.grandTournoiSeat.updateMany({ where: { id: { in: [a.id, b.id] } }, data: { caseIds: r.ids } });
    } else {
      for (const [s, stats] of [[a, sa], [b, sb]] as const) {
        const r = await pickCases(s.anneeEtude, pattern, [stats], excluded, reserve);
        r.ids.forEach(id => excluded.add(id));
        notFresh += r.notFresh;
        await prisma.grandTournoiSeat.update({ where: { id: s.id }, data: { caseIds: r.ids } });
      }
    }
  }
  return { matches: todo.length, notFresh };
}

// ---------- Jeu (chrono serveur, comme le tournoi mensuel) ----------
export type GTMatchPhase = 'A_VENIR' | 'EN_COURS' | 'FERME' | 'TERMINE';
export function matchPhase(m: { status: string; opensAt: Date; closesAt: Date }, now = new Date()): GTMatchPhase {
  if (m.status === 'TERMINE') return 'TERMINE';
  if (now < m.opensAt) return 'A_VENIR';
  if (now <= m.closesAt) return 'EN_COURS';
  return 'FERME';
}

/** Règle les cas dont le temps est écoulé (comme settleExpiredCases du tournoi mensuel). */
export async function settleSeat(tx: any, seatId: string): Promise<void> {
  const seat = await tx.grandTournoiSeat.findUnique({ where: { id: seatId }, include: { match: true } });
  if (!seat || seat.finishedAt) return;
  const caseIds: string[] = seat.caseIds;
  let index = seat.currentIndex;
  let started: Date | null = seat.caseStartedAt;
  const answers = readAnswers(seat.answers);
  let changed = false;
  const windowClosed = new Date() > seat.match.closesAt;

  while (index < caseIds.length && started) {
    const c = await tx.clinicalCase.findUnique({ where: { id: caseIds[index] }, select: { difficulty: true, durationMax: true } });
    const max = caseDuration(c?.difficulty, c?.durationMax ?? 60);
    const elapsed = (Date.now() - started.getTime()) / 1000;
    if (!windowClosed && elapsed <= max + TOURNOI_LATE_GRACE) break;
    answers.push({ caseId: caseIds[index], answer: 'Aucune réponse (Temps écoulé)', isCorrect: false, timeSpent: max });
    index++;
    started = null;
    changed = true;
    if (windowClosed) break;
  }
  if (!changed) return;
  await tx.grandTournoiSeat.update({ where: { id: seat.id }, data: seatProgress(answers, index, started, caseIds.length) });
}

export function seatProgress(answers: StoredAnswer[], index: number, caseStartedAt: Date | null, total: number) {
  return {
    currentIndex: index,
    caseStartedAt,
    answers: answers as any,
    score: answers.filter(a => a.isCorrect).length,
    totalTime: answers.reduce((s, a) => s + a.timeSpent, 0),
    ...(index >= total ? { finishedAt: new Date() } : {}),
  };
}

// ---------- Passage automatique au tour suivant ----------
type Notice = { userId: string; icon: string; message: string; title: string };

function decide(seats: { userId: string; score: number; totalTime: number; seasonXp: number; answers: unknown }[]): { winnerId: string; decidedBy: string } {
  if (seats.length === 1) return { winnerId: seats[0].userId, decidedBy: 'EXEMPT' };
  const [a, b] = seats;
  const pa = readAnswers(a.answers).length > 0, pb = readAnswers(b.answers).length > 0;
  if (pa && !pb) return { winnerId: a.userId, decidedBy: 'FORFAIT' };
  if (pb && !pa) return { winnerId: b.userId, decidedBy: 'FORFAIT' };
  if (pa && pb) {
    if (a.score !== b.score) return { winnerId: a.score > b.score ? a.userId : b.userId, decidedBy: 'SCORE' };
    if (a.totalTime !== b.totalTime) return { winnerId: a.totalTime < b.totalTime ? a.userId : b.userId, decidedBy: 'TEMPS' };
  }
  if (a.seasonXp !== b.seasonXp) return { winnerId: a.seasonXp > b.seasonXp ? a.userId : b.userId, decidedBy: 'XP' };
  return { winnerId: Math.random() < 0.5 ? a.userId : b.userId, decidedBy: 'HASARD' };
}

/**
 * Clôt les matchs dont la journée est finie, fait monter les vainqueurs, choisit les cas des nouveaux matchs
 * et prévient les joueurs. Sans danger si elle est lancée plusieurs fois (verrou + étapes idempotentes).
 */
export async function advanceGrandTournoi(editionArg?: string): Promise<{ ok: boolean; decided: number; filled: number; message?: string }> {
  const edition = editionArg ?? await currentEdition();
  if (!edition) return { ok: false, decided: 0, filled: 0, message: 'Aucun Grand Tournoi.' };
  const config = await getGTConfig(edition);
  if (!config || config.status !== 'PUBLIE') return { ok: false, decided: 0, filled: 0, message: "Le Grand Tournoi n'est pas en cours." };

  const notices: Notice[] = [];
  let crowned: string | null = null;
  const res = await prisma.$transaction(async (tx) => {
    const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtext(${'grand-tournoi-advance' + edition})) AS locked`;
    if (!locked) return { decided: 0, filled: 0, busy: true };
    let decided = 0, filled = 0;
    const now = new Date();

    for (let pass = 0; pass < 8; pass++) {
      let changed = false;
      const matches = await tx.grandTournoiMatch.findMany({ where: { edition }, include: { seats: true }, orderBy: [{ opensAt: 'asc' }, { slot: 'asc' }] });
      const byKey = new Map(matches.map(m => [`${m.round}-${m.slot}`, m]));

      // 1. Matchs dont la journée est terminée → vainqueur
      for (const m of matches) {
        if (m.status !== 'A_VENIR' || m.closesAt > now || m.seats.length < 2) continue;
        for (const s of m.seats) await settleSeat(tx, s.id);
        const seats = await tx.grandTournoiSeat.findMany({ where: { matchId: m.id }, orderBy: { side: 'asc' } });
        const d = decide(seats);
        await tx.grandTournoiMatch.update({ where: { id: m.id }, data: { status: 'TERMINE', winnerId: d.winnerId, decidedBy: d.decidedBy } });
        decided++; changed = true;
        const round = roundOf(m.round);
        const [w, l] = seats[0].userId === d.winnerId ? [seats[0], seats[1]] : [seats[1], seats[0]];
        const score = `${w.score}-${l.score}`;
        const next = ROUNDS[ROUNDS.findIndex(r => r.key === m.round) + 1];
        if (m.round === 'F') {
          notices.push({ userId: w.userId, icon: '👑', title: '👑 Champion du Grand Tournoi !', message: `👑 Tu remportes la FINALE du Grand Tournoi (${score}) ! Tu es Champion du Grand Tournoi : le titre exclusif est sur ton profil.` });
          notices.push({ userId: l.userId, icon: '🥈', title: '🥈 Finaliste du Grand Tournoi', message: `🥈 Finale perdue (${score}), mais quel parcours : tu es vice-champion du Grand Tournoi ! Les corrections sont dans l'onglet Tournoi.` });
        } else {
          const nextDay = next ? dayLabel(dayWindow(config.startDay, next.day).opensAt) : '';
          const why = d.decidedBy === 'FORFAIT' ? ' (ton adversaire n\'a pas joué)' : d.decidedBy === 'TEMPS' ? ' (même score, tu as été plus rapide)' : d.decidedBy === 'XP' ? ' (départagé aux XP de la saison)' : '';
          notices.push({ userId: w.userId, icon: '🏆', title: `🏆 Victoire : ${round.label}`, message: `🏆 Tu gagnes ton match (${round.label}, ${score})${why} ! Prochain tour : ${next?.label ?? ''}, ${nextDay}, de 8 h à 23 h.` });
          notices.push({ userId: l.userId, icon: '🩺', title: 'Grand Tournoi : éliminé(e)', message: `Ton aventure dans le Grand Tournoi s'arrête (${round.label}, ${score}). Bravo d'être arrivé(e) jusque-là ! Les corrections sont dans l'onglet Tournoi.` });
        }
      }

      // 2. Les vainqueurs montent au match suivant
      for (const m of matches) {
        if (m.status !== 'A_VENIR') continue;
        for (const [side, from] of [['A', m.fromA], ['B', m.fromB]] as const) {
          if (!from || m.seats.some(s => s.side === side)) continue;
          const src = byKey.get(from);
          if (!src || src.status !== 'TERMINE' || !src.winnerId) continue;
          const srcSeat = src.seats.find(s => s.userId === src.winnerId)
            ?? await tx.grandTournoiSeat.findFirst({ where: { matchId: src.id, userId: src.winnerId } });
          if (!srcSeat) continue;
          await tx.grandTournoiSeat.create({ data: { matchId: m.id, side, userId: srcSeat.userId, anneeEtude: srcSeat.anneeEtude, seasonXp: srcSeat.seasonXp } });
          filled++; changed = true;
        }
      }

      // 3. Finale jouée → champion
      const final = matches.find(m => m.round === 'F');
      if (final?.status === 'TERMINE' && final.winnerId && !config.championId && !crowned) {
        crowned = final.winnerId;
        await setGTConfig({ ...config, status: 'TERMINE', championId: final.winnerId }, tx, edition);
        changed = true;
      }
      if (!changed) break;
    }
    return { decided, filled, busy: false };
  }, { timeout: 90000 });
  if (res.busy) return { ok: true, decided: 0, filled: 0, message: 'Déjà en cours ailleurs.' };

  // Cas des matchs devenus complets + annonce de l'adversaire (sous verrou : jamais deux fois)
  await prisma.$transaction(async (tx) => {
    const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtext(${'grand-tournoi-cases' + edition})) AS locked`;
    if (!locked) return;
    const before = await prisma.grandTournoiMatch.findMany({ where: { edition, status: 'A_VENIR' }, include: { seats: true } });
    const newlyComplete = before.filter(m => m.seats.length === 2 && m.seats.some(s => s.caseIds.length === 0));
    if (newlyComplete.length === 0) return;
    await assignMissingCases(edition);
    const ids = newlyComplete.flatMap(m => m.seats.map(s => s.userId));
    const names = await playerNames(ids);
    for (const m of newlyComplete) {
      const day = dayLabel(m.opensAt);
      for (const s of m.seats) {
        const other = m.seats.find(o => o.userId !== s.userId)!;
        notices.push({ userId: s.userId, icon: '⚔️', title: `⚔️ ${roundOf(m.round).label}`, message: `⚔️ ${roundOf(m.round).label} : tu affrontes ${names.get(other.userId) ?? 'ton adversaire'} (${getNiveauLabel(other.anneeEtude)}), ${day}, de 8 h à 23 h. 10 cas, une seule tentative.` });
      }
    }
  }, { timeout: 90000 });

  if (crowned) {
    await grantChampionTitle(crowned);
    // Champion EN TITRE : cadre exclusif transféré + titre du finaliste (lib/champion.ts, idempotent, non bloquant).
    // Les UA, le Premium et l'annonce restent une action admin (panel → Grand Tournoi → Récompenses).
    try {
      const { applyCrowningHonors } = await import('@/lib/champion');
      await applyCrowningHonors(edition);
    } catch (e) {
      console.error('Grand Tournoi : distinctions du couronnement (non bloquant) :', e);
    }
  }
  await sendNotices(notices);
  return { ok: true, decided: res.decided, filled: res.filled };
}

/** Appelée à l'ouverture des pages : ne lance le passage de tour que s'il y a vraiment quelque chose à faire. */
export async function advanceIfDue(editionArg?: string): Promise<void> {
  const edition = editionArg ?? await currentEdition();
  if (!edition) return;
  try {
    const config = await getGTConfig(edition);
    if (!config || config.status !== 'PUBLIE') return;
    const due = await prisma.grandTournoiMatch.count({ where: { edition, status: 'A_VENIR', closesAt: { lt: new Date() } } });
    if (due > 0) await advanceGrandTournoi(edition);
  } catch (e) {
    console.error('Grand Tournoi : passage de tour (non bloquant) :', e);
  }
}

async function grantChampionTitle(userId: string) {
  try {
    const { getOrCreatePersonalisationCatalog } = await import('@/lib/personnalisation');
    await getOrCreatePersonalisationCatalog();
    const item = await prisma.shopItem.findFirst({ where: { name: GT_CHAMPION_TITLE_NAME, category: 'TITRE' } });
    if (!item) return;
    await prisma.userInventory.upsert({
      where: { userId_itemId: { userId, itemId: item.id } },
      create: { userId, itemId: item.id, quantity: 1 },
      update: {},
    });
    await prisma.user.update({ where: { id: userId }, data: { activeTitleId: GT_CHAMPION_TITLE_KEY } });
  } catch (e) {
    console.error('Grand Tournoi : titre du champion (non bloquant) :', e);
  }
}

export async function sendNotices(notices: Notice[]) {
  if (notices.length === 0) return;
  await prisma.notification.createMany({ data: notices.map(n => ({ userId: n.userId, icon: n.icon, message: n.message })) });
  const { sendPushToUser } = await import('@/lib/push');
  await Promise.all(notices.map(n => sendPushToUser(n.userId, { title: n.title, body: n.message, url: '/etudiant/tournoi' }).catch(() => null)));
}

export async function playerNames(ids: string[]): Promise<Map<string, string>> {
  const users = await prisma.user.findMany({ where: { id: { in: Array.from(new Set(ids)) } }, select: { id: true, prenom: true, nom: true, pseudo: true } });
  return new Map(users.map(u => [u.id, u.pseudo || `${u.prenom} ${u.nom}`]));
}

// ---------- Vue du tableau (pour le schéma admin et joueurs) ----------
export type BracketSide = { userId: string | null; name: string; promo: string; score: number | null; time: number | null; played: boolean; winner: boolean; placeholder: boolean };
export type BracketMatch = { id: string; key: string; status: string; phase: GTMatchPhase; decidedBy: string | null; exempt: boolean; sides: BracketSide[] };
export type BracketRound = { key: RoundKey; label: string; date: string; matches: BracketMatch[] };
export type BracketView = { edition: string; config: GTConfig; rounds: BracketRound[]; championId: string | null; championName: string | null; championImage?: string | null; championFrame?: string | null };

const placeholderLabel = (from: string | null) => {
  if (!from) return 'À venir';
  const [r, n] = from.split('-');
  if (r === 'REP2') return `Repêché n°${n}`;
  if (r === 'REP1') return `Vainqueur repêchage ${n}`;
  return `Vainqueur ${r === 'R16' ? '8e' : r === 'QF' ? 'quart' : 'demie'} n°${n}`;
};

export async function getBracketView(editionArg?: string): Promise<BracketView | null> {
  const edition = editionArg ?? await currentEdition();
  if (!edition) return null;
  try {
    const config = await getGTConfig(edition);
    if (!config) return null;
    const matches = await prisma.grandTournoiMatch.findMany({ where: { edition }, include: { seats: true }, orderBy: [{ slot: 'asc' }] });
    const names = await playerNames(matches.flatMap(m => m.seats.map(s => s.userId)));
    const now = new Date();
    const rounds: BracketRound[] = ROUNDS.map(r => {
      const list = matches.filter(m => m.round === r.key);
      return {
        key: r.key, label: r.label, date: dayLabel(dayWindow(config.startDay, r.day).opensAt),
        matches: list.map(m => {
          const done = m.status === 'TERMINE';
          const exempt = m.decidedBy === 'EXEMPT' && m.seats.length === 1;
          const sides = (['A', 'B'] as const).map(side => {
            const s = m.seats.find(x => x.side === side);
            if (!s) {
              return { userId: null, name: exempt ? 'Exempté' : placeholderLabel(side === 'A' ? m.fromA : m.fromB), promo: '', score: null, time: null, played: false, winner: false, placeholder: true };
            }
            return {
              userId: s.userId, name: names.get(s.userId) ?? 'Joueur', promo: getNiveauLabel(s.anneeEtude),
              score: done && !exempt ? s.score : null, time: done && !exempt ? s.totalTime : null,
              played: readAnswers(s.answers).length > 0, winner: done && m.winnerId === s.userId, placeholder: false,
            };
          });
          return { id: m.id, key: `${m.round}-${m.slot}`, status: m.status, phase: matchPhase(m, now), decidedBy: m.decidedBy, exempt, sides };
        }),
      };
    });
    const champ = config.championId
      ? await prisma.user.findUnique({ where: { id: config.championId }, select: { imageUrl: true, activeFrameId: true } }).catch(() => null)
      : null;
    return {
      edition, config, rounds, championId: config.championId, championName: config.championId ? names.get(config.championId) ?? null : null,
      championImage: champ?.imageUrl ?? null, championFrame: champ?.activeFrameId ?? null,
    };
  } catch {
    return null;
  }
}
