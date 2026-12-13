import { NextResponse } from 'next/server';
import { getCurrentUserCore } from '@/lib/auth';
import { markCelebrationSeen } from '@/lib/champion';

// Le joueur a fermé la fenêtre « Grand Champion » : on ne la lui remontre plus (clé enregistrée côté serveur).
export async function POST(request: Request) {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  try {
    const { edition } = await request.json().catch(() => ({}));
    if (typeof edition !== 'string' || !/^\d{4}-\d{2}$/.test(edition)) return NextResponse.json({ error: 'Édition invalide' }, { status: 400 });
    await markCelebrationSeen(edition, user.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
