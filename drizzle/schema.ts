import { char, index, int, mediumtext, mysqlEnum, mysqlTable, text, timestamp, tinyint, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Lược đồ CSDL WellNest (MySQL 8 / MariaDB 10.5+).
 *
 * Ngày được lưu dạng CHAR(10) 'YYYY-MM-DD' (ngày lịch của người dùng) thay vì
 * DATE/TIMESTAMP để không bị lệch múi giờ giữa trình duyệt, máy chủ và CSDL.
 */

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  displayName: varchar("displayName", { length: 80 }).notNull(),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  /** Tăng lên khi đổi mật khẩu → mọi phiên cũ mất hiệu lực. */
  tokenVersion: int("tokenVersion").default(0).notNull(),
  /** JSON của Settings (xem shared/domain.ts). */
  settings: text("settings"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const habits = mysqlTable(
  "habits",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    icon: varchar("icon", { length: 24 }).notNull().default("sun"),
    color: varchar("color", { length: 7 }).notNull().default("#257de0"),
    unit: varchar("unit", { length: 24 }).notNull().default(""),
    target: int("target").notNull().default(1),
    step: int("step").notNull().default(1),
    days: char("days", { length: 7 }).notNull().default("1111111"),
    sortOrder: int("sortOrder").notNull().default(0),
    archivedAt: timestamp("archivedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("habits_user_idx").on(t.userId)],
);

export const habitLogs = mysqlTable(
  "habit_logs",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    habitId: int("habitId").notNull().references(() => habits.id, { onDelete: "cascade" }),
    date: char("date", { length: 10 }).notNull(),
    count: int("count").notNull().default(0),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [uniqueIndex("habit_logs_habit_date_uq").on(t.habitId, t.date), index("habit_logs_user_date_idx").on(t.userId, t.date)],
);

export const journalEntries = mysqlTable(
  "journal_entries",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    date: char("date", { length: 10 }).notNull(),
    kind: mysqlEnum("kind", ["note", "checkin"]).default("note").notNull(),
    title: varchar("title", { length: 180 }).notNull().default(""),
    body: text("body").notNull(),
    mood: varchar("mood", { length: 16 }),
    energy: tinyint("energy"),
    stress: tinyint("stress"),
    /** JSON mảng chuỗi. */
    tags: text("tags"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [index("journal_user_date_idx").on(t.userId, t.date)],
);

export const sleepLogs = mysqlTable(
  "sleep_logs",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** Ngày thức dậy. */
    date: char("date", { length: 10 }).notNull(),
    bedtime: char("bedtime", { length: 5 }).notNull(),
    wakeTime: char("wakeTime", { length: 5 }).notNull(),
    durationMin: int("durationMin").notNull(),
    quality: tinyint("quality").notNull(),
    note: varchar("note", { length: 500 }).notNull().default(""),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [uniqueIndex("sleep_user_date_uq").on(t.userId, t.date)],
);

export const shares = mysqlTable(
  "shares",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** SHA-256 của token; token gốc chỉ hiện một lần lúc tạo. */
    tokenHash: char("tokenHash", { length: 64 }).notNull().unique(),
    label: varchar("label", { length: 100 }).notNull(),
    snapshot: mediumtext("snapshot").notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    revokedAt: timestamp("revokedAt"),
    viewCount: int("viewCount").notNull().default(0),
    lastViewedAt: timestamp("lastViewedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("shares_user_idx").on(t.userId)],
);

export const reflections = mysqlTable(
  "reflections",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    rangeStart: char("rangeStart", { length: 10 }).notNull(),
    rangeEnd: char("rangeEnd", { length: 10 }).notNull(),
    source: mysqlEnum("source", ["ai", "local"]).notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("reflections_user_created_idx").on(t.userId, t.createdAt)],
);

export type UserRow = typeof users.$inferSelect;
