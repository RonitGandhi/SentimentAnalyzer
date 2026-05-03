import { NextRequest, NextResponse } from "next/server";
import { fetchRedditPosts } from "@/lib/reddit";
import { fetchNews } from "@/lib/news";
import { fetchStockTwits } from "@/lib/stocktwits";
import { analyzeSentimentBatch, generateOverallSummary, ArticleSentiment } from "@/lib/gemini";
import { LLMProvider, ProviderConfig } from "@/lib/llm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const { ticker } = await params;
  const { searchParams } = new URL(request.url);

  const companyName = searchParams.get("company") || undefined;
  const provider = (searchParams.get("provider") as LLMProvider) || "groq";
  const model = searchParams.get("model") || undefined;
  const ollamaBaseUrl = searchParams.get("ollamaUrl") || "http://localhost:11434";

  const providerConfig: ProviderConfig = { provider, model, ollamaBaseUrl };
  const upperTicker = ticker.toUpperCase();

  try {
    const [redditPosts, newsArticles, stockTwits] = await Promise.all([
      fetchRedditPosts(upperTicker, companyName),
      fetchNews(upperTicker, companyName),
      fetchStockTwits(upperTicker),
    ]);

    const items: Array<{
      title: string;
      snippet: string;
      source: string;
      type: "news" | "reddit" | "stocktwits";
      meta: Record<string, unknown>;
    }> = [];

    for (const article of newsArticles.slice(0, 12)) {
      if (!article.title || article.title === "[Removed]") continue;
      items.push({
        title: article.title,
        snippet: article.description || article.title,
        source: article.source.name,
        type: "news",
        meta: { url: article.url, publishedAt: article.publishedAt, urlToImage: article.urlToImage },
      });
    }

    for (const twit of stockTwits.slice(0, 10)) {
      items.push({
        title: twit.body.slice(0, 120),
        snippet: twit.body,
        source: `@${twit.user.username}`,
        type: "stocktwits",
        meta: {
          url: `https://stocktwits.com/${twit.user.username}/message/${twit.id}`,
          publishedAt: twit.created_at,
          upvotes: twit.likes?.total ?? 0,
          nativeSentiment: twit.entities?.sentiment?.basic,
        },
      });
    }

    for (const post of redditPosts.slice(0, 10)) {
      items.push({
        title: post.title,
        snippet: post.selftext?.slice(0, 300) || post.title,
        source: `r/${post.subreddit}`,
        type: "reddit",
        meta: {
          url: `https://reddit.com${post.permalink}`,
          publishedAt: new Date(post.created_utc * 1000).toISOString(),
          upvotes: post.score,
          subreddit: post.subreddit,
        },
      });
    }

    if (items.length === 0) {
      return NextResponse.json({
        ticker: upperTicker,
        totalItems: 0,
        avgScore: 0,
        label: "neutral",
        items: [],
        bySource: {},
        summary: { summary: "No data found for this ticker.", bullPoints: [], bearPoints: [] },
        topTopics: [],
        provider,
      });
    }

    const batchInput = items.map((i) => ({ title: i.title, snippet: i.snippet, source: i.source }));
    const sentimentResults = await analyzeSentimentBatch(upperTicker, batchInput, providerConfig);

    const enriched: ArticleSentiment[] = items.map((item, idx) => ({
      title: item.title,
      source: item.source,
      url: item.meta.url as string,
      publishedAt: item.meta.publishedAt as string,
      snippet: item.snippet,
      sentiment: sentimentResults[idx] ?? { score: 0, label: "neutral", confidence: 50, summary: "", keyTopics: [] },
      type: item.type as "news" | "reddit",
      subreddit: item.meta.subreddit as string | undefined,
      upvotes: item.meta.upvotes as number | undefined,
    }));

    const avgScore = enriched.reduce((sum, i) => sum + i.sentiment.score, 0) / enriched.length;
    const label = avgScore > 0.1 ? "bullish" : avgScore < -0.1 ? "bearish" : "neutral";

    const bySource: Record<string, { count: number; avgScore: number; scores: number[] }> = {};
    for (const item of items) {
      const src = item.type === "reddit" ? "Reddit" : item.type === "stocktwits" ? "StockTwits" : "News";
      if (!bySource[src]) bySource[src] = { count: 0, avgScore: 0, scores: [] };
      bySource[src].count++;
    }
    for (const [i, item] of enriched.entries()) {
      const src = items[i].type === "reddit" ? "Reddit" : items[i].type === "stocktwits" ? "StockTwits" : "News";
      bySource[src].scores = bySource[src].scores || [];
      bySource[src].scores.push(item.sentiment.score);
    }
    for (const src of Object.keys(bySource)) {
      const scores = bySource[src].scores || [];
      bySource[src].avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    }

    const topicCounts: Record<string, number> = {};
    for (const item of enriched) {
      for (const topic of item.sentiment.keyTopics) {
        topicCounts[topic] = (topicCounts[topic] || 0) + 1;
      }
    }
    const topTopics = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([topic, count]) => ({ topic, count }));

    const summary = await generateOverallSummary(upperTicker, enriched, providerConfig);

    const sentimentOverTime = enriched
      .filter((i) => i.publishedAt)
      .sort((a, b) => new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime())
      .map((i) => ({ date: i.publishedAt.split("T")[0], score: i.sentiment.score, source: i.type }));

    return NextResponse.json({
      ticker: upperTicker,
      companyName,
      totalItems: enriched.length,
      avgScore: parseFloat(avgScore.toFixed(3)),
      label,
      items: enriched,
      bySource,
      summary,
      topTopics,
      sentimentOverTime,
      provider,
      sourceCounts: {
        news: newsArticles.length,
        reddit: redditPosts.length,
        stocktwits: stockTwits.length,
      },
    });
  } catch (error) {
    console.error("Sentiment API error:", error);
    const msg = error instanceof Error ? error.message : "";
    const isQuota = msg.includes("429") || msg.toLowerCase().includes("quota");
    const isAuth = msg.includes("401") || msg.toLowerCase().includes("invalid") || msg.toLowerCase().includes("api key");
    const isOllama = msg.includes("Ollama") || msg.includes("11434");

    let userMessage = "Failed to analyze sentiment. Please try again.";
    if (isQuota) userMessage = "API quota exceeded. Try switching to a different provider or model.";
    else if (isAuth) userMessage = "Invalid API key. Check your environment variables.";
    else if (isOllama) userMessage = "Could not connect to Ollama. Make sure it is running on your machine.";

    return NextResponse.json({ error: userMessage }, { status: isQuota ? 429 : 500 });
  }
}
