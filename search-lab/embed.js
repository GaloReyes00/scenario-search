// embed.js — turns text into a list of 384 numbers that captures its meaning.
// Phrases that mean similar things get similar numbers, even across languages.

import { pipeline, env } from '@huggingface/transformers';
import { fileURLToPath } from 'node:url';

// Keep the model in this folder (git-ignored). It downloads once, then loads from disk.
env.cacheDir = fileURLToPath(new URL('./.models', import.meta.url));

const MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
let extractor;

export async function embed(texts) {
  extractor ??= pipeline('feature-extraction', MODEL, { dtype: 'q8' });
  const run = await extractor;
  const vectors = [];
  for (let i = 0; i < texts.length; i += 64) { // small batches keep memory low
    const output = await run(texts.slice(i, i + 64), { pooling: 'mean', normalize: true });
    vectors.push(...output.tolist());
  }
  return vectors;
}
