export interface ImageIntentResult {
  isImageRequest: boolean;
  imagePrompt: string;
}

const STRICT_NON_GENERATION_QUESTION_PATTERN =
  /^\s*(?:naon\s+(?:ari|hartina|bedana|bédana)|kumaha\s+(?:cara|carana)\s+(?:ngagambar|nyieun\s+gambar|ngadamel\s+gambar|menggambar)|naha|saha|iraha|di\s*mana|dimana|apa\s+(?:itu|arti|maksud)|bagaimana\s+cara\s+(?:menggambar|membuat\s+gambar)|jelaskeun|jelaskan|terangkeun|caritakeun|ceritakan)\b/i;

const ACTION_VERBS =
  '(?:cik\\s+jien|cik\\s+jieun|cing\\s+jien|cing\\s+jieun|cobi\\s+jien|cobi\\s+jieun|pangnyieunkeun|pangjieunkeun|pangjienkeun|pangdamelkeun|pangngagambarkeun|panggambarkeun|nyieunkeun|jieunkeun|jienkeun|damelkeun|ngadamelkeun|ngagambarkeun|gambarkeun|gambarken|gambarkan|gambarin|ngagambar|ngadamel|nyieun|jieun|jiun|jien|damel|buatkan|bikinkan|buatkeun|buat|bikin|ciptakan|tingalikeun|tembongkeun|t[eé]mbongkeun|tunjukeun|lihatkeun|tampilkan|carikeun|t[eé]angankeun|teangankeun|generate|create|draw|paint|render|make)';

const MEDIA_NOUNS =
  '(?:gambar(?:na)?|foto(?:na)?|poto(?:na)?|potr[eé]t(?:na)?|ilustrasi(?:na)?|garafiti|grafiti|graffiti|lukisan(?:na)?|sketsa(?:na)?|poster(?:na)?|ikon(?:na)?|logo(?:na)?|kartun(?:na)?|karikatur(?:na)?|animasi(?:na)?|wallpaper(?:na)?|komik(?:na)?|image|picture|illustration|drawing|artwork|sketch)';

const VERB_THEN_NOUN_REGEX = new RegExp(`\\b${ACTION_VERBS}\\b[\\s\\S]{0,40}\\b${MEDIA_NOUNS}\\b`, 'i');
const NOUN_THEN_VERB_REGEX = new RegExp(`\\b${MEDIA_NOUNS}\\b[\\s\\S]{0,60}\\b${ACTION_VERBS}\\b`, 'i');

// Informal Sundanese phrasings like "cik gambar ken", "gambar keun", "foto keun", "ilustrasi ken"
const SUFFIXED_MEDIA_REQUEST_REGEX =
  /\b(?:cik|cing|cobi|pang|mangga|punten|tolong)?\s*(?:gambar|foto|poto|ilustrasi|lukisan|sketsa)(?:na)?\s*(?:keun|ken)\b/i;
const POLITE_MEDIA_REQUEST_ANYWHERE_REGEX =
  /\b(?:cik|cing|cobi)\s+(?:atuh\s+)?(?:gambar|foto|poto|ilustrasi|garafiti|grafiti|lukisan)\b/i;
const WANT_TO_SEE_MEDIA_REGEX =
  /\b(?:hoyong|hayang|mau|ingin|cobi|cik)\s+(?:ningali|nembe|nempo|lihat|t[eé]ang|cari)\s+(?:gambar|foto|poto|ilustrasi)\b/i;

const DIRECT_DRAW_VERB_REGEX =
  /^(?:baraya[,\s]+)?(?:cik|cing|cobi|mangga|punten|tolong|hoyong|hayang|tiasa|bisa|mau|ingin|please)?\s*(?:pangngagambarkeun|panggambarkeun|ngagambarkeun|gambarkeun|gambarken|gambarkan|gambarin|ilustrasikan)\s+(?!harti|ma'na|makna|konsep|konsép|kumaha|carana|arti|cara).{2,}/i;
const DIRECT_GRAFFITI_REGEX =
  /^(?:baraya[,\s]+)?(?:cik|cing|cobi|mangga|punten|tolong|hoyong|hayang|tiasa|bisa)?\s*(?:(?:cik\s+)?(?:jien|jiun|jieun|pangnyieunkeun|nyieun|damel|buatkan|bikinkan|bikin)\s+)?(?:garafiti|grafiti|graffiti)\b/i;
const POLITE_MEDIA_START_REGEX =
  /^(?:baraya[,\s]+)?(?:cik|cing|cobi|mangga|punten|tolong|hoyong|hayang|mau|ingin)\s+(?:gambar|foto|poto|ilustrasi|lukisan|sketsa|poster|logo|kartun|karikatur)\s+(?!naon|kumaha|saha|iraha|dimana|di\s*mana|itu|teh|téh)\S.{1,}/i;

function cleanImagePrompt(input: string): string {
  let result = input.trim();

  // Strip trailing informal image requests such as "cik gambar ken", "cik gambarkeun", "pangnyieunkeun"
  const trailingSuffixedMedia =
    /[\s,]*(?:ku\s+(?:baraya|anjeun|abdi)\s+)?(?:cik|cing|cobi|mangga|punten|tolong|pang)?\s*(?:gambar|foto|poto|ilustrasi|lukisan|sketsa)(?:na)?\s*(?:keun|ken)(?:\s+(?:nya|yeuh|atuh|dong|lah|please))?[.!?]*$/i;
  const trailingPoliteMedia =
    /[\s,]*(?:cik|cing|cobi)\s+(?:atuh\s+)?(?:gambar|foto|poto|ilustrasi)(?:na)?(?:\s+(?:nya|yeuh|atuh))?[.!?]*$/i;
  const trailingCommandVerb = new RegExp(
    `[\\s,]+(?:cik|cing|cobi|mangga|punten|tolong)?\\s*(?:ku\\s+(?:baraya|anjeun|abdi)\\s+)?${ACTION_VERBS}(?:\\s+(?:ku\\s+(?:baraya|anjeun|abdi)|nya|yeuh|atuh|dong|lah|please))*[.!?]*$`,
    'i'
  );

  // Preserve visual medium nouns (ilustrasi, garafiti, grafiti, lukisan, foto, etc.)
  // while stripping conversational filler & action verbs around them.
  const leadingVerbWithGenericPicture = new RegExp(
    `^(?:baraya[,\\s]+)?(?:cik|cing|cobi|mangga|punten|tolong|mohon|please)?\\s*(?:tiasa|bisa|hoyong|hayang|mau|ingin)?\\s*${ACTION_VERBS}\\s+(?:hij?i\\s+|sebuah\\s+|an?\\s+)?(?:gambar(?:na)?|image|picture)\\s*(?:ngeunaan|tentang|mengenai|of|about)?\\s*`,
    'i'
  );
  const leadingVerbWithSpecificNoun = new RegExp(
    `^(?:baraya[,\\s]+)?(?:cik|cing|cobi|mangga|punten|tolong|mohon|please)?\\s*(?:tiasa|bisa|hoyong|hayang|mau|ingin)?\\s*${ACTION_VERBS}\\s+(?:hij?i\\s+|sebuah\\s+|an?\\s+)?(?=${MEDIA_NOUNS}\\b)`,
    'i'
  );
  const leadingDirectDraw =
    /^(?:baraya[,\s]+)?(?:cik|cing|cobi|mangga|punten|tolong|mohon|please)?\s*(?:pangngagambarkeun|panggambarkeun|ngagambarkeun|gambarkeun|gambarken|gambarkan|gambarin|ilustrasikan|draw|paint)\s*(?:ngeunaan|tentang|mengenai)?\s*/i;
  const leadingWantToSee =
    /^(?:baraya[,\s]+)?(?:cik|cing|cobi|mangga|punten|tolong)?\s*(?:hoyong|hayang|mau|ingin)\s+(?:ningali|nembe|nempo|lihat|t[eé]ang|cari)\s+(?:gambar(?:na)?|image|picture)?\s*/i;
  const leadingPoliteFiller =
    /^(?:baraya[,\s]+)?(?:cik|cing|cobi|mangga|punten|tolong|hoyong|hayang|mau|ingin)\s+(?:gambar(?:na)?\s+)?/i;

  if (leadingVerbWithGenericPicture.test(result)) {
    const stripped = result.replace(leadingVerbWithGenericPicture, '').trim();
    if (stripped.length >= 2) result = stripped;
  } else if (leadingVerbWithSpecificNoun.test(result)) {
    const stripped = result.replace(leadingVerbWithSpecificNoun, '').trim();
    if (stripped.length >= 2) result = stripped;
  } else if (leadingDirectDraw.test(result)) {
    const stripped = result.replace(leadingDirectDraw, '').trim();
    if (stripped.length >= 2) result = stripped;
  } else if (leadingWantToSee.test(result)) {
    const stripped = result.replace(leadingWantToSee, '').trim();
    if (stripped.length >= 2) result = stripped;
  } else if (leadingPoliteFiller.test(result)) {
    const stripped = result.replace(leadingPoliteFiller, '').trim();
    if (stripped.length >= 2) result = stripped;
  }

  if (trailingSuffixedMedia.test(result)) {
    const stripped = result.replace(trailingSuffixedMedia, '').trim();
    if (stripped.length >= 2) result = stripped;
  } else if (trailingPoliteMedia.test(result)) {
    const stripped = result.replace(trailingPoliteMedia, '').trim();
    if (stripped.length >= 2) result = stripped;
  } else if (trailingCommandVerb.test(result)) {
    const stripped = result.replace(trailingCommandVerb, '').trim();
    if (stripped.length >= 2) result = stripped;
  }

  // Strip conversational question starters when combined with an explicit image command (e.g., "kumaha imah adat na baduy cik gambar ken")
  result = result
    .replace(/^(?:baraya[,\s]+)?(?:kumaha|sapertos\s+kumaha|jiga\s+kumaha|kawas\s+kumaha)\s+(?:rupa\s+|bentuk\s+|wujud\s+|kaayaan\s+)?/i, '')
    .replace(/^(?:gambar|image|picture)\s+/i, '')
    .replace(/\s+(?:teh|téh|nya)\s*$/i, '')
    .trim();

  return result || input.trim();
}

export function extractImagePrompt(input: string): ImageIntentResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { isImageRequest: false, imagePrompt: '' };
  }

  const normalized = trimmed.replace(/^baraya[\s,:-]+/i, '').trim();
  const candidates = [trimmed, normalized];

  const hasExplicitCommand = candidates.some(
    (text) =>
      VERB_THEN_NOUN_REGEX.test(text) ||
      NOUN_THEN_VERB_REGEX.test(text) ||
      SUFFIXED_MEDIA_REQUEST_REGEX.test(text) ||
      POLITE_MEDIA_REQUEST_ANYWHERE_REGEX.test(text) ||
      WANT_TO_SEE_MEDIA_REGEX.test(text) ||
      DIRECT_DRAW_VERB_REGEX.test(text) ||
      DIRECT_GRAFFITI_REGEX.test(text) ||
      POLITE_MEDIA_START_REGEX.test(text)
  );

  if (!hasExplicitCommand) {
    return { isImageRequest: false, imagePrompt: '' };
  }

  // Exclude pure "how to draw" or "what is a picture" questions unless they also ask Baraya to generate/show one
  if (
    STRICT_NON_GENERATION_QUESTION_PATTERN.test(trimmed) &&
    !SUFFIXED_MEDIA_REQUEST_REGEX.test(trimmed) &&
    !POLITE_MEDIA_REQUEST_ANYWHERE_REGEX.test(trimmed) &&
    !WANT_TO_SEE_MEDIA_REGEX.test(trimmed)
  ) {
    return { isImageRequest: false, imagePrompt: '' };
  }

  const imagePrompt = cleanImagePrompt(trimmed);
  return {
    isImageRequest: imagePrompt.length >= 2,
    imagePrompt: imagePrompt || trimmed,
  };
}
