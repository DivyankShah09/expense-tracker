import { timeline } from "../../components/chart/timeline";
import type { Income } from "../../interfaces/Income";

const aliases = new Map([
  ["atlantic super store", "Atlantic"],
  ["employment insurance", "EI"],
  ["empoyment insurance", "EI"],
]);
const palette = ["#4285f4", "#ea4335", "#fbbc04", "#34a853"];
const order = ["Atlantic", "AGBA", "HCC", "EI"];

export function monthlyIncome(entries: Income[], year: string) {
  const all = year === "all";
  const period = timeline(all ? entries.map((e) => e.date) : []);
  const months = period.labels.map((label, i) => ({
    month: all
      ? label
      : new Date(2000, i, 1).toLocaleString("en-CA", { month: "long" }),
    values: {} as Record<string, number>,
    total: 0,
  }));
  const sources = new Map<
    string,
    {
      key: string;
      name: string;
      color: string;
      rank: number;
      full: string;
      total: number;
    }
  >();
  for (const entry of entries) {
    if (!all && entry.date.slice(0, 4) !== year) continue;
    const month = months[period.indexOfDate(entry.date)];
    if (!month) continue;
    const full = entry.sourceName || "Unassigned";
    const name = aliases.get(full.toLowerCase()) ?? full;
    const key = "s" + (entry.sourceId ?? "none");
    const rank = order.indexOf(name);
    const color =
      palette[rank] ??
      (entry.sourceId == null
        ? "#8796a4"
        : `hsl(${(entry.sourceId * 137.508 + 228) % 360} 62% 54%)`);
    const cents = Math.round(entry.amount * 100);
    sources.set(key, {
      full,
      total: (sources.get(key)?.total ?? 0) + cents,
      key,
      name,
      color,
      rank: rank < 0 ? order.length : rank,
    });
    month.values[key] = (month.values[key] || 0) + cents;
    month.total += cents;
  }
  return {
    months,
    annual: period.annual,
    sources: Array.from(sources.values()).sort(
      (a, b) => a.rank - b.rank || a.name.localeCompare(b.name),
    ),
  };
}
