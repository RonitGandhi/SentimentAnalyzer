import { GoogleGenerativeAI } from "@google/generative-ai";
import Groq from "groq-sdk";

export type LLMProvider = "gemini" | "groq" | "ollama";

export interface ProviderConfig {
  provider: LLMProvider;
  model?: string;
  ollamaBaseUrl?: string;
}

export const PROVIDER_MODELS: Record<LLMProvider, Array<{ id: string; label: string }>> = {
  groq: [
    { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Best)" },
    { id: "deepseek-r1-distill-llama-70b", label: "DeepSeek R1 70B" },
    { id: "qwen-qwq-32b", label: "Qwen QwQ 32B" },
    { id: "mixtral-8x7b-32768", label: "Mixtral 8x7B" },
    { id: "gemma2-9b-it", label: "Gemma 2 9B" },
    { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B (Fast)" },
  ],
  gemini: [
    { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
    { id: "gemini-1.5-pro", label: "Gemini 1.5 Pro" },
  ],
  ollama: [
    { id: "llama3.2", label: "Llama 3.2" },
    { id: "llama3.1", label: "Llama 3.1" },
    { id: "mistral", label: "Mistral" },
    { id: "phi3", label: "Phi-3" },
    { id: "gemma2", label: "Gemma 2" },
  ],
};

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function generateText(prompt: string, config: ProviderConfig): Promise<string> {
  switch (config.provider) {
    case "gemini":
      return generateWithGemini(prompt, config.model ?? "gemini-2.0-flash");
    case "groq":
      return generateWithGroq(prompt, config.model ?? "llama-3.3-70b-versatile");
    case "ollama":
      return generateWithOllama(prompt, config.model ?? "llama3.2", config.ollamaBaseUrl ?? "http://localhost:11434");
  }
}

async function generateWithGemini(prompt: string, model: string): Promise<string> {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const m = genAI.getGenerativeModel({ model });
  const result = await m.generateContent(prompt);
  return result.response.text().trim();
}

async function generateWithGroq(prompt: string, model: string, attempt = 0): Promise<string> {
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  try {
    const completion = await client.chat.completions.create({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      max_tokens: 4096,
    });
    return completion.choices[0]?.message?.content?.trim() ?? "";
  } catch (err: unknown) {
    const status = (err as { status?: number }).status;
    // Retry up to 3 times on rate limit with exponential backoff
    if (status === 429 && attempt < 3) {
      const delay = (attempt + 1) * 8000; // 8s, 16s, 24s
      console.log(`[Groq] rate limited, retrying in ${delay / 1000}s (attempt ${attempt + 1})`);
      await sleep(delay);
      return generateWithGroq(prompt, model, attempt + 1);
    }
    throw err;
  }
}

async function generateWithOllama(prompt: string, model: string, baseUrl: string): Promise<string> {
  const res = await fetch(`${baseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, prompt, stream: false }),
  });
  if (!res.ok) throw new Error(`Ollama error: ${res.status} ${res.statusText}`);
  const data = await res.json();
  return (data.response as string).trim();
}
