import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const routeSource = await readFile(new URL("../src/app/api/admin/users/route.js", import.meta.url), "utf8");
const creditsSource = await readFile(new URL("../src/lib/user-credits.js", import.meta.url), "utf8");

async function setup({ authorized = true, credits = 42, createdAt = null, lastLoginAt = null } = {}) {
  const user = { id: "user-1", name: "Test User", email: "user@example.com", credits, createdAt, lastLoginAt };
  const context = createContext();
  const mock = (name, value) => new SyntheticModule([name], function () {
    this.setExport(name, value);
  }, { context });
  const route = new SourceTextModule(routeSource, { context });
  const dependencies = {
    "next/server": mock("NextResponse", Response),
    "@/lib/server/admin": mock("getAdminUser", async () => authorized ? { id: "admin" } : null),
    "@/lib/user-credits": new SourceTextModule(creditsSource, { context }),
    "@/lib/prisma": mock("prisma", { user: {
      findMany: async ({ select }) => {
        assert.ok(authorized);
        return [Object.fromEntries(Object.keys(select).map((key) => [key, user[key]]))];
      },
      updateMany: async ({ where, data }) => {
        assert.ok(authorized);
        if (where.id !== user.id || where.credits !== user.credits) return { count: 0 };
        user.credits = data.credits;
        return { count: 1 };
      },
      findUnique: async ({ where }) => where.id === user.id ? { credits: user.credits } : null,
    } }),
  };
  await route.link((specifier) => dependencies[specifier]);
  await route.evaluate();
  return { GET: route.namespace.GET, PATCH: route.namespace.PATCH, user };
}

function request(input) {
  return new Request("https://example.com/api/admin/users", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: "user-1", credits: 100, expectedCredits: 42, ...input }),
  });
}

test("only admins can list users or change their balances", async () => {
  const { GET, PATCH, user } = await setup({ authorized: false });
  assert.equal((await GET()).status, 403);
  assert.equal((await PATCH(request())).status, 403);
  assert.equal(user.credits, 42);
});

test("the admin list includes user identities and balances and is not cached", async () => {
  const { GET, user } = await setup();
  const response = await GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { users: [user] });
});

test("the admin list serializes recorded timestamps as UTC ISO strings", async () => {
  const createdAt = new Date("2026-12-06T12:30:00.000Z");
  const lastLoginAt = new Date("2026-12-07T16:15:00.000Z");
  const { GET } = await setup({ createdAt, lastLoginAt });
  const { users: [user] } = await (await GET()).json();
  assert.equal(user.createdAt, createdAt.toISOString());
  assert.equal(user.lastLoginAt, lastLoginAt.toISOString());
});

test("an admin can set a balance to zero or correct a negative balance", async () => {
  const { GET, PATCH, user } = await setup({ credits: -3 });
  const response = await PATCH(request({ credits: 0, expectedCredits: -3 }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { credits: 0 });
  assert.equal(user.credits, 0);
  assert.equal((await (await GET()).json()).users[0].credits, 0);
});

test("a stale edit returns the latest balance and does not overwrite it", async () => {
  const { PATCH, user } = await setup({ credits: 55 });
  const response = await PATCH(request());
  assert.equal(response.status, 409);
  assert.equal((await response.json()).credits, 55);
  assert.equal(user.credits, 55);
  assert.equal((await PATCH(request({ expectedCredits: 55 }))).status, 200);
  assert.equal(user.credits, 100);
});

test("an admin cannot save invalid balances or update a missing user", async () => {
  const { PATCH, user } = await setup();
  for (const credits of [null, "10", -1, 1.5, 2_147_483_648]) {
    assert.equal((await PATCH(request({ credits }))).status, 400);
  }
  assert.equal((await PATCH(request({ expectedCredits: undefined }))).status, 400);
  assert.equal((await PATCH(request({ id: "unknown" }))).status, 404);
  assert.equal(user.credits, 42);
});
