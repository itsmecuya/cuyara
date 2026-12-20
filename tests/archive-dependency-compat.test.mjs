import test from "node:test";
import assert from "node:assert/strict";
import AdmZip from "adm-zip";
import { ZipArchive } from "archiver";

test("patched adm-zip can create and read ZIP buffers", () => {
  const source = new AdmZip();
  source.addFile("safe.txt", Buffer.from("CUYARA archive smoke test"));
  const packed = source.toBuffer();
  const reopened = new AdmZip(packed);
  assert.equal(reopened.readAsText("safe.txt"), "CUYARA archive smoke test");
});

test("archiver 8 remains compatible with the backup archive stream API", async () => {
  const chunks = [];
  const archive = new ZipArchive({ zlib: { level: 1 } });
  const completed = new Promise((resolve, reject) => {
    archive.on("data", (chunk) => chunks.push(chunk));
    archive.on("end", resolve);
    archive.on("error", reject);
  });

  archive.append(Buffer.from("backup payload"), { name: "backup.txt" });
  await archive.finalize();
  await completed;

  const reopened = new AdmZip(Buffer.concat(chunks));
  assert.equal(reopened.readAsText("backup.txt"), "backup payload");
});
