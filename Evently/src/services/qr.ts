import QRCode from "qrcode";

export function baseUrl(requestOrigin?: string): string {
  const b = process.env.APP_URL || requestOrigin;
  if (!b) throw new Error("APP_URL is not set");
  return b.replace(/\/+$/, "");
}
export function eventUrls(slug: string, origin?: string) {
  const b = baseUrl(origin), s = encodeURIComponent(slug);
  return { register: `${b}/e/${s}/register`, survey: `${b}/e/${s}/survey`, kiosk: `${b}/e/${s}/kiosk` };
}
const OPTS = { errorCorrectionLevel: "M" as const, margin: 2 };
export const qrSvg = (url: string, color = "#19233c") => QRCode.toString(url, { ...OPTS, type: "svg", color: { dark: color, light: "#ffffff" } });
export const qrPng = (url: string, width = 640) => QRCode.toBuffer(url, { ...OPTS, type: "png", width });
