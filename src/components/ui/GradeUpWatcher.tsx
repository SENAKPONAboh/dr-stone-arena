'use client';

import { useCallback, useEffect, useState } from 'react';
import { XP_GRADES, getXpGrade, type XpGrade } from '@/lib/grades';
import { readGradeBest, writeGradeBest } from '@/lib/grade-best';
import GradeUpOverlay from './GradeUpOverlay';

// Monté dans la coquille (AppShell) : rattrape les montées de grade qui ne passent pas par l'écran de cas
// (duels, coffres, récompense du jour, Arène, ajout par l'admin) ou dont l'animation a été manquée.
// Même règle que l'écran de cas : la grande animation ne se joue qu'une fois par grade et par saison.
export function GradeUpWatcher({ xp, userKey }: { xp: number; userKey: string }) {
  const [show, setShow] = useState<{ from: XpGrade; to: XpGrade } | null>(null);
  const close = useCallback(() => setShow(null), []);

  useEffect(() => {
    const grade = getXpGrade(xp).current;
    const best = readGradeBest(userKey);
    if (grade.index === 0 || (best !== null && grade.index <= best)) return;
    const from = XP_GRADES[Math.min(best ?? grade.index - 1, grade.index - 1)];
    // Petit délai : la page s'affiche d'abord, puis la célébration arrive.
    // On ne mémorise « déjà fêté » qu'au moment où l'animation part vraiment.
    const t = setTimeout(() => { writeGradeBest(userKey, grade.index); setShow({ from, to: grade }); }, 700);
    return () => clearTimeout(t);
  }, [xp, userKey]);

  return show ? <GradeUpOverlay from={show.from} to={show.to} onClose={close} /> : null;
}
