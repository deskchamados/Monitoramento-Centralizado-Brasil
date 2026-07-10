import { pgTable, serial, integer, real, timestamp } from "drizzle-orm/pg-core";
import { devicesTable } from "./devices";

export const metricsTable = pgTable("metrics", {
  id: serial("id").primaryKey(),
  deviceId: integer("device_id").notNull().references(() => devicesTable.id, { onDelete: "cascade" }),
  cpuUsage: real("cpu_usage"),
  memoryUsage: real("memory_usage"),
  memoryUsed: integer("memory_used"),
  diskUsage: real("disk_usage"),
  diskUsed: integer("disk_used"),
  networkRx: integer("network_rx"),
  networkTx: integer("network_tx"),
  uptime: integer("uptime"),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export type Metric = typeof metricsTable.$inferSelect;
