import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  if (!query) return NextResponse.json({ ticker: null });

  // 1. Try Yahoo Finance search (fast, free)
  const yahoo = await tryYahooSearch(query);
  if (yahoo) return NextResponse.json(yahoo);

  // 2. Fallback: ask the LLM (handles renames, edge cases)
  const llm = await tryLLMLookup(query);
  if (llm) return NextResponse.json(llm);

  return NextResponse.json({ ticker: null });
}

async function tryYahooSearch(query: string): Promise<{ ticker: string; name: string } | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=10&newsCount=0&enableFuzzyQuery=true`,
      { headers: { "User-Agent": "Mozilla/5.0" }, next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const quotes: Array<{ symbol: string; shortname?: string; longname?: string; quoteType: string; exchDisp?: string }> =
      data.quotes ?? [];

    // Prefer NYSE/NASDAQ-listed equities (no dot in symbol = US market)
    const isUS = (q: { symbol: string }) => !q.symbol.includes(".");
    const best =
      quotes.find((q) => q.quoteType === "EQUITY" && isUS(q)) ??
      quotes.find((q) => q.quoteType === "ETF" && isUS(q)) ??
      null;

    if (!best) return null;
    return { ticker: best.symbol, name: best.longname ?? best.shortname ?? best.symbol };
  } catch {
    return null;
  }
}

async function tryLLMLookup(query: string): Promise<{ ticker: string; name: string } | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  try {
    const client = new Groq({ apiKey });
    const completion = await client.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [{
        role: "user",
        content: `What is the primary US stock exchange ticker symbol for "${query}"? Reply with ONLY a JSON object like {"ticker":"MSTR","name":"Strategy Inc"} — no other text. If unknown, reply {"ticker":null}.`,
      }],
      temperature: 0,
      max_tokens: 60,
    });
    const text = completion.choices[0]?.message?.content?.trim() ?? "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    if (!parsed.ticker) return null;
    return { ticker: String(parsed.ticker).toUpperCase(), name: parsed.name ?? parsed.ticker };
  } catch {
    return null;
  }
}
