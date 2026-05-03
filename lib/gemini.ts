import { generateText, ProviderConfig } from "./llm";

export interface SentimentResult {
  score: number;
  label: "bullish" | "bearish" | "neutral";
  confidence: number;
  summary: string;
  keyTopics: string[];
}

export interface ArticleSentiment {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  snippet: string;
  sentiment: SentimentResult;
  type: "news" | "reddit";
  subreddit?: string;
  upvotes?: number;
}

function parseJSON<T>(text: string, fallback: T): T {
  // Strip <think>...</think> blocks (DeepSeek R1, QwQ style)
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, "");
  // Strip markdown fences
  cleaned = cleaned.replace(/```json?\n?/g, "").replace(/```/g, "").trim();

  // Try direct parse first
  try { return JSON.parse(cleaned); } catch { /* continue */ }

  // Scan for the first complete JSON array or object
  for (const [open, close] of [["[", "]"], ["{", "}"]]) {
    const start = cleaned.indexOf(open);
    if (start === -1) continue;
    let depth = 0, inStr = false, escape = false;
    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (escape) { escape = false; continue; }
      if (ch === "\\" && inStr) { escape = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === open) depth++;
      else if (ch === close) depth--;
      if (depth === 0) {
        try { return JSON.parse(cleaned.slice(start, i + 1)); } catch { break; }
      }
    }
  }

  return fallback;
}

export async function analyzeSentimentBatch(
  ticker: string,
  items: Array<{ title: string; snippet: string; source: string }>,
  providerConfig: ProviderConfig
): Promise<SentimentResult[]> {
  const fallback = items.map(() => ({
    score: 0,
    label: "neutral" as const,
    confidence: 50,
    summary: "Could not analyze",
    keyTopics: [] as string[],
  }));

  const itemsText = items
    .map((item, i) => `[${i}] Source: ${item.source}\nTitle: ${item.title}\nSnippet: ${item.snippet}`)
    .join("\n\n");

  const prompt = `You are a financial sentiment analyst. Analyze the sentiment of these ${items.length} items about the stock ticker "${ticker}".

${itemsText}

Return a JSON array with exactly ${items.length} objects in order, each with:
- "score": number from -1.0 (very bearish) to 1.0 (very bullish), 0 = neutral
- "label": "bullish", "bearish", or "neutral"
- "confidence": integer 0-100
- "summary": one sentence summary of sentiment
- "keyTopics": array of 1-3 key topics/themes

Respond ONLY with the JSON array, no markdown fences.`;

  try {
    const text = await generateText(prompt, providerConfig);
    return parseJSON(text, fallback);
  } catch {
    return fallback;
  }
}

export async function generateOverallSummary(
  ticker: string,
  sentiments: ArticleSentiment[],
  providerConfig: ProviderConfig
): Promise<{ summary: string; bullPoints: string[]; bearPoints: string[] }> {
  const fallback = { summary: "", bullPoints: [] as string[], bearPoints: [] as string[] };

  const avgScore = sentiments.reduce((sum, s) => sum + s.sentiment.score, 0) / sentiments.length;
  const topics = [...new Set(sentiments.flatMap((s) => s.sentiment.keyTopics))].slice(0, 15);

  const prompt = `You are a senior financial analyst. Summarize current market sentiment for ${ticker}.
Data: avg sentiment score ${avgScore.toFixed(2)} (scale: -1 very bearish to +1 very bullish), ${sentiments.length} sources analyzed, key themes: ${topics.join(", ")}.

Return ONLY this JSON, no other text:
{"summary":"2-3 sentence overview","bullPoints":["bull reason 1","bull reason 2"],"bearPoints":["bear reason 1","bear reason 2"]}`;

  try {
    const text = await generateText(prompt, providerConfig);
    const result = parseJSON<{ summary?: string; bullPoints?: string[]; bearPoints?: string[] }>(text, fallback);
    return {
      summary: result.summary ?? "",
      bullPoints: result.bullPoints ?? [],
      bearPoints: result.bearPoints ?? [],
    };
  } catch {
    return fallback;
  }
}
