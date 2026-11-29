import { NextResponse } from 'next/server';
import { getCurrentUserCore } from '@/lib/auth';
import { getOrCreateInviteCode, getInviteStats } from '@/lib/invites';

// Lien d'invitation personnel + compteurs, chargés à l'ouverture du panneau « Comment avoir des vies ? ».
export async function GET() {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  const [code, stats] = await Promise.all([getOrCreateInviteCode(user.id), getInviteStats(user.id)]);
  return NextResponse.json({ code, ...stats });
}
