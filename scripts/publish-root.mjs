import { cp, readdir, copyFile, mkdir } from "node:fs/promises";
import path from "node:path";

const entries = await readdir("dist", { withFileTypes: true });
for (const entry of entries) {
  if (entry.name === "index.html") continue;
  const from = path.join("dist", entry.name);
  const to = path.join(".", entry.name);
  if (entry.isDirectory()) {
    await cp(from, to, { recursive: true, force: true });
  } else {
    await copyFile(from, to);
  }
}
await copyFile("dist/index.html", "index.html");
