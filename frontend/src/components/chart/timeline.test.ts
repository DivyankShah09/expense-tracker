import { timeline } from "./timeline";
test("keeps repeated months separate and fills gaps across years", () => {
  const t = timeline(["2026-12-28", "2023-10-13", "2024-10-01"]);
  expect(t.labels).toHaveLength(39);
  expect(t.labels[0]).toBe("Oct 2023");
  expect(t.labels[3]).toBe("Jan 2024");
  expect(t.indexOfDate("2024-10-01")).toBe(12);
  expect(t.labels[38]).toBe("Dec 2026");
});
test("preserves the single-year calendar and handles a single month", () => {
  expect(timeline([]).labels).toHaveLength(12);
  expect(timeline(["2024-02-29"]).labels).toEqual(["Feb 2024"]);
});
test("groups histories longer than 120 months by year", () => {
  const t = timeline(["2015-01-01", "2026-02-01"]);
  expect(t.labels).toHaveLength(12);
  expect(t.indexOfDate("2026-01-01")).toBe(11);
});
