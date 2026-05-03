export interface StockTwit {
  id: number;
  body: string;
  created_at: string;
  user: { username: string; followers: number };
  likes: { total: number };
  entities?: { sentiment?: { basic: "Bullish" | "Bearish" } };
}

export async function fetchStockTwits(ticker: string): Promise<StockTwit[]> {
  try {
    const res = await fetch(
      `https://api.stocktwits.com/api/2/streams/symbol/${encodeURIComponent(ticker)}.json?limit=30`,
      { headers: { "User-Agent": "MarketSentiments/1.0" }, next: { revalidate: 300 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return data.messages || [];
  } catch {
    return [];
  }
}
