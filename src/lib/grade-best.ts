// Meilleur grade déjà fêté (grande animation « Nouveau grade ») dans la saison, gardé sur l'appareil.
// Clé PAR COMPTE (plusieurs comptes sur un même téléphone ne se bloquent plus entre eux)
// et PAR SAISON : la saison se clôture le 2 du mois à 00:05 heure de Niamey (XP remis à zéro),
// donc la saison « du mois M » court du 2 de M au 1er de M+1.
// Utilisé par ChallengeClient (montée pendant un cas) et GradeUpWatcher (montée gagnée ailleurs :
// duels, coffres, récompense du jour, Arène… ou animation manquée).

const NIAMEY_OFFSET_MS = 60 * 60 * 1000;

function seasonTag(now = Date.now()): string {
  const d = new Date(now + NIAMEY_OFFSET_MS - 86400000); // heure de Niamey, décalée d'un jour (clôture le 2)
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`;
}

const keyFor = (userKey: string) => `arena-grade-best:${userKey}:${seasonTag()}`;
// Ancienne clé (par appareil, par mois civil) : relue une fois pour ne pas rejouer une animation déjà vue.
const legacyKey = () => { const d = new Date(); return `arena-grade-best-${d.getFullYear()}-${d.getMonth() + 1}`; };

/** Indice du meilleur grade déjà fêté, ou null si rien n'est encore mémorisé pour ce compte et cette saison. */
export function readGradeBest(userKey: string): number | null {
  try {
    const v = localStorage.getItem(keyFor(userKey)) ?? localStorage.getItem(legacyKey());
    return v === null ? null : Number(v) || 0;
  } catch {
    return null;
  }
}

export function writeGradeBest(userKey: string, index: number) {
  try { localStorage.setItem(keyFor(userKey), String(index)); } catch { /* stockage indisponible : sans gravité */ }
}
