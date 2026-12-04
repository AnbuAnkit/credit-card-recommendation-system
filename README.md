# Cardwise

A Next.js credit-card discovery prototype. The frontend and Google ADK agent run on the Node.js server; the agent uses Ollama's native chat API with the local `qwen3.5:2b` model, disables model thinking, and uses an ADK function tool to search `credit_cards_sample.xlsx`.

> **Important:** The workbook's `README` sheet says all bank names, card names, and offers are synthetic and fictional. This prototype must not be used to represent or recommend real financial products.

## Run locally

1. Install Node.js 20.9 or later and npm.
2. Install dependencies:

   ```powershell
   npm install
   ```

3. Install and start [Ollama](https://ollama.com), then download the model:

   ```text
   ollama pull qwen3.5:2b
   ```

   The app uses `http://localhost:11434` by default. To use a different Ollama server or model, set `OLLAMA_BASE_URL` and/or `OLLAMA_MODEL` in `.env.local`.

4. Start the development server:

   ```powershell
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

The workbook is read from the project root. Set `CREDIT_CARDS_FILE` to use a different workbook path.

## Checks

```powershell
npm run typecheck
npm run build
```

Chat sessions use ADK's in-memory session service and are cleared when the server restarts. A persistent session backend should be configured before deploying multiple server instances.
