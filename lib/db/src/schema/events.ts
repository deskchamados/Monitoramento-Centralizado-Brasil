import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { devicesTable } from "./devices";

export const eventsTable = pgTable("events", {
  id: serial("id").primaryKey(),
  deviceId: integer("device_id").references(() => devicesTable.id, { onDelete: "set null" }),
  type: text("type").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Event = typeof eventsTable.$inferSelect;
