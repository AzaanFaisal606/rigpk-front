import type { Part } from "./api";
import { listJoin, monthYear, type Faq } from "./budgets";
import { indexTokens, searchTokens } from "./search-tokenize";
import { formatPkr, storeName } from "./seo";

export type ModelCategory = "gpu" | "cpu";
export type ModelBrand = "nvidia" | "amd" | "intel";

export interface ModelEntry {
  /** URL segment: /<category>/<slug> */
  slug: string;
  category: ModelCategory;
  brand: ModelBrand;
  /** Key into MODEL_SERIES. */
  series: string;
  /** "RTX 4060 Ti 16GB", "Core i5-14600K / KF" */
  label: string;
  /** Exact backend specs.model values this page collects (a K/KF pair shares one page). */
  models: string[];
  /** Set only on VRAM-variant pages; listings must carry exactly this VRAM. */
  vram?: string;
}

export interface ModelSeries {
  key: string;
  label: string;
  category: ModelCategory;
  brand: ModelBrand;
  /** CPU series only: the socket every model in it uses. */
  socket?: string;
}

export const BRAND_LABEL: Record<ModelBrand, string> = {
  nvidia: "NVIDIA",
  amd: "AMD",
  intel: "Intel",
};

export const CATEGORY_LABEL: Record<ModelCategory, string> = {
  gpu: "GPUs",
  cpu: "CPUs",
};

// Display order in the menu is the order here.
export const MODEL_SERIES: readonly ModelSeries[] = [
  { key: "rtx-50", label: "RTX 50 Series", category: "gpu", brand: "nvidia" },
  { key: "rtx-40", label: "RTX 40 Series", category: "gpu", brand: "nvidia" },
  { key: "rtx-30", label: "RTX 30 Series", category: "gpu", brand: "nvidia" },
  { key: "rtx-20", label: "RTX 20 Series", category: "gpu", brand: "nvidia" },
  { key: "gtx-16", label: "GTX 16 Series", category: "gpu", brand: "nvidia" },
  { key: "gtx-10", label: "GTX 10 Series", category: "gpu", brand: "nvidia" },
  { key: "rx-9000", label: "RX 9000 Series", category: "gpu", brand: "amd" },
  { key: "rx-7000", label: "RX 7000 Series", category: "gpu", brand: "amd" },
  { key: "rx-6000", label: "RX 6000 Series", category: "gpu", brand: "amd" },
  { key: "rx-5000", label: "RX 5000 Series", category: "gpu", brand: "amd" },
  { key: "rx-500", label: "RX 500 Series", category: "gpu", brand: "amd" },
  { key: "arc-b", label: "Arc B-Series", category: "gpu", brand: "intel" },
  { key: "ryzen-9000", label: "Ryzen 9000", category: "cpu", brand: "amd", socket: "AM5" },
  { key: "ryzen-8000", label: "Ryzen 8000", category: "cpu", brand: "amd", socket: "AM5" },
  { key: "ryzen-7000", label: "Ryzen 7000", category: "cpu", brand: "amd", socket: "AM5" },
  { key: "ryzen-5000", label: "Ryzen 5000", category: "cpu", brand: "amd", socket: "AM4" },
  { key: "ryzen-4000", label: "Ryzen 4000", category: "cpu", brand: "amd", socket: "AM4" },
  { key: "ryzen-3000", label: "Ryzen 3000", category: "cpu", brand: "amd", socket: "AM4" },
  { key: "ryzen-2000", label: "Ryzen 2000", category: "cpu", brand: "amd", socket: "AM4" },
  { key: "core-ultra", label: "Core Ultra 200S", category: "cpu", brand: "intel", socket: "LGA1851" },
  { key: "intel-14", label: "14th Gen", category: "cpu", brand: "intel", socket: "LGA1700" },
  { key: "intel-13", label: "13th Gen", category: "cpu", brand: "intel", socket: "LGA1700" },
  { key: "intel-12", label: "12th Gen", category: "cpu", brand: "intel", socket: "LGA1700" },
  { key: "intel-11", label: "11th Gen", category: "cpu", brand: "intel", socket: "LGA1200" },
  { key: "intel-10", label: "10th Gen", category: "cpu", brand: "intel", socket: "LGA1200" },
];

// [slug, label, models, vram?]
type Row = [string, string, string[], string?];
const G = (series: string, brand: ModelBrand, rows: Row[]): ModelEntry[] =>
  rows.map(([slug, label, models, vram]) => ({ slug, category: "gpu", brand, series, label, models, ...(vram && { vram }) }));
const C = (series: string, brand: ModelBrand, rows: Row[]): ModelEntry[] =>
  rows.map(([slug, label, models]) => ({ slug, category: "cpu", brand, series, label, models }));

/**
 * Every model page. A fixed list, so a URL never disappears when stock runs
 * out. `models` values must be on the backend allowlist
 * (scrapers/spec_extractor.py), or the page can never match anything.
 */
export const MODELS: readonly ModelEntry[] = [
  ...G("rtx-50", "nvidia", [
    ["rtx-5050", "RTX 5050", ["RTX 5050"]],
    ["rtx-5060", "RTX 5060", ["RTX 5060"]],
    ["rtx-5060-ti-8gb", "RTX 5060 Ti 8GB", ["RTX 5060 Ti"], "8GB"],
    ["rtx-5060-ti-16gb", "RTX 5060 Ti 16GB", ["RTX 5060 Ti"], "16GB"],
    ["rtx-5070", "RTX 5070", ["RTX 5070"]],
    ["rtx-5070-ti", "RTX 5070 Ti", ["RTX 5070 Ti"]],
    ["rtx-5080", "RTX 5080", ["RTX 5080"]],
    ["rtx-5090", "RTX 5090", ["RTX 5090"]],
  ]),
  ...G("rtx-40", "nvidia", [
    ["rtx-4060", "RTX 4060", ["RTX 4060"]],
    ["rtx-4060-ti-8gb", "RTX 4060 Ti 8GB", ["RTX 4060 Ti"], "8GB"],
    ["rtx-4060-ti-16gb", "RTX 4060 Ti 16GB", ["RTX 4060 Ti"], "16GB"],
    ["rtx-4070", "RTX 4070", ["RTX 4070"]],
    ["rtx-4070-super", "RTX 4070 Super", ["RTX 4070 Super"]],
    ["rtx-4070-ti", "RTX 4070 Ti", ["RTX 4070 Ti"]],
    ["rtx-4070-ti-super", "RTX 4070 Ti Super", ["RTX 4070 Ti Super"]],
    ["rtx-4080", "RTX 4080", ["RTX 4080"]],
    ["rtx-4080-super", "RTX 4080 Super", ["RTX 4080 Super"]],
    ["rtx-4090", "RTX 4090", ["RTX 4090"]],
  ]),
  ...G("rtx-30", "nvidia", [
    ["rtx-3050-6gb", "RTX 3050 6GB", ["RTX 3050"], "6GB"],
    ["rtx-3050-8gb", "RTX 3050 8GB", ["RTX 3050"], "8GB"],
    ["rtx-3060", "RTX 3060", ["RTX 3060"]],
    ["rtx-3060-ti", "RTX 3060 Ti", ["RTX 3060 Ti"]],
    ["rtx-3070", "RTX 3070", ["RTX 3070"]],
    ["rtx-3070-ti", "RTX 3070 Ti", ["RTX 3070 Ti"]],
    ["rtx-3080-10gb", "RTX 3080 10GB", ["RTX 3080"], "10GB"],
    ["rtx-3080-12gb", "RTX 3080 12GB", ["RTX 3080"], "12GB"],
    ["rtx-3080-ti", "RTX 3080 Ti", ["RTX 3080 Ti"]],
  ]),
  ...G("rtx-20", "nvidia", [
    ["rtx-2060", "RTX 2060", ["RTX 2060"]],
    ["rtx-2060-super", "RTX 2060 Super", ["RTX 2060 Super"]],
    ["rtx-2070", "RTX 2070", ["RTX 2070"]],
    ["rtx-2070-super", "RTX 2070 Super", ["RTX 2070 Super"]],
    ["rtx-2080-super", "RTX 2080 Super", ["RTX 2080 Super"]],
    ["rtx-2080-ti", "RTX 2080 Ti", ["RTX 2080 Ti"]],
  ]),
  ...G("gtx-16", "nvidia", [
    ["gtx-1630", "GTX 1630", ["GTX 1630"]],
    ["gtx-1650", "GTX 1650", ["GTX 1650"]],
    ["gtx-1650-super", "GTX 1650 Super", ["GTX 1650 Super"]],
    ["gtx-1660", "GTX 1660", ["GTX 1660"]],
    ["gtx-1660-super", "GTX 1660 Super", ["GTX 1660 Super"]],
    ["gtx-1660-ti", "GTX 1660 Ti", ["GTX 1660 Ti"]],
  ]),
  ...G("gtx-10", "nvidia", [
    ["gtx-1050-ti", "GTX 1050 Ti", ["GTX 1050 Ti"]],
    ["gtx-1060", "GTX 1060", ["GTX 1060"]],
  ]),
  ...G("rx-9000", "amd", [
    ["rx-9050", "RX 9050", ["RX 9050"]],
    ["rx-9060-xt-8gb", "RX 9060 XT 8GB", ["RX 9060 XT"], "8GB"],
    ["rx-9060-xt-16gb", "RX 9060 XT 16GB", ["RX 9060 XT"], "16GB"],
    ["rx-9070-gre", "RX 9070 GRE", ["RX 9070 GRE"]],
    ["rx-9070", "RX 9070", ["RX 9070"]],
    ["rx-9070-xt", "RX 9070 XT", ["RX 9070 XT"]],
  ]),
  ...G("rx-7000", "amd", [
    ["rx-7600", "RX 7600", ["RX 7600"]],
    ["rx-7600-xt", "RX 7600 XT", ["RX 7600 XT"]],
    ["rx-7650-gre", "RX 7650 GRE", ["RX 7650 GRE"]],
    ["rx-7700-xt", "RX 7700 XT", ["RX 7700 XT"]],
    ["rx-7800-xt", "RX 7800 XT", ["RX 7800 XT"]],
    ["rx-7900-gre", "RX 7900 GRE", ["RX 7900 GRE"]],
    ["rx-7900-xt", "RX 7900 XT", ["RX 7900 XT"]],
    ["rx-7900-xtx", "RX 7900 XTX", ["RX 7900 XTX"]],
  ]),
  ...G("rx-6000", "amd", [
    ["rx-6400", "RX 6400", ["RX 6400"]],
    ["rx-6500-xt", "RX 6500 XT", ["RX 6500 XT"]],
    ["rx-6600", "RX 6600", ["RX 6600"]],
    ["rx-6600-xt", "RX 6600 XT", ["RX 6600 XT"]],
    ["rx-6650-xt", "RX 6650 XT", ["RX 6650 XT"]],
    ["rx-6700-xt", "RX 6700 XT", ["RX 6700 XT"]],
    ["rx-6750-xt", "RX 6750 XT", ["RX 6750 XT"]],
    ["rx-6800", "RX 6800", ["RX 6800"]],
    ["rx-6800-xt", "RX 6800 XT", ["RX 6800 XT"]],
    ["rx-6900-xt", "RX 6900 XT", ["RX 6900 XT"]],
  ]),
  ...G("rx-5000", "amd", [
    ["rx-5500-xt", "RX 5500 XT", ["RX 5500 XT"]],
    ["rx-5600-xt", "RX 5600 XT", ["RX 5600 XT"]],
    ["rx-5700-xt", "RX 5700 XT", ["RX 5700 XT"]],
  ]),
  ...G("rx-500", "amd", [
    ["rx-570", "RX 570", ["RX 570"]],
    ["rx-580", "RX 580", ["RX 580"]],
    ["rx-590", "RX 590", ["RX 590"]],
  ]),
  ...G("arc-b", "intel", [
    ["arc-b580", "Arc B580", ["Arc B580"]],
  ]),
  ...C("ryzen-9000", "amd", [
    ["ryzen-5-9500f", "Ryzen 5 9500F", ["Ryzen 5 9500F"]],
    ["ryzen-5-9600", "Ryzen 5 9600", ["Ryzen 5 9600"]],
    ["ryzen-5-9600x", "Ryzen 5 9600X", ["Ryzen 5 9600X"]],
    ["ryzen-7-9700x", "Ryzen 7 9700X", ["Ryzen 7 9700X"]],
    ["ryzen-7-9800x3d", "Ryzen 7 9800X3D", ["Ryzen 7 9800X3D"]],
    ["ryzen-7-9850x3d", "Ryzen 7 9850X3D", ["Ryzen 7 9850X3D"]],
    ["ryzen-9-9900x", "Ryzen 9 9900X", ["Ryzen 9 9900X"]],
    ["ryzen-9-9900x3d", "Ryzen 9 9900X3D", ["Ryzen 9 9900X3D"]],
    ["ryzen-9-9950x", "Ryzen 9 9950X", ["Ryzen 9 9950X"]],
    ["ryzen-9-9950x3d", "Ryzen 9 9950X3D", ["Ryzen 9 9950X3D"]],
  ]),
  ...C("ryzen-8000", "amd", [
    ["ryzen-5-8400f", "Ryzen 5 8400F", ["Ryzen 5 8400F"]],
    ["ryzen-5-8500g", "Ryzen 5 8500G", ["Ryzen 5 8500G"]],
    ["ryzen-5-8600g", "Ryzen 5 8600G", ["Ryzen 5 8600G"]],
    ["ryzen-7-8700f", "Ryzen 7 8700F", ["Ryzen 7 8700F"]],
    ["ryzen-7-8700g", "Ryzen 7 8700G", ["Ryzen 7 8700G"]],
  ]),
  ...C("ryzen-7000", "amd", [
    ["ryzen-5-7500f", "Ryzen 5 7500F", ["Ryzen 5 7500F"]],
    ["ryzen-5-7600", "Ryzen 5 7600", ["Ryzen 5 7600"]],
    ["ryzen-5-7600x", "Ryzen 5 7600X", ["Ryzen 5 7600X"]],
    ["ryzen-5-7600x3d", "Ryzen 5 7600X3D", ["Ryzen 5 7600X3D"]],
    ["ryzen-7-7700", "Ryzen 7 7700", ["Ryzen 7 7700"]],
    ["ryzen-7-7700x", "Ryzen 7 7700X", ["Ryzen 7 7700X"]],
    ["ryzen-7-7800x3d", "Ryzen 7 7800X3D", ["Ryzen 7 7800X3D"]],
    ["ryzen-9-7900", "Ryzen 9 7900", ["Ryzen 9 7900"]],
    ["ryzen-9-7900x", "Ryzen 9 7900X", ["Ryzen 9 7900X"]],
    ["ryzen-9-7900x3d", "Ryzen 9 7900X3D", ["Ryzen 9 7900X3D"]],
    ["ryzen-9-7950x", "Ryzen 9 7950X", ["Ryzen 9 7950X"]],
    ["ryzen-9-7950x3d", "Ryzen 9 7950X3D", ["Ryzen 9 7950X3D"]],
  ]),
  ...C("ryzen-5000", "amd", [
    ["ryzen-5-5500", "Ryzen 5 5500", ["Ryzen 5 5500"]],
    ["ryzen-5-5500x3d", "Ryzen 5 5500X3D", ["Ryzen 5 5500X3D"]],
    ["ryzen-5-5600", "Ryzen 5 5600", ["Ryzen 5 5600"]],
    ["ryzen-5-5600g", "Ryzen 5 5600G", ["Ryzen 5 5600G"]],
    ["ryzen-5-5600x", "Ryzen 5 5600X", ["Ryzen 5 5600X"]],
    ["ryzen-5-5600xt", "Ryzen 5 5600XT", ["Ryzen 5 5600XT"]],
    ["ryzen-7-5700g", "Ryzen 7 5700G", ["Ryzen 7 5700G"]],
    ["ryzen-7-5700x", "Ryzen 7 5700X", ["Ryzen 7 5700X"]],
    ["ryzen-7-5700x3d", "Ryzen 7 5700X3D", ["Ryzen 7 5700X3D"]],
    ["ryzen-7-5800x", "Ryzen 7 5800X", ["Ryzen 7 5800X"]],
    ["ryzen-9-5900x", "Ryzen 9 5900X", ["Ryzen 9 5900X"]],
    ["ryzen-9-5950x", "Ryzen 9 5950X", ["Ryzen 9 5950X"]],
  ]),
  ...C("ryzen-4000", "amd", [
    ["ryzen-3-4100", "Ryzen 3 4100", ["Ryzen 3 4100"]],
    ["ryzen-5-4500", "Ryzen 5 4500", ["Ryzen 5 4500"]],
    ["ryzen-5-4600g", "Ryzen 5 4600G", ["Ryzen 5 4600G"]],
  ]),
  ...C("ryzen-3000", "amd", [
    ["ryzen-5-3500x", "Ryzen 5 3500X", ["Ryzen 5 3500X"]],
    ["ryzen-5-3600", "Ryzen 5 3600", ["Ryzen 5 3600"]],
    ["ryzen-5-3600x", "Ryzen 5 3600X", ["Ryzen 5 3600X"]],
    ["ryzen-7-3700x", "Ryzen 7 3700X", ["Ryzen 7 3700X"]],
    ["ryzen-9-3900x", "Ryzen 9 3900X", ["Ryzen 9 3900X"]],
  ]),
  ...C("ryzen-2000", "amd", [
    ["ryzen-5-2600", "Ryzen 5 2600", ["Ryzen 5 2600"]],
    ["ryzen-5-2600x", "Ryzen 5 2600X", ["Ryzen 5 2600X"]],
  ]),
  ...C("core-ultra", "intel", [
    ["core-ultra-5-245k", "Core Ultra 5 245K / KF", ["Ultra 5 245K", "Ultra 5 245KF"]],
    ["core-ultra-5-250k-plus", "Core Ultra 5 250K Plus", ["Ultra 5 250K"]],
    ["core-ultra-7-265", "Core Ultra 7 265", ["Ultra 7 265"]],
    ["core-ultra-7-265k", "Core Ultra 7 265K / KF", ["Ultra 7 265K", "Ultra 7 265KF"]],
    ["core-ultra-7-270k-plus", "Core Ultra 7 270K Plus", ["Ultra 7 270K"]],
    ["core-ultra-9-285", "Core Ultra 9 285", ["Ultra 9 285"]],
    ["core-ultra-9-285k", "Core Ultra 9 285K", ["Ultra 9 285K"]],
  ]),
  ...C("intel-14", "intel", [
    ["core-i3-14100f", "Core i3-14100F", ["i3-14100F"]],
    ["core-i5-14400", "Core i5-14400", ["i5-14400"]],
    ["core-i5-14400f", "Core i5-14400F", ["i5-14400F"]],
    ["core-i5-14600k", "Core i5-14600K / KF", ["i5-14600K", "i5-14600KF"]],
    ["core-i7-14700", "Core i7-14700", ["i7-14700"]],
    ["core-i7-14700f", "Core i7-14700F", ["i7-14700F"]],
    ["core-i7-14700k", "Core i7-14700K / KF", ["i7-14700K", "i7-14700KF"]],
    ["core-i9-14900", "Core i9-14900", ["i9-14900"]],
    ["core-i9-14900f", "Core i9-14900F", ["i9-14900F"]],
    ["core-i9-14900k", "Core i9-14900K / KF", ["i9-14900K", "i9-14900KF"]],
  ]),
  ...C("intel-13", "intel", [
    ["core-i5-13400", "Core i5-13400", ["i5-13400"]],
    ["core-i5-13400f", "Core i5-13400F", ["i5-13400F"]],
    ["core-i5-13600k", "Core i5-13600K / KF", ["i5-13600K", "i5-13600KF"]],
    ["core-i7-13700", "Core i7-13700", ["i7-13700"]],
    ["core-i7-13700f", "Core i7-13700F", ["i7-13700F"]],
    ["core-i7-13700k", "Core i7-13700K / KF", ["i7-13700K", "i7-13700KF"]],
    ["core-i9-13900k", "Core i9-13900K / KF", ["i9-13900K", "i9-13900KF"]],
  ]),
  ...C("intel-12", "intel", [
    ["core-i3-12100", "Core i3-12100", ["i3-12100"]],
    ["core-i3-12100f", "Core i3-12100F", ["i3-12100F"]],
    ["core-i5-12400", "Core i5-12400", ["i5-12400"]],
    ["core-i5-12400f", "Core i5-12400F", ["i5-12400F"]],
    ["core-i5-12600k", "Core i5-12600K / KF", ["i5-12600K", "i5-12600KF"]],
    ["core-i7-12700", "Core i7-12700", ["i7-12700"]],
    ["core-i7-12700k", "Core i7-12700K / KF", ["i7-12700K", "i7-12700KF"]],
    ["core-i9-12900k", "Core i9-12900K / KF", ["i9-12900K", "i9-12900KF"]],
  ]),
  ...C("intel-11", "intel", [
    ["core-i5-11400f", "Core i5-11400F", ["i5-11400F"]],
    ["core-i9-11900k", "Core i9-11900K / KF", ["i9-11900K", "i9-11900KF"]],
  ]),
  ...C("intel-10", "intel", [
    ["core-i3-10100f", "Core i3-10100F", ["i3-10100F"]],
    ["core-i5-10400f", "Core i5-10400F", ["i5-10400F"]],
    ["core-i7-10700", "Core i7-10700", ["i7-10700"]],
  ]),
];

/**
 * The model list as dropdown options, grouped under a header per series
 * ("NVIDIA RTX 50 Series"). Option values are page slugs. With `socket`,
 * CPU series on another socket are left out.
 */
export function modelDropdownOptions(
  category: ModelCategory,
  socket?: string
): { value: string; label: string; separator?: boolean }[] {
  return MODEL_SERIES
    .filter(s => s.category === category && (!socket || !s.socket || s.socket === socket))
    .flatMap(s => [
      { value: `__sep__${s.key}`, label: `${BRAND_LABEL[s.brand]} ${s.label}`, separator: true },
      ...MODELS.filter(m => m.series === s.key).map(m => ({ value: m.slug, label: m.label })),
    ]);
}

export function modelBySlug(category: string, slug: string): ModelEntry | undefined {
  return MODELS.find(m => m.category === category && m.slug === slug);
}

export function modelPath(e: ModelEntry): string {
  return `/${e.category}/${e.slug}`;
}

export function seriesOf(e: ModelEntry): ModelSeries {
  return MODEL_SERIES.find(s => s.key === e.series)!;
}

/**
 * Priced listings of one model, cheapest first. Only variant pages look at
 * VRAM: some real cards carry a bogus VRAM read from their SKU ("-20G"), and
 * those still belong on their single-VRAM page.
 */
export function partsForModel(parts: Part[], e: ModelEntry): Part[] {
  return parts
    .filter(p =>
      p.price_pkr != null && p.price_pkr > 0 &&
      e.models.includes(p.specs?.model ?? "") &&
      (e.vram ? p.specs?.vram === e.vram : true)
    )
    .sort((a, b) => (a.price_pkr as number) - (b.price_pkr as number) || a.id - b.id);
}

/**
 * Thumbnail URLs for a model's box, most trustworthy first. Retailers now and
 * then reuse another card's photo, so images whose file name carries the
 * model's number ("4060", "14600") go ahead of the rest; otherwise listing
 * order (cheapest first) holds.
 */
export function thumbCandidates(parts: Part[], e: ModelEntry): string[] {
  const numbers = e.models.map(m => m.match(/\d{3,5}/)?.[0]).filter((n): n is string => !!n);
  const urls = [...new Set(parts.map(p => p.thumbnail_url).filter((u): u is string => !!u))];
  const named = (u: string) => {
    const file = u.split("?")[0].split("/").pop() ?? "";
    return numbers.some(n => file.includes(n));
  };
  return [...urls.filter(named), ...urls.filter(u => !named(u))];
}

/**
 * Local search on a model page: every word of the query starts a word of the
 * listing's name or store, as in the market search. An empty query keeps all.
 */
export function searchListings(parts: Part[], q: string): Part[] {
  const tokens = searchTokens(q);
  if (tokens.length === 0) return parts;
  return parts.filter(p => {
    const words = indexTokens(`${p.name} ${storeName(p.source)}`);
    return tokens.every(t => words.some(w => w.startsWith(t)));
  });
}

export interface ModelSummary {
  count: number;
  min: number | null;
  max: number | null;
  stores: string[];
}

/** Expects the output of partsForModel (priced). Stores in first-seen order. */
export function summarizeModel(parts: Part[]): ModelSummary {
  const prices = parts.map(p => p.price_pkr as number);
  return {
    count: parts.length,
    min: prices.length ? Math.min(...prices) : null,
    max: prices.length ? Math.max(...prices) : null,
    stores: [...new Set(parts.map(p => storeName(p.source)))],
  };
}

/** "A, B and C", or "A, B, C and 2 more stores" past three. */
export function storeList(stores: string[]): string {
  if (stores.length <= 3) return listJoin(stores);
  const more = stores.length - 3;
  return `${stores.slice(0, 3).join(", ")} and ${more} more store${more === 1 ? "" : "s"}`;
}

function listings(n: number): string {
  return `listing${n === 1 ? "" : "s"}`;
}

export function modelHeading(e: ModelEntry): string {
  return `${e.label} Price in Pakistan`;
}

export function modelTitle(e: ModelEntry, s: ModelSummary, date: Date): string {
  const title = `${modelHeading(e)} (${monthYear(date)})`;
  return s.min != null ? `${title} — from ${formatPkr(s.min)}` : title;
}

function priceRange(s: ModelSummary): string {
  const min = formatPkr(s.min as number);
  return s.min === s.max ? min : `${min} to ${formatPkr(s.max as number)}`;
}

export function modelDescription(e: ModelEntry, s: ModelSummary): string {
  if (s.count === 0 || s.min == null || s.max == null) {
    return `${e.label} prices from Pakistani PC stores, updated weekly.`;
  }
  return (
    `${s.count} ${e.label} ${listings(s.count)} from ${storeList(s.stores)}, ` +
    `priced ${priceRange(s)}. Compare prices, updated weekly.`
  );
}

/** FAQ entries answered from live data. Nothing listed means no FAQ. */
export function modelFaqs(e: ModelEntry, s: ModelSummary, date: Date): Faq[] {
  if (s.count === 0 || s.min == null || s.max == null) return [];
  return [
    {
      q: `What is the price of the ${e.label} in Pakistan?`,
      a:
        `As of ${monthYear(date)}, the ${e.label} starts at ${formatPkr(s.min)} in Pakistan, ` +
        `and listings go up to ${formatPkr(s.max)} across ${s.count} ${listings(s.count)}.`,
    },
    {
      q: `Where can I buy the ${e.label} in Pakistan?`,
      a: `It is listed at ${storeList(s.stores)}. Each listing links straight to the store's product page.`,
    },
  ];
}
