import { pgTable, serial, text, real, boolean, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { devicesTable } from "./devices";
import { usersTable } from "./users";

export const alertTypeEnum = pgEnum("alert_type", [
  "cpu_high",
  "memory_high",
  "disk_full",
  "device_offline",
  "agent_failure",
]);

export const alertSeverityEnum = pgEnum("alert_severity", ["info", "warning", "critical"]);

export const alertsTable = pgTable("alerts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: alertTypeEnum("type").notNull(),
  threshold: real("threshold").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  deviceId: integer("device_id").references(() => devicesTable.id, { onDelete: "set null" }),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const alertEventsTable = pgTable("alert_events", {
  id: serial("id").primaryKey(),
  alertId: integer("alert_id").notNull().references(() => alertsTable.id, { onDelete: "cascade" }),
  deviceId: integer("device_id").references(() => devicesTable.id, { onDelete: "set null" }),
  message: text("message").notNull(),
  severity: alertSeverityEnum("severity").notNull().default("warning"),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Alert = typeof alertsTable.$inferSelect;
export type AlertEvent = typeof alertEventsTable.$inferSelect;
