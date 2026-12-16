export interface KecapHarian {
  kecap: string;
  caraBaca: string;
  undakUsuk: 'Loma' | 'Lemes' | 'Loma & Lemes';
  arti: string;
  contohKalimah: string;
}

export const KECAP_HARIAN_LIST: KecapHarian[] = [
  {
    kecap: 'Soméah',
    caraBaca: 'so-mé-ah ("é" dibaca jelas sapertos "bébék")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Ramah, murah senyum, dan bersahabat kepada tamu atau orang lain.',
    contohKalimah: 'Urang Sunda mah kawéntar soméah ka sémah anu sumping.',
  },
  {
    kecap: 'Rinéh',
    caraBaca: 'ri-néh ("é" dibaca jelas sapertos "tétéh")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Tenang, santai, tidak terburu-buru, dan punya waktu luang.',
    contohKalimah: 'Engké sonten upami tos rinéh, hayu urang ngawangkong di tepas.',
  },
  {
    kecap: 'Sauyunan',
    caraBaca: 'sa-u-yu-nan',
    undakUsuk: 'Loma & Lemes',
    arti: 'Rukun, kompak, seia sekata, dan saling bahu-membahu.',
    contohKalimah: 'Warga lembur téh hirup sauyunan nalika ngalaksanakeun kerja bakti.',
  },
  {
    kecap: 'Tumarima',
    caraBaca: 'tu-ma-ri-ma',
    undakUsuk: 'Loma & Lemes',
    arti: 'Ikhlas, bersyukur, dan menerima keadaan atau pemberian dengan lapang dada.',
    contohKalimah: 'Sagala rezeki anu katampi kedah ditampian ku haté anu tumarima.',
  },
  {
    kecap: 'Ngajénan',
    caraBaca: 'nga-jé-nan ("é" dibaca jelas sapertos "lélé")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Menghargai, menghormati perasaan atau pendapat orang lain.',
    contohKalimah: 'Urang kedah silih ngajénan sanajan béda pamadegan.',
  },
  {
    kecap: 'Merenah',
    caraBaca: 'me-re-nah ("e" pepet lemah sapertos "emas")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Tepat, pantas, nyaman, dan pas pada tempatnya.',
    contohKalimah: 'Basa Sundana téh tos merenah pisan dilarapkeun ka sepuh.',
  },
  {
    kecap: 'Rancagé',
    caraBaca: 'ran-ca-gé ("é" dibaca jelas sapertos "saté")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Kreatif, cekatan, terampil, dan penuh gagasan baru.',
    contohKalimah: 'Nonoman ayeuna seueur anu rancagé ngembangkeun usaha lokal.',
  },
  {
    kecap: 'Singer',
    caraBaca: 'si-nger ("e" pepet sapertos "bener")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Cekatan, penuh inisiatif, dan peka untuk segera membantu tanpa disuruh.',
    contohKalimah: 'Budak téh kacida singerna, teu kedah diémutan tos langsung mantuan.',
  },
  {
    kecap: 'Ludeung',
    caraBaca: 'lu-deung ("eu" dilafalkeun tengah datar, lain "u" atawa "o")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Berani, percaya diri, dan tidak gentar menghadapi tantangan.',
    contohKalimah: 'Anjeunna ludeung nyarios di payuneun balaréa.',
  },
  {
    kecap: 'Geugeut',
    caraBaca: 'geu-geut ("eu" dilafalkeun tengah datar sapertos "beureum")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Sangat sayang, mesra, erat penuh kasih (sering untuk keluarga).',
    contohKalimah: 'Kanyaah indung ka anakna kacida geugeutna sapanjang hirup.',
  },
  {
    kecap: 'Pépéling',
    caraBaca: 'pé-pé-ling ("é" dibaca jelas sapertos "méméh")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Nasihat, pengingat yang baik, atau petuah bijak.',
    contohKalimah: 'Pépéling ti aki sareng nini téh kudu terus diinget nepi ka kolot.',
  },
  {
    kecap: 'Kareueus',
    caraBaca: 'ka-reu-eus ("eu" dua kali sapertos "seueur")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Kebanggaan; sesuatu atau seseorang yang membanggakan.',
    contohKalimah: 'Angklung janten salah sahiji kareueus budaya urang Sunda.',
  },
  {
    kecap: 'Ngawangkong',
    caraBaca: 'nga-wang-kong',
    undakUsuk: 'Loma & Lemes',
    arti: 'Mengobrol santai atau berbincang akrab.',
    contohKalimah: 'Resep pisan ngawangkong bari nginum bajigur haneut pas hujan.',
  },
  {
    kecap: 'Balébat',
    caraBaca: 'ba-lé-bat ("é" dibaca jelas sapertos "témpo")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Fajar menyingsing; cahaya kemerahan di ufuk timur menjelang pagi.',
    contohKalimah: 'Isuk-isuk wanci balébat, hawa di lembur karasa seger kénéh.',
  },
  {
    kecap: 'Layung',
    caraBaca: 'la-yung',
    undakUsuk: 'Loma & Lemes',
    arti: 'Lembayung; cahaya senja kekuningan/jingga saat matahari terbenam.',
    contohKalimah: 'Langit kulon katémbong éndah ku warna layung wanci magrib.',
  },
  {
    kecap: 'Saeutik',
    caraBaca: 'sa-eu-tik ("eu" dilafalkeun datar sapertos "heula")',
    undakUsuk: 'Loma',
    arti: 'Sedikit (padanan lemesnya: sakedik).',
    contohKalimah: 'Cik pangnambahkeun gula saeutik kana cikopi ieu.',
  },
  {
    kecap: 'Sakedap',
    caraBaca: 'sa-ke-dap ("e" pepet lemah sapertos "seger")',
    undakUsuk: 'Lemes',
    arti: 'Sebentar (padanan lomanya: sakeudeung).',
    contohKalimah: 'Punten antosan sakedap, abdi badé nyandak buku heula.',
  },
  {
    kecap: 'Ngariksa',
    caraBaca: 'nga-rik-sa',
    undakUsuk: 'Loma & Lemes',
    arti: 'Menjaga, memelihara, dan merawat dengan penuh perhatian.',
    contohKalimah: 'Kawajiban urang saréréa pikeun ngariksa leuweung jeung cai.',
  },
  {
    kecap: 'Wening',
    caraBaca: 'we-ning ("e" pepet sapertos "lemes")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Jernih, bening, suci, atau tenang (air maupun hati).',
    contohKalimah: 'Cai ti gunung téh kacida weningna tur tiis kana awak.',
  },
  {
    kecap: 'Pangapunten',
    caraBaca: 'pa-nga-pun-ten ("e" pepet di tungtung sapertos "dinten")',
    undakUsuk: 'Lemes',
    arti: 'Permintaan maaf / permohonan ampun yang halus dan sopan.',
    contohKalimah: 'Sim kuring nyuhunkeun pangapunten bilih aya cariosan anu kirang merenah.',
  },
  {
    kecap: 'Dipiasih',
    caraBaca: 'di-pi-a-sih',
    undakUsuk: 'Loma & Lemes',
    arti: 'Disayangi, dicintai, dan dikasihi oleh banyak orang.',
    contohKalimah: 'Jalma anu handap asor sok dipiasih ku batur di mana waé.',
  },
  {
    kecap: 'Handap Asor',
    caraBaca: 'han-dap a-sor',
    undakUsuk: 'Loma & Lemes',
    arti: 'Rendah hati, tidak sombong, dan sopan santun.',
    contohKalimah: 'Sanajan pinter jeung beunghar, anjeunna tetep handap asor.',
  },
  {
    kecap: 'Nyalindung',
    caraBaca: 'nya-lin-dung',
    undakUsuk: 'Loma & Lemes',
    arti: 'Berteduh atau berlindung (dari hujan, panas, atau bahaya).',
    contohKalimah: 'Nalika hujan gedé turun, urang nyalindung heula di saung.',
  },
  {
    kecap: 'Sareundeuk Saigel',
    caraBaca: 'sa-reun-deuk sa-i-gel ("eu" dua kali, "e" pepet dina "igel")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Sehati, seirama, dan kompak dalam bekerja sama mencapai tujuan.',
    contohKalimah: 'Lamun urang sareundeuk saigel, pagawéan beurat ogé karasa hampang.',
  },
  {
    kecap: 'Kanyaah',
    caraBaca: 'ka-nya-ah',
    undakUsuk: 'Loma & Lemes',
    arti: 'Rasa sayang atau kasih sayang yang tulus.',
    contohKalimah: 'Kanyaah kolot ka anak teu aya watesna.',
  },
  {
    kecap: 'Miara',
    caraBaca: 'mi-a-ra',
    undakUsuk: 'Loma & Lemes',
    arti: 'Merawat, menjaga, atau melestarikan (hewan, tanaman, tradisi).',
    contohKalimah: 'Urang kedah miara Basa Sunda sangkan tetep hirup di jaman modéren.',
  },
  {
    kecap: 'Gumelar',
    caraBaca: 'gu-me-lar ("e" pepet sapertos "lebar")',
    undakUsuk: 'Loma & Lemes',
    arti: 'Lahir ke dunia, hadir, atau terhampar luas.',
    contohKalimah: 'Sababaraha seniman Sunda gumelar ti wewengkon Priangan.',
  },
  {
    kecap: 'Seueur',
    caraBaca: 'seu-eur ("eu" dua kali dilafalkeun tengah datar)',
    undakUsuk: 'Lemes',
    arti: 'Banyak (padanan lomanya: loba).',
    contohKalimah: 'Dina kamus ieu seueur pisan kecap Sunda anu saé pikeun diajar.',
  },
];

export function getDailyKecapIndex(date = new Date()): number {
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash % KECAP_HARIAN_LIST.length;
}

export function getNextRandomKecapIndex(currentIndex: number): number {
  if (KECAP_HARIAN_LIST.length <= 1) return 0;
  let next = currentIndex;
  while (next === currentIndex) {
    next = Math.floor(Math.random() * KECAP_HARIAN_LIST.length);
  }
  return next;
}
