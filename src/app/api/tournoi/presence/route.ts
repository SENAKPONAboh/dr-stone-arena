import { NextResponse } from 'next/server';
import { getCurrentUserCore } from '@/lib/auth';
import { touchPresence } from '@/lib/champion';

// Présence du Grand Champion en titre (7 jours après la finale) :
// - le champion « signe » (au plus 1 écriture / 5 min côté serveur) ;
// - les autres apprennent s'il a été vu il y a moins de 15 min (lecture seule).
export async function POST() {
  const user = await getCurrentUserCore();
  if (!user) return NextResponse.json({ role: 'off', show: false }, { status: 401 });
  try {
    return NextResponse.json(await touchPresence(user.id));
  } catch {
    return NextResponse.json({ role: 'off', show: false });
  }
}
