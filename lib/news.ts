import { XMLParser } from "fast-xml-parser";

export interface NewsArticle {
  title: string;
  description: string;
  url: string;
  source: { name: string };
  publishedAt: string;
  urlToImage?: string;
}

export async function fetchNews(ticker: string, companyName?: string): Promise<NewsArticle[]> {
  const [yahooArticles, newsApiArticles] = await Promise.allSettled([
    fetchYahooFinanceRSS(ticker),
    fetchNewsAPI(ticker, companyName),
  ]);

  const combined: NewsArticle[] = [];
  if (yahooArticles.status === "fulfilled") combined.push(...yahooArticles.value);
  if (newsApiArticles.status === "fulfilled") combined.push(...newsApiArticles.value);

  // Deduplicate by title
  const seen = new Set<string>();
  return combined.filter((a) => {
    const key = a.title.slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 20);
}

async function fetchYahooFinanceRSS(ticker: string): Promise<NewsArticle[]> {
  try {
    const res = await fetch(
      `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(ticker)}&region=US&lang=en-US`,
      { headers: { "User-Agent": "Mozilla/5.0" }, next: { revalidate: 300 } }
    );
    if (!res.ok) return [];
    const xml = await res.text();

    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
    const parsed = parser.parse(xml);
    const items = parsed?.rss?.channel?.item;
    if (!items) return [];

    const list = Array.isArray(items) ? items : [items];
    return list.map((item: Record<string, string>) => ({
      title: String(item.title || "").replace(/<[^>]+>/g, ""),
      description: String(item.description || "").replace(/<[^>]+>/g, ""),
      url: String(item.link || item.guid || ""),
      source: { name: "Yahoo Finance" },
      publishedAt: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
    }));
  } catch {
    return [];
  }
}

async function fetchNewsAPI(ticker: string, companyName?: string): Promise<NewsArticle[]> {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) return [];

  try {
    const query = companyName ? `${ticker} OR "${companyName}" stock` : `${ticker} stock`;
    const res = await fetch(
      `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&sortBy=publishedAt&pageSize=20&language=en&apiKey=${apiKey}`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.articles || []).map((a: { title: string; description: string; url: string; source: { name: string }; publishedAt: string; urlToImage?: string }) => ({
      title: a.title,
      description: a.description || "",
      url: a.url,
      source: { name: a.source.name },
      publishedAt: a.publishedAt,
      urlToImage: a.urlToImage,
    }));
  } catch {
    return [];
  }
}
