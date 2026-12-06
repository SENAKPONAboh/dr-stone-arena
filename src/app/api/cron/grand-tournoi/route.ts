// ===== TÂCHE QUOTIDIENNE (GitHub Actions, voir .github/workflows/taches-planifiees.yml) : Grand Tournoi =====
// Lancée chaque jour à 22 h 05 UTC (= 23 h 05 à Niamey), juste après la fermeture des matchs du jour (23 h) :
// désigne les vainqueurs, les fait monter au tour suivant, choisit leurs cas inédits et prévient les joueurs.
// Sans effet s'il n'y a pas de Grand Tournoi publié. Sans danger si elle est lancée deux fois.
// Sécurité : « Authorization: Bearer <CRON_SECRET> ».
import { NextResponse } from 'next/server';
import { advanceGrandTournoi } from '@/lib/grand-tournoi';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }
  try {
    return NextResponse.json(await advanceGrandTournoi());
  } catch (e: any) {
    if (e?.code === 'P2021') return NextResponse.json({ ok: false, message: 'Tables du Grand Tournoi absentes.' });
    console.error(e);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
