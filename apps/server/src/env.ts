import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  PUBLIC_WEB_URL: z.string().url().default("http://localhost:3000"),
  EVENT_TTL_HOURS: z.coerce.number().int().positive().default(72),
  SEAT_GRACE_SECONDS: z.coerce.number().int().positive().default(120),
  DATABASE_HOST: z.string().default("127.0.0.1"),
  DATABASE_PORT: z.coerce.number().int().positive().default(3306),
  DATABASE_USER: z.string().min(1),
  DATABASE_PASSWORD: z.string().default(""),
  DATABASE_NAME: z.string().min(1),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("Configuration invalide (fichier apps/server/.env) :");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")} : ${issue.message}`);
  }
  process.exit(1);
}

export const env = {
  ...parsed.data,
  CORS_ORIGINS: parsed.data.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
