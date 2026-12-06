"use client";

import { useState } from "react";
import {
  FaCheck,
  FaCoins,
  FaSave,
  FaSlidersH,
  FaUndo,
  FaUsers,
} from "react-icons/fa";
import {
  SEEDANCE_MODEL_OPTIONS,
  getSeedanceModelCapabilities,
} from "@/lib/seedance-models";
import { SEEDANCE_PRICING_MODES } from "@/lib/seedance-pricing";
import { AdminUsers } from "./AdminUsers";

const ADMIN_TABS = [
  { id: "pricing", label: "Pricing", icon: FaCoins, enabled: true },
  { id: "users", label: "Users", icon: FaUsers, enabled: true },
  { id: "system", label: "System", icon: FaSlidersH, enabled: false },
];

function cloneConfig(config) {
  return JSON.parse(JSON.stringify(config));
}

function PriceInput({ value, onChange, currency }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
        {currency === "RMB" ? "¥" : "$"}
      </span>
      <input
        type="number"
        min="0.000001"
        max="1000000"
        step="0.000001"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-md border border-glass-border bg-white/[0.055] py-2 pl-7 pr-3 text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary-500"
      />
    </div>
  );
}

export function AdminPricingClient({ initialConfig, administrator }) {
  const [activeTab, setActiveTab] = useState("pricing");
  const [editingCurrency, setEditingCurrency] = useState(
    initialConfig.pricingMode,
  );
  const [savedConfig, setSavedConfig] = useState(() =>
    cloneConfig(initialConfig),
  );
  const [draft, setDraft] = useState(() => cloneConfig(initialConfig));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const updateAdjustment = (modelKey, field, value) => {
    setDraft((current) => ({
      ...current,
      models: {
        ...current.models,
        [modelKey]: {
          ...current.models[modelKey],
          [field]: value,
        },
      },
    }));
  };

  const updatePrice = (modelKey, inputType, resolution, value) => {
    setDraft((current) => {
      const model = current.models[modelKey];
      return {
        ...current,
        models: {
          ...current.models,
          [modelKey]: {
            ...model,
            prices: {
              ...model.prices,
              [editingCurrency]: {
                ...model.prices[editingCurrency],
                [inputType]: {
                  ...model.prices[editingCurrency][inputType],
                  [resolution]: value,
                },
              },
            },
          },
        },
      };
    });
  };

  const resetChanges = () => {
    setDraft(cloneConfig(savedConfig));
    setEditingCurrency(savedConfig.pricingMode);
    setMessage({ type: "info", text: "Unsaved changes were reset." });
  };

  const saveChanges = async () => {
    try {
      setSaving(true);
      setMessage(null);
      const response = await fetch("/api/admin/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to save pricing.");
      }

      const nextConfig = cloneConfig(data);
      setSavedConfig(nextConfig);
      setDraft(nextConfig);
      setMessage({ type: "success", text: "Pricing configuration saved." });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto bg-background px-4 py-8 custom-scrollbar md:px-8">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-primary-500">
              Administration
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground">
              Control Center
            </h1>
            <p className="mt-2 text-sm text-muted">
              Signed in as {administrator.email}
            </p>
          </div>
          {activeTab === "pricing" && draft.updatedAt && (
            <p className="text-xs text-muted">
              Last updated {new Date(draft.updatedAt).toLocaleString()}
              {draft.updatedByEmail ? ` by ${draft.updatedByEmail}` : ""}
            </p>
          )}
        </header>

        <div className="flex gap-2 overflow-x-auto rounded-xl border border-glass-border bg-glass-bg p-2">
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={!tab.enabled}
                onClick={() => tab.enabled && setActiveTab(tab.id)}
                className={`flex min-w-32 items-center justify-center gap-2 rounded-lg px-5 py-3 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? "bg-primary-500 text-white"
                    : "text-muted hover:bg-glass-hover"
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                <Icon />
                {tab.label}
                {!tab.enabled && <span className="text-[8px] uppercase">Soon</span>}
              </button>
            );
          })}
        </div>

        {activeTab === "users" && <AdminUsers />}

        {activeTab === "pricing" && (
          <section className="space-y-5">
            <div className="grid gap-4 rounded-xl border border-glass-border bg-glass-bg p-5 shadow-xl shadow-black/10 lg:grid-cols-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Active pricing mode
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {SEEDANCE_PRICING_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          pricingMode: mode,
                        }))
                      }
                      className={`rounded-lg border px-4 py-3 text-sm font-bold transition-colors ${
                        draft.pricingMode === mode
                          ? "border-primary-500 bg-primary-500 text-white"
                          : "border-glass-border bg-white/[0.04] text-muted hover:text-foreground"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-5 text-muted">
                  RMB prices use the exchange rate below. USD prices settle
                  directly in USD.
                </p>
                <label className="mt-4 block space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                    USD to RMB rate
                  </span>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
                      $1 = ¥
                    </span>
                    <input
                      type="number"
                      min="0.000001"
                      max="1000000"
                      step="0.000001"
                      value={draft.rmbPerUsd}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          rmbPerUsd: event.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-glass-border bg-white/[0.055] py-2 pl-14 pr-3 text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary-500"
                    />
                  </div>
                  <span className="block text-[11px] text-muted">
                    RMB prices are divided by this rate before credit
                    settlement.
                  </span>
                </label>

                <div className="mt-4 space-y-3 rounded-lg border border-glass-border bg-black/15 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Final-price calculation
                    </span>
                    <span className="rounded-full border border-primary-500/25 bg-primary-500/10 px-2.5 py-1 text-[9px] font-bold uppercase text-primary-500">
                      {draft.pricingMode} active
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase text-muted">
                      RMB mode
                    </p>
                    <code className="block whitespace-normal rounded-md bg-black/25 px-3 py-2 text-[11px] leading-5 text-foreground">
                      Final USD price = (RMB price ÷ {draft.rmbPerUsd || "USD-to-RMB rate"}) ×
                      (1 − discount% ÷ 100) × (1 + profit% ÷ 100)
                    </code>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase text-muted">
                      USD mode
                    </p>
                    <code className="block whitespace-normal rounded-md bg-black/25 px-3 py-2 text-[11px] leading-5 text-foreground">
                      Final USD price = USD price × (1 − discount% ÷ 100) ×
                      (1 + profit% ÷ 100)
                    </code>
                  </div>

                  <div className="border-t border-glass-border pt-3">
                    <p className="text-[10px] font-semibold uppercase text-muted">
                      Application credits
                    </p>
                    <code className="mt-1.5 block whitespace-normal rounded-md bg-black/25 px-3 py-2 text-[11px] leading-5 text-foreground">
                      Credits = ceil(token usage × final USD price × 2,000 ÷
                      1,000,000)
                    </code>
                    <p className="mt-2 text-[10px] leading-4 text-muted">
                      Prices are per million tokens. Discount is applied before
                      profit.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Price table being edited
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {SEEDANCE_PRICING_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setEditingCurrency(mode)}
                      className={`rounded-lg border px-4 py-3 text-sm font-bold transition-colors ${
                        editingCurrency === mode
                          ? "border-secondary-500 bg-secondary-500/15 text-secondary-500"
                          : "border-glass-border bg-white/[0.04] text-muted hover:text-foreground"
                      }`}
                    >
                      Edit {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {SEEDANCE_MODEL_OPTIONS.map((modelKey) => {
              const capabilities = getSeedanceModelCapabilities(modelKey);
              const model = draft.models[modelKey];

              return (
                <article
                  key={modelKey}
                  className="overflow-hidden rounded-xl border border-glass-border bg-glass-bg shadow-xl shadow-black/10"
                >
                  <div className="flex flex-col gap-4 border-b border-glass-border p-5 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <h2 className="text-lg font-black text-foreground">
                        {capabilities.label}
                      </h2>
                      <p className="mt-1 text-xs text-muted">{modelKey}</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:w-[420px]">
                      <label className="space-y-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                          Profit percentage
                        </span>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="1000"
                            step="0.01"
                            value={model.profitPercent}
                            onChange={(event) =>
                              updateAdjustment(
                                modelKey,
                                "profitPercent",
                                event.target.value,
                              )
                            }
                            className="w-full rounded-md border border-glass-border bg-white/[0.055] px-3 py-2 pr-8 text-sm font-semibold text-foreground outline-none focus:border-primary-500"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">
                            %
                          </span>
                        </div>
                      </label>
                      <label className="space-y-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                          Discount percentage
                        </span>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={model.discountPercent}
                            onChange={(event) =>
                              updateAdjustment(
                                modelKey,
                                "discountPercent",
                                event.target.value,
                              )
                            }
                            className="w-full rounded-md border border-glass-border bg-white/[0.055] px-3 py-2 pr-8 text-sm font-semibold text-foreground outline-none focus:border-primary-500"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">
                            %
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left">
                      <thead className="bg-white/[0.035] text-[10px] uppercase tracking-wider text-muted">
                        <tr>
                          <th className="px-5 py-3">Resolution</th>
                          <th className="px-5 py-3">Without input video</th>
                          <th className="px-5 py-3">With input video</th>
                          <th className="px-5 py-3">Currency</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-glass-border">
                        {capabilities.resolutions.map((resolution) => (
                          <tr key={resolution}>
                            <td className="px-5 py-4 text-sm font-bold text-foreground">
                              {resolution}
                            </td>
                            <td className="px-5 py-4">
                              <PriceInput
                                currency={editingCurrency}
                                value={
                                  model.prices[editingCurrency].default[
                                    resolution
                                  ]
                                }
                                onChange={(value) =>
                                  updatePrice(
                                    modelKey,
                                    "default",
                                    resolution,
                                    value,
                                  )
                                }
                              />
                            </td>
                            <td className="px-5 py-4">
                              <PriceInput
                                currency={editingCurrency}
                                value={
                                  model.prices[editingCurrency]
                                    .withVideoInput[resolution]
                                }
                                onChange={(value) =>
                                  updatePrice(
                                    modelKey,
                                    "withVideoInput",
                                    resolution,
                                    value,
                                  )
                                }
                              />
                            </td>
                            <td className="px-5 py-4 text-xs font-semibold text-muted">
                              {editingCurrency} / million tokens
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })}

            <div className="sticky bottom-4 flex flex-col gap-3 rounded-xl border border-glass-border bg-[rgba(7,12,9,0.92)] p-4 shadow-2xl backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between">
              <div className="min-h-5 text-xs font-semibold">
                {message?.type === "success" && (
                  <span className="flex items-center gap-2 text-emerald-400">
                    <FaCheck /> {message.text}
                  </span>
                )}
                {message?.type === "error" && (
                  <span className="text-red-400">{message.text}</span>
                )}
                {message?.type === "info" && (
                  <span className="text-muted">{message.text}</span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={resetChanges}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg border border-glass-border px-4 py-2.5 text-xs font-semibold text-muted transition-colors hover:bg-glass-hover hover:text-foreground disabled:opacity-50"
                >
                  <FaUndo /> Reset
                </button>
                <button
                  type="button"
                  onClick={saveChanges}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-primary-500 px-5 py-2.5 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
                >
                  <FaSave /> {saving ? "Saving…" : "Save pricing"}
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
