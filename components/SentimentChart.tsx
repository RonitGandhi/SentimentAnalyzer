"use client";

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

interface DataPoint { date: string; score: number; source: string }
interface Props { data: DataPoint[] }

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) => {
  if (active && payload?.length) {
    const val = payload[0].value;
    const color = val > 0.1 ? "#047857" : val < -0.1 ? "#b91c1c" : "#b45309";
    return (
      <div className="bg-white border border-stone-200 rounded-lg px-3 py-2 text-sm shadow-sm">
        <p className="text-stone-500" style={{ fontFamily: "var(--font-geist-sans)" }}>{label}</p>
        <p style={{ color, fontFamily: "var(--font-geist-sans)" }} className="font-semibold">
          Score: {val > 0 ? "+" : ""}{val.toFixed(2)}
        </p>
      </div>
    );
  }
  return null;
};

export default function SentimentChart({ data }: Props) {
  const grouped: Record<string, { date: string; avgScore: number; count: number }> = {};
  for (const p of data) {
    if (!grouped[p.date]) grouped[p.date] = { date: p.date, avgScore: 0, count: 0 };
    grouped[p.date].avgScore += p.score;
    grouped[p.date].count++;
  }

  const chartData = Object.values(grouped)
    .map((g) => ({ date: g.date, score: parseFloat((g.avgScore / g.count).toFixed(3)) }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  if (chartData.length < 2) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-6 flex items-center justify-center h-48">
        <p className="text-stone-400 text-sm" style={{ fontFamily: "var(--font-geist-sans)" }}>Not enough data points for trend</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-6">
      <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-widest mb-4" style={{ fontFamily: "var(--font-geist-sans)" }}>
        Sentiment Trend
      </h3>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#a8a29e", fontFamily: "var(--font-geist-sans)" }} tickFormatter={(v) => v.slice(5)} />
          <YAxis domain={[-1, 1]} tick={{ fontSize: 11, fill: "#a8a29e", fontFamily: "var(--font-geist-sans)" }} />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={0} stroke="#d6d3d1" strokeDasharray="4 2" />
          <Line type="monotone" dataKey="score" stroke="#4f46e5" strokeWidth={2.5} dot={{ fill: "#4f46e5", r: 3 }} activeDot={{ r: 5, fill: "#6366f1" }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
