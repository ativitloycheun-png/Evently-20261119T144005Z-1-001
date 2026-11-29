export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}
export const unauthorized = (m = "กรุณาเข้าสู่ระบบ") => new AppError(401, "unauthorized", m);
export const forbidden = (m = "คุณไม่มีสิทธิ์ดำเนินการนี้") => new AppError(403, "forbidden", m);
export const notFound = (m = "ไม่พบข้อมูลที่ต้องการ") => new AppError(404, "not_found", m);
export const conflict = (m: string, fields?: Record<string, string>) => new AppError(409, "conflict", m, fields);
export const invalid = (m: string, fields?: Record<string, string>) => new AppError(422, "invalid", m, fields);
export const closed = (code: string, m: string) => new AppError(403, code, m);
