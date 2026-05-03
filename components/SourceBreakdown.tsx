"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

interface SourceData { count: number; avgScore: number; scores: number[] }
interface Props { bySource: Record<string, SourceData> }

const COLORS = ["#4f46e5", "#047857", "#b45309", "#0369a1", "#be185d"];

const scoreLabel = (score: number) => {
  if (score > 0.1) return { text: "Bullish", color: "text-emerald-700" };
  if (score < -0.1) return { text: "Bearish", color: "text-red-700" };
  return { text: "Neutral", color: "text-amber-700" };
};

export default function SourceBreakdown({ bySource }: Props) {
  const pieData = Object.entries(bySource).map(([name, data]) => ({
    name,
    value: data.count,
    avgScore: data.avgScore,
  }));

  return (
    <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-6 flex flex-col">
      <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-widest mb-4 shrink-0"
        style={{ fontFamily: "var(--font-geist-sans)" }}>
        Source Breakdown
      </h3>

      <div className="flex items-center gap-4 flex-1 min-h-0">
        {/* Pie */}
        <div className="w-32 h-32 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={30} outerRadius={54} paddingAngle={3} dataKey="value">
                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip
                contentStyle={{ background: "#fff", border: "1px solid #e7e5e4", borderRadius: 8, fontSize: 12, fontFamily: "var(--font-geist-sans)" }}
                formatter={(value, name) => [`${value} items`, name]}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Legend + scores */}
        <div className="flex-1 space-y-3">
          {Object.entries(bySource).map(([src, data], i) => {
            const sl = scoreLabel(data.avgScore);
            const pct = Math.round((data.count / pieData.reduce((s, d) => s + d.value, 0)) * 100);
            return (
              <div key={src}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="text-xs font-medium text-stone-700" style={{ fontFamily: "var(--font-geist-sans)" }}>{src}</span>
                  </div>
                  <span className={`text-xs font-semibold ${sl.color}`} style={{ fontFamily: "var(--font-geist-sans)" }}>{sl.text}</span>
                </div>
                <div className="h-1.5 bg-stone-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                </div>
                <p className="text-[11px] text-stone-400 mt-0.5" style={{ fontFamily: "var(--font-geist-sans)" }}>{data.count} items</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
