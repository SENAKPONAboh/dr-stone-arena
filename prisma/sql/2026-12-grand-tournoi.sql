-- Grand Tournoi à élimination directe : deux nouvelles tables (additif, aucune donnée existante n'est touchée).
-- À exécuter UNE fois (le reste de l'application fonctionne sans) :
--   npx.cmd prisma db execute --file prisma/sql/2026-12-grand-tournoi.sql

CREATE TABLE IF NOT EXISTS "GrandTournoiMatch" (
  "id"        TEXT         NOT NULL,
  "edition"   TEXT         NOT NULL,
  "round"     TEXT         NOT NULL,
  "slot"      INTEGER      NOT NULL,
  "fromA"     TEXT,
  "fromB"     TEXT,
  "opensAt"   TIMESTAMP(3) NOT NULL,
  "closesAt"  TIMESTAMP(3) NOT NULL,
  "status"    TEXT         NOT NULL DEFAULT 'A_VENIR',
  "winnerId"  TEXT,
  "decidedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GrandTournoiMatch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GrandTournoiMatch_edition_round_slot_key" ON "GrandTournoiMatch"("edition", "round", "slot");

CREATE TABLE IF NOT EXISTS "GrandTournoiSeat" (
  "id"            TEXT         NOT NULL,
  "matchId"       TEXT         NOT NULL,
  "side"          TEXT         NOT NULL,
  "userId"        TEXT         NOT NULL,
  "anneeEtude"    INTEGER      NOT NULL,
  "seasonXp"      INTEGER      NOT NULL DEFAULT 0,
  "caseIds"       TEXT[]       NOT NULL DEFAULT ARRAY[]::TEXT[],
  "currentIndex"  INTEGER      NOT NULL DEFAULT 0,
  "caseStartedAt" TIMESTAMP(3),
  "startedAt"     TIMESTAMP(3),
  "finishedAt"    TIMESTAMP(3),
  "score"         INTEGER      NOT NULL DEFAULT 0,
  "totalTime"     INTEGER      NOT NULL DEFAULT 0,
  "answers"       JSONB        NOT NULL DEFAULT '[]',
  CONSTRAINT "GrandTournoiSeat_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GrandTournoiSeat_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "GrandTournoiMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "GrandTournoiSeat_matchId_side_key" ON "GrandTournoiSeat"("matchId", "side");
CREATE INDEX IF NOT EXISTS "GrandTournoiSeat_userId_idx" ON "GrandTournoiSeat"("userId");
