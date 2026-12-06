import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAdminOrNull } from '@/lib/auth';
import { getNiveauLabel } from '@/lib/niveau';
import {
  ROUNDS, currentEdition, lastClosedSeason, getGTConfig, setGTConfig, drawGrandTournoi, advanceGrandTournoi, assignMissingCases,
  dayLabel, dayWindow, playerNames, sendNotices,
} from '@/lib/grand-tournoi';

// 🏆 ADMINISTRATION DU GRAND TOURNOI : tirage (refaisable) → publication → passage des tours (automatique, ou à la main).
// Actions : draw | publish | advance | reset

export async function POST(request: Request) {
  const admin = await getAdminOrNull();
  if (!admin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });

  try {
    const body = await request.json();

    // ============ TIRAGE AU SORT (refaisable tant que ce n'est pas publié) ============
    if (body.action === 'draw') {
      const startDay = String(body.startDay ?? '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDay)) return NextResponse.json({ error: 'Date du premier jour invalide.' }, { status: 400 });
      if (dayWindow(startDay, 0).closesAt.getTime() < Date.now()) return NextResponse.json({ error: 'Le premier jour est déjà passé.' }, { status: 400 });
      const prize = typeof body.prize === 'string' && body.prize.trim() ? body.prize.trim().slice(0, 200) : null;
      const season = await lastClosedSeason();
      if (!season) return NextResponse.json({ error: "Aucune saison clôturée : le Grand Tournoi se tire après la clôture d'une saison." }, { status: 400 });
      const r = await drawGrandTournoi(startDay, prize, season);
      if (!r.ok) return NextResponse.json({ error: r.message }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    // ============ PUBLIER (les joueurs voient le tableau et sont prévenus) ============
    if (body.action === 'publish') {
      const edition = await currentEdition();
      const config = edition ? await getGTConfig(edition) : null;
      if (!edition || !config) return NextResponse.json({ error: "Fais d'abord le tirage." }, { status: 400 });
      if (config.status !== 'BROUILLON') return NextResponse.json({ error: 'Déjà publié.' }, { status: 400 });
      if (dayWindow(config.startDay, 0).opensAt.getTime() < Date.now()) {
        return NextResponse.json({ error: 'Le premier jour a déjà commencé : refais le tirage avec une date à venir.' }, { status: 400 });
      }
      await assignMissingCases();
      await setGTConfig({ ...config, status: 'PUBLIE' }, prisma, edition);

      const matches = await prisma.grandTournoiMatch.findMany({ where: { edition, round: { in: ['REP1', 'R16'] } }, include: { seats: true } });
      const names = await playerNames(matches.flatMap(m => m.seats.map(s => s.userId)));
      const rep2Day = dayLabel(dayWindow(config.startDay, ROUNDS[1].day).opensAt);
      const notices: { userId: string; icon: string; title: string; message: string }[] = [];
      for (const m of matches) {
        const day = dayLabel(m.opensAt);
        for (const s of m.seats) {
          const other = m.seats.find(o => o.userId !== s.userId);
          if (m.round === 'REP1' && m.decidedBy === 'EXEMPT') {
            notices.push({ userId: s.userId, icon: '🏆', title: '🏆 Grand Tournoi : repêchage', message: `🏆 Tu joues le repêchage du Grand Tournoi ! Meilleur 3e en XP, tu es exempté(e) du 1er tour : ton match est ${rep2Day}, de 8 h à 23 h. Les 2 vainqueurs du repêchage rejoignent les 8es de finale.` });
          } else if (m.round === 'REP1') {
            notices.push({ userId: s.userId, icon: '🏆', title: '🏆 Grand Tournoi : repêchage', message: `🏆 Tu joues le repêchage du Grand Tournoi ! 1er tour ${day}, de 8 h à 23 h, contre ${other ? names.get(other.userId) : 'un adversaire'}${other ? ` (${getNiveauLabel(other.anneeEtude)})` : ''}. 10 cas, une seule tentative.` });
          } else {
            const vs = other ? `${names.get(other.userId)} (${getNiveauLabel(other.anneeEtude)})` : 'un joueur sorti du repêchage';
            notices.push({ userId: s.userId, icon: '🏆', title: '🏆 Grand Tournoi : 8es de finale', message: `🏆 Le tirage du Grand Tournoi est fait ! 8e de finale ${day}, de 8 h à 23 h, contre ${vs}. 10 cas inédits, une seule tentative.${config.prize ? ` À gagner : ${config.prize}.` : ''}` });
          }
        }
      }
      await sendNotices(notices);
      return NextResponse.json({ success: true, notified: notices.length });
    }

    // ============ PASSER LES TOURS MAINTENANT (la tâche de 23 h 05 le fait aussi toute seule) ============
    if (body.action === 'advance') {
      const r = await advanceGrandTournoi();
      if (!r.ok) return NextResponse.json({ error: r.message }, { status: 400 });
      return NextResponse.json({ success: true, ...r });
    }

    // ============ SUPPRIMER LE BROUILLON ============
    if (body.action === 'reset') {
      const edition = await currentEdition();
      const config = edition ? await getGTConfig(edition) : null;
      if (!edition || !config) return NextResponse.json({ success: true });
      if (config.status !== 'BROUILLON') return NextResponse.json({ error: 'Un tournoi publié ne peut pas être supprimé.' }, { status: 400 });
      await prisma.grandTournoiMatch.deleteMany({ where: { edition } });
      await prisma.leagueSetting.deleteMany({ where: { key: `grand-tournoi:${edition}` } });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Action inconnue.' }, { status: 400 });
  } catch (e: any) {
    if (e?.code === 'P2021' || /GrandTournoi/.test(String(e?.message))) {
      return NextResponse.json({ error: "Les tables du Grand Tournoi n'existent pas encore. Exécute d'abord : npx.cmd prisma db execute --file prisma/sql/2026-12-grand-tournoi.sql" }, { status: 500 });
    }
    if (/Pas assez de cas/.test(String(e?.message))) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
