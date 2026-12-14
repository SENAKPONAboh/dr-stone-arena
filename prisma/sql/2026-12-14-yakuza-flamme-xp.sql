-- Compte « Le YAKUZA » (compte de test d'Arthur) : Flamme perdue le 14/12/2026 remise à 12 jours + 500 XP.
-- Même effet que l'objet « Restaure-Flamme » de la boutique (Flamme ancrée à aujourd'hui), plus 500 XP pour un test.
-- Un seul compte touché. Rejouable sans risque : la 2e fois, rien ne change (la condition streakBeforeReset = 12 n'est plus vraie).
-- À exécuter UNE fois, dans le terminal de VS Code, dossier dr-stone-arena :
--   npx.cmd prisma db execute --file prisma/sql/2026-12-14-yakuza-flamme-xp.sql

UPDATE "User"
SET "streak" = "streakBeforeReset",
    "streakBeforeReset" = 0,
    "flameLostAt" = NULL,
    "lastActive" = NOW(),
    "xp" = "xp" + 500
WHERE "id" = 'cmvy9k1wm0001jk08e24mcg1g'
  AND "streakBeforeReset" = 12;
