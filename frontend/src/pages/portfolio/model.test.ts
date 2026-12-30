import { Holding, totals, priceLabel } from "./model";
const h: Holding = {
  id: 1,
  purchases: [],
  accountId: null,
  symbol: "VFV.TO",
  currency: "CAD",
  kind: "ETF",
  quantity: "1.5",
  cost: "10",
  price: "12",
  value: "18.00",
  invested: "15.00",
  gain: "3.00",
  delayed: true,
  tradeTime: null,
  quotedAt: null,
};
test("unpriced shares never count as a zero market value", () => {
  expect(totals([h, { ...h, price: null, value: null, gain: null }])).toEqual({
    value: null,
    gain: null,
    invested: 30,
    missing: 1,
  });
});
test("combines gains and losses and identifies quote delays", () => {
  expect(totals([h, { ...h, price: "6", value: "9", gain: "-6" }])).toEqual({
    value: 27,
    invested: 30,
    gain: -3,
    missing: 0,
  });
  expect(priceLabel(h)).toBe("Delayed");
  expect(priceLabel({ ...h, delayed: null })).toBe("Delay unknown");
});
