# MaroPaisa

Deployment: https://credit-card-recommendation-system-m.vercel.app/

A Next.js credit-card discovery prototype. The frontend and Google ADK agent run on the Node.js server; the agent calls Groq's OpenAI-compatible Chat Completions API with `openai/gpt-oss-120b` and uses an ADK function tool to search `credit_cards_sample.xlsx`.

> **Important:** The workbook's `README` sheet says all bank names, card names, and offers are synthetic and fictional. This prototype must not be used to represent or recommend real financial products.

## Architecture

![Architecture](assets/architecture.png)
![Agent Architecture](assets/agents.png)

## Run locally

1. Install Node.js 20.9 or later and npm.
2. Install dependencies:

   ```powershell
   npm install
   ```

3. Create `.env.local` in the project root and add your Groq API key:

   ```text
   GROQ_API_KEY=your_groq_api_key
   ```

4. Start the development server:

   ```powershell
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

The workbook is read from the project root. Set `CREDIT_CARDS_FILE` to use a different workbook path.

## Google ADK developer UI

The ADK Web UI needs a discoverable `rootAgent` export. This project exposes one for development in `adk/agent.ts`, while the Next.js app continues to create agents dynamically by chat domain.

1. Create `adk/.env` with the Groq API key used by the custom model adapter:

   ```text
   GROQ_API_KEY=your_groq_api_key
   ```

2. From the project root, run:

   ```powershell
   npx @google/adk-devtools web adk
   ```

3. Open `http://localhost:8000/dev-ui/`.

## Insurance policy Q&A

The policy assistant uses Google ADK with the Groq model adapter and local MiniLM embeddings. Vectors and document metadata are stored in a local SQLite database; no Docker or database server is required. The first ingestion downloads the embedding model.

1. Index all PDF files in `datasets/`:

   ```powershell
   npm run ingest
   ```

   The command skips ingestion when the index already contains chunks. Use `npm run ingest -- --force` to rebuild it after changing the PDFs. You can also pass a PDF file or a directory path: `npm run ingest -- "datasets"`.

2. Ensure `GROQ_API_KEY` is set and start the app with `npm run dev`. Open `/chat` for the unified assistant, which routes card questions to the card advisor and insurance questions to the policy guide. The old `/policy` path redirects to `/chat`.

The SQLite database is stored at `.local/insurance-policy.sqlite` by default. Set `POLICY_DB_PATH` to use a different path. If a scanned PDF has no extractable text, ingestion fails and leaves the existing index untouched.

For deployment, commit `.local/insurance-policy.sqlite`. The ingest step checkpoints the database into a standalone SQLite file; production opens it read-only, and the agent queries it only when it needs policy information. Vercel caches the embedding model under its writable temporary directory and may download it again after a cold start. SQLite `-wal` and `-shm` sidecar files are temporary and should not be committed.

## Checks

```powershell
npm run typecheck
npm run build
```

Chat sessions use ADK's in-memory session service and are cleared when the server restarts. A persistent session backend should be configured before deploying multiple server instances.
