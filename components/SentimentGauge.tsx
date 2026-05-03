"use client";

interface Props {
  score: number;
  label: "bullish" | "bearish" | "neutral";
  totalItems: number;
}

const cfg = {
  bullish: { text: "text-emerald-700", ring: "ring-emerald-200", bg: "bg-emerald-50" },
  bearish: { text: "text-red-700",     ring: "ring-red-200",     bg: "bg-red-50"     },
  neutral: { text: "text-amber-700",   ring: "ring-amber-200",   bg: "bg-amber-50"   },
};

export default function SentimentGauge({ score, label, totalItems }: Props) {
  const angle = score * 90;
  const scorePercent = Math.round(((score + 1) / 2) * 100);
  const c = cfg[label];

  return (
    <div className={`rounded-2xl border border-stone-200 bg-white shadow-sm p-6 flex flex-col items-center`}>
      <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-widest mb-4" style={{ fontFamily: "var(--font-geist-sans)" }}>
        Overall Sentiment
      </h3>

      <div className="relative w-48 h-24 overflow-hidden mb-3">
        <svg viewBox="0 0 200 100" className="w-full h-full">
          <path d="M 10 100 A 90 90 0 0 1 190 100" fill="none" stroke="#e7e5e4" strokeWidth="16" strokeLinecap="round" />
          <path d="M 10 100 A 90 90 0 0 1 100 10"  fill="none" stroke="#fecdd3" strokeWidth="16" strokeLinecap="round" />
          <path d="M 80 11 A 90 90 0 0 1 120 11"   fill="none" stroke="#fde68a" strokeWidth="16" strokeLinecap="round" />
          <path d="M 100 10 A 90 90 0 0 1 190 100" fill="none" stroke="#a7f3d0" strokeWidth="16" strokeLinecap="round" />
          <g transform={`translate(100, 100) rotate(${angle})`}>
            <line x1="0" y1="0" x2="0" y2="-72" stroke="#1c1917" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="0" cy="0" r="5" fill="#1c1917" />
          </g>
          <text x="8"  y="96" fontSize="8" fill="#b91c1c" fontWeight="700" style={{ fontFamily: "sans-serif" }}>BEAR</text>
          <text x="80" y="20" fontSize="8" fill="#b45309" fontWeight="700" style={{ fontFamily: "sans-serif" }}>NEU</text>
          <text x="156" y="96" fontSize="8" fill="#047857" fontWeight="700" style={{ fontFamily: "sans-serif" }}>BULL</text>
        </svg>
      </div>

      <div className={`text-3xl font-bold capitalize mb-1 ${c.text}`} style={{ fontFamily: "var(--font-playfair)" }}>
        {label}
      </div>
      <div className="text-stone-400 text-sm" style={{ fontFamily: "var(--font-geist-sans)" }}>{scorePercent}% positive</div>
      <div className="mt-3 text-stone-400 text-xs" style={{ fontFamily: "var(--font-geist-sans)" }}>{totalItems} sources analyzed</div>
    </div>
  );
}
