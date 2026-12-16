import type { StarterPrompt } from '../types/chat';

export const WELCOME_GREETING =
  'Sampurasun! Kumaha damang? Hayu urang ngobrol santai jeung sopan maké Basa Sunda. Mangga pilih conto patarosan di handap atanapi tulis langsung naon nu rék ditaroskeun.';

export const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'starter-daily',
    category: 'Obrolan Sapopoé',
    title: 'Ngobrol santai ahir pekan',
    prompt:
      'Kumaha damang? Cing béré ideu kagiatan nu pikaresepeun pikeun ngeusian ahir pekan di imah atawa di Bandung.',
  },
  {
    id: 'starter-vocab',
    category: 'Diajar Basa',
    title: 'Bédana abdi, kuring, jeung sim kuring',
    prompt:
      'Pangajarkeun bédana kecap "abdi", "kuring", jeung "sim kuring" dina Basa Sunda, iraha waé dipakéna?',
  },
  {
    id: 'starter-message',
    category: 'Pesen Sopan',
    title: 'Nulis pesen sopan ka guru atawa dunungan',
    prompt:
      'Pangdamelkeun conto pesen WhatsApp dina Basa Sunda anu sopan pikeun nyuhunkeun widi teu tiasa lebet damel margi nuju teu damang.',
  },
  {
    id: 'starter-culinary',
    category: 'Kuliner Priangan',
    title: 'Kadaharan khas Sunda & resépna',
    prompt:
      'Rekomendasikeun 5 kadaharan khas Sunda nu ngeunah jeung béré hiji resép basajan nu gampang dipraktekkeun di dapur.',
  },
  {
    id: 'starter-proverb',
    category: 'Budaya Sunda',
    title: 'Harti paribasa Cageur Bageur Bener',
    prompt:
      'Cing terangkeun harti filosofi Sunda "Cageur, Bageur, Bener, Pinter, Singer" dina kahirupan sapopoé jaman ayeuna.',
  },
  {
    id: 'starter-sisindiran',
    category: 'Sastra Sunda',
    title: 'Pangnyieunkeun sisindiran Sunda',
    prompt:
      'Pangnyieunkeun 3 sisindiran Sunda nu haneut jeung pikaresepeun ngeunaan ngopi isuk-isuk saméméh digawé!',
  },
];
