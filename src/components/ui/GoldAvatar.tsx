'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { getFrameDef } from '@/lib/personnalisation-data';

type GoldAvatarProps = {
  imageUrl?: string | null;
  initials: string;
  passActive?: boolean;
  frameKey?: string | null; // 🖼️ Cadre équipé — REMPLACE l'Anneau d'Or
  premium?: boolean; // 👑 Premium : Anneau d'Or qui tourne (sans les étincelles, réservées au Pass Élite)
  size?: number;
};

const GOLD_GRADIENT = 'conic-gradient(from 0deg, #b45309, #f59e0b, #fde68a, #ffffff, #fde68a, #f59e0b, #b45309)';
const GOLD_GLOW: [string, string, string] = ['0 0 6px rgba(251,191,36,0.45)', '0 0 16px rgba(251,191,36,0.85)', '0 0 6px rgba(251,191,36,0.45)'];
const GOLD_PARTICLE = '#fbbf24';

export default function GoldAvatar({ imageUrl, initials, passActive = false, frameKey, premium = false, size = 32 }: GoldAvatarProps) {
  const reduceMotion = useReducedMotion();
  const frame = frameKey ? getFrameDef(frameKey) : null;

  if (!frame && !passActive && !premium) {
    if (imageUrl) {
      return <img src={imageUrl} alt="" style={{ width: size, height: size }} className="rounded-full object-cover" />;
    }
    return (
      <div style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }} className="rounded-full bg-blue-500 text-white flex items-center justify-center font-bold">
        {initials}
      </div>
    );
  }

  const gradient = frame ? frame.gradient : GOLD_GRADIENT;
  const glow = frame ? frame.glow : GOLD_GLOW;
  const duration = frame ? frame.duration : 3.5;
  const particleColor = frame ? frame.particleColor : GOLD_PARTICLE;
  const effect: string = frame ? frame.effect : passActive ? 'orbit' : 'none'; // étincelles en orbite : Pass Élite seulement
  const ring = Math.max(2, Math.round(size * 0.08));
  const orbitRadius = size / 2 + ring;

  return (
    <motion.div
      className="relative inline-flex items-center justify-center rounded-full"
      style={{ width: size + ring * 2, height: size + ring * 2 }}
      animate={reduceMotion ? undefined : { boxShadow: [glow[0], glow[1], glow[2]] }}
      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
      whileHover={{ scale: 1.08 }}
    >
      {/* Anneau conique rotatif */}
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{ background: gradient }}
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={{ duration, repeat: Infinity, ease: 'linear' }}
      />

      {/* ===== 🔥 FEU : 8 flammes qui lèchent autour + braises qui montent ===== */}
      {frame && !reduceMotion && effect === 'fire' && (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map(angle => (
            <div key={`flame-${angle}`}
              style={{
                position: 'absolute', top: '50%', left: '50%',
                width: Math.max(5, size * 0.18), height: Math.max(9, size * 0.34),
                transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${orbitRadius}px)`,
              }}>
              <div style={{
                width: '100%', height: '100%',
                borderRadius: '50% 50% 50% 50% / 65% 65% 35% 35%',
                background: 'radial-gradient(ellipse at 50% 100%, #fef3c7, #fbbf24 35%, #ea580c 70%, transparent 95%)',
                filter: 'blur(1px)',
                animation: `flameFlicker ${0.8 + (angle % 7) * 0.15}s ease-in-out infinite`,
              }} />
            </div>
          ))}
          {[0, 1, 2, 3, 4].map(i => (
            <span key={`ember-${i}`}
              style={{
                position: 'absolute', borderRadius: '50%',
                width: 3, height: 3, background: '#fdba74', filter: 'blur(0.5px)',
                top: '22%', left: `${14 + i * 18}%`,
                animation: `emberRise ${1.2 + i * 0.25}s ease-out ${i * 0.3}s infinite`,
              }} />
          ))}
        </>
      )}

      {/* ===== 🌌 GALAXIE : étoiles en double orbite contrarotative ===== */}
      {frame && !reduceMotion && effect === 'galaxy' && (
        <>
          <motion.div className="absolute inset-0" animate={{ rotate: 360 }} transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}>
            {[0, 120, 240].map(a => (
              <span key={a} style={{
                position: 'absolute', top: '50%', left: '50%',
                width: Math.max(2, size * 0.07), height: Math.max(2, size * 0.07),
                borderRadius: '50%', background: '#ffffff',
                boxShadow: `0 0 6px ${particleColor}`,
                transform: `translate(-50%, -50%) rotate(${a}deg) translateY(-${orbitRadius + 2}px)`,
                animation: 'starTwinkle 1.6s ease-in-out infinite',
              }} />
            ))}
          </motion.div>
          <motion.div className="absolute inset-0" animate={{ rotate: -360 }} transition={{ duration: 15, repeat: Infinity, ease: 'linear' }}>
            {[60, 240].map(a => (
              <span key={a} style={{
                position: 'absolute', top: '50%', left: '50%',
                width: Math.max(1.5, size * 0.05), height: Math.max(1.5, size * 0.05),
                borderRadius: '50%', background: particleColor,
                boxShadow: `0 0 5px ${particleColor}`,
                transform: `translate(-50%, -50%) rotate(${a}deg) translateY(-${orbitRadius - 1}px)`,
                animation: 'starTwinkle 2.2s ease-in-out infinite',
              }} />
            ))}
          </motion.div>
        </>
      )}

      {/* ===== ⚡ NÉON : enseigne qui grésille ===== */}
      {frame && !reduceMotion && effect === 'neon' && (
        <div className="absolute -inset-1 rounded-full" style={{
          border: `2px solid ${particleColor}`,
          boxShadow: `0 0 12px ${particleColor}, inset 0 0 8px ${particleColor}`,
          animation: 'neonFlicker 2.4s linear infinite',
        }} />
      )}

      {/* ===== 🌈 ARC-EN-CIEL : rotation de teintes ===== */}
      {frame && !reduceMotion && effect === 'rainbow' && (
        <div className="absolute -inset-1 rounded-full" style={{
          boxShadow: '0 0 14px rgba(255,255,255,0.65)',
          animation: 'hueShift 3s linear infinite',
        }} />
      )}

      {/* ===== ❄️ GLACE : éclats scintillants ===== */}
      {frame && !reduceMotion && effect === 'ice' && (
        <>
          {[0, 72, 144, 216, 288].map(a => (
            <span key={a} style={{
              position: 'absolute', top: '50%', left: '50%',
              width: Math.max(3, size * 0.09), height: Math.max(3, size * 0.09),
              background: '#ffffff', borderRadius: '2px',
              transform: `translate(-50%, -50%) rotate(${a + 45}deg) translateY(-${orbitRadius}px)`,
              boxShadow: '0 0 6px #bae6fd',
              animation: `starTwinkle ${1.4 + (a % 3) * 0.5}s ease-in-out infinite`,
            }} />
          ))}
        </>
      )}

      {/* ===== 🟡 ORBITE : particules en orbite (cadres communs + Anneau d'Or) ===== */}
      {!reduceMotion && effect === 'orbit' && (
        <motion.div className="absolute inset-0" animate={{ rotate: 360 }} transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}>
          {[0, 140, 260].map(a => (
            <span key={a} style={{
              position: 'absolute', top: '50%', left: '50%',
              width: Math.max(2.5, size * 0.09), height: Math.max(2.5, size * 0.09),
              borderRadius: '50%', background: particleColor,
              boxShadow: `0 0 6px ${particleColor}`,
              transform: `translate(-50%, -50%) rotate(${a}deg) translateY(-${orbitRadius + 1}px)`,
            }} />
          ))}
        </motion.div>
      )}

      {/* ===== ⚡ FOUDRE : éclairs qui claquent autour du cadre ===== */}
      {frame && !reduceMotion && effect === 'lightning' && (
        <>
          {[0, 90, 180, 270].map((a, i) => (
            <svg key={a} viewBox="0 0 12 18" style={{
              position: 'absolute', top: '50%', left: '50%',
              width: Math.max(8, size * 0.24), height: Math.max(12, size * 0.36),
              transform: `translate(-50%, -50%) rotate(${a + 20}deg) translateY(-${orbitRadius + size * 0.12}px)`,
              filter: 'drop-shadow(0 0 5px #fde047)', animation: `fxBolt ${2.6 + i * 0.4}s linear ${i * 0.55}s infinite`, opacity: 0,
            }}>
              <polygon points="7,0 0,10 5,10 3,18 12,6 7,6" fill="#fef08a" stroke="#facc15" strokeWidth="0.6" />
            </svg>
          ))}
          <div className="absolute -inset-1 rounded-full" style={{ boxShadow: '0 0 14px #38bdf8, inset 0 0 8px #bae6fd', animation: 'neonFlicker 1.9s linear infinite' }} />
        </>
      )}

      {/* ===== 🌌 AURORE : voiles de lumière qui tournent en sens inverse ===== */}
      {frame && !reduceMotion && effect === 'aurora' && (
        <>
          <div className="absolute rounded-full" style={{ inset: -ring * 1.6, background: 'conic-gradient(from 0deg, transparent, #34d399aa, transparent, #a78bfaaa, transparent)', filter: 'blur(5px)', animation: 'fxAuroraSpin 5s linear infinite' }} />
          <div className="absolute rounded-full" style={{ inset: -ring * 1.2, background: 'conic-gradient(from 90deg, transparent, #38bdf8aa, transparent, #f0abfcaa, transparent)', filter: 'blur(4px)', animation: 'fxAuroraSpin 8s linear infinite reverse, hueShift 7s linear infinite' }} />
        </>
      )}

      {/* ===== 👑 ROYAL : couronne qui se balance + étincelles dorées ===== */}
      {frame && !reduceMotion && effect === 'royal' && (
        <>
          <span style={{
            position: 'absolute', left: '50%', top: -size * 0.42, fontSize: Math.max(14, size * 0.5), lineHeight: 1,
            transformOrigin: '50% 100%', filter: 'drop-shadow(0 0 7px #facc15)', animation: 'fxCrown 2.2s ease-in-out infinite', zIndex: 3,
          }}>👑</span>
          {[0, 60, 120, 180, 240, 300].map((a, i) => (
            <span key={a} style={{
              position: 'absolute', top: '50%', left: '50%', fontSize: Math.max(7, size * 0.16), color: '#fef3c7', lineHeight: 1,
              transform: `translate(-50%, -50%) rotate(${a}deg) translateY(-${orbitRadius + 3}px)`,
              animation: `fxSpark ${1.6 + (i % 3) * 0.4}s ease-in-out ${i * 0.25}s infinite`,
            }}>✦</span>
          ))}
        </>
      )}

      {/* ===== 🔥 PHÉNIX : ailes de braise + grandes flammes ===== */}
      {frame && !reduceMotion && effect === 'phoenix' && (
        <>
          {['left', 'right'].map(side => (
            <div key={side} style={{
              position: 'absolute', top: '12%', [side]: -size * 0.62, width: size * 0.75, height: size * 0.62,
              borderRadius: side === 'left' ? '80% 20% 60% 40%' : '20% 80% 40% 60%',
              background: 'radial-gradient(ellipse at 100% 50%, #fde047, #f97316 45%, rgba(220,38,38,0.65) 70%, transparent 90%)',
              transform: side === 'left' ? 'scaleX(-1)' : undefined,
              filter: 'blur(1.5px)', transformOrigin: side === 'left' ? '100% 50%' : '0% 50%',
              animation: 'fxWing 1.4s ease-in-out infinite',
            }} />
          ))}
          {(size <= 44 ? [0, 60, 120, 180, 240, 300] : [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]).map(angle => (
            <div key={`ph-${angle}`} style={{
              position: 'absolute', top: '50%', left: '50%',
              width: Math.max(6, size * 0.22), height: Math.max(11, size * 0.44),
              transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${orbitRadius}px)`,
            }}>
              <div style={{
                width: '100%', height: '100%', borderRadius: '50% 50% 50% 50% / 65% 65% 35% 35%',
                background: 'radial-gradient(ellipse at 50% 100%, #fff7ed, #fde047 30%, #f97316 62%, #dc2626 82%, transparent 96%)',
                filter: 'blur(0.8px)', animation: `flameFlicker ${0.6 + (angle % 5) * 0.12}s ease-in-out infinite`,
              }} />
            </div>
          ))}
          {[0, 1, 2, 3, 4, 5, 6].map(i => (
            <span key={`pe-${i}`} style={{
              position: 'absolute', borderRadius: '50%', width: 3, height: 3, background: '#fdba74', top: '25%', left: `${8 + i * 14}%`,
              animation: `emberRise ${1 + i * 0.2}s ease-out ${i * 0.25}s infinite`,
            }} />
          ))}
        </>
      )}

      {/* ===== 👑 COURONNE DU GRAND CHAMPION (exclusif, champion en titre) : noir profond, or métallique, filet chromé,
           reflet doré qui tourne lentement, couronne d'or au sommet. Animations : transform / opacity seulement. ===== */}
      {frame && effect === 'champion' && (
        <>
          {/* Reflet : un éclat clair qui fait le tour de l'anneau */}
          {!reduceMotion && (
            <motion.div className="absolute inset-0 rounded-full" aria-hidden
              style={{ background: 'conic-gradient(from 0deg, transparent 0deg, rgba(255,246,214,0.95) 18deg, transparent 40deg, transparent 360deg)', mixBlendMode: 'screen' }}
              animate={{ rotate: -360 }} transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }} />
          )}
          {/* Filet chromé intérieur + liseré noir */}
          <div className="absolute rounded-full" aria-hidden style={{ inset: Math.max(1, ring * 0.55), border: '1.5px solid #d7dadf', boxShadow: 'inset 0 0 0 1px #0a0806, 0 0 0 1px #0a0806' }} />
          {/* Couronne d'or */}
          <svg aria-hidden viewBox="0 0 32 22" style={{
            position: 'absolute', left: '50%', top: -Math.max(9, size * 0.3), width: Math.max(16, size * 0.52), height: Math.max(11, size * 0.36),
            transform: 'translateX(-50%)', zIndex: 3, filter: 'drop-shadow(0 0 5px rgba(242,193,78,0.85))',
            animation: reduceMotion ? undefined : 'fxCrown 2.6s ease-in-out infinite', transformOrigin: '50% 100%',
          }}>
            <defs>
              <linearGradient id="gc-gold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff6d6" /><stop offset="45%" stopColor="#f2c14e" /><stop offset="100%" stopColor="#9a6a12" />
              </linearGradient>
            </defs>
            <path d="M2 20 L4 6 L11 12 L16 2 L21 12 L28 6 L30 20 Z" fill="url(#gc-gold)" stroke="#0a0806" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="2" y="17.5" width="28" height="3.5" rx="1" fill="#0a0806" stroke="#d7dadf" strokeWidth="0.8" />
            <circle cx="16" cy="2.6" r="1.8" fill="#fff6d6" /><circle cx="4" cy="6" r="1.4" fill="#fff6d6" /><circle cx="28" cy="6" r="1.4" fill="#fff6d6" />
          </svg>
        </>
      )}

      {/* Photo / initiales */}
      {imageUrl ? (
        <img src={imageUrl} alt="" style={{ width: size, height: size }} className="relative rounded-full object-cover border-2 border-[#0f0a05]" />
      ) : (
        <div
          style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
          className="relative rounded-full bg-gradient-to-br from-yellow-400 to-amber-600 text-[#1a1308] flex items-center justify-center font-extrabold border-2 border-[#0f0a05]"
        >
          {initials}
        </div>
      )}
    </motion.div>
  );
}