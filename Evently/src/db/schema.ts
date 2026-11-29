import { sql } from "drizzle-orm";
import {
  boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, varchar,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("user_role", ["super_admin", "event_manager", "report_viewer"]);
export const userStatusEnum = pgEnum("user_status", ["active", "disabled"]);
/** Stored lifecycle. Scheduled/Live/Ended are derived from this + event dates (see domain/eventStatus.ts). */
export const eventStatusEnum = pgEnum("event_status", ["draft", "published", "archived"]);
export const surveyStatusEnum = pgEnum("survey_status", ["draft", "published", "closed"]);
export const fieldTypeEnum = pgEnum("field_type", ["text", "email", "tel", "number", "textarea", "select", "radio"]);
export const questionTypeEnum = pgEnum("question_type", [
  "short_text", "long_text", "single_choice", "multiple_choice", "rating", "yes_no",
]);

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("report_viewer"),
    status: userStatusEnum("status").notNull().default("active"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_lower_uq").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the cookie token — a DB leak does not leak usable sessions. */
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 160 }).notNull(),
    slug: varchar("slug", { length: 80 }).notNull(),
    description: text("description").notNull().default(""),
    location: varchar("location", { length: 200 }),
    status: eventStatusEnum("status").notNull().default("draft"),
    startsAt: ts("starts_at").notNull(),
    endsAt: ts("ends_at").notNull(),
    themeConfig: jsonb("theme_config").$type<{ color: string; preset?: string }>().notNull().default({ color: "#6558e8", preset: "violet" }),
    logoUrl: text("logo_url"),
    /** Ordered list of advertisement/banner images: [{url, alt}] */
    bannerConfig: jsonb("banner_config").$type<{ url: string; alt: string }[]>().notNull().default([]),
    registrationOpensAt: ts("registration_opens_at"),
    registrationClosesAt: ts("registration_closes_at"),
    surveyOpensAt: ts("survey_opens_at"),
    surveyClosesAt: ts("survey_closes_at"),
    /** "email" = one registration per email per event; "none" = no duplicate check */
    duplicatePolicy: varchar("duplicate_policy", { length: 10 }).notNull().default("email"),
    privacyText: text("privacy_text").notNull().default("ข้าพเจ้ายินยอมให้ใช้ข้อมูลเพื่อการลงทะเบียนและการจัดกิจกรรมนี้ตามนโยบายความเป็นส่วนตัว"),
    consentVersion: integer("consent_version").notNull().default(1),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("events_slug_uq").on(t.slug), index("events_status_idx").on(t.status)],
);

export const eventAdmins = pgTable(
  "event_admins",
  {
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 16 }).notNull().default("manager"),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] }), index("event_admins_user_idx").on(t.userId)],
);

export const registrationFields = pgTable(
  "registration_fields",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    key: varchar("key", { length: 40 }).notNull(),
    label: varchar("label", { length: 120 }).notNull(),
    type: fieldTypeEnum("type").notNull().default("text"),
    options: jsonb("options_json").$type<string[]>().notNull().default([]),
    config: jsonb("config").$type<{ min?: number; max?: number; placeholder?: string }>().notNull().default({}),
    required: boolean("required").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    enabled: boolean("enabled").notNull().default(true),
  },
  (t) => [uniqueIndex("reg_fields_event_key_uq").on(t.eventId, t.key)],
);

export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    /** Opaque token handed to the participant so their survey response can be linked (optional). */
    participantToken: uuid("participant_identifier").notNull().defaultRandom(),
    /** Set only when duplicatePolicy = "email"; the partial unique index enforces it at DB level. */
    emailNormalized: varchar("email_normalized", { length: 254 }),
    data: jsonb("data_json").$type<Record<string, unknown>>().notNull(),
    consentVersion: integer("consent_version").notNull(),
    submittedAt: ts("submitted_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("registrations_event_email_uq").on(t.eventId, t.emailNormalized).where(sql`${t.emailNormalized} is not null`),
    uniqueIndex("registrations_token_uq").on(t.participantToken),
    index("registrations_event_time_idx").on(t.eventId, t.submittedAt),
  ],
);

export const surveys = pgTable(
  "surveys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    description: text("description").notNull().default(""),
    status: surveyStatusEnum("status").notNull().default("draft"),
    /** Last published version number (0 = never published). */
    version: integer("version").notNull().default(0),
    publishedAt: ts("published_at"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("surveys_event_uq").on(t.eventId)],
);

/** Editable working copy of the questions. Published copies live in survey_versions.snapshot. */
export const surveyQuestions = pgTable(
  "survey_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    surveyId: uuid("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
    type: questionTypeEnum("type").notNull(),
    title: varchar("title", { length: 300 }).notNull(),
    description: text("description").notNull().default(""),
    required: boolean("required").notNull().default(true),
    options: jsonb("options_json").$type<string[]>().notNull().default([]),
    config: jsonb("config").$type<{ scaleMax?: number }>().notNull().default({}),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("survey_questions_survey_idx").on(t.surveyId, t.sortOrder)],
);

/** Immutable snapshot taken at publish time; responses point at the version they were answered against. */
export const surveyVersions = pgTable(
  "survey_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    surveyId: uuid("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    snapshot: jsonb("snapshot").$type<SurveySnapshot>().notNull(),
    publishedAt: ts("published_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("survey_versions_uq").on(t.surveyId, t.version)],
);

export const surveyResponses = pgTable(
  "survey_responses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    surveyId: uuid("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
    surveyVersionId: uuid("survey_version_id").notNull().references(() => surveyVersions.id, { onDelete: "restrict" }),
    registrationId: uuid("registration_id").references(() => registrations.id, { onDelete: "set null" }),
    submittedAt: ts("submitted_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("survey_responses_reg_uq").on(t.surveyId, t.registrationId).where(sql`${t.registrationId} is not null`),
    index("survey_responses_survey_idx").on(t.surveyId, t.submittedAt),
  ],
);

export const surveyAnswers = pgTable(
  "survey_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    responseId: uuid("response_id").notNull().references(() => surveyResponses.id, { onDelete: "cascade" }),
    /** Question id as it appears in the response's survey_version snapshot (intentionally not an FK:
     *  draft questions can be deleted after publishing, old answers must stay resolvable via the snapshot). */
    questionId: uuid("question_id").notNull(),
    answer: jsonb("answer_json").$type<unknown>().notNull(),
  },
  (t) => [index("survey_answers_response_idx").on(t.responseId), index("survey_answers_question_idx").on(t.questionId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    eventId: uuid("event_id"),
    action: varchar("action", { length: 60 }).notNull(),
    metadata: jsonb("metadata_json").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_logs_time_idx").on(t.createdAt), index("audit_logs_event_idx").on(t.eventId)],
);

export type SurveyQuestionSnapshot = {
  id: string;
  type: (typeof questionTypeEnum.enumValues)[number];
  title: string;
  description: string;
  required: boolean;
  options: string[];
  config: { scaleMax?: number };
};
export type SurveySnapshot = { title: string; description: string; questions: SurveyQuestionSnapshot[] };
export type Role = (typeof roleEnum.enumValues)[number];
export type EventRow = typeof events.$inferSelect;
export type RegistrationFieldRow = typeof registrationFields.$inferSelect;
