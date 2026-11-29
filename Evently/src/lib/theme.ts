export const THEME_PRESETS = [
  { key: "violet", label: "Violet / Modern", color: "#6558e8" },
  { key: "blue", label: "Blue / Corporate", color: "#3f7fd6" },
  { key: "orange", label: "Orange / Creative", color: "#d9822b" },
  { key: "green", label: "Green / Eco", color: "#2a9a7c" },
] as const;
export const HEX = /^#[0-9a-fA-F]{6}$/;

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}
function toHex(c: number[]): string {
  return "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}
const mix = (hex: string, withHex: string, t: number) => {
  const a = rgb(hex), b = rgb(withHex);
  return toHex(a.map((v, i) => v * (1 - t) + b[i] * t));
};
/** Derive the prototype's primary / primary-dark / primary-soft tokens from one brand colour. */
export function themeVars(color: string): Record<string, string> {
  const c = HEX.test(color) ? color : "#6558e8";
  return { "--primary": c, "--primary-dark": mix(c, "#000000", 0.14), "--primary-soft": mix(c, "#ffffff", 0.9) };
}
/** Readable text colour for content placed on the brand colour. */
export function onColor(color: string): "#ffffff" | "#19233c" {
  const [r, g, b] = rgb(HEX.test(color) ? color : "#6558e8");
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72 ? "#19233c" : "#ffffff";
}

/** Cover/hero gradient derived from the event's brand colour (same look as the prototype's .cover-* classes). */
export function coverGradient(color: string): string {
  const c = HEX.test(color) ? color : "#6558e8";
  return `linear-gradient(120deg, ${c}, ${mix(c, "#ffffff", 0.45)})`;
}
export function bannerGradient(color: string): string {
  const c = HEX.test(color) ? color : "#6558e8";
  return `linear-gradient(120deg, ${mix(c, "#000000", 0.25)}, ${c} 70%, ${mix(c, "#ffffff", 0.35)})`;
}
export const chartPalette = (color: string) => [color, mix(color, "#ffffff", 0.35), mix(color, "#ffffff", 0.62), mix(color, "#ffffff", 0.82), "#e4e1f5"];
