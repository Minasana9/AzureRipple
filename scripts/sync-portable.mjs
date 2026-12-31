import { copyFileSync, readFileSync, renameSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename, dirname } from "node:path";

const source = process.argv[2];
const target = fileURLToPath(new URL("../TwicePal.exe", import.meta.url));

if (basename(dirname(source)) === "release" && process.env.CI !== "true") {
  const payload = readFileSync(source);
  if (!payload.equals(readFileSync(target))) {
    const pending = target + "." + process.pid + ".tmp";
    try {
      copyFileSync(source, pending);
      renameSync(pending, target);
    } catch (error) {
      console.error("Could not update TwicePal.exe. Exit the portable app and rebuild.");
      throw error;
    } finally {
      rmSync(pending, { force: true });
    }
  }
}
