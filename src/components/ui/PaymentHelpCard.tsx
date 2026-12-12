import { ADMIN_WHATSAPP } from './ContactAdminButton';

// Encadré « Problème de paiement ? » des pages d'abonnement (Premium, Pass Élite) :
// renvoie vers le WhatsApp de l'administration, jamais vers le numéro qui reçoit les paiements.
// Purement informatif : ne touche pas au circuit d'envoi de reçu ni à la validation.

const SUBJECT = {
  premium: 'mon abonnement Premium',
  pass: 'mon Pass Élite',
} as const;

export default function PaymentHelpCard({ offer, tone = 'light', className = '' }: {
  offer: keyof typeof SUBJECT;
  tone?: 'light' | 'gold';
  className?: string;
}) {
  const text = `Bonjour, j'ai un problème avec le paiement ou la validation de ${SUBJECT[offer]} sur Dr. Stone Arena.`;
  const href = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(text)}`;
  const gold = tone === 'gold';

  return (
    <div className={`rounded-3xl border-2 p-5 text-center ${gold ? 'border-gold/30 bg-gold/5' : 'border-gray-200 bg-white'} ${className}`}>
      <p className={`text-sm font-bold leading-relaxed ${gold ? 'text-[#f5ecd2]' : 'text-gray-800'}`}>
        Si tu rencontres un problème avec ton paiement ou avec la validation de {SUBJECT[offer]}, contacte l&apos;administration.
      </p>
      <p className={`mt-3 rounded-2xl px-3 py-2 text-xs font-extrabold leading-relaxed ${gold ? 'bg-heart/10 text-heart' : 'bg-red-50 text-red-600'}`}>
        ⚠️ N&apos;écris surtout pas au numéro sur lequel tu as envoyé l&apos;argent : écris directement à l&apos;administration.
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3.5 text-sm font-extrabold text-white shadow-[0_4px_0_#128C4B] transition-transform active:translate-y-1 active:shadow-[0_1px_0_#128C4B]"
      >
        <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
        </svg>
        Écrire à l&apos;administration sur WhatsApp
      </a>
    </div>
  );
}
