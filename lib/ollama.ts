export const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen3.5:2b";
const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL ?? "http://localhost:11434")
  .replace(/\/+$/, "")
  .replace(/\/v1$/, "");

export const OLLAMA_CHAT_URL = `${ollamaBaseUrl}/api/chat`;
