// Scale both amounts to four decimal places before half-up rounding.
export function conversion(sent: string, received: string) {
  const units = (v: string) => {
    const [whole, part = ""] = v.split(".");
    return BigInt(whole + part.padEnd(4, "0"));
  };
  if (
    ![sent, received].every(
      (v) => /^\d{1,12}(\.\d{1,4})?$/.test(v) && Number(v) > 0,
    )
  )
    return "";
  const a = units(sent),
    b = units(received);
  const cents = ((b * BigInt(200) + a) / (a * BigInt(2)))
    .toString()
    .padStart(3, "0");
  return cents.slice(0, -2) + "." + cents.slice(-2);
}
