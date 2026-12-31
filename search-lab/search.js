// search.js — the two kinds of search, plus the math that draws the map.
// Plain functions with no model or network inside, so they are easy to test.

const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);

const average = rows => rows[0].map((_, i) => rows.reduce((sum, row) => sum + row[i], 0) / rows.length);

const topK = (scores, k) =>
  scores
    .map((score, index) => ({ index, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);

// ---- Search by meaning ----
// Compare the query with every phrase and keep the closest. Checking everything is
// called "exact" search. It's instant for hundreds of phrases and too slow for hundreds of millions.
export function meaningSearch(queryVector, vectors, k = 5) {
  return topK(vectors.map(vector => dot(queryVector, vector)), k);
}

// The single closest phrase is sometimes a fluke, so the 10 closest vote on the topic.
// Raising scores to the 8th power makes close matches count far more than distant ones.
// (This is "k-nearest neighbors". 10 and 8 scored best when each phrase was hidden in turn.)
export function pickTopic(queryVector, vectors, labels) {
  const votes = {};
  for (const { index, score } of meaningSearch(queryVector, vectors, 10)) {
    votes[labels[index]] = (votes[labels[index]] || 0) + Math.max(0, score) ** 8;
  }
  return Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
}

// ---- Keyword search ----
const STOP_WORDS = new Set(
  ('a an and are at can do does for from have i in is it me my of on or that the this to was what when will with you your ' +
   'al con de del el en es la las lo los me mi mis para por que se un una y').split(' ')
);

// Lowercase, drop accents, split into words, ignore very common words
export const words = text =>
  (text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) || [])
    .filter(word => !STOP_WORDS.has(word));

// Count shared words. A rare word like "crown" is worth more than a common one like "tooth".
export function keywordSearch(query, texts, k = 5) {
  const docs = texts.map(text => new Set(words(text)));
  const queryWords = [...new Set(words(query))];
  const weight = word => Math.log(1 + docs.length / (1 + docs.filter(doc => doc.has(word)).length));
  const scores = docs.map(doc => queryWords.reduce((sum, word) => sum + (doc.has(word) ? weight(word) : 0), 0));
  return topK(scores, k).filter(hit => hit.score > 0);
}

// ---- The map ----
// Each phrase is 384 numbers, and a screen has 2. Find the 2 directions that spread the
// topics apart the most (PCA on topic averages), then flatten everything onto them.
// Flattening loses detail, so the ranked list is the truth and the map is a sketch.
export function buildMap(vectors, labels) {
  const groups = Map.groupBy
    ? Map.groupBy(vectors, (_, i) => labels[i])
    : vectors.reduce((map, v, i) => map.set(labels[i], [...(map.get(labels[i]) || []), v]), new Map());
  const centers = [...groups.values()].map(average);
  const middle = average(centers);
  const rows = centers.map(center => center.map((x, i) => x - middle[i]));

  const axes = [];
  for (let n = 0; n < 2; n++) {
    let axis = middle.map((_, i) => Math.sin(i + 1 + n)); // fixed start, so the map never changes
    for (let step = 0; step < 300; step++) {
      const next = middle.map(() => 0);
      for (const row of rows) {
        const amount = dot(row, axis);
        row.forEach((x, i) => { next[i] += amount * x; });
      }
      for (const found of axes) {
        const overlap = dot(next, found);
        found.forEach((x, i) => { next[i] -= overlap * x; });
      }
      const length = Math.hypot(...next);
      axis = next.map(x => x / length);
    }
    axes.push(axis);
  }

  return vector => {
    const centered = vector.map((x, i) => x - middle[i]);
    return axes.map(axis => dot(centered, axis));
  };
}
