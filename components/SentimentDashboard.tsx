"use client";

import { useState, useCallback } from "react";
import { Search, TrendingUp, TrendingDown, Minus, RefreshCw, Settings2, Newspaper, MessageSquare, BarChart2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import SentimentGauge from "./SentimentGauge";
import SentimentChart from "./SentimentChart";
import SourceBreakdown from "./SourceBreakdown";
import FeedCard from "./FeedCard";
import ProviderSelector from "./ProviderSelector";
import { ArticleSentiment } from "@/lib/gemini";
import { LLMProvider, PROVIDER_MODELS } from "@/lib/llm";

interface SentimentData {
  ticker: string;
  companyName?: string;
  totalItems: number;
  avgScore: number;
  label: "bullish" | "bearish" | "neutral";
  items: ArticleSentiment[];
  bySource: Record<string, { count: number; avgScore: number; scores: number[] }>;
  summary: { summary: string; bullPoints: string[]; bearPoints: string[] };
  topTopics: Array<{ topic: string; count: number }>;
  sentimentOverTime: Array<{ date: string; score: number; source: string }>;
  provider: string;
  sourceCounts?: { news: number; reddit: number; stocktwits: number };
}

const POPULAR = ["AAPL", "TSLA", "NVDA", "MSFT", "AMZN", "GOOGL", "META", "BTC"];
const PROVIDER_LABELS: Record<string, string> = { groq: "Groq", gemini: "Gemini", ollama: "Ollama" };

export default function SentimentDashboard() {
  const [ticker, setTicker] = useState("");
  const [company, setCompany] = useState("");
  // tracks whether the ticker was manually typed by user (true) or auto-resolved from company lookup (false)
  const [tickerIsManual, setTickerIsManual] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<SentimentData | null>(null);
  const [error, setError] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [provider, setProvider] = useState<LLMProvider>("groq");
  const [model, setModel] = useState("llama-3.3-70b-versatile");
  const [ollamaUrl, setOllamaUrl] = useState("http://localhost:11434");

  const handleTickerChange = (val: string) => {
    setTicker(val.toUpperCase());
    setTickerIsManual(true); // user is typing the ticker themselves
  };

  const handleCompanyChange = (val: string) => {
    setCompany(val);
    // If the ticker was auto-resolved from a previous lookup, clear it so it won't pollute the next search
    if (!tickerIsManual) {
      setTicker("");
    }
  };

  const analyze = useCallback(async (forceTicker?: string, forceCompany?: string) => {
    // forceTicker/forceCompany come from quick-pick buttons — always trusted
    let sym = forceTicker ?? (tickerIsManual ? ticker : "");
    let comp = forceCompany !== undefined ? forceCompany : company.trim();

    sym = sym.trim().toUpperCase();

    // If no ticker, resolve from company name
    if (!sym && comp) {
      setResolving(true);
      try {
        const res = await fetch(`/api/lookup?q=${encodeURIComponent(comp)}`);
        const json = await res.json();
        if (json.ticker) {
          sym = json.ticker;
          setTicker(sym);
          setTickerIsManual(false); // mark as auto-resolved so next company change clears it
          if (json.name && !comp) { comp = json.name; setCompany(json.name); }
        } else {
          setError(`Could not find a ticker for "${comp}". Try entering the symbol directly.`);
          return;
        }
      } catch {
        setError("Ticker lookup failed. Please enter the symbol manually.");
        return;
      } finally {
        setResolving(false);
      }
    }

    if (!sym) return;
    setLoading(true);
    setError("");
    setData(null);
    try {
      const params = new URLSearchParams({ provider, model });
      if (comp) params.set("company", comp);
      if (provider === "ollama") params.set("ollamaUrl", ollamaUrl);
      const res = await fetch(`/api/sentiment/${sym}?${params}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to fetch");
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [ticker, tickerIsManual, company, provider, model, ollamaUrl]);

  const labelColor = {
    bullish: "text-emerald-700 bg-emerald-50 border-emerald-200",
    bearish: "text-red-700 bg-red-50 border-red-200",
    neutral: "text-amber-700 bg-amber-50 border-amber-200",
  };
  const LabelIcon = data?.label === "bullish" ? TrendingUp : data?.label === "bearish" ? TrendingDown : Minus;
  const currentModelLabel = PROVIDER_MODELS[provider].find((m) => m.id === model)?.label ?? model;

  return (
    <div className="min-h-screen" style={{ background: "oklch(0.985 0.005 85)" }}>
      {/* Header */}
      <header className="border-b border-stone-200 bg-white/80 backdrop-blur sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
              <BarChart2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-bold text-stone-800 text-lg leading-none block" style={{ fontFamily: "var(--font-playfair)" }}>
                Market Sentiments
              </span>
              <span className="text-xs text-stone-400 leading-none" style={{ fontFamily: "var(--font-geist-sans)" }}>
                AI-Powered Stock Intelligence
              </span>
            </div>
          </div>

          <button onClick={() => setShowSettings((s) => !s)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-colors
              ${showSettings ? "bg-indigo-600 border-indigo-600 text-white" : "border-stone-200 text-stone-500 hover:border-stone-300 hover:bg-stone-50 bg-white"}`}
            style={{ fontFamily: "var(--font-geist-sans)" }}>
            <Settings2 className="w-3.5 h-3.5" />
            <span className="font-medium">{PROVIDER_LABELS[provider]}</span>
            <span className="text-current/60 hidden sm:block">·</span>
            <span className="opacity-70 hidden sm:block truncate max-w-32">{currentModelLabel}</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-10">
        {/* Provider panel */}
        {showSettings && (
          <div className="max-w-2xl mx-auto mb-7">
            <ProviderSelector
              provider={provider} model={model} ollamaUrl={ollamaUrl}
              onProviderChange={(p) => { setProvider(p); setModel(PROVIDER_MODELS[p][0].id); }}
              onModelChange={setModel}
              onOllamaUrlChange={setOllamaUrl}
            />
          </div>
        )}

        {/* Hero search */}
        <div className="max-w-2xl mx-auto mb-10 text-center">
          <h1 className="text-4xl font-bold text-stone-900 mb-2 leading-tight" style={{ fontFamily: "var(--font-playfair)" }}>
            Stock Sentiment Analyzer
          </h1>
          <p className="text-stone-500 text-base mb-7" style={{ fontFamily: "var(--font-lora)" }}>
            News, StockTwits &amp; Reddit sentiment — analyzed by{" "}
            <span className="text-indigo-600 font-semibold">{PROVIDER_LABELS[provider]}</span>
          </p>

          <div className="flex gap-2 mb-2">
            <Input placeholder="Ticker (e.g. TSLA)"
              value={ticker} onChange={(e) => handleTickerChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && analyze()}
              className="bg-white border-stone-200 text-stone-800 placeholder:text-stone-400 h-11 shadow-sm text-base"
              style={{ fontFamily: "var(--font-geist-sans)" }}
              maxLength={10} />
            <Input placeholder="or type a company name"
              value={company} onChange={(e) => handleCompanyChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && analyze()}
              className="bg-white border-stone-200 text-stone-800 placeholder:text-stone-400 h-11 shadow-sm"
              style={{ fontFamily: "var(--font-geist-sans)" }} />
            <Button onClick={() => analyze()} disabled={loading || resolving || (!ticker.trim() && !company.trim())}
              className="bg-indigo-600 hover:bg-indigo-700 h-11 px-5 shrink-0 shadow-sm text-white">
              {loading || resolving
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Search className="w-4 h-4" />}
            </Button>
          </div>
          {(!tickerIsManual && !ticker.trim()) && company.trim() && (
            <p className="text-xs text-stone-400 mb-3 text-center" style={{ fontFamily: "var(--font-geist-sans)" }}>
              Ticker will be auto-resolved from company name
            </p>
          )}
          {!tickerIsManual && ticker && (
            <p className="text-xs text-stone-400 mb-3 text-center" style={{ fontFamily: "var(--font-geist-sans)" }}>
              Resolved: <span className="font-semibold text-stone-600">{ticker}</span> — change the company name to search again
            </p>
          )}

          <div className="flex flex-wrap gap-2 justify-center mt-3">
            {POPULAR.map((t) => (
              <button key={t} onClick={() => { setTicker(t); setTickerIsManual(true); setCompany(""); analyze(t, ""); }}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-stone-200 text-stone-600 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all shadow-sm"
                style={{ fontFamily: "var(--font-geist-sans)" }}>
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="max-w-2xl mx-auto mb-6 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700"
            style={{ fontFamily: "var(--font-geist-sans)" }}>
            {error}
          </div>
        )}

        {/* Skeleton */}
        {loading && (
          <div className="space-y-4 animate-pulse">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0,1,2].map((i) => <div key={i} className="h-52 rounded-2xl bg-stone-100" />)}
            </div>
            <div className="h-56 rounded-2xl bg-stone-100" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[0,1,2,3].map((i) => <div key={i} className="h-36 rounded-xl bg-stone-100" />)}
            </div>
          </div>
        )}

        {/* Results */}
        {data && !loading && (
          <div className="space-y-5">
            {/* Ticker header */}
            <div className="flex items-center gap-3 flex-wrap pb-2 border-b border-stone-200">
              <h2 className="text-3xl font-bold text-stone-900" style={{ fontFamily: "var(--font-playfair)" }}>
                {data.ticker}
              </h2>
              {data.companyName && (
                <span className="text-stone-500 text-lg" style={{ fontFamily: "var(--font-lora)" }}>{data.companyName}</span>
              )}
              <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold border ${labelColor[data.label]}`}
                style={{ fontFamily: "var(--font-geist-sans)" }}>
                <LabelIcon className="w-4 h-4" />
                <span className="capitalize">{data.label}</span>
              </div>

              {/* Source counts */}
              {data.sourceCounts && (
                <div className="ml-auto flex items-center gap-3 text-xs text-stone-400" style={{ fontFamily: "var(--font-geist-sans)" }}>
                  <span className="flex items-center gap-1"><Newspaper className="w-3.5 h-3.5" />{data.sourceCounts.news} news</span>
                  <span className="flex items-center gap-1"><BarChart2 className="w-3.5 h-3.5" />{data.sourceCounts.stocktwits} twits</span>
                  <span className="flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" />{data.sourceCounts.reddit} posts</span>
                  <span className="text-stone-300">via {PROVIDER_LABELS[data.provider]}</span>
                </div>
              )}
            </div>

            {/* Top row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <SentimentGauge score={data.avgScore} label={data.label} totalItems={data.totalItems} />
              <SourceBreakdown bySource={data.bySource} />

              {/* AI Analysis card */}
              <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-6 flex flex-col">
                <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-widest mb-3 shrink-0"
                  style={{ fontFamily: "var(--font-geist-sans)" }}>AI Analysis</h3>
                {data.summary.summary ? (
                <p className="text-sm text-stone-700 leading-relaxed mb-4" style={{ fontFamily: "var(--font-lora)" }}>
                  {data.summary.summary}
                </p>
                ) : (
                <p className="text-sm text-stone-400 italic mb-4" style={{ fontFamily: "var(--font-lora)" }}>
                  Summary unavailable — Groq rate limit hit. Try again in a moment.
                </p>
                )}
                {(data.summary.bullPoints ?? []).length > 0 && (
                  <div className="space-y-1.5 mb-3">
                    {(data.summary.bullPoints ?? []).map((p, i) => (
                      <div key={i} className="flex gap-2 text-xs text-stone-600">
                        <span className="text-emerald-600 mt-0.5 shrink-0">▲</span>
                        <span style={{ fontFamily: "var(--font-lora)" }}>{p}</span>
                      </div>
                    ))}
                  </div>
                )}
                {(data.summary.bearPoints ?? []).length > 0 && (
                  <div className="space-y-1.5">
                    {(data.summary.bearPoints ?? []).map((p, i) => (
                      <div key={i} className="flex gap-2 text-xs text-stone-600">
                        <span className="text-red-600 mt-0.5 shrink-0">▼</span>
                        <span style={{ fontFamily: "var(--font-lora)" }}>{p}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Chart */}
            <SentimentChart data={data.sentimentOverTime} />

            {/* Topics */}
            {data.topTopics.length > 0 && (
              <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-5">
                <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-widest mb-3"
                  style={{ fontFamily: "var(--font-geist-sans)" }}>Trending Topics</h3>
                <div className="flex flex-wrap gap-2">
                  {data.topTopics.map(({ topic, count }) => (
                    <span key={topic}
                      className="px-3 py-1 rounded-full text-sm bg-indigo-50 border border-indigo-100 text-indigo-700"
                      style={{ fontFamily: "var(--font-geist-sans)" }}>
                      {topic} <span className="text-indigo-400 text-xs">×{count}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Feed */}
            <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-5">
              <Tabs defaultValue="all">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-widest"
                    style={{ fontFamily: "var(--font-geist-sans)" }}>Latest Mentions</h3>
                  <TabsList className="bg-stone-100 border border-stone-200 h-8">
                    {(["all", "news", "stocktwits", "reddit", "bullish", "bearish"] as const).map((tab) => (
                      <TabsTrigger key={tab} value={tab}
                        className="text-xs capitalize data-[state=active]:bg-white data-[state=active]:shadow-sm"
                        style={{ fontFamily: "var(--font-geist-sans)" }}>
                        {tab}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>

                {(["all", "news", "stocktwits", "reddit", "bullish", "bearish"] as const).map((tab) => (
                  <TabsContent key={tab} value={tab}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {data.items
                        .filter((item) => {
                          if (tab === "all") return true;
                          if (tab === "news") return item.type === "news";
                          if (tab === "stocktwits") return item.type === ("stocktwits" as string);
                          if (tab === "reddit") return item.type === "reddit";
                          return item.sentiment.label === tab;
                        })
                        .map((item, i) => <FeedCard key={i} item={item} />)}
                    </div>
                    {data.items.filter((item) => {
                      if (tab === "all") return true;
                      if (tab === "news") return item.type === "news";
                      if (tab === "stocktwits") return item.type === ("stocktwits" as string);
                      if (tab === "reddit") return item.type === "reddit";
                      return item.sentiment.label === tab;
                    }).length === 0 && (
                      <p className="text-center text-stone-400 text-sm py-8" style={{ fontFamily: "var(--font-lora)" }}>
                        No {tab} items found
                      </p>
                    )}
                  </TabsContent>
                ))}
              </Tabs>
            </div>
          </div>
        )}

        {/* Empty state */}
        {!data && !loading && !error && (
          <div className="text-center py-28">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center mx-auto mb-5 shadow-lg">
              <BarChart2 className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-stone-800 mb-2" style={{ fontFamily: "var(--font-playfair)" }}>
              Enter a stock ticker to begin
            </h2>
            <p className="text-stone-400" style={{ fontFamily: "var(--font-lora)" }}>
              Try AAPL, TSLA, NVDA, or any public company
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
