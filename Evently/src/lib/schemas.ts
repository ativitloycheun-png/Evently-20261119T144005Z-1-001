import { z } from "zod";
import { HEX } from "./theme";
import { SLUG_RE } from "./slug";

const isoDate = z.string().datetime({ offset: true }).transform((s) => new Date(s));
const nullableDate = z.union([isoDate, z.null()]);
const color = z.string().regex(HEX, "รหัสสีต้องอยู่ในรูปแบบ #RRGGBB");

export const eventCreateSchema = z
  .object({
    name: z.string().trim().min(2, "ชื่อ Event อย่างน้อย 2 ตัวอักษร").max(160),
    description: z.string().trim().max(5000).default(""),
    location: z.string().trim().max(200).nullish(),
    startsAt: isoDate,
    endsAt: isoDate,
    themeColor: color.default("#6558e8"),
    themePreset: z.string().max(20).optional(),
  })
  .refine((v) => v.endsAt > v.startsAt, { path: ["endsAt"], message: "เวลาสิ้นสุดต้องหลังเวลาเริ่มต้น" });

export const eventUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: z.string().regex(SLUG_RE, "ใช้ a-z, 0-9 และ - เท่านั้น").min(3).max(80),
    description: z.string().trim().max(5000),
    location: z.string().trim().max(200).nullable(),
    startsAt: isoDate,
    endsAt: isoDate,
    status: z.enum(["draft", "published", "archived"]),
    themeColor: color,
    themePreset: z.string().max(20).nullable(),
    registrationOpensAt: nullableDate,
    registrationClosesAt: nullableDate,
    surveyOpensAt: nullableDate,
    surveyClosesAt: nullableDate,
    duplicatePolicy: z.enum(["email", "none"]),
    privacyText: z.string().trim().min(10, "ข้อความยินยอมสั้นเกินไป").max(3000),
  })
  .partial();
export type EventCreateInput = z.infer<typeof eventCreateSchema>;
export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;

export const fieldDefSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, "คีย์ใช้ a-z, 0-9, _ และขึ้นต้นด้วยตัวอักษร"),
  label: z.string().trim().min(1).max(120),
  type: z.enum(["text", "email", "tel", "number", "textarea", "select", "radio"]),
  options: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  config: z.object({ min: z.number().optional(), max: z.number().optional(), placeholder: z.string().max(120).optional() }).default({}),
  required: z.boolean().default(false),
  enabled: z.boolean().default(true),
});
export const fieldsSchema = z.object({ fields: z.array(fieldDefSchema).max(40) });

export const questionSchema = z.object({
  id: z.uuid(),
  type: z.enum(["short_text", "long_text", "single_choice", "multiple_choice", "rating", "yes_no"]),
  title: z.string().trim().max(300),
  description: z.string().trim().max(1000).default(""),
  required: z.boolean().default(true),
  options: z.array(z.string().trim().max(200)).max(30).default([]),
  config: z.object({ scaleMax: z.number().int().optional() }).default({}),
});
export const surveySaveSchema = z.object({
  title: z.string().trim().min(1, "ต้องตั้งชื่อแบบสอบถาม").max(160),
  description: z.string().trim().max(2000).default(""),
  questions: z.array(questionSchema).max(60),
});

export const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(200) });
export const passwordSchema = z.string().min(10, "รหัสผ่านอย่างน้อย 10 ตัวอักษร").max(200);
export const userCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  password: passwordSchema,
  role: z.enum(["super_admin", "event_manager", "report_viewer"]),
});
export const userUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.enum(["super_admin", "event_manager", "report_viewer"]),
  status: z.enum(["active", "disabled"]),
  password: passwordSchema,
}).partial();

export const registerSubmitSchema = z.object({
  data: z.record(z.string(), z.unknown()),
  consent: z.literal(true, { error: "ต้องยินยอมการใช้ข้อมูลก่อนลงทะเบียน" }),
  consentVersion: z.number().int().optional(),
  website: z.string().max(200).optional(), // honeypot
});
export const surveySubmitSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
  surveyVersion: z.number().int().positive().optional(),
  participantToken: z.uuid().optional().nullable(),
  website: z.string().max(200).optional(), // honeypot
});
