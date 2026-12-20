import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import AdmZip from "adm-zip";
import { ZipArchive } from "archiver";
import * as cheerio from "cheerio";
import { minimatch } from "minimatch";
import MarkdownIt from "markdown-it";

test("patched selector parser preserves Cheerio CSS and jQuery positional selectors", () => {
  const $ = cheerio.load("<ul><li>Alpha</li><li>Beta</li><li>Gamma</li></ul>");
  assert.equal($("li:nth-child(2)").text(), "Beta");
  assert.equal($("li:first").text(), "Alpha");
  assert.equal($("li:eq(1)").text(), "Beta");
});

test("patched minimatch, markdown-it, and downloader dependency graph load", async () => {
  assert.equal(minimatch("plugins/convert/a.js", "plugins/**/*.js"), true);
  assert.match(new MarkdownIt().render("# CUYARA").trim(), /^<h1>CUYARA<\/h1>$/);
  const downloader = await import("btch-downloader");
  assert.equal(typeof downloader.youtube, "function");
});

test("Archiver 8 directory walk works with the patched readdir-glob dependency", async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-archive-"));
  try {
    fs.mkdirSync(path.join(tempDir, "nested"), { recursive: true });
    fs.writeFileSync(path.join(tempDir, "nested", "payload.txt"), "directory walk ok");
    const chunks = [];
    const archive = new ZipArchive({ zlib: { level: 1 } });
    const completed = new Promise((resolve, reject) => {
      archive.on("data", (chunk) => chunks.push(chunk));
      archive.on("end", resolve);
      archive.on("error", reject);
    });
    archive.directory(tempDir, false);
    await archive.finalize();
    await completed;
    const reopened = new AdmZip(Buffer.concat(chunks));
    assert.equal(reopened.readAsText("nested/payload.txt"), "directory walk ok");
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
