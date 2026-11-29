export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string, public fields?: Record<string, string>) { super(message); }
}
/** JSON fetch helper: throws ApiError with the server's Thai message + per-field errors. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่", 0, "network");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(json?.error?.message ?? "เกิดข้อผิดพลาด กรุณาลองใหม่", res.status, json?.error?.code, json?.error?.fields);
  return json as T;
}
export async function upload<T = unknown>(url: string, form: FormData): Promise<T> {
  const res = await fetch(url, { method: "POST", body: form }).catch(() => { throw new ApiError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้", 0, "network"); });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(json?.error?.message ?? "อัปโหลดไม่สำเร็จ", res.status, json?.error?.code);
  return json as T;
}
