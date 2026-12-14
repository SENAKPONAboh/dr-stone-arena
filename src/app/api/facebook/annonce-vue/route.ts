import { NextResponse } from 'next/server';
import { getCurrentUserCore } from '@/lib/auth';
import { markFacebookAnnouncementSeen } from '@/lib/facebook-annonce';

// Le joueur a fermé (ou suivi) la fenêtre « Abonne-toi à notre page Facebook » : on ne la lui remontre plus.
export async function POST() {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  try {
    await markFacebookAnnouncementSeen(user.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
