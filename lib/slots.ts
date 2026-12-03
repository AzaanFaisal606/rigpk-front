import type { SlotKey } from "@/lib/types";

/** Every builder slot, in display order. */
export const SLOTS: readonly SlotKey[] = [
  "cpu", "gpu", "ram", "motherboard",
  "psu", "case", "ssd", "cooling",
];

export const SLOT_LABELS: Record<SlotKey, string> = {
  cpu: "CPU", gpu: "GPU", ram: "RAM", motherboard: "Mobo",
  psu: "PSU", case: "Case", ssd: "Storage", cooling: "Cooling",
};

export const SLOT_SUB: Record<SlotKey, string> = {
  cpu: "Processor", gpu: "Graphics Card", ram: "Memory",
  motherboard: "Mainboard", ssd: "SSD / NVMe", psu: "Power Supply",
  case: "Chassis", cooling: "CPU Cooler",
};

/** The market category each slot picks from. */
export const SLOT_CATEGORY: Record<SlotKey, string> = {
  cpu: "cpu", gpu: "gpu", ram: "ram", motherboard: "motherboard",
  psu: "psu", case: "case", ssd: "ssd", cooling: "cooling",
};

export function isSlotKey(value: string | null | undefined): value is SlotKey {
  return !!value && (SLOTS as readonly string[]).includes(value);
}
