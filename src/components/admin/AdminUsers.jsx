"use client";

import { useEffect, useState } from "react";
import { MAX_USER_CREDITS } from "@/lib/user-credits";

const inputClass = "rounded-md border border-glass-border bg-white/[0.055] px-3 py-2 text-sm text-foreground outline-none focus:border-primary-500";
const balanceFormat = new Intl.NumberFormat("en-US");
const timestampFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function UserTimestamp({ value }) {
  return (
    <td className="whitespace-nowrap px-5 py-4 text-xs text-muted">
      {value ? <time dateTime={value}>{timestampFormat.format(new Date(value))}</time> : "Not recorded"}
    </td>
  );
}

function UserRow({ user, hidden }) {
  const [credits, setCredits] = useState(user.credits);
  const [draft, setDraft] = useState(String(user.credits));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const newCredits = draft === "" ? NaN : Number(draft);
  const canSave = Number.isInteger(newCredits) && newCredits >= 0 &&
    newCredits <= MAX_USER_CREDITS && newCredits !== credits;

  async function saveCredits(event) {
    event.preventDefault();
    if (saving || !canSave) return;

    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id, credits: newCredits, expectedCredits: credits }),
      });
      const data = await response.json();
      if (response.ok || response.status === 409) {
        setCredits(data.credits);
        setDraft(String(data.credits));
      }
      if (!response.ok) throw new Error(data.error || "Unable to update credits.");
      setMessage({ type: "success", text: "Balance updated." });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr hidden={hidden}>
      <td className="px-5 py-4">
        <p className="text-sm font-bold text-foreground">{user.name || user.email || "Unnamed user"}</p>
        <p className="mt-1 text-xs text-muted">{user.email || user.id}</p>
      </td>
      <UserTimestamp value={user.createdAt} />
      <UserTimestamp value={user.lastLoginAt} />
      <td className="px-5 py-4 text-right text-sm font-semibold tabular-nums text-foreground">
        {balanceFormat.format(credits)}
      </td>
      <td className="px-5 py-4">
        <form onSubmit={saveCredits} className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            max={MAX_USER_CREDITS}
            step="1"
            required
            aria-label={`New balance for ${user.email || user.id}`}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setMessage(null);
            }}
            disabled={saving}
            className={`${inputClass} w-32 tabular-nums disabled:opacity-50`}
          />
          <button
            type="submit"
            disabled={saving || !canSave}
            className="rounded-md bg-primary-500 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </form>
        {message && (
          <p role={message.type === "error" ? "alert" : "status"} className={`mt-2 text-xs ${message.type === "error" ? "text-red-400" : "text-emerald-400"}`}>
            {message.text}
          </p>
        )}
      </td>
    </tr>
  );
}

export function AdminUsers() {
  const [result, setResult] = useState(null);
  const [query, setQuery] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      try {
        const response = await fetch("/api/admin/users", { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load users.");
        if (!controller.signal.aborted) setResult({ users: data.users });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ error: error.message });
      }
    }

    loadUsers();
    return () => controller.abort();
  }, [loadAttempt]);

  const search = query.trim().toLowerCase();
  const visibleIds = new Set(result?.users?.filter((user) =>
    [user.name, user.email, user.id].some((value) => value?.toLowerCase().includes(search)),
  ).map((user) => user.id));

  return (
    <section className="overflow-hidden rounded-xl border border-glass-border bg-glass-bg shadow-xl shadow-black/10">
      <header className="flex flex-col gap-3 border-b border-glass-border p-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-black text-foreground">Users</h2>
          <p className="mt-1 text-xs text-muted">View registration and login times in UTC, or set a new credit balance.</p>
          {result?.users && <p className="mt-2 text-xs text-muted">{visibleIds.size} of {result.users.length} users</p>}
        </div>
        <input
          type="search"
          aria-label="Search users"
          placeholder="Search by name, email, or ID"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={`${inputClass} sm:w-64`}
        />
      </header>

      {!result && <p role="status" className="p-5 text-sm text-muted">Loading users…</p>}
      {result?.error && (
        <div className="flex items-center gap-3 p-5 text-sm">
          <p role="alert" className="text-red-400">{result.error}</p>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setLoadAttempt((attempt) => attempt + 1);
            }}
            className="font-semibold text-primary-500 hover:underline"
          >
            Retry
          </button>
        </div>
      )}
      {result?.users && visibleIds.size === 0 && (
        <p className="p-5 text-sm text-muted">{search ? "No users match your search." : "No users found."}</p>
      )}
      {result?.users?.length > 0 && (
        <div hidden={visibleIds.size === 0} className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-white/[0.035] text-[10px] uppercase tracking-wider text-muted">
              <tr>
                <th scope="col" className="px-5 py-3">User</th>
                <th scope="col" className="px-5 py-3">Registered</th>
                <th scope="col" className="px-5 py-3">Last login</th>
                <th scope="col" className="px-5 py-3 text-right">Current credits</th>
                <th scope="col" className="w-72 px-5 py-3">New balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-glass-border">
              {result.users.map((user) => (
                <UserRow key={user.id} user={user} hidden={!visibleIds.has(user.id)} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
