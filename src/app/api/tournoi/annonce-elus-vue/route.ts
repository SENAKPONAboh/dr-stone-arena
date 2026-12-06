import { NextResponse } from 'next/server';
import { getCurrentUserCore } from '@/lib/auth';
import { markTournoiEluSeen } from '@/lib/tournoi-elus';

// Le joueur a fermé la fenêtre « Tu es sélectionné(e) pour le Grand Tournoi » : on ne la lui remontre plus.
export async function POST() {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  try {
    await markTournoiEluSeen(user.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
