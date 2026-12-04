# MaroPaisa
Deployment: https://credit-card-recommendation-system-m.vercel.app/

A Next.js credit-card discovery prototype. The frontend and Google ADK agent run on the Node.js server; the agent calls Groq's OpenAI-compatible Chat Completions API with `openai/gpt-oss-120b` and uses an ADK function tool to search `credit_cards_sample.xlsx`.

> **Important:** The workbook's `README` sheet says all bank names, card names, and offers are synthetic and fictional. This prototype must not be used to represent or recommend real financial products.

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

## Checks

```powershell
npm run typecheck
npm run build
```

Chat sessions use ADK's in-memory session service and are cleared when the server restarts. A persistent session backend should be configured before deploying multiple server instances.
