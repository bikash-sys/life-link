import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Prefer DIRECT_URL for Prisma 7 CLI/migrations (required for Neon), falling back to DATABASE_URL
    url: process.env["DIRECT_URL"] || process.env["DATABASE_URL"] || "",
  },
});
