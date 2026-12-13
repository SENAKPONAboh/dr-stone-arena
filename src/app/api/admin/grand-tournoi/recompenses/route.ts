import { NextResponse, after } from 'next/server';
import { getAdminOrNull } from '@/lib/auth';
import { grantTournamentRewards, publishCelebration, getCrownedEditions } from '@/lib/champion';
import { pushMany } from '@/lib/notify';

// 👑 RÉCOMPENSES + ANNONCE OFFICIELLE DU GRAND TOURNOI (admin uniquement)
// action « rewards » : UA de boutique (champion + finaliste), prolongation Premium, cadre du champion en titre, titre du finaliste.
//                      Une seule fois par édition et par bénéficiaire (verrou + référence vérifiée dans l'historique UaLedger).
// action « publish » : annonce à tous (cloche tout de suite, notifications téléphone en arrière-plan). Une seule fois par édition.
export async function POST(request: Request) {
  const admin = await getAdminOrNull();
  if (!admin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });

  try {
    const body = await request.json();
    const edition = String(body.edition ?? '');
    if (!/^\d{4}-\d{2}$/.test(edition)) return NextResponse.json({ error: 'Édition invalide.' }, { status: 400 });
    if (!(await getCrownedEditions()).some((e) => e.edition === edition)) {
      return NextResponse.json({ error: "Cette édition n'est pas terminée ou n'a pas de champion." }, { status: 400 });
    }

    if (body.action === 'rewards') {
      const r = await grantTournamentRewards({
        edition, adminId: admin.id,
        championUa: Number(body.championUa), finalistUa: Number(body.finalistUa), premiumUntil: String(body.premiumUntil ?? ''),
      });
      if (!r.ok) return NextResponse.json({ error: r.message }, { status: 400 });
      return NextResponse.json({ success: true, credited: r.credited, honors: r.honors, state: r.state });
    }

    if (body.action === 'publish') {
      const r = await publishCelebration(edition);
      if (!r.ok) return NextResponse.json({ error: r.message }, { status: 400 });
      if (!r.already && r.recipients.length) {
        // Notifications téléphone après la réponse : le bouton admin répond tout de suite (Render, offre gratuite)
        after(() => pushMany(r.recipients, r.message, '👑', { title: '👑 Le Grand Champion est couronné !', url: `/etudiant/tournoi/temple/${edition}` }).catch((e) => console.error('Push annonce champion :', e)));
      }
      return NextResponse.json({ success: true, already: r.already, notified: r.recipients.length });
    }

    return NextResponse.json({ error: 'Action inconnue.' }, { status: 400 });
  } catch (e: any) {
    console.error('Récompenses du Grand Tournoi :', e);
    return NextResponse.json({ error: `Erreur serveur : ${e?.message ?? e}` }, { status: 500 });
  }
}
