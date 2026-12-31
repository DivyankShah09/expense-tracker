import {
  portfolioSummary,
  soldTotals,
  inCad,
  Holding,
  totals,
  priceLabel,
} from "./model";
const h: Holding = {
  id: 1,
  purchases: [],
  sales: [],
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
const buy = {
  id: 1,
  quantity: "2",
  cost: "100",
  totalUsd: "200",
  paidCad: "260",
  invested: "200",
  purchaseDate: "2026-01-01",
};
const sale = {
  id: 2,
  quantity: "1",
  date: "2026-01-02",
  receivedCad: "170",
  totalUsd: "120",
};
const stock: Holding = {
  ...h,
  currency: "USD",
  kind: "Stock",
  quantity: "2",
  price: "120",
  purchases: [buy],
};
test("uses recorded purchase rates for stocks and ETFs, including partial sales before another buy", () => {
  expect(inCad(stock)).toMatchObject({
    invested: "260.00",
    value: "312.00",
    gain: "52.00",
  });
  const etf: Holding = {
    ...stock,
    kind: "ETF",
    sales: [sale],
    purchases: [
      {
        ...buy,
        id: 3,
        quantity: "1",
        totalUsd: null,
        paidCad: "150",
        purchaseDate: sale.date,
      },
      buy,
    ],
  };
  expect(inCad(etf)).toMatchObject({
    invested: "280.00",
    value: "336.00",
    gain: "56.00",
  });
  expect(inCad({ ...etf, price: null })).toMatchObject({
    value: null,
    gain: null,
  });
});
test("missing historical payments only affect the position until it closes", () => {
  const opening = { ...buy, paidCad: null, purchaseDate: null };
  expect(inCad({ ...stock, purchases: [opening] })).toBeNull();
  expect(
    inCad({
      ...stock,
      purchases: [opening, { ...buy, id: 3, purchaseDate: sale.date }],
      sales: [{ ...sale, quantity: "2" }],
    }),
  ).toMatchObject({ invested: "260.00", value: "312.00" });
});
test("closed positions sum partial sales and keep actual CAD proceeds separate", () => {
  const sold = {
    ...stock,
    quantity: "0",
    sales: [sale, { ...sale, id: 3, totalUsd: "70", receivedCad: "105" }],
  };
  expect(soldTotals([sold], "USD")).toEqual({
    cost: 200,
    proceeds: 190,
    gain: -10,
  });
  expect(soldTotals([sold], "CAD")).toEqual({
    cost: 260,
    proceeds: 275,
    gain: 15,
  });
  const etf: Holding = {
    ...sold,
    kind: "ETF",
    purchases: [{ ...buy, paidCad: null }],
  };
  expect(soldTotals([sold, etf], "USD").gain).toBe(-20);
  expect(soldTotals([sold, etf], "CAD")).toEqual({
    cost: null,
    proceeds: 550,
    gain: null,
  });
});
test("summary combines open, partially sold and closed positions in the selected currency", () => {
  const partial = {
    ...stock,
    quantity: "1",
    invested: "100",
    value: "120",
    gain: "20",
    sales: [sale],
  };
  const closed = {
    ...stock,
    quantity: "0",
    sales: [{ ...sale, quantity: "2", totalUsd: "180", receivedCad: "240" }],
  };
  const rows = [h, partial, closed];
  expect(portfolioSummary(rows, "Overall")).toEqual({
    currency: "CAD",
    invested: 145,
    value: 174,
    unrealized: 29,
    realized: 20,
  });
  expect(portfolioSummary(rows, "CAD")).toEqual({
    currency: "CAD",
    invested: 15,
    value: 18,
    unrealized: 3,
    realized: 0,
  });
  expect(portfolioSummary(rows, "US", "CAD")).toEqual({
    currency: "CAD",
    invested: 130,
    value: 156,
    unrealized: 26,
    realized: 20,
  });
  expect(portfolioSummary(rows, "US")).toEqual({
    currency: "USD",
    invested: 100,
    value: 120,
    unrealized: 20,
    realized: 0,
  });
  expect(
    portfolioSummary(
      [{ ...partial, price: null, value: null, gain: null }],
      "Overall",
    ),
  ).toMatchObject({
    invested: 130,
    value: null,
    unrealized: null,
    realized: 40,
  });
});
