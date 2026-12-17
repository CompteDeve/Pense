import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  index,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["teacher", "student"]);
export const resourceKindEnum = pgEnum("resource_kind", ["file", "link"]);
export const levelKindEnum = pgEnum("level_kind", ["primaire", "college", "lycee", "universitaire"]);
export const chatRoleEnum = pgEnum("chat_role", ["user", "assistant"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull(),
    /** Dernière fois que l'utilisateur a ouvert ses notifications. */
    notificationsSeenAt: timestamp("notifications_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`),
    uniqueIndex("users_username_lower_idx").on(sql`lower(${t.username})`),
  ],
);

export const passwordResetCodes = pgTable(
  "password_reset_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_reset_codes_user_idx").on(t.userId)],
);

/** Niveaux d'enseignement du professeur (Primaire, Collège, Lycée, Universitaire). */
export const levels = pgTable(
  "levels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: levelKindEnum("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("levels_teacher_kind_idx").on(t.teacherId, t.kind)],
);

/** Classes d'un niveau (ex. « 3ème année collège », groupe « B »). */
export const classes = pgTable(
  "classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    levelId: uuid("level_id")
      .notNull()
      .references(() => levels.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    section: text("section"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("classes_level_idx").on(t.levelId),
    uniqueIndex("classes_level_name_idx").on(t.levelId, sql`lower(${t.name})`, sql`lower(coalesce(${t.section}, ''))`),
  ],
);

export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Classe de la matière (les anciennes matières peuvent ne pas en avoir). */
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    /** Nom de la classe affiché (copie de la classe, ou texte libre pour les anciennes matières). */
    level: text("level").notNull(),
    description: text("description"),
    color: text("color").notNull().default("#2563EB"),
    code: text("code").notNull().unique(),
    /** Code court de la matière (ex. MAT482), affiché dans les graphiques. Différent du code d'invitation. */
    shortCode: text("short_code").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("subjects_teacher_idx").on(t.teacherId), index("subjects_class_idx").on(t.classId)],
);

export const enrollments = pgTable(
  "enrollments",
  {
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.subjectId, t.studentId] })],
);

/** Chapitres d'une matière : chaque chapitre regroupe plusieurs cours. */
export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("chapters_subject_idx").on(t.subjectId, t.position)],
);

export const resources = pgTable(
  "resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    kind: resourceKindEnum("kind").notNull(),
    url: text("url"),
    fileName: text("file_name"),
    storagePath: text("storage_path"),
    mimeType: text("mime_type"),
    sizeBytes: integer("size_bytes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("resources_subject_idx").on(t.subjectId), index("resources_chapter_idx").on(t.chapterId)],
);

export const assignments = pgTable(
  "assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    instructions: text("instructions"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    maxHints: integer("max_hints").notNull().default(3),
    neverGiveAnswer: boolean("never_give_answer").notNull().default(true),
    /** Si vrai : l'élève ne peut plus rendre le devoir après la date limite. */
    lockAfterDue: boolean("lock_after_due").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("assignments_subject_idx").on(t.subjectId)],
);

export const exercises = pgTable(
  "exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    statement: text("statement").notNull(),
    expectedAnswer: text("expected_answer"),
  },
  (t) => [index("exercises_assignment_idx").on(t.assignmentId)],
);

/** Fichiers d'un devoir (PDF ou image) : pour tout le devoir (exerciseId vide) ou pour un exercice. */
export const assignmentFiles = pgTable(
  "assignment_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id").references(() => exercises.id, { onDelete: "cascade" }),
    storagePath: text("storage_path").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("assignment_files_assignment_idx").on(t.assignmentId)],
);

/** Une tentative d'élève sur un exercice (remplie par l'espace élève). */
export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    isCorrect: boolean("is_correct").notNull(),
    hintsUsed: integer("hints_used").notNull().default(0),
    errorTag: text("error_tag"),
    /** Réponse écrite par l'élève. */
    answer: text("answer"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attempts_subject_idx").on(t.subjectId), index("attempts_student_idx").on(t.studentId)],
);

/** Devoir rendu par un élève (une seule fois par devoir), avec un fichier facultatif (photo ou PDF de son travail). */
export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    storagePath: text("storage_path"),
    fileName: text("file_name"),
    mimeType: text("mime_type"),
    fileSize: integer("file_size"),
  },
  (t) => [uniqueIndex("submissions_assignment_student_idx").on(t.assignmentId, t.studentId), index("submissions_student_idx").on(t.studentId)],
);

/** Indices donnés par l'IA à un élève sur un exercice (le nombre est limité par le devoir). */
export const hintRequests = pgTable(
  "hint_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    hint: text("hint").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("hint_requests_student_exercise_idx").on(t.studentId, t.exerciseId)],
);

/** Conseils générés par l'IA pour le professeur. */
export const aiAdvice = pgTable(
  "ai_advice",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    source: text("source").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ai_advice_subject_idx").on(t.subjectId)],
);

/** Conversations de préparation de cours entre le professeur et l'IA. */
export const courseDrafts = pgTable(
  "course_drafts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("course_drafts_teacher_idx").on(t.teacherId)],
);

export const draftMessages = pgTable(
  "draft_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    draftId: uuid("draft_id")
      .notNull()
      .references(() => courseDrafts.id, { onDelete: "cascade" }),
    role: chatRoleEnum("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("draft_messages_draft_idx").on(t.draftId, t.createdAt)],
);

export type User = typeof users.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
export type Resource = typeof resources.$inferSelect;
export type Assignment = typeof assignments.$inferSelect;
export type Exercise = typeof exercises.$inferSelect;
export type CourseDraft = typeof courseDrafts.$inferSelect;
export type DraftMessage = typeof draftMessages.$inferSelect;
export type Chapter = typeof chapters.$inferSelect;
export type Level = typeof levels.$inferSelect;
export type SchoolClass = typeof classes.$inferSelect;
