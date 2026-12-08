import { existsSync } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";

function loadEnvFiles() {
  for (const file of [".env.local", ".env"]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

async function findPdfFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nestedFiles = await Promise.all(
    entries.map((entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return findPdfFiles(entryPath);
      return entry.isFile() && entry.name.toLowerCase().endsWith(".pdf")
        ? Promise.resolve([entryPath])
        : Promise.resolve([]);
    }),
  );
  return nestedFiles.flat().sort();
}

async function main() {
  loadEnvFiles();
  const { ingestPolicyPdfs } = await import("../lib/policy-ingest");

  const datasetPath = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.join(process.cwd(), "datasets");
  const pathInfo = await stat(datasetPath);
  const pdfPaths = pathInfo.isDirectory()
    ? await findPdfFiles(datasetPath)
    : [datasetPath];

  if (!pdfPaths.length) throw new Error(`No PDF files found in ${datasetPath}.`);

  console.log(`Embedding ${pdfPaths.length} PDF(s) from ${datasetPath} into SQLite...`);
  const result = await ingestPolicyPdfs(pdfPaths, {
    onProgress: (message) => console.log(message),
  });
  console.log(
    `Done. ${result.chunks} chunks from ${result.totalPages} pages across ${result.sources.length} PDF(s) are searchable in "${result.database}".`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
