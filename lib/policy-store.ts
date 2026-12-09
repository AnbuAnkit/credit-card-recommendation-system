import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { embedQuery } from "./embeddings";

export const policySearchToolName = "search_policy_document";

export const policyDatabasePath = path.resolve(
  process.env.POLICY_DB_PATH?.trim() || path.join(process.cwd(), ".local", "insurance-policy.sqlite"),
);

export type PolicyMatch = {
  source: string;
  page: number;
  text: string;
  score: number;
};

export type PolicyVector = {
  id: string;
  source: string;
  page: number;
  text: string;
  embedding: number[];
};

type StoredPolicyVector = Omit<PolicyVector, "embedding"> & { embedding: string };

let database: Database.Database | undefined;

function getDatabase(): Database.Database {
  if (!database) {
    if (process.env.NODE_ENV === "production") {
      database = new Database(policyDatabasePath, { readonly: true, fileMustExist: true });
    } else {
      mkdirSync(path.dirname(policyDatabasePath), { recursive: true });
      database = new Database(policyDatabasePath);
      database.exec(`
        CREATE TABLE IF NOT EXISTS policy_chunks (
          id TEXT PRIMARY KEY,
          source TEXT NOT NULL,
          page INTEGER NOT NULL,
          text TEXT NOT NULL,
          embedding TEXT NOT NULL
        )
      `);
    }
  }
  return database;
}

export function replacePolicyIndex(vectors: PolicyVector[]): void {
  const db = getDatabase();
  const insert = db.prepare(`
    INSERT INTO policy_chunks (id, source, page, text, embedding)
    VALUES (@id, @source, @page, @text, @embedding)
  `);
  const replace = db.transaction((entries: PolicyVector[]) => {
    db.prepare("DELETE FROM policy_chunks").run();
    for (const entry of entries) {
      insert.run({
        ...entry,
        embedding: JSON.stringify(entry.embedding),
      });
    }
  });
  replace(vectors);
  db.pragma("wal_checkpoint(TRUNCATE)");
  const journalMode = db.pragma("journal_mode = DELETE", { simple: true });
  if (journalMode !== "delete") {
    throw new Error("Could not prepare the policy database as a standalone SQLite file.");
  }
}

export async function policyIndexCount(): Promise<number> {
  const result = getDatabase()
    .prepare("SELECT COUNT(*) AS count FROM policy_chunks")
    .get() as { count: number };
  return result.count;
}

export function getIndexedPolicyNames(): string[] {
  const rows = getDatabase()
    .prepare("SELECT DISTINCT source FROM policy_chunks ORDER BY source")
    .all() as { source: string }[];
  const names = new Set<string>();

  for (const { source } of rows) {
    const fileName = path
      .basename(source, path.extname(source))
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const policyName = fileName
      .replace(/\s+(?:policy(?:\s*(?:document|wordings?))?|prospectus)$/i, "")
      .replace(/^(?:policy|prospectus)\s+/i, "")
      .trim();

    if (policyName) {
      names.add(policyName.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()));
    }
  }

  return [...names].sort((first, second) => first.localeCompare(second));
}

function decodeEmbedding(serialized: string): number[] {
  const value: unknown = JSON.parse(serialized);
  if (
    !Array.isArray(value) ||
    !value.every((item) => typeof item === "number" && Number.isFinite(item))
  ) {
    throw new Error("The SQLite policy index contains an invalid embedding.");
  }
  return value;
}

export async function searchPolicyDocument(query: string, limit = 5): Promise<PolicyMatch[]> {
  const rows = getDatabase()
    .prepare("SELECT source, page, text, embedding FROM policy_chunks")
    .all() as StoredPolicyVector[];
  if (!rows.length) return [];

  const queryEmbedding = await embedQuery(query);
  const queryMagnitude = Math.sqrt(queryEmbedding.reduce((sum, value) => sum + value * value, 0));
  if (!queryMagnitude) throw new Error("The embedding model returned a zero-length query vector.");

  return rows
    .map((row) => {
      const embedding = decodeEmbedding(row.embedding);
      if (embedding.length !== queryEmbedding.length) {
        throw new Error("The SQLite policy index uses a different embedding dimension.");
      }

      let dotProduct = 0;
      let documentMagnitudeSquared = 0;
      for (let index = 0; index < embedding.length; index += 1) {
        const value = embedding[index];
        const queryValue = queryEmbedding[index];
        if (value === undefined || queryValue === undefined) {
          throw new Error("The SQLite policy index contains an incomplete embedding.");
        }
        dotProduct += value * queryValue;
        documentMagnitudeSquared += value * value;
      }
      const documentMagnitude = Math.sqrt(documentMagnitudeSquared);
      const score = documentMagnitude ? dotProduct / (documentMagnitude * queryMagnitude) : 0;
      return { source: row.source, page: row.page, text: row.text, score };
    })
    .sort((first, second) => second.score - first.score)
    .slice(0, limit);
}
