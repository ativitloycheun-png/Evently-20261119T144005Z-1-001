export function slugify(input: string): string {
  const s = input.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return s || "event";
}
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
