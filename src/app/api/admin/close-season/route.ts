import { NextResponse } from 'next/server';
import { getCurrentUserCore } from '@/lib/auth';
import { closeSeason } from '@/lib/season-close';

// 🏁 CLÔTURE DE SAISON (mensuelle) — enregistre le grade final de chaque étudiant, puis remet les XP à zéro.
// Conservé : comptes, flamme, vies, duels, badges, UA, boutique, LIGUES (points et étoiles)… Seuls les XP repartent de zéro.
// Les Légendes Immortelles reçoivent +10 000 UA de boutique et gardent l'insigne ⚡×N (lu dans SeasonResult).
// Protégé contre le double clic : un même mois ne peut être clôturé qu'une seule fois.
export async function POST(request: Request) {
  const admin = await getCurrentUserCore();
  if (!admin || admin.role !== 'ADMIN') return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });

  try {
    const { season, confirmation } = await request.json();
    if (confirmation !== 'CLOTURER') return NextResponse.json({ error: 'Confirmation invalide.' }, { status: 400 });
    if (typeof season !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(season)) {
      return NextResponse.json({ error: 'Mois invalide (format AAAA-MM).' }, { status: 400 });
    }

    const result = await closeSeason(season);
    if (!result.ok) return NextResponse.json({ error: result.message }, { status: 409 });
    return NextResponse.json({ success: true, season: result.season, players: result.players, legends: result.legends });
  } catch (e: any) {
    if (e?.code === 'P2021' || /SeasonResult/.test(String(e?.message))) {
      return NextResponse.json({ error: "La table des saisons n'existe pas encore. Exécute d'abord le fichier SQL (prisma/sql/2026-saisons.sql)." }, { status: 500 });
    }
    console.error(e);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
