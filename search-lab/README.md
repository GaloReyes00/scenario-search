# Dental Search Lab

Type what a patient might say, in English or Spanish, and compare search by
meaning with keyword search on an interactive map. All phrases are made up.

```bash
cd search-lab
npm install
npm start        # then open http://localhost:5173
npm test
```

The first start downloads a language model (about 144 MB on disk) from Hugging Face into
`.models/`, which git ignores. After that, searches run on your computer.

| File | What it does |
|---|---|
| `phrases.js` | The sample phrases, grouped by topic. Start here to make it yours |
| `embed.js` | Turns text into 384 numbers that capture its meaning |
| `search.js` | Meaning search, keyword search, and the map math |
| `server.js` | Serves the page and answers searches |
| `public/index.html` | The page |

This demo sorts requests. It does not give medical advice.
