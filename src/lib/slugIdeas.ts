const ADJECTIVES = [
  'bright',
  'swift',
  'clear',
  'north',
  'silver',
  'crisp',
  'quiet',
  'solid',
  'amber',
  'cobalt',
  'coral',
  'vivid',
];

const NOUNS = [
  'studio',
  'page',
  'canvas',
  'launch',
  'notes',
  'folio',
  'harbor',
  'market',
  'board',
  'space',
  'craft',
  'press',
];

export function generateSlugIdea(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${adj}-${noun}-${num}`;
}
