export interface RedditPost {
  title: string;
  selftext: string;
  subreddit: string;
  url: string;
  score: number;
  num_comments: number;
  created_utc: number;
  author: string;
  permalink: string;
}

const SUBREDDITS = ["stocks", "investing", "wallstreetbets", "StockMarket", "SecurityAnalysis"];

export async function fetchRedditPosts(ticker: string, companyName?: string): Promise<RedditPost[]> {
  const query = companyName ? `${ticker} OR "${companyName}"` : ticker;
  const posts: RedditPost[] = [];

  const fetchFromSubreddit = async (sub: string) => {
    try {
      const res = await fetch(
        `https://www.reddit.com/r/${sub}/search.json?q=${encodeURIComponent(query)}&sort=new&limit=8&restrict_sr=true&t=week`,
        { headers: { "User-Agent": "MarketSentiments/1.0" }, next: { revalidate: 300 } }
      );
      if (!res.ok) return [];
      const data = await res.json();
      return (data.data?.children || []).map((child: { data: RedditPost }) => ({ ...child.data, subreddit: sub }));
    } catch {
      return [];
    }
  };

  const results = await Promise.allSettled(SUBREDDITS.map(fetchFromSubreddit));
  results.forEach((r) => {
    if (r.status === "fulfilled") posts.push(...r.value);
  });

  return posts
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
}
