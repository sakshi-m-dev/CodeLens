export const SECTION_META = [
  { key: 'purpose', title: 'Purpose' },
  { key: 'how', title: 'How it works' },
  { key: 'connections', title: 'Connections' },
  { key: 'watch', title: 'Watch out for' },
];

const BY_TITLE = new Map(SECTION_META.map((s) => [s.title.toLowerCase(), s]));

// Splits a Gemini explanation markdown string into the four expected cards.
// Returns null if any required heading is missing so the UI falls back to plain markdown.
export function parseExplanation(markdown) {
  if (typeof markdown !== 'string' || !markdown.trim()) return null;

  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const buckets = new Map();
  let current = null;

  for (const line of lines) {
    const match = line.match(/^\s{0,3}#{1,4}\s+(.+?)\s*#*\s*$/);
    if (match) {
      const normalized = match[1].replace(/[:*`]/g, '').trim().toLowerCase();
      const meta = BY_TITLE.get(normalized);
      if (meta) {
        current = meta.key;
        buckets.set(current, []);
        continue;
      }
      // An unknown heading after a section ends the previous card cleanly
      current = null;
      continue;
    }
    if (current) buckets.get(current).push(line);
  }

  for (const { key } of SECTION_META) {
    const body = buckets.get(key)?.join('\n').trim();
    if (!body) return null;
  }

  return SECTION_META.map(({ key, title }) => ({
    key,
    title,
    body: buckets.get(key).join('\n').trim(),
  }));
}
