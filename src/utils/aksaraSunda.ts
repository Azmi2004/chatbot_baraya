const SWARA_VOWELS: Record<string, string> = {
  a: '\u1B83', // ᮃ
  i: '\u1B84', // ᮄ
  u: '\u1B85', // ᮅ
  é: '\u1B86', // ᮆ
  è: '\u1B86', // ᮆ
  o: '\u1B87', // ᮇ
  e: '\u1B88', // ᮈ
  eu: '\u1B89', // ᮉ
};

const RARANGKEN_VOWELS: Record<string, string> = {
  a: '', // Inherent vowel in Ngalagena
  i: '\u1BA4', // ᮤ Panghulu
  u: '\u1BA5', // ᮥ Panyuku
  é: '\u1BA6', // ᮦ Panéléng
  è: '\u1BA6', // ᮦ Panéléng
  o: '\u1BA7', // ᮧ Panolong
  e: '\u1BA8', // ᮨ Pamepet
  eu: '\u1BA9', // ᮩ Paneuleung
};

const NGALAGENA: Record<string, string> = {
  k: '\u1B8A', // ᮊ ka
  q: '\u1B8B', // ᮋ qa
  g: '\u1B8C', // ᮌ ga
  ng: '\u1B8D', // ᮍ nga
  c: '\u1B8E', // ᮎ ca
  j: '\u1B8F', // ᮏ ja
  z: '\u1B90', // ᮐ za
  ny: '\u1B91', // ᮑ nya
  t: '\u1B92', // ᮒ ta
  d: '\u1B93', // ᮓ da
  n: '\u1B94', // ᮔ na
  p: '\u1B95', // ᮕ pa
  f: '\u1B96', // ᮖ fa
  v: '\u1B97', // ᮗ va
  b: '\u1B98', // ᮘ ba
  m: '\u1B99', // ᮙ ma
  y: '\u1B9A', // ᮚ ya
  r: '\u1B9B', // ᮛ ra
  l: '\u1B9C', // ᮜ la
  w: '\u1B9D', // ᮝ wa
  s: '\u1B9E', // ᮞ sa
  x: '\u1B9F', // ᮟ xa
  h: '\u1BA0', // ᮠ ha
  kh: '\u1BAE', // ᮮ kha
  sy: '\u1BAF', // ᮯ sya
};

const PANYECEK = '\u1B80'; // ᮀ (-ng)
const PANGLAYAR = '\u1B81'; // ᮁ (-r)
const PANGWISAD = '\u1B82'; // ᮂ (-h)
const PAMINGKAL = '\u1BA1'; // ᮡ (-y-)
const PANYAKRA = '\u1BA2'; // ᮢ (-r-)
const PANYIKU = '\u1BA3'; // ᮣ (-l-)
const PAMAEH = '\u1BAA'; // ᮪ (virama)

const SUNDANESE_DIGITS: Record<string, string> = {
  '0': '\u1BB0',
  '1': '\u1BB1',
  '2': '\u1BB2',
  '3': '\u1BB3',
  '4': '\u1BB4',
  '5': '\u1BB5',
  '6': '\u1BB6',
  '7': '\u1BB7',
  '8': '\u1BB8',
  '9': '\u1BB9',
};

const GLIDE_ONSET_CONSONANTS = new Set(['k', 'g', 'c', 'j', 't', 'd', 'p', 'b', 'f', 'v', 's']);

export function cleanMarkdownForTransliteration(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, (block) =>
      block.replace(/^```[^\n]*\n?/, '').replace(/```$/, '')
    )
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '• ')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

function matchVowelAt(word: string, index: number): { token: string; length: number } | null {
  if (index >= word.length) return null;
  if (word.startsWith('eu', index)) {
    return { token: 'eu', length: 2 };
  }
  const ch = word[index];
  if (ch in SWARA_VOWELS) {
    return { token: ch, length: 1 };
  }
  return null;
}

function matchConsonantAt(word: string, index: number): { token: string; length: number } | null {
  if (index >= word.length) return null;
  const two = word.slice(index, index + 2);
  if (two === 'ng' || two === 'ny' || two === 'kh' || two === 'sy') {
    return { token: two, length: 2 };
  }
  const ch = word[index];
  if (ch in NGALAGENA) {
    return { token: ch, length: 1 };
  }
  return null;
}

function transliterateWord(rawWord: string): string {
  const word = rawWord.toLowerCase();
  let out = '';
  let i = 0;
  let afterVowel = false;

  while (i < word.length) {
    // Digits
    const digit = SUNDANESE_DIGITS[word[i]];
    if (digit) {
      out += digit;
      i += 1;
      afterVowel = false;
      continue;
    }

    // Vowel at current position -> Swara (independent vowel)
    const vowel = matchVowelAt(word, i);
    if (vowel) {
      out += SWARA_VOWELS[vowel.token];
      i += vowel.length;
      afterVowel = true;
      continue;
    }

    // Consonant at current position
    const cons = matchConsonantAt(word, i);
    if (cons) {
      const nextIdx = i + cons.length;
      const directVowel = matchVowelAt(word, nextIdx);

      // Check medial glide (-r-, -l-, -y-) when consonant is onset (word start or post-consonant)
      if (!directVowel && !afterVowel && GLIDE_ONSET_CONSONANTS.has(cons.token)) {
        const glideChar = word[nextIdx];
        const vowelAfterGlide = matchVowelAt(word, nextIdx + 1);
        if (
          vowelAfterGlide &&
          (glideChar === 'r' || glideChar === 'l' || glideChar === 'y')
        ) {
          const medialSign =
            glideChar === 'r' ? PANYAKRA : glideChar === 'l' ? PANYIKU : PAMINGKAL;
          out += NGALAGENA[cons.token] + medialSign + RARANGKEN_VOWELS[vowelAfterGlide.token];
          i = nextIdx + 1 + vowelAfterGlide.length;
          afterVowel = true;
          continue;
        }
      }

      if (directVowel) {
        out += NGALAGENA[cons.token] + RARANGKEN_VOWELS[directVowel.token];
        i = nextIdx + directVowel.length;
        afterVowel = true;
        continue;
      }

      // Syllable coda (no vowel following)
      if (afterVowel && cons.token === 'ng') {
        out += PANYECEK;
        i = nextIdx;
        afterVowel = false;
        continue;
      }
      if (afterVowel && cons.token === 'r') {
        out += PANGLAYAR;
        i = nextIdx;
        afterVowel = false;
        continue;
      }
      if (afterVowel && cons.token === 'h') {
        out += PANGWISAD;
        i = nextIdx;
        afterVowel = false;
        continue;
      }

      out += NGALAGENA[cons.token] + PAMAEH;
      i = nextIdx;
      afterVowel = false;
      continue;
    }

    // Fallback: preserve non-Sundanese punctuation/symbols
    out += rawWord[i];
    i += 1;
    afterVowel = false;
  }

  return out;
}

export function toAksaraSunda(latinText: string): string {
  const cleaned = cleanMarkdownForTransliteration(latinText);
  if (!cleaned) return '';

  // Tokenize by runs of Latin letters/digits vs whitespace/punctuation
  const tokens = cleaned.match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9]+|[^A-Za-zÀ-ÖØ-öø-ÿ0-9]+/g);
  if (!tokens) return '';

  return tokens
    .map((token) => (/^[A-Za-zÀ-ÖØ-öø-ÿ0-9]+$/.test(token) ? transliterateWord(token) : token))
    .join('');
}
