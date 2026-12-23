import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = 'gemini-3.8-flash';
const MAX_CODE_CHARS = 30_000;

const SYSTEM_INSTRUCTION = [
  'You are explaining a source code file to a student seeing this codebase for the first time.',
  'Write in plain English and keep the entire response under 250 words.',
  'Format your answer as markdown using exactly these headings:',
  '## Purpose',
  '## How it works',
  '## Connections',
  '## Watch out for',
  'Under "How it works", write 3-6 concise bullet points.',
  'Under "Connections", use the provided imports and imported-by lists.',
  'Describe only what is actually in the code. Say "unclear" instead of guessing.',
].join('\n');

export class GeminiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let cachedKey = null;
let cachedClient = null;

function realClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiError(
      503,
      'Gemini API key is missing. Add GEMINI_API_KEY to server/.env.',
    );
  }
  if (cachedClient && cachedKey === apiKey) return cachedClient;
  cachedKey = apiKey;
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

function formatList(items) {
  return items.length > 0 ? items.map((item) => `- ${item}`).join('\n') : '- none';
}

export function buildPrompt({ path, code, imports = [], importedBy = [] }) {
  const wasCut = code.length > MAX_CODE_CHARS;
  const snippet = wasCut ? code.slice(0, MAX_CODE_CHARS) : code;
  const truncationNote = wasCut
    ? `\nNote: This file was cut to the first ${MAX_CODE_CHARS.toLocaleString()} characters out of ${code.length.toLocaleString()}.`
    : '';

  return [
    `File path: ${path}`,
    '',
    'Imports:',
    formatList(imports),
    '',
    'Imported by:',
    formatList(importedBy),
    truncationNote,
    '',
    'Code:',
    '```',
    snippet,
    '```',
  ].join('\n');
}

function isQuotaError(err) {
  return (
    err?.status === 429 ||
    err?.statusCode === 429 ||
    /\b429\b|quota|resource_exhausted/i.test(String(err?.message ?? ''))
  );
}

export async function explainFile(
  { path, code, imports = [], importedBy = [] },
  client,
) {
  const ai = client ?? realClient();
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const input = buildPrompt({ path, code, imports, importedBy });

  let response;
  try {
    response = await ai.interactions.create({
      model,
      system_instruction: SYSTEM_INSTRUCTION,
      input,
      generation_config: { temperature: 0.2 },
    });
  } catch (err) {
    if (err instanceof GeminiError) throw err;
    if (isQuotaError(err)) {
      throw new GeminiError(429, 'AI is busy, try again in a minute.');
    }
    throw new GeminiError(502, 'Could not get an explanation from Gemini right now.');
  }

  const text = response?.output_text?.trim();
  if (!text) {
    throw new GeminiError(
      502,
      'Gemini returned an empty or blocked response for this file.',
    );
  }
  return text;
}
