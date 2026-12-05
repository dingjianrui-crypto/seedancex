import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { SourceTextModule, SyntheticModule } from "node:vm";
import { approvedClips } from "../src/lib/showcase.js";
import { CREDIT_TIERS } from "../src/lib/billing-tiers.js";
import { publicMetadata, SITE_ORIGIN, workspaceRobots } from "../src/lib/seo.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
async function load(path, imports) {
  const sourceModule = new SourceTextModule(await read(path));
  await sourceModule.link((key) => {
    assert.ok(Object.hasOwn(imports, key), `Unexpected import ${key}`);
    const values = imports[key];
    return new SyntheticModule(Object.keys(values), function () {
      for (const [name, value] of Object.entries(values)) this.setExport(name, value);
    });
  });
  await sourceModule.evaluate();
  return sourceModule.namespace;
}

const publishedAt = "2026-06-01T01:00:00.000Z";
const entry = { creationId: "fixture-id", publishedAt, slug: "test-clip", title: "Test clip", description: "Approved caption", poster: "https://example.org/poster.png" };

test("watch data is tied to one publication and selects only persisted public media", async () => {
  let row = { id: entry.creationId, publishedAt: new Date(publishedAt), savedUrl: "https://example.org/video.mp4", prompt: "private" };
  const store = { async findMany({ where, select }) {
    assert.deepEqual(select, { id: true, savedUrl: true, publishedAt: true });
    assert.deepEqual(where, { OR: [{ id: entry.creationId, publishedAt: new Date(publishedAt) }], status: "completed", savedUrl: { not: null } });
    return row ? [row] : [];
  } };
  assert.deepEqual(await approvedClips([], null), []);
  const [clip] = await approvedClips([entry], store);
  assert.deepEqual(clip, { ...entry, contentUrl: row.savedUrl });
  row.publishedAt = new Date("2026-07-01T01:00:00.000Z");
  assert.deepEqual(await approvedClips([entry], store), []);
  row = null;
  assert.deepEqual(await approvedClips([entry], store), []);
});

test("review registry has unique descriptive slugs, dates, captions and durable HTTPS posters", async () => {
  const entries = JSON.parse(await read("../src/lib/server/showcase-pilot.json"));
  for (const key of ["slug", "creationId"]) assert.equal(new Set(entries.map((e) => e[key])).size, entries.length);
  for (const e of entries) {
    assert.match(e.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(e.title.trim() && e.description.trim() && e.creationId.trim());
    assert.equal(new Date(e.publishedAt).toISOString(), e.publishedAt);
    assert.equal(new URL(e.poster).protocol, "https:");
    assert.equal(new URL(e.poster).search, "");
  }
});

test("discovery endpoints agree on canonical URLs and remove withdrawn clips", async () => {
  let clips = [entry];
  const { default: sitemap } = await load("../src/app/sitemap.js", { "@/lib/seo": { SITE_ORIGIN }, "@/lib/server/showcase": { listPublicClips: () => clips } });
  const { default: robots } = await load("../src/app/robots.js", { "@/lib/seo": { SITE_ORIGIN } });
  const core = ["/", "/pricing", "/compare-models"].map((path) => ({ url: publicMetadata(path, "Title", "Description").alternates.canonical }));
  assert.deepEqual(await sitemap(), [...core, { url: `${SITE_ORIGIN}/showcase/test-clip` }]);
  clips = [];
  assert.deepEqual(await sitemap(), core);
  assert.equal(robots().sitemap, `${SITE_ORIGIN}/sitemap.xml`);
  assert.equal(workspaceRobots.index, false);
});

test("displayed credit packs match the amounts Stripe checkout uses", async () => {
  const { getPurchasableCreditTier } = await load("../src/lib/server/billing-tiers.js", { "server-only": {} });
  for (const tier of CREDIT_TIERS) {
    const billed = getPurchasableCreditTier(tier.id);
    for (const key of ["amount", "currency", "credits"]) assert.equal(tier[key], billed[key], `${tier.id}: ${key}`);
  }
});
