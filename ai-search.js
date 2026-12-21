const CDN_PRIMARY = ["https:/", "cdn.jsdelivr.net", "npm", "@huggingface", "transformers@3.4.0", "+esm"].join("/");
const CDN_BACKUP  = ["https:/", "esm.sh", "@huggingface", "transformers@3.4.0"].join("/");

let pipelineFn = null;

async function loadTransformers() {
  if (pipelineFn) return pipelineFn;
  try {
    const mod = await import(CDN_PRIMARY);
    pipelineFn = mod.pipeline;
  } catch (e) {
    console.warn("Primary CDN failed, switching to esm.sh:", e);
    const mod = await import(CDN_BACKUP);
    pipelineFn = mod.pipeline;
  }
  return pipelineFn;
}

let extractor = null;
let cachedVectors = null;

async function getExtractor() {
  if (!extractor) {
    const pipeline = await loadTransformers();
    extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  }
  return extractor;
}

const COLLECTION_HINTS = {
  "soundarya-lahari": "Soundarya Lahari sacred hymns Adi Shankara devotion spiritual goddess",
  "melakarta": "Melakarta Raagalu Carnatic classical Indian music raga scales",
  "ragas": "Ragas Indian classical music melody mood",
  "ganapathi": "Ganapathi Ganesha elephant deity devotion spiritual",
  "spiritual": "Spiritual devotion sacred temples meditation",
  "endaro": "Endaro Mahanubhavulu great souls poets saints portraits",
  "nature": "Nature landscape trees cattle rural village animals",
  "abstract": "Abstract modern expressionist colors forms shapes",
  "feminine": "Feminine women grace portraits figures",
  "culture": "Indian culture tradition festivals heritage",
  "places": "Places travel architecture towns landscapes",
  "dreams": "Dreams surreal imagination subconscious"
};

window.MachirajuAISearch = {
  async search(query, items, topK = 6) {
    const embed = await getExtractor();
    if (!cachedVectors || cachedVectors.length !== items.length) {
      const texts = items.map(item => {
        const col = (item.collection || item.category || "").toLowerCase();
        const hint = COLLECTION_HINTS[col] || col;
        return `${item.title || ""} ${hint} ${item.subtitle || item.tag || ""}`.trim();
      });

      cachedVectors = [];
      const batchSize = 64;
      for (let i = 0; i < texts.length; i += batchSize) {
        const chunk = texts.slice(i, i + batchSize);
        const out = await embed(chunk, { pooling: "mean", normalize: true });
        const dim = out.dims[1];
        for (let j = 0; j < chunk.length; j++) {
          cachedVectors.push({
            item: items[i + j],
            vec: out.data.slice(j * dim, (j + 1) * dim)
          });
        }
      }
    }

    const qOut = await embed(query, { pooling: "mean", normalize: true });
    const qVec = qOut.data;

    return cachedVectors
      .map(({ item, vec }) => {
        let score = 0;
        for (let i = 0; i < qVec.length; i++) score += qVec[i] * vec[i];
        return { item, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map(x => x.item);
  }
};

window.dispatchEvent(new Event("machiraju-ai-ready"));
