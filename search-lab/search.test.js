// Checks search quality with wording that is NOT in phrases.js.

import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { embed } from './embed.js';
import { phrases, topics } from './phrases.js';
import { buildMap, keywordSearch, meaningSearch, pickTopic } from './search.js';

const texts = phrases.map(phrase => phrase.text);
let vectors;
before(async () => { vectors = await embed(texts); });

const topTopics = async (query, k) => {
  const [vector] = await embed([query]);
  return meaningSearch(vector, vectors, k).map(hit => phrases[hit.index].topic);
};

const topicFor = async query => pickTopic((await embed([query]))[0], vectors, phrases.map(phrase => phrase.topic));

const CASES = [
  ['my dental crown popped off at dinner', 'Lost crown or filling'],
  ['my throat feels like it is closing', 'Swelling or trouble breathing'],
  ['can I come in another day instead', 'Reschedule or cancel'],
  ['I couldn\'t sleep because of my tooth', 'Tooth pain'],
  ['where do I park', 'Hours, location and parking'],
  ['me truena la quijada', 'Grinding and jaw pain'],
  ['my back tooth is aching badly', 'Tooth pain'],
  ['me duele la muela', 'Tooth pain'],
  ['can I come in on a different day instead', 'Reschedule or cancel'],
  ['quiero mover mi cita a otro día', 'Reschedule or cancel'],
  ['which insurance companies do you work with', 'Insurance accepted'],
  ['needles freak me out', 'Nervous about the dentist'],
  ['I want whiter teeth', 'Whitening'],
  ['there is blood when I floss my gums', 'Bleeding gums'],
];
for (const [query, topic] of CASES) {
  test(`"${query}" -> ${topic}`, async () => assert.equal(await topicFor(query), topic));
}

// Missing an emergency is the worst mistake, so an urgent topic must reach the top 3
for (const query of ['I can\'t breathe', 'my throat feels like it is closing', 'no puedo respirar', 'half my face is puffed up', 'the blood won\'t stop', 'my kid\'s tooth got knocked out at soccer']) {
  test(`urgent: "${query}"`, async () => {
    const found = await topTopics(query, 3);
    assert.ok(found.some(name => topics.find(topic => topic.name === name).urgent), `got ${found.join(', ')}`);
  });
}

test('keyword search finds shared words, ignores accents, and returns nothing without a match', () => {
  assert.equal(phrases[keywordSearch('crown fell', texts)[0].index].text, 'my crown fell off');
  assert.ok(keywordSearch('encias', texts).length > 0);
  assert.deepEqual(keywordSearch('xylophone', texts), []);
});

test('phrases are unique and every point on the map is a real number', () => {
  assert.equal(new Set(texts).size, texts.length);
  assert.deepEqual(CASES.filter(([query]) => texts.includes(query)), [], 'test wording must not be in phrases.js');
  const toMap = buildMap(vectors, phrases.map(phrase => phrase.topic));
  assert.ok(vectors.every(vector => toMap(vector).every(Number.isFinite)));
});
