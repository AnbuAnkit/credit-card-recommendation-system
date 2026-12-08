import { readFile } from "node:fs/promises";
import path from "node:path";
import { extractText } from "unpdf";
import { embedTexts } from "./embeddings";
import {
  policyDatabasePath,
  replacePolicyIndex,
  type PolicyVector,
} from "./policy-store";

const targetChars = 900;
const maxChars = 1300;
const overlapChars = 120;
const batchSize = 32;

export type PolicyChunk = {
  text: string;
  page: number;
  chunk: number;
};

type IndexedPolicyChunk = PolicyChunk & { source: string };

function normalizePage(pageText: string): string {
  return pageText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => line.length > 0)
    .filter((line) => !/^page\s+\d+(\s+of\s+\d+)?$/i.test(line))
    .filter((line) => !/^\d{1,4}$/.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function hardSplit(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let index = 0; index < text.length; index += size) {
    parts.push(text.slice(index, index + size));
  }
  return parts;
}

function overlapTail(text: string, length: number): string {
  if (text.length <= length) return text;
  const slice = text.slice(text.length - length);
  const firstSpace = slice.indexOf(" ");
  return firstSpace === -1 ? "" : slice.slice(firstSpace + 1).trim();
}

export function chunkPolicyPage(pageText: string, pageNumber: number): PolicyChunk[] {
  const normalized = normalizePage(pageText);
  if (!normalized) return [];

  const sentences = splitSentences(normalized).flatMap((sentence) =>
    sentence.length > maxChars ? hardSplit(sentence, maxChars) : [sentence],
  );

  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current && current.length + 1 + sentence.length > targetChars) {
      chunks.push(current);
      const overlap = overlapTail(current, overlapChars);
      current = overlap ? `${overlap} ${sentence}` : sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }

    if (current.length > maxChars) {
      chunks.push(current);
      current = "";
    }
  }
  if (current.trim()) chunks.push(current);

  return chunks.map((text, index) => ({ text, page: pageNumber, chunk: index }));
}

export function chunkPolicyPages(pages: string[]): PolicyChunk[] {
  return pages.flatMap((pageText, index) => chunkPolicyPage(pageText, index + 1));
}

function chunkId(chunk: IndexedPolicyChunk): string {
  return `${encodeURIComponent(chunk.source)}-p${chunk.page}-c${chunk.chunk}`;
}

export async function ingestPolicyPdfs(
  pdfPaths: string[],
  options: { onProgress?: (message: string) => void } = {},
): Promise<{ database: string; sources: string[]; totalPages: number; chunks: number }> {
  if (!pdfPaths.length) throw new Error("No PDF files were provided for indexing.");

  const documents: {
    source: string;
    pages: string[];
    chunks: IndexedPolicyChunk[];
  }[] = [];
  for (const pdfPath of pdfPaths) {
    const source =
      path.relative(process.cwd(), pdfPath).replace(/\\/g, "/") || path.basename(pdfPath);
    const buffer = await readFile(pdfPath);
    const extracted = await extractText(new Uint8Array(buffer), { mergePages: false });
    const pages = Array.isArray(extracted.text) ? extracted.text : [extracted.text];
    const chunks = chunkPolicyPages(pages).map((chunk) => ({ ...chunk, source }));
    if (!chunks.length) {
      throw new Error(`No text could be extracted from ${source}. Is it a scanned PDF?`);
    }
    documents.push({ source, pages, chunks });
  }
  const chunks = documents.flatMap((document) => document.chunks);

  options.onProgress?.(
    `Embedding ${chunks.length} chunks from ${documents.length} PDFs with the local MiniLM model.`,
  );

  const embeddedBatches = [];
  for (let index = 0; index < chunks.length; index += batchSize) {
    const batch = chunks.slice(index, index + batchSize);
    const embeddings = await embedTexts(batch.map((chunk) => chunk.text));
    embeddedBatches.push({ batch, embeddings });
  }

  const vectors: PolicyVector[] = [];
  for (const { batch, embeddings } of embeddedBatches) {
    if (embeddings.length !== batch.length) {
      throw new Error("The embedding model returned an unexpected number of vectors.");
    }
    batch.forEach((chunk, index) => {
      const embedding = embeddings[index];
      if (!embedding) throw new Error("The embedding model returned an empty vector.");
      vectors.push({
        id: chunkId(chunk),
        source: chunk.source,
        page: chunk.page,
        text: chunk.text,
        embedding,
      });
    });
    options.onProgress?.(
      `Prepared ${vectors.length} / ${chunks.length} embeddings.`,
    );
  }
  replacePolicyIndex(vectors);

  return {
    database: policyDatabasePath,
    sources: documents.map((document) => document.source),
    totalPages: documents.reduce((total, document) => total + document.pages.length, 0),
    chunks: chunks.length,
  };
}
