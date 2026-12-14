// RÉORGANISATION DES LIGUES DU 14 DÉCEMBRE 2026 : ouverture de DIAMANT + montée des 12 meilleurs de chaque ligue
// (même méthode que Saphir le 16 novembre et Rubis le 7 décembre, scripts/ligues-ouverture-rubis.mjs).
//
//   node scripts/ligues-ouverture-diamant.mjs          -> SIMULATION (lecture seule : affiche qui va où, n'écrit rien)
//   node scripts/ligues-ouverture-diamant.mjs --apply  -> applique (une seule fois : un verrou empêche de le refaire)
//
// Règles décidées avec Arthur :
//   - Rubis -> Diamant, Saphir -> Rubis, Or -> Saphir, Argent -> Or, Bronze -> Argent : les 12 meilleurs de chaque ligue montent d'un cran, en même temps
//     (calculé sur les ligues AVANT le déplacement : personne ne saute deux ligues).
//   - Seuls les joueurs ACTIFS (qui ont joué la semaine dernière ou cette semaine) ; classement = points de la semaine
//     dernière, puis points de cette semaine. En Rubis (plus haute ligue ouverte), les ÉTOILES passent d'abord et même ceux qui viennent de monter peuvent passer. Ailleurs, ceux qui viennent de monter dimanche (résultat MONTE) restent où ils sont.
//   - Les points déjà gagnés cette semaine sont gardés (la ligne de la semaine change seulement de ligue et de groupe).
//   - Chaque joueur qui monte reçoit le coffre de sa nouvelle ligue et une notification dans la cloche.
//   - Toutes les étoiles repartent à zéro ; Diamant devient la plus haute ligue ouverte (la dernière : il n'y en a pas au-dessus).
//   - Écriture en transaction groupée (la transaction interactive peut expirer : erreur P2028).
import { PrismaClient } from '@prisma/client';

const APPLY = process.argv.includes('--apply');
const SEATS = 12;
const LOCK = 'reorg:2026-12-14-diamant';
const OPEN_BEFORE = 5; // Bronze, Argent, Or, Saphir, Rubis ouvertes
const LIGUES = ['Bronze', 'Argent', 'Or', 'Saphir', 'Rubis', 'Diamant'];
const UA_CHEST_BY_TIER = [0, 3000, 5000, 8000, 12000, 20000]; // identique à src/lib/league-profile.ts
const NIAMEY_MS = 3600000;
const prisma = new PrismaClient();

const ymd = (d) => d.toISOString().slice(0, 10);
function weekKey(at = new Date()) {
  const local = new Date(at.getTime() + NIAMEY_MS);
  const dow = (local.getUTCDay() + 6) % 7;
  return ymd(new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - dow)));
}
const nom = (u) => (u.pseudo || `${u.prenom} ${u.nom}`).trim();

async function main() {
  const week = weekKey();
  const prev = weekKey(new Date(Date.now() - 7 * 86400000));
  const lock = await prisma.leagueSetting.findUnique({ where: { key: LOCK } });
  if (lock) { console.log(`Déjà appliqué (${lock.value}). Rien à faire.`); return; }
  const open = Number((await prisma.leagueSetting.findUnique({ where: { key: 'openTiers' } }))?.value ?? 3) || 3;
  if (open !== OPEN_BEFORE) { console.log(`Ligues ouvertes = ${open} (attendu : ${OPEN_BEFORE}). Arrêt par sécurité.`); return; }

  const [profiles, prevRows, curRows] = await Promise.all([
    prisma.leagueProfile.findMany({ select: { userId: true, tier: true, stars: true, user: { select: { prenom: true, nom: true, pseudo: true, role: true } } } }),
    prisma.leagueMember.findMany({ where: { week: prev }, select: { userId: true, points: true, result: true } }),
    prisma.leagueMember.findMany({ where: { week }, select: { id: true, userId: true, points: true, tier: true, groupNo: true, createdAt: true } }),
  ]);
  const P = new Map(prevRows.map((r) => [r.userId, r]));
  const Cu = new Map(curRows.map((r) => [r.userId, r]));

  console.log(`Semaine en cours : ${week} · semaine dernière : ${prev} · ${profiles.length} profils · ${curRows.length} déjà inscrits cette semaine\n`);
  const moves = [];
  for (const tier of [4, 3, 2, 1, 0]) {
    const inTier = profiles.filter((p) => p.tier === tier && p.user.role === 'ETUDIANT');
    const active = inTier.filter((p) => P.has(p.userId) || Cu.has(p.userId));
    // Comme pour Rubis : dans la plus haute ligue ouverte (ici Rubis), même ceux qui viennent de monter peuvent passer
    const eligible = tier === OPEN_BEFORE - 1 ? active : active.filter((p) => P.get(p.userId)?.result !== 'MONTE');
    eligible.sort((a, b) => (tier === OPEN_BEFORE - 1 ? b.stars - a.stars : 0) || (P.get(b.userId)?.points ?? 0) - (P.get(a.userId)?.points ?? 0) || (Cu.get(b.userId)?.points ?? 0) - (Cu.get(a.userId)?.points ?? 0));
    const up = eligible.slice(0, SEATS);
    console.log(`== ${LIGUES[tier]} -> ${LIGUES[tier + 1]} : ${up.length} montent (ligue : ${inTier.length} profils, ${active.length} actifs, ${active.length - eligible.length} viennent de monter et restent)`);
    up.forEach((p, i) => console.log(`   ${String(i + 1).padStart(2)}. ${nom(p.user)}${p.stars ? ` ★${p.stars}` : ''} — ${P.get(p.userId)?.points ?? 0} pts sem. dernière, ${Cu.get(p.userId)?.points ?? 0} pts cette semaine`));
    for (const p of up) moves.push({ userId: p.userId, from: tier, to: tier + 1, name: nom(p.user) });
  }

  // Effectifs actifs après déplacement (aperçu)
  const after = [0, 0, 0, 0, 0, 0];
  for (const p of profiles) {
    if (!(P.has(p.userId) || Cu.has(p.userId)) || p.user.role !== 'ETUDIANT') continue;
    const m = moves.find((x) => x.userId === p.userId);
    after[m ? m.to : Math.min(p.tier, 5)]++;
  }
  console.log(`\nJoueurs actifs après : Bronze ${after[0]} · Argent ${after[1]} · Or ${after[2]} · Saphir ${after[3]} · Rubis ${after[4]} · Diamant ${after[5]}`);
  console.log(`Étoiles remises à zéro : ${profiles.filter((p) => p.stars > 0).length} joueurs.`);

  if (!APPLY) { console.log('\nSIMULATION : rien n’a été écrit. Si la liste est bonne : node scripts/ligues-ouverture-diamant.mjs --apply'); return; }

  // Groupes de la semaine en cours, ligue par ligue (points gardés) : 1 groupe jusqu'à 20 joueurs, sinon des groupes d'environ 15
  const moved = new Map(moves.map((m) => [m.userId, m.to]));
  const rows = [...curRows].sort((a, b) => a.createdAt - b.createdAt).map((r) => ({ id: r.id, tier: moved.get(r.userId) ?? r.tier }));
  const groupOf = new Map();
  for (const tier of [0, 1, 2, 3, 4, 5]) {
    const list = rows.filter((r) => r.tier === tier);
    // Bronze : 2 groupes dès 9 joueurs (3 au-delà de 30) ; autres ligues : 1 groupe jusqu'à 20
    const groups = tier === 0 ? (list.length > 30 ? 3 : list.length > 8 ? 2 : 1) : list.length <= 20 ? 1 : Math.ceil(list.length / 15);
    const per = Math.ceil(list.length / groups) || 1;
    list.forEach((r, i) => groupOf.set(r.id, 1 + Math.floor(i / per)));
  }
  const ops = [];
  for (const m of moves) {
    ops.push(prisma.leagueProfile.update({ where: { userId: m.userId }, data: { tier: m.to, chestUa: { increment: UA_CHEST_BY_TIER[m.to] }, chestLabel: `Coffre de montée en ${LIGUES[m.to]}` } }));
    ops.push(prisma.notification.create({ data: { userId: m.userId, icon: m.to === 5 ? '💎' : '🎉', message: m.to === 5 ? '💎 La ligue Diamant, la plus haute de l’Arène, est ouverte, et tu en fais partie ! Un coffre t’attend dans « Ma ligue ».' : `🎉 Réorganisation des ligues : tu montes en ${LIGUES[m.to]} ! Un coffre t’attend dans « Ma ligue ».` } }));
  }
  for (const r of rows) ops.push(prisma.leagueMember.update({ where: { id: r.id }, data: { tier: r.tier, groupNo: groupOf.get(r.id) } }));
  ops.push(prisma.leagueProfile.updateMany({ data: { stars: 0 } }));
  ops.push(prisma.leagueSetting.upsert({ where: { key: 'openTiers' }, update: { value: String(OPEN_BEFORE + 1) }, create: { key: 'openTiers', value: String(OPEN_BEFORE + 1) } }));
  ops.push(prisma.leagueSetting.create({ data: { key: LOCK, value: `appliqué le ${new Date().toISOString()} · ${moves.length} montées` } }));
  await prisma.$transaction(ops, { timeout: 120000 });
  console.log(`\nAPPLIQUÉ : Diamant ouverte, ${moves.length} joueurs montés, étoiles remises à zéro.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
