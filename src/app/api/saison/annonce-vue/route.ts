import { NextResponse } from 'next/server';
import { getCurrentUserCore } from '@/lib/auth';
import { markSeasonWelcomeSeen } from '@/lib/season-welcome';

// Le joueur a vu l'animation « Bienvenue dans la saison N » : on ne la lui remontre plus.
export async function POST(request: Request) {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  try {
    const { season } = await request.json();
    await markSeasonWelcomeSeen(user.id, String(season ?? ''));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
