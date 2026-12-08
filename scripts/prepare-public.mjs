import { cp, mkdir, rm } from "node:fs/promises";

const dirs = ["assets", "data", "css", "js", "cloudflare"];
await rm("public", { recursive: true, force: true });
await mkdir("public", { recursive: true });
for (const dir of dirs) {
  await cp(dir, `public/${dir}`, { recursive: true });
}
