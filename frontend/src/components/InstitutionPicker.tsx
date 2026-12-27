import { useState } from "react";
import { Field } from "./ui";

const groups = {
  "Banks and credit unions": [
    "BMO",
    "CIBC",
    "Desjardins",
    "National Bank",
    "RBC",
    "Scotiabank",
    "TD Canada Trust",
    "ATB Financial",
    "Coast Capital",
    "Laurentian Bank",
    "Vancity",
  ],
  "Digital banking": [
    "EQ Bank",
    "KOHO",
    "Neo Financial",
    "Simplii Financial",
    "Tangerine",
  ],
  Investing: [
    "Wealthsimple",
    "Questrade",
    "Interactive Brokers Canada",
    "Qtrade",
    "TD Direct Investing",
    "RBC Direct Investing",
  ],
  "Card issuers": [
    "American Express",
    "Canadian Tire Bank",
    "Capital One",
    "PC Financial",
    "Rogers Bank",
  ],
};
const names = Object.values(groups).flat();

export function InstitutionPicker({
  initial = "",
  existing,
}: {
  initial?: string;
  existing: string[];
}) {
  const [choice, setChoice] = useState(
    initial && !names.includes(initial) ? "custom" : initial,
  );
  return (
    <>
      <label>
        Canadian institution
        <select
          required
          name={choice === "custom" ? undefined : "institution"}
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
        >
          <option value="" disabled>
            Select an institution
          </option>
          {Object.entries(groups).map(([group, items]) => (
            <optgroup label={group} key={group}>
              {items.map((name) => (
                <option
                  key={name}
                  disabled={
                    name !== initial &&
                    existing.some((n) => n.toLowerCase() === name.toLowerCase())
                  }
                >
                  {name}
                </option>
              ))}
            </optgroup>
          ))}
          <option value="custom">Other — enter a name</option>
        </select>
      </label>
      {choice === "custom" && (
        <Field
          label="Institution name"
          name="institution"
          required
          maxLength={80}
          defaultValue={names.includes(initial) ? "" : initial}
        />
      )}
    </>
  );
}
