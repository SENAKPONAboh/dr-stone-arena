import { NextResponse } from 'next/server';
import { getCurrentUserCore } from '@/lib/auth';
import { markLivesAnnouncementSeen } from '@/lib/invites';

// Le joueur a fermé la fenêtre « Comment avoir des vies » : on ne la lui remontre plus.
export async function POST() {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  try {
    await markLivesAnnouncementSeen(user.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
