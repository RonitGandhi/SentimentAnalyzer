"use client";

import { LLMProvider, PROVIDER_MODELS } from "@/lib/llm";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

interface Props {
  provider: LLMProvider;
  model: string;
  ollamaUrl: string;
  onProviderChange: (p: LLMProvider) => void;
  onModelChange: (m: string) => void;
  onOllamaUrlChange: (url: string) => void;
}

const PROVIDER_META: Record<LLMProvider, { label: string; badge: string; badgeClass: string; description: string }> = {
  groq: {
    label: "Groq",
    badge: "Free",
    badgeClass: "bg-emerald-100 text-emerald-700 border-emerald-200",
    description: "Fast open-source inference — Llama 4, DeepSeek, Mixtral",
  },
  gemini: {
    label: "Gemini",
    badge: "API Key",
    badgeClass: "bg-blue-100 text-blue-700 border-blue-200",
    description: "Google Gemini 2.0 Flash & 1.5 Pro",
  },
  ollama: {
    label: "Ollama",
    badge: "Local",
    badgeClass: "bg-violet-100 text-violet-700 border-violet-200",
    description: "Runs locally on your machine — no key needed",
  },
};

export default function ProviderSelector({ provider, model, ollamaUrl, onProviderChange, onModelChange, onOllamaUrlChange }: Props) {
  const meta = PROVIDER_META[provider];
  const models = PROVIDER_MODELS[provider];

  return (
    <div className="rounded-xl border border-stone-200 bg-white shadow-sm p-4 space-y-3">
      <p className="text-xs font-semibold text-stone-400 uppercase tracking-widest" style={{ fontFamily: "var(--font-geist-sans)" }}>
        AI Provider
      </p>

      <div className="flex gap-2">
        {(Object.keys(PROVIDER_META) as LLMProvider[]).map((p) => {
          const m = PROVIDER_META[p];
          const active = p === provider;
          return (
            <button key={p} onClick={() => { onProviderChange(p); onModelChange(PROVIDER_MODELS[p][0].id); }}
              className={`flex-1 flex flex-col items-center gap-1.5 px-2 py-2.5 rounded-lg border text-xs transition-all
                ${active ? "bg-indigo-600 border-indigo-600 text-white shadow-sm" : "border-stone-200 text-stone-600 hover:border-stone-300 hover:bg-stone-50"}`}
              style={{ fontFamily: "var(--font-geist-sans)" }}>
              <span className="font-semibold">{m.label}</span>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${active ? "bg-white/20 text-white border-white/30" : m.badgeClass}`}>
                {m.badge}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-stone-500" style={{ fontFamily: "var(--font-geist-sans)" }}>{meta.description}</p>

      <Select value={model} onValueChange={(v) => v && onModelChange(v)}>
        <SelectTrigger className="bg-stone-50 border-stone-200 text-stone-700 h-9 text-sm" style={{ fontFamily: "var(--font-geist-sans)" }}>
          <SelectValue placeholder="Select model" />
        </SelectTrigger>
        <SelectContent className="bg-white border-stone-200">
          {models.map((m) => (
            <SelectItem key={m.id} value={m.id} className="text-stone-700 focus:bg-stone-50 text-sm" style={{ fontFamily: "var(--font-geist-sans)" }}>
              {m.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {provider === "ollama" && (
        <div className="space-y-1">
          <p className="text-xs text-stone-500" style={{ fontFamily: "var(--font-geist-sans)" }}>Ollama server URL</p>
          <Input value={ollamaUrl} onChange={(e) => onOllamaUrlChange(e.target.value)}
            placeholder="http://localhost:11434"
            className="bg-stone-50 border-stone-200 text-stone-700 h-9 text-sm" />
          <p className="text-[11px] text-stone-400" style={{ fontFamily: "var(--font-geist-sans)" }}>
            Run <code className="text-stone-500 bg-stone-100 px-1 rounded">ollama serve</code> locally first
          </p>
        </div>
      )}
      {provider === "groq" && (
        <p className="text-[11px] text-stone-400" style={{ fontFamily: "var(--font-geist-sans)" }}>
          Set <code className="text-stone-500 bg-stone-100 px-1 rounded">GROQ_API_KEY</code> in{" "}
          <code className="text-stone-500 bg-stone-100 px-1 rounded">.env.local</code> — free at console.groq.com
        </p>
      )}
      {provider === "gemini" && (
        <p className="text-[11px] text-stone-400" style={{ fontFamily: "var(--font-geist-sans)" }}>
          Set <code className="text-stone-500 bg-stone-100 px-1 rounded">GEMINI_API_KEY</code> in{" "}
          <code className="text-stone-500 bg-stone-100 px-1 rounded">.env.local</code> — from aistudio.google.com
        </p>
      )}
    </div>
  );
}
