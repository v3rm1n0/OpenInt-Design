import type { Unit } from "./types";

const CM_PER_INCH = 2.54;
const CM2_PER_FT2 = 929.0304;

const trim = (n: number, digits: number) => String(Number(n.toFixed(digits)));

export function formatLength(cm: number, unit: Unit): string {
  switch (unit) {
    case "m":
      return `${(cm / 100).toFixed(2)} m`;
    case "cm":
      return `${trim(cm, 1)} cm`;
    case "ft-in": {
      const sign = cm < 0 ? "-" : "";
      const totalIn = Math.round(Math.abs(cm) / CM_PER_INCH);
      return `${sign}${Math.floor(totalIn / 12)}'${totalIn % 12}"`;
    }
  }
}

export function formatArea(cm2: number, unit: Unit): string {
  if (unit === "ft-in") return `${(cm2 / CM2_PER_FT2).toFixed(2)} ft²`;
  return `${(cm2 / 10000).toFixed(2)} m²`;
}

const NUM = String.raw`(\d+(?:\.\d+)?|\.\d+)`;
const FT_IN = new RegExp(
  String.raw`^(?:${NUM}\s*(?:'|ft))?\s*(?:${NUM}\s*(?:"|in)?)?$`,
  "i",
);

export function parseLength(s: string, unit: Unit): number | null {
  const str = s.trim().toLowerCase();
  if (!str) return null;

  const metric = str.match(new RegExp(`^-?${NUM}\\s*(cm|m)?$`));
  if (metric && (unit !== "ft-in" || metric[2])) {
    const value = Number(str.match(/^-?[\d.]+/)![0]) * (str.startsWith("-") ? -1 : 1);
    const u = metric[2] ?? unit;
    return u === "m" ? value * 100 : value;
  }

  if (unit !== "ft-in") return null;
  const m = str.match(FT_IN);
  if (!m || (m[1] === undefined && m[2] === undefined)) return null;
  const feet = m[1] ? Number(m[1]) : 0;
  const inches = m[2] ? Number(m[2]) : 0;
  return (feet * 12 + inches) * CM_PER_INCH;
}
