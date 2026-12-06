import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const authSource = await readFile(new URL("../src/lib/auth.js", import.meta.url), "utf8");

test("successful sign-in records the latest login without changing registration", async () => {
  const user = { id: "user-1", createdAt: null, lastLoginAt: null };
  let now = "2026-12-06T12:00:00.000Z";
  const context = createContext({
    process: { env: {} },
    Date: class extends Date {
      constructor() { super(now); }
    },
  });
  const mock = (name, value) => new SyntheticModule([name], function () {
    this.setExport(name, value);
  }, { context });
  const auth = new SourceTextModule(authSource, { context });
  const dependencies = {
    "@next-auth/prisma-adapter": mock("PrismaAdapter", () => ({})),
    "next-auth/providers/google": mock("default", () => ({})),
    "@/lib/server/billing-tiers": mock("normalizeCreditTierId", (tier) => tier),
    "./prisma": mock("prisma", { user: {
      updateMany: async ({ where, data }) => {
        assert.equal(where.id, user.id);
        assert.deepEqual(Object.keys(data), ["lastLoginAt"]);
        assert.equal(where.OR[0].lastLoginAt, null);
        assert.equal(where.OR[1].lastLoginAt.lt, data.lastLoginAt);
        if (user.lastLoginAt === null || user.lastLoginAt < where.OR[1].lastLoginAt.lt) {
          user.lastLoginAt = data.lastLoginAt;
        }
      },
    } }),
  };
  await auth.link((specifier) => dependencies[specifier]);
  await auth.evaluate();

  const { events } = auth.namespace.authOptions;
  await events.signIn({ user });
  assert.equal(user.lastLoginAt.toISOString(), now);

  now = "2026-12-07T12:00:00.000Z";
  await events.signIn({ user });
  assert.equal(user.lastLoginAt.toISOString(), now);

  now = "2026-12-06T13:00:00.000Z";
  await events.signIn({ user });
  assert.equal(user.lastLoginAt.toISOString(), "2026-12-07T12:00:00.000Z");
  assert.equal(user.createdAt, null);
});
