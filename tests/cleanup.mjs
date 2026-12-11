// Delete all smoketest_* users (and their cascaded data) from DATABASE_URL.
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

try {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m && process.env[m[1].trim()] === undefined) {
      process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
    }
  }
} catch {}

const prisma = new PrismaClient();
try {
  const del = await prisma.user.deleteMany({ where: { username: { startsWith: "smoketest_" } } });
  console.log("deleted smoketest users:", del.count);
} finally {
  await prisma.$disconnect();
}
