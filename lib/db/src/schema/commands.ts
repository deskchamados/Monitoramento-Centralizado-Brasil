import { pgTable, serial, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { devicesTable } from "./devices";
import { usersTable } from "./users";

export const commandTypeEnum = pgEnum("command_type", [
  "restart",
  "shutdown",
  "logoff",
  "update_agent",
  "collect_logs",
]);

export const commandStatusEnum = pgEnum("command_status", [
  "pending",
  "sent",
  "executed",
  "failed",
]);

export const commandsTable = pgTable("commands", {
  id: serial("id").primaryKey(),
  deviceId: integer("device_id").notNull().references(() => devicesTable.id, { onDelete: "cascade" }),
  issuedBy: integer("issued_by").references(() => usersTable.id, { onDelete: "set null" }),
  type: commandTypeEnum("type").notNull(),
  payload: text("payload"),
  status: commandStatusEnum("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  executedAt: timestamp("executed_at"),
});

export type Command = typeof commandsTable.$inferSelect;
