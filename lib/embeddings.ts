import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

const modelId = process.env.EMBEDDING_MODEL?.trim() || "Xenova/all-MiniLM-L6-v2";
const cacheDir = process.env.VERCEL
  ? path.join(tmpdir(), "transformers")
  : path.join(process.cwd(), ".cache", "transformers");

env.cacheDir = cacheDir;
env.allowRemoteModels = true;

let embedderPromise: Promise<FeatureExtractionPipeline> | undefined;

function getEmbedder(): Promise<FeatureExtractionPipeline> {
  embedderPromise ??= (async () => {
    mkdirSync(cacheDir, { recursive: true });
    return pipeline("feature-extraction", modelId, { dtype: "q8" });
  })();
  return embedderPromise;
}

export const embeddingDimensions = 384;

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (!texts.length) return [];
  const embedder = await getEmbedder();
  const output = await embedder(texts, { pooling: "mean", normalize: true });
  const vectors = output.tolist() as number[][];
  if (vectors.length !== texts.length) {
    throw new Error("The embedding model returned an unexpected number of vectors.");
  }
  return vectors;
}

export async function embedQuery(text: string): Promise<number[]> {
  const [vector] = await embedTexts([text]);
  if (!vector) throw new Error("The embedding model returned no vector for the query.");
  return vector;
}
