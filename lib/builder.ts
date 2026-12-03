import type { Part, SharedPart } from "@/lib/api";
import type { BuilderBuild, BuildSlots, MeResult, SavedBuildDetail } from "@/lib/me-api";
import type { Pending } from "@/lib/pending";
import { isSlotKey, SLOTS } from "@/lib/slots";
import type { BuildState, SlotKey } from "@/lib/types";

/** The builder's logic, kept out of React: what the URL asks for, what a load puts in the slots, how a save goes. */

export const DEFAULT_BUILD_NAME = "Naya build";
export const BUILD_NAME_LIMIT = 40;

export const EMPTY_BUILD: BuildState = {
  cpu: null, gpu: null, ram: null, motherboard: null,
  psu: null, case: null, ssd: null, cooling: null,
};

/* ---- URL ---- */

export type BuildSource =
  | { mode: "new" }
  /** id is null when ?edit= isn't a build id. */
  | { mode: "edit"; id: number | null }
  | { mode: "share"; code: string }
  | { mode: "resume" };

/**
 * One source per URL; `edit` wins over `share` wins over `resume`. `key`
 * identifies it: the builder remounts when it changes, so an in-app
 * navigation never carries one build's parts (or id) into another.
 */
export function parseBuildParams(params: { get(name: string): string | null }): {
  source: BuildSource;
  key: string;
  slot: SlotKey | null;
} {
  const rawSlot = params.get("slot");
  const slot = isSlotKey(rawSlot) ? rawSlot : null;
  const edit = params.get("edit");
  if (edit !== null) {
    const id = /^[1-9]\d{0,14}$/.test(edit) ? Number(edit) : null;
    return { source: { mode: "edit", id }, key: `edit:${id}`, slot };
  }
  const code = params.get("share");
  if (code) return { source: { mode: "share", code }, key: `share:${code}`, slot: null };
  if (params.get("resume") === "1") return { source: { mode: "resume" }, key: "resume", slot: null };
  return { source: { mode: "new" }, key: "new", slot };
}

/* ---- parts ---- */

/** Parts loaded from a build carry is_active; freshly picked ones are in stock by definition. */
export function isOutOfStock(part: Part & { is_active?: boolean }): boolean {
  return part.is_active === false || part.price_pkr == null;
}

export function partCount(build: BuildState): number {
  return SLOTS.filter((s) => build[s]).length;
}

export function toSlots(build: BuildState): BuildSlots {
  const out: BuildSlots = {};
  for (const slot of SLOTS) {
    const entry = build[slot];
    if (entry) out[slot] = { id: entry.part.id, qty: entry.qty };
  }
  return out;
}

/** A share link as a build: what's out of stock is left out and named. */
export function fromShared(data: Partial<Record<SlotKey, SharedPart>>): { build: BuildState; dropped: string[] } {
  const build = { ...EMPTY_BUILD };
  const dropped: string[] = [];
  for (const slot of SLOTS) {
    const shared = data[slot];
    if (!shared) continue;
    if (isOutOfStock(shared)) dropped.push(shared.name);
    else build[slot] = { part: shared, qty: shared.qty ?? 1 };
  }
  return { build, dropped };
}

/** The visitor's own build: out-of-stock parts stay in their slots. */
export function fromBuilderBuild(data: BuilderBuild): BuildState {
  const build = { ...EMPTY_BUILD };
  for (const slot of SLOTS) {
    const entry = data.slots[slot];
    if (entry) build[slot] = { part: entry.part, qty: entry.qty };
  }
  return build;
}

type PendingBuild = Extract<Pending, { kind: "build" }>;

/**
 * An unsaved build carried over sign-in. Parts the site no longer has in
 * stock are left out of a new build, and kept (flagged) when it edits a saved
 * one: dropping them there would delete them from that build on save.
 */
export function fromPending(
  pending: PendingBuild,
  parts: (Part & { is_active?: boolean })[],
): { build: BuildState; missing: string[] } {
  const byId = new Map(parts.map((p) => [p.id, p]));
  const build = { ...EMPTY_BUILD };
  const missing: string[] = [];
  for (const slot of SLOTS) {
    const want = pending.slots[slot];
    if (!want) continue;
    const part = byId.get(want.id);
    if (!part) missing.push(`${slotNoun(slot)} (no longer listed)`);
    else if (isOutOfStock(part) && pending.buildId === null) missing.push(part.name);
    else build[slot] = { part, qty: want.qty };
  }
  return { build, missing };
}

function slotNoun(slot: SlotKey): string {
  return ({ motherboard: "Motherboard", case: "Case", ssd: "Storage", cooling: "Cooling" } as Partial<Record<SlotKey, string>>)[slot]
    ?? slot.toUpperCase();
}

/* ---- saving ---- */

/** Blank keeps the saved build's name, or names a new one. */
export function buildNameToSave(typed: string, savedName: string | null): string {
  return typed.replace(/\s+/g, " ").trim() || savedName || DEFAULT_BUILD_NAME;
}

export interface SaveRequest {
  buildId: number | null;
  name: string;
  slots: BuildSlots;
}

export type SaveOutcome =
  /** `replaced`: the build being edited was gone, so this is a new entry instead. */
  | { kind: "created"; id: number; replaced: boolean }
  | { kind: "updated"; id: number }
  | { kind: "signed-out" }
  | { kind: "error"; message: string };

export interface SaveApi {
  createBuild(name: string, slots: BuildSlots): Promise<MeResult<SavedBuildDetail>>;
  updateBuild(id: number, name: string, slots: BuildSlots): Promise<MeResult<SavedBuildDetail>>;
}

export const SAVE_RETRY = "Couldn't save. Retry";

function saveError(status: number): string {
  if (status === 409) return "You already have 50 saved builds. Delete one first.";
  if (status === 400) return "One of these parts is gone from the site. Swap it and save again.";
  if (status === 422) return "That name can't be used. Try another.";
  return SAVE_RETRY;
}

export async function saveBuild(req: SaveRequest, api: SaveApi): Promise<SaveOutcome> {
  let replaced = false;
  if (req.buildId !== null) {
    const res = await api.updateBuild(req.buildId, req.name, req.slots);
    if (res.ok) return { kind: "updated", id: res.data.id };
    if (res.status === 401) return { kind: "signed-out" };
    if (res.status !== 404) return { kind: "error", message: saveError(res.status) };
    replaced = true;
  }
  const res = await api.createBuild(req.name, req.slots);
  if (res.ok) return { kind: "created", id: res.data.id, replaced };
  if (res.status === 401) return { kind: "signed-out" };
  return { kind: "error", message: saveError(res.status) };
}
