'use client';

// Animation plein écran « Bienvenue dans la saison N », montrée UNE fois à chaque étudiant
// après une clôture de saison (POST /api/saison/annonce-vue quand il entre dans l'Arène).
// ECG → éclairs + flash + onde de choc + confettis → « SAISON » + énorme chiffre doré → message → 3 cartes → bouton.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import '@/styles/season-welcome.css';

type Props = {
  closedSeason: string;
  number: number;
  monthLabel: string;
  legends: number;
  isLegend: boolean;
  leagueTier: number | null;
  firstName: string;
};

const COLORS = ['#2fd28a', '#f2c14e', '#8b5cf6', '#5cc8ff', '#ffffff'];

export default function SeasonWelcome({ closedSeason, number, monthLabel, legends, isLegend, leagueTier, firstName }: Props) {
  const [mounted, setMounted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  // Confettis et étincelles tirés au hasard côté navigateur seulement (pas d'écart avec le rendu serveur)
  const [fx, setFx] = useState<{ conf: { c: string; x: number; y: number; r: number }[]; sparks: { l: number; d: number; delay: number }[] } | null>(null);

  useEffect(() => {
    setMounted(true);
    setFx({
      conf: Array.from({ length: 26 }, (_, i) => {
        const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 200;
        return { c: COLORS[i % COLORS.length], x: Math.cos(a) * d, y: Math.sin(a) * d + 120, r: Math.random() * 720 - 360 };
      }),
      sparks: Array.from({ length: 16 }, () => ({ l: Math.random() * 100, d: 5 + Math.random() * 5, delay: 2 + Math.random() * 5 })),
    });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const enter = () => {
    if (leaving) return;
    setLeaving(true);
    fetch('/api/saison/annonce-vue', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ season: closedSeason }) }).catch(() => {});
    setTimeout(() => { setGone(true); document.body.style.overflow = ''; }, 340);
  };

  if (!mounted || gone) return null;

  return createPortal(
    <div className={`sw-scene ${leaving ? 'sw-leave' : ''}`} role="dialog" aria-modal="true" aria-label={`Bienvenue dans la saison ${number}`}>
      <div className="sw-cell" style={{ width: 90, height: 90, left: -20, top: '12%' }} />
      <div className="sw-cell" style={{ width: 60, height: 60, right: 10, top: '48%', animationDelay: '.3s, 1s' }} />
      <div className="sw-cell" style={{ width: 120, height: 120, left: '40%', bottom: -30, animationDelay: '.3s, 2s' }} />
      <div className="sw-rays" />
      <div className="sw-glow" />

      <div className="sw-inner">
        <svg className="sw-ecg" viewBox="0 0 390 120" preserveAspectRatio="none" aria-hidden>
          <path d="M0 60 H110 L122 52 L132 60 H150 L160 70 L172 8 L186 112 L198 60 H220 L232 48 L246 60 H390" />
        </svg>
        <svg className="sw-bolt sw-b1" viewBox="0 0 120 360" preserveAspectRatio="none" aria-hidden><path d="M70 0 L40 120 L68 124 L30 240 L58 244 L20 360" /></svg>
        <svg className="sw-bolt sw-b2" viewBox="0 0 120 360" preserveAspectRatio="none" aria-hidden><path d="M60 0 L82 110 L54 116 L90 230 L62 236 L96 360" /></svg>
        <div className="sw-ring" /><div className="sw-ring sw-r2" />
        {fx?.conf.map((c, i) => (
          <div key={i} className="sw-conf" style={{ background: c.c, ['--x' as string]: `${c.x}px`, ['--y' as string]: `${c.y}px`, ['--r' as string]: `${c.r}deg` }} />
        ))}

        <div className="sw-title">
          <div className="sw-kicker">SAISON</div>
          <div className="sw-big" data-n={number}>{number}</div>
          <div className="sw-month">{monthLabel}</div>
        </div>
        <div className="sw-flash" />

        <div className="sw-bottom">
          <div className="sw-welcome">
            <h2>Bienvenue dans la saison {number}, <b>{firstName}</b> !</h2>
            <p>Nouvelle garde, nouveau classement. Tout le monde repart à égalité.</p>
          </div>

          <div className="sw-cards">
            <div className="sw-card">
              <div className="sw-ic" style={{ background: 'rgba(47,210,138,.15)', color: '#2fd28a', fontSize: 18 }}>0</div>
              <div><div className="sw-t">XP remis à zéro</div><div className="sw-s">Le classement de {monthLabel.split(' ')[0].toLowerCase()} est grand ouvert : à toi la 1re place.</div></div>
            </div>
            <div className="sw-card">
              <div className="sw-ic" style={{ background: 'rgba(92,200,255,.12)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/ligues/ligue-${Math.max(0, Math.min(5, leagueTier ?? 0))}.png`} alt="" style={{ width: 38, height: 30, objectFit: 'contain' }} />
              </div>
              <div><div className="sw-t">Ta ligue continue</div><div className="sw-s">Tes points de ligue et tes étoiles sont gardés.</div></div>
            </div>
            {isLegend ? (
              <div className="sw-card sw-legend">
                <div className="sw-ic" style={{ background: 'rgba(139,92,246,.3)', color: '#fff', fontSize: 20 }}>⚡</div>
                <div><div className="sw-t">Tu es Légende Immortelle !</div><div className="sw-s">+10 000 UA dans ta boutique et l&apos;insigne ⚡ sur ton profil, pour toujours.</div></div>
              </div>
            ) : (
              <div className="sw-card sw-legend">
                <div className="sw-ic" style={{ background: 'rgba(139,92,246,.25)', color: '#fff', fontSize: 20 }}>⚡</div>
                <div>
                  <div className="sw-t">{legends > 0 ? `${legends} Légende${legends > 1 ? 's' : ''} Immortelle${legends > 1 ? 's' : ''}` : 'Deviens Légende Immortelle'}</div>
                  <div className="sw-s">Insigne ⚡ à vie et +10 000 UA. Seras-tu la prochaine ?</div>
                </div>
              </div>
            )}
          </div>

          <button type="button" className="sw-cta" onClick={enter}>Entrer dans l&apos;Arène</button>
        </div>

        {fx?.sparks.map((s, i) => (
          <div key={i} className={`sw-spark ${i % 2 ? 'sw-g' : ''}`} style={{ left: `${s.l}%`, animationDuration: `${s.d}s`, animationDelay: `${s.delay}s` }} />
        ))}
      </div>
    </div>,
    document.body,
  );
}
