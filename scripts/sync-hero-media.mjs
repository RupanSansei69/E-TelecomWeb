import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { HERO_MEDIA } from "../src/lib/hero-media.mjs";

const directory = new URL("../public/videos/", import.meta.url);
await mkdir(directory, { recursive: true });
const valid = (bytes, asset) =>
  bytes.length === asset.bytes &&
  createHash("sha256").update(bytes).digest("hex") === asset.sha256;

async function ensureMedia(asset) {
  const dest = new URL(asset.filename, directory);
  const temp = new URL(asset.filename + ".download", directory);
  try {
    try {
      if (valid(await readFile(dest), asset)) {
        console.log("[Hero V2] Local:", asset.filename);
        return;
      }
      await rm(dest, { force: true });
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    const response = await fetch(asset.url, { signal: AbortSignal.timeout(45000) });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!valid(bytes, asset)) throw new Error("Integridad del archivo no válida");
    await writeFile(temp, bytes);
    await rename(temp, dest);
    console.log("[Hero V2] Descargado y verificado:", asset.filename, bytes.length, "bytes");
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {});
    console.warn("[Hero V2] Sin copia local de " + asset.filename + ". Se utilizará el respaldo remoto o el póster.", error?.message ?? error);
  }
}
await Promise.all(HERO_MEDIA.map(ensureMedia));
