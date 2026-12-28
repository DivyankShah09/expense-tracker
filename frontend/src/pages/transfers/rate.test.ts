import { conversion } from "./rate";
test("rounds received per sent unit exactly to two places", () => {
  expect(conversion("200", "12401")).toBe("62.01");
  expect(conversion("1", "1.005")).toBe("1.01");
  expect(conversion("3", "1")).toBe("0.33");
  expect(conversion("0.001", "2")).toBe("2000.00");
  expect(conversion("0", "10")).toBe("");
  expect(conversion("2", "")).toBe("");
});
