import fs from "fs";
import path from "path";

export function moveFile(from: string, to: string) {
  const targetDir = path.dirname(to);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  fs.renameSync(from, to);
}