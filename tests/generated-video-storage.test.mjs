import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const storageSource = await readFile(new URL("../src/lib/storage/index.js", import.meta.url), "utf8");
const workflowSource = await readFile(new URL("../src/workflows/persist-generated-video.js", import.meta.url), "utf8");

async function setup() {
  const creations = new Map();
  const uploads = [];
  const downloads = [];
  const blobHost = "https://blob.example.com";
  const context = createContext({
    URL,
    fetch: async (url) => {
      downloads.push(url.href);
      return {
        url: url.href,
        ok: true,
        status: 200,
        body: "video body",
        headers: new Headers({ "Content-Type": "video/mp4" }),
      };
    },
  });
  const mock = (exports) => new SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context });
  const storage = new SourceTextModule(storageSource, { context });
  const workflow = new SourceTextModule(workflowSource, { context });
  const dependencies = {
    "@/lib/storage": storage,
    "./vercel-blob": mock({ vercelBlobStorage: {
      upload: async (options) => {
        uploads.push(options);
        return { url: `${blobHost}/${options.pathname}` };
      },
    } }),
    crypto: mock({ randomUUID: () => "unused" }),
    workflow: mock({ FatalError: Error, RetryableError: Error }),
    "@/lib/prisma": mock({ prisma: { creation: {
      findUnique: async ({ where, select }) => {
        const creation = creations.get(where.id);
        return Object.fromEntries(Object.keys(select).map((key) => [key, creation[key]]));
      },
      updateMany: async ({ where, data }) => {
        const creation = creations.get(where.id);
        if (creation?.status !== where.status) return { count: 0 };
        Object.assign(creation, data);
        return { count: 1 };
      },
    } } }),
  };
  await workflow.link((specifier) => dependencies[specifier]);
  await workflow.evaluate();
  return { persist: workflow.namespace.persistGeneratedVideoWorkflow, creations, uploads, downloads, blobHost };
}

test("new videos have unique filenames grouped by owner and stable paths on retry", async () => {
  const { persist, creations, uploads, blobHost } = await setup();
  const pairs = [["user-a", "creation-1"], ["user-a", "creation-2"], ["user-b", "creation-3"], ["user-a", "creation-1"]];
  const sourceUrl = "https://video.example.com/result.mp4";
  for (const [userId, id] of pairs) {
    creations.set(id, { id, userId, status: "completed", videoUrl: sourceUrl, savedUrl: null });
    const result = await persist(id);
    const expectedUrl = `${blobHost}/generations/${userId}/${id}.mp4`;
    assert.equal(result.videoUrl, expectedUrl);
    assert.equal(creations.get(id).savedUrl, expectedUrl);
    assert.equal(creations.get(id).videoUrl, expectedUrl);
  }
  assert.deepEqual(uploads.map(({ pathname }) => pathname), [
    "generations/user-a/creation-1.mp4",
    "generations/user-a/creation-2.mp4",
    "generations/user-b/creation-3.mp4",
    "generations/user-a/creation-1.mp4",
  ]);
  assert.ok(uploads.every((upload) => upload.addRandomSuffix === false && upload.allowOverwrite === true));
});

test("already-persisted videos keep their original URLs and are not copied", async () => {
  const { persist, creations, uploads, downloads, blobHost } = await setup();
  const videoUrl = `${blobHost}/generations/old-creation/result.mp4`;
  creations.set("old-creation", { id: "old-creation", userId: "user-a", status: "completed", videoUrl, savedUrl: videoUrl });
  const result = await persist("old-creation");
  assert.equal(result.reused, true);
  assert.equal(result.videoUrl, videoUrl);
  assert.equal(creations.get("old-creation").savedUrl, videoUrl);
  assert.equal(uploads.length, 0);
  assert.equal(downloads.length, 0);
});
