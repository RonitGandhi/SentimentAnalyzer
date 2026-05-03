"use client";

import { ArticleSentiment } from "@/lib/gemini";
import { ExternalLink, TrendingUp, TrendingDown, Minus, ArrowUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Props { item: ArticleSentiment }

const sentimentCfg = {
  bullish: { border: "border-l-emerald-500", badge: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: TrendingUp, iconColor: "text-emerald-600" },
  bearish: { border: "border-l-red-500",     badge: "bg-red-50 text-red-700 border-red-200",             icon: TrendingDown, iconColor: "text-red-600"     },
  neutral: { border: "border-l-amber-400",   badge: "bg-amber-50 text-amber-700 border-amber-200",       icon: Minus, iconColor: "text-amber-600"           },
};

const sourceIcon: Record<string, string> = {
  news:       "📰",
  reddit:     "🟠",
  stocktwits: "📈",
};

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ago`;
  if (h > 0) return `${h}h ago`;
  return "just now";
}

export default function FeedCard({ item }: Props) {
  const cfg = sentimentCfg[item.sentiment.label];
  const Icon = cfg.icon;
  const scoreBar = Math.round(((item.sentiment.score + 1) / 2) * 100);

  return (
    <div className={`rounded-xl border border-stone-200 border-l-4 ${cfg.border} bg-white shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
            <span className="text-base leading-none">{sourceIcon[item.type] ?? "📄"}</span>
            <span className="text-xs text-stone-500 font-medium" style={{ fontFamily: "var(--font-geist-sans)" }}>{item.source}</span>
            <span className="text-stone-300 text-xs">·</span>
            <span className="text-xs text-stone-400" style={{ fontFamily: "var(--font-geist-sans)" }}>{timeAgo(item.publishedAt)}</span>
          </div>
          <a href={item.url} target="_blank" rel="noopener noreferrer"
            className="text-sm font-medium text-stone-800 hover:text-indigo-700 line-clamp-2 leading-snug group transition-colors"
            style={{ fontFamily: "var(--font-lora)" }}>
            {item.title}
            <ExternalLink className="inline-block ml-1 w-3 h-3 text-stone-300 group-hover:text-indigo-400 mb-0.5" />
          </a>
        </div>
        <div className={`flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-semibold ${cfg.badge}`}
          style={{ fontFamily: "var(--font-geist-sans)" }}>
          <Icon className={`w-3 h-3 ${cfg.iconColor}`} />
          <span className="capitalize">{item.sentiment.label}</span>
        </div>
      </div>

      {item.sentiment.summary && (
        <p className="text-xs text-stone-500 leading-relaxed line-clamp-2" style={{ fontFamily: "var(--font-lora)" }}>
          {item.sentiment.summary}
        </p>
      )}

      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 bg-stone-100 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${item.sentiment.score > 0.1 ? "bg-emerald-500" : item.sentiment.score < -0.1 ? "bg-red-500" : "bg-amber-400"}`}
            style={{ width: `${scoreBar}%` }} />
        </div>
        <span className="text-xs text-stone-400 w-10 text-right" style={{ fontFamily: "var(--font-geist-sans)" }}>
          {item.sentiment.score > 0 ? "+" : ""}{item.sentiment.score.toFixed(2)}
        </span>
        {item.upvotes !== undefined && item.upvotes > 0 && (
          <div className="flex items-center gap-0.5 text-stone-400">
            <ArrowUp className="w-3 h-3" />
            <span className="text-xs" style={{ fontFamily: "var(--font-geist-sans)" }}>
              {item.upvotes > 999 ? `${(item.upvotes / 1000).toFixed(1)}k` : item.upvotes}
            </span>
          </div>
        )}
      </div>

      {item.sentiment.keyTopics.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {item.sentiment.keyTopics.map((topic) => (
            <Badge key={topic} variant="secondary"
              className="text-xs px-2 py-0 bg-stone-100 text-stone-500 border-stone-200 hover:bg-stone-200"
              style={{ fontFamily: "var(--font-geist-sans)" }}>
              {topic}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
