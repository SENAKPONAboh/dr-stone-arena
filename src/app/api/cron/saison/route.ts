// ===== TÂCHE MENSUELLE (GitHub Actions, voir .github/workflows/taches-planifiees.yml) : clôture de la saison =====
// Lancée le 1er à 23 h 05 UTC (= le 2 à 0 h 05 à Niamey) et relancée le lendemain par sécurité.
// Clôture le mois qui vient de finir (grades finaux, notifications, cadeau Légende, XP remis à zéro).
// Sans danger si elle est lancée deux fois : un mois déjà clôturé est simplement ignoré.
// Sécurité : « Authorization: Bearer <CRON_SECRET> ».
import { NextResponse } from 'next/server';
import { closeSeason } from '@/lib/season-close';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }
  // Heure de Niamey (UTC+1, sans changement d'heure) : le mois à clôturer est le mois précédent.
  const niamey = new Date(Date.now() + 3600000);
  const prev = new Date(Date.UTC(niamey.getUTCFullYear(), niamey.getUTCMonth() - 1, 1));
  const season = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}`;
  const result = await closeSeason(season);
  return NextResponse.json({ season, ...result });
}
