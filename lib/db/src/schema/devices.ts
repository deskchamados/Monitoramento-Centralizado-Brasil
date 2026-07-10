import { pgTable, serial, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const deviceStatusEnum = pgEnum("device_status", ["online", "offline", "unknown"]);

export const devicesTable = pgTable("devices", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  hostname: text("hostname").notNull(),
  description: text("description"),
  os: text("os"),
  osVersion: text("os_version"),
  arch: text("arch"),
  manufacturer: text("manufacturer"),
  model: text("model"),
  cpuModel: text("cpu_model"),
  cpuCores: integer("cpu_cores"),
  ramTotal: integer("ram_total"),
  diskTotal: integer("disk_total"),
  serialNumber: text("serial_number"),
  ipAddress: text("ip_address"),
  agentVersion: text("agent_version"),
  agentToken: text("agent_token").unique(),
  registrationKey: text("registration_key"),
  status: deviceStatusEnum("status").notNull().default("unknown"),
  lastSeen: timestamp("last_seen"),
  uptime: integer("uptime"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertDeviceSchema = createInsertSchema(devicesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertDevice = z.infer<typeof insertDeviceSchema>;
export type Device = typeof devicesTable.$inferSelect;
