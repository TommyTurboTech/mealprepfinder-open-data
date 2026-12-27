/**
 * MealPrepFinder Remote MCP Server — Cloudflare Pages Function (/mcp)
 *
 * Stateless Streamable HTTP JSON-RPC 2.0 server backed 100% by static CC BY 4.0
 * JSON snapshots generated from dataset/mealprep.db under /data/true-cost/*.json.
 * Zero external egress, zero secrets, zero KV/D1 required ($0/mo on Cloudflare Pages).
 */

export interface AssetsBinding {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface McpEnv {
  ASSETS?: AssetsBinding;
}

export interface PagesContext {
  request: Request;
  env: McpEnv;
  next: () => Promise<Response>;
}

interface JsonRpcRequest {
  jsonrpc?: unknown;
  id?: string | number | null;
  method?: unknown;
  params?: Record<string, unknown>;
}

interface TrueCostSegment {
  label: string;
  n: number;
  listed: number;
  coverage_pct: number;
  median_usd: number | null;
  median_published: boolean;
  min_n: number;
  legacy_from_price_median_usd: number | null;
  plan_sizes: { min: number | null; max: number | null; counts: Record<string, number> };
  pickup_d3: number;
  matched_n: number;
  change_pct: string | null;
  level: string | null;
}

interface TrueCostIndexData {
  name: string;
  license: string;
  attribution: string;
  edition: string;
  as_of: string;
  spec_version: string;
  unit: string;
  blended: boolean;
  last_checked: string;
  methodology_url: string;
  index_page_url: string;
  csv_url: string;
  json_url: string;
  api_urls: { index: string; services: string; apps: string };
  doi: string;
  kaggle_url: string;
  counts: Record<string, number>;
  segments: Record<string, TrueCostSegment>;
  legacy_from_price: Record<string, {
    n: number;
    median_usd: number;
    min_usd: number;
    max_usd: number;
    unit: string;
  } | null>;
}

interface ServiceRecord {
  slug: string;
  name: string;
  category: string;
  description: string;
  from_price: number | null;
  from_price_high: number | null;
  unit: string | null;
  headline: string;
  headline_per_meal: number | null;
  price_stale: boolean;
  true_cost_per_meal: number | null;
  true_cost_stale: boolean | null;
  true_cost_in_median: boolean;
  shipping_usd: number | null;
  fees_usd: number | null;
  membership_usd: number | null;
  weekly_box_total_usd: number | null;
  shipping_note: string | null;
  markup_pct: number | null;
  plan_size: string | null;
  person_meals: number | null;
  tier: string | null;
  disclosure_status: string;
  diets: string[];
  no_subscription: boolean;
  plan_terms: string | null;
  cancel_terms: string | null;
  senior_friendly: boolean;
  area_type: string;
  area_label: string;
  states: string[];
  regions: string[];
  cities: string[];
  checked_date: string | null;
  source_url: string | null;
  provider_url: string;
  page_url: string;
}

interface ServicesPayload {
  license: string;
  generated: string;
  last_checked: string;
  count: number;
  services: ServiceRecord[];
}

interface AppRecord {
  slug: string;
  name: string;
  is_own: boolean;
  description: string;
  platforms: string | null;
  headline: string;
  display_text: string | null;
  has_free_tier: boolean;
  price_low: number | null;
  price_high: number | null;
  unit: string | null;
  estimated_monthly_usd: number | null;
  stale: boolean;
  checked_date: string | null;
  source_url: string | null;
  provider_url: string;
  page_url: string;
}

interface AppsPayload {
  license: string;
  generated: string;
  last_checked: string;
  count: number;
  apps: AppRecord[];
}

const SUPPORTED_PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const DEFAULT_PROTOCOL = "2025-03-26";
const SERVER_INFO = {
  name: "mealprepfinder-true-cost",
  title: "MealPrepFinder True Cost MCP",
  version: "1.0.0",
  websiteUrl: "https://mealprepfinder.com/mcp/",
};

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const STATE_NAMES: Record<string, string> = {
  AL: "alabama", AK: "alaska", AZ: "arizona", AR: "arkansas", CA: "california",
  CO: "colorado", CT: "connecticut", DE: "delaware", DC: "district of columbia",
  FL: "florida", GA: "georgia", HI: "hawaii", ID: "idaho", IL: "illinois",
  IN: "indiana", IA: "iowa", KS: "kansas", KY: "kentucky", LA: "louisiana",
  ME: "maine", MD: "maryland", MA: "massachusetts", MI: "michigan", MN: "minnesota",
  MS: "mississippi", MO: "missouri", MT: "montana", NE: "nebraska", NV: "nevada",
  NH: "new hampshire", NJ: "new jersey", NM: "new mexico", NY: "new york",
  NC: "north carolina", ND: "north dakota", OH: "ohio", OK: "oklahoma",
  OR: "oregon", PA: "pennsylvania", RI: "rhode island", SC: "south carolina",
  SD: "south dakota", TN: "tennessee", TX: "texas", UT: "utah", VT: "vermont",
  VA: "virginia", WA: "washington", WV: "west virginia", WI: "wisconsin", WY: "wyoming",
};

const LOCATION_ALIASES: Record<string, string[]> = {
  nyc: ["new york city", "nyc", "ny"],
  "new york": ["new york city", "nyc", "ny"],
  la: ["los angeles", "los-angeles", "ca"],
  dfw: ["dallas-fort worth", "dallas", "fort worth", "tx"],
  dallas: ["dallas-fort worth", "tx"],
  sf: ["sf bay area", "san francisco", "san-francisco-bay-area", "ca"],
  "bay area": ["sf bay area", "san-francisco-bay-area", "ca"],
  dc: ["washington, d.c.", "washington dc", "washington-dc", "dc"],
  philly: ["philadelphia", "pa"],
  vegas: ["las vegas", "las-vegas", "nv"],
  slc: ["salt lake city", "salt-lake-city", "ut"],
  kc: ["kansas city", "kansas-city", "mo"],
  nola: ["new orleans", "new-orleans", "la"],
  rdu: ["raleigh-durham", "raleigh", "durham", "nc"],
  tampa: ["tampa bay", "tampa-bay", "fl"],
  li: ["long island", "long-island", "ny"],
  nj: ["new jersey", "north-jersey", "central-jersey", "south-jersey", "jersey-shore", "nj"],
};

export const TOOLS = [
  {
    name: "get_true_cost",
    title: "Get True Cost for a Meal Delivery Service",
    description:
      "Look up a US meal delivery service, meal kit, or local kitchen by slug or name. Returns verified all-in True Cost per meal (before tax and tip) when All-in public (D3), headline from-price, shipping, markup %, transparency tier, checked date, source URL, and MealPrepFinder page URL.",
    inputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", description: "MealPrepFinder listing slug (e.g. 'clean-eatz', 'factor', 'green-chef')." },
        name: { type: "string", description: "Service name (e.g. 'Clean Eatz', 'Factor', 'HelloFresh')." },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: "compare_meal_services",
    title: "Compare Meal Delivery Services Side by Side",
    description:
      "Compare 2 to 5 meal delivery services side by side on verified True Cost per meal (shipping and mandatory fees in, before tax and tip), advertised headline from-price, shipping, subscription terms, diet tags, checked dates, and URLs.",
    inputSchema: {
      type: "object",
      properties: {
        services: {
          type: "array",
          items: { type: "string" },
          minItems: 2,
          maxItems: 5,
          description: "List of 2 to 5 service slugs or names to compare (e.g. ['factor', 'clean-eatz', 'tempo']).",
        },
      },
      required: ["services"],
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: "find_meal_prep",
    title: "Search and Filter Meal Prep Services",
    description:
      "Search and filter active US prepared meal delivery, meal kits, local meal prep kitchens, and personal chefs by keyword, category, maximum price, diet tag, city/state location, no-subscription availability, senior-friendly options, or verified True Cost status.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional free-text search across name, description, diets, and areas." },
        category: {
          type: "string",
          enum: ["prepared", "kits", "local", "chefs"],
          description: "Service category filter.",
        },
        max_price: { type: "number", minimum: 0, description: "Maximum price per meal/serving in USD." },
        diet: { type: "string", description: "Diet tag (e.g. 'high-protein', 'keto', 'gluten-free', 'glp-1', 'vegan', 'low-sodium')." },
        location: { type: "string", description: "US city, metro, or state (e.g. 'Chicago', 'NYC', 'TX', 'Miami')." },
        no_subscription: { type: "boolean", description: "Filter to services whose sourced plan terms allow ordering without a subscription." },
        senior_friendly: { type: "boolean", description: "Filter to senior-focused, medically tailored, or heart-healthy/low-sodium/diabetes-friendly ready-to-heat services." },
        true_cost_only: { type: "boolean", description: "Return only verified All-in public (D3) services with a computed True Cost per meal." },
        sort: {
          type: "string",
          enum: ["true_cost", "from_price", "name"],
          default: "true_cost",
          description: "Sort order: 'true_cost' (default), 'from_price', or 'name'.",
        },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 15, description: "Maximum results to return (default 15, max 50)." },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: "get_true_cost_index",
    title: "Get Live True Cost Index Summary",
    description:
      "Return the live MealPrepFinder True Cost Index summary: unblended segment medians (prepared meals, meal kits, local kitchens), legacy from-price medians, brand counts, coverage %, checked dates, methodology URL, and CC BY 4.0 CSV/JSON download links.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: "calculate_cook_vs_buy",
    title: "Calculate Cook at Home vs Meal Delivery Cost",
    description:
      "Compute weekly, monthly, and annual cost comparison between cooking at home and prepared meal delivery using the live MealPrepFinder True Cost prepared median (or a specific service_slug), plus optional cooking time valuation and break-even hourly rate.",
    inputSchema: {
      type: "object",
      properties: {
        meals_per_week: { type: "number", minimum: 1, maximum: 50, description: "Number of meals per week to compare." },
        grocery_per_meal: { type: "number", minimum: 0, default: 4.5, description: "Home grocery ingredient cost per meal in USD (default 4.50)." },
        service_slug: { type: "string", description: "Optional service slug or name to compare against instead of the live prepared True Cost median." },
        cooking_hours_per_week: { type: "number", minimum: 0, maximum: 168, default: 0, description: "Optional weekly shopping/prep/cleanup hours saved (default 0)." },
        hourly_value_usd: { type: "number", minimum: 0, default: 0, description: "Optional value of your time per hour in USD (default 0)." },
      },
      required: ["meals_per_week"],
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: "compare_meal_planning_apps",
    title: "Compare Meal Planning Apps",
    description:
      "Search and compare 60+ active meal planning apps from MealPrepFinder by keyword, free-tier availability, and maximum monthly price equivalent. Returns dated, sourced pricing, free tier details, platforms, and listing URLs.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional keyword search across app name, description, and pricing text." },
        free_only: { type: "boolean", description: "If true, return only apps with a free tier or open-source free release." },
        max_monthly_price: { type: "number", minimum: 0, description: "Optional maximum monthly price equivalent in USD." },
        limit: { type: "integer", minimum: 1, maximum: 65, default: 20, description: "Maximum apps to return (default 20, max 65)." },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
];

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function slugNorm(s: string): string {
  return norm(s).replace(/\s+/g, "-");
}

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...(extraHeaders || {}),
    },
  });
}

function rpcResult(id: string | number | null, result: unknown): Response {
  return jsonResponse({ jsonrpc: "2.0", id, result }, 200);
}

function rpcError(id: string | number | null, code: number, message: string, status = 200, data?: unknown): Response {
  const error: Record<string, unknown> = { code, message };
  if (data !== undefined) error.data = data;
  return jsonResponse({ jsonrpc: "2.0", id, error }, status);
}

function toolOk(payload: unknown): { content: { type: "text"; text: string }[]; structuredContent: unknown; isError: false } {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    isError: false,
  };
}

function toolErr(message: string, details?: Record<string, unknown>): { content: { type: "text"; text: string }[]; isError: true } {
  return {
    content: [{ type: "text", text: JSON.stringify({ error: message, ...(details || {}) }, null, 2) }],
    isError: true,
  };
}

async function loadJson<T>(request: Request, env: McpEnv | undefined, path: string): Promise<T> {
  const url = new URL(path, request.url);
  const assetReq = new Request(url.toString(), { method: "GET" });
  const resp = env?.ASSETS ? await env.ASSETS.fetch(assetReq) : await fetch(assetReq);
  if (!resp.ok) {
    throw new Error(`Failed to load ${path}: HTTP ${resp.status}`);
  }
  return (await resp.json()) as T;
}

function resolveService(services: ServiceRecord[], slugOrName: string): { match: ServiceRecord | null; suggestions: string[] } {
  const raw = slugOrName.trim();
  if (!raw) return { match: null, suggestions: [] };
  const sKey = slugNorm(raw);
  const nKey = norm(raw);

  // 1. Exact slug
  const exactSlug = services.find((s) => s.slug === raw.toLowerCase() || s.slug === sKey);
  if (exactSlug) return { match: exactSlug, suggestions: [] };

  // 2. Exact normalized name
  const exactName = services.find((s) => norm(s.name) === nKey);
  if (exactName) return { match: exactName, suggestions: [] };

  // 3. Prefix or substring match (prefer prepared/kits, then verified D3, then shorter name)
  const partial = services
    .filter((s) => s.slug.includes(sKey) || norm(s.name).includes(nKey))
    .sort((a, b) => {
      const aStarts = norm(a.name).startsWith(nKey) || a.slug.startsWith(sKey) ? 0 : 1;
      const bStarts = norm(b.name).startsWith(nKey) || b.slug.startsWith(sKey) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      const aD3 = a.tier === "D3" ? 0 : 1;
      const bD3 = b.tier === "D3" ? 0 : 1;
      if (aD3 !== bD3) return aD3 - bD3;
      return a.name.length - b.name.length;
    });

  if (partial.length === 1) return { match: partial[0], suggestions: [] };
  if (partial.length > 1) {
    // If top hit starts with query and is a national prepared/kit brand, select it while still clear
    const top = partial[0];
    if (norm(top.name).startsWith(nKey) || top.slug.startsWith(sKey)) {
      return { match: top, suggestions: partial.slice(1, 5).map((s) => `${s.name} (${s.slug})`) };
    }
    return { match: null, suggestions: partial.slice(0, 5).map((s) => `${s.name} (${s.slug})`) };
  }

  // 4. Token overlap fallback
  const tokens = nKey.split(" ").filter(Boolean);
  if (tokens.length > 0) {
    const fuzzy = services.filter((s) => {
      const hay = `${s.slug} ${norm(s.name)}`;
      return tokens.every((t) => hay.includes(t));
    });
    if (fuzzy.length === 1) return { match: fuzzy[0], suggestions: [] };
    if (fuzzy.length > 1) return { match: fuzzy[0], suggestions: fuzzy.slice(1, 5).map((s) => `${s.name} (${s.slug})`) };
  }

  return { match: null, suggestions: [] };
}

function formatServiceRow(s: ServiceRecord): Record<string, unknown> {
  return {
    slug: s.slug,
    name: s.name,
    category: s.category,
    tier: s.tier,
    disclosure_status: s.disclosure_status,
    true_cost_per_meal: s.true_cost_per_meal,
    true_cost_unit: s.true_cost_per_meal !== null ? "USD per meal (before tax and tip)" : null,
    weekly_box_total_usd: s.weekly_box_total_usd,
    headline_per_meal: s.headline_per_meal,
    from_price: s.from_price,
    from_price_high: s.from_price_high,
    unit: s.unit,
    headline: s.headline,
    price_stale: s.price_stale,
    shipping_usd: s.shipping_usd,
    fees_usd: s.fees_usd,
    membership_usd: s.membership_usd,
    shipping_note: s.shipping_note,
    markup_pct: s.markup_pct,
    plan_size: s.plan_size,
    person_meals: s.person_meals,
    no_subscription: s.no_subscription,
    plan_terms: s.plan_terms,
    senior_friendly: s.senior_friendly,
    diets: s.diets,
    area_type: s.area_type,
    area_label: s.area_label,
    cities: s.cities,
    regions: s.regions,
    checked_date: s.checked_date,
    source_url: s.source_url,
    page_url: s.page_url,
  };
}

function matchesLocation(s: ServiceRecord, locationRaw: string, knownUsLocation: boolean, localCategoryOnly: boolean): { ok: boolean; direct: boolean } {
  const q = norm(locationRaw);
  const qUpper = locationRaw.trim().toUpperCase();
  const aliasTokens = LOCATION_ALIASES[q] || [];
  const stateCodeFromName = Object.entries(STATE_NAMES).find(([, full]) => full === q)?.[0] || (STATE_NAMES[qUpper] ? qUpper : null);

  const statesSet = new Set(s.states.map((st) => st.toUpperCase()));
  const regionsNorm = s.regions.map((r) => norm(r));
  const citiesNorm = s.cities.map((c) => norm(c));
  const areaNorm = norm(s.area_label || "");

  let direct = false;
  if (stateCodeFromName && statesSet.has(stateCodeFromName)) {
    direct = true;
  }
  if (!direct) {
    const candidates = [q, ...aliasTokens.map(norm)];
    for (const cand of candidates) {
      if (!cand) continue;
      if (cand.length === 2 && statesSet.has(cand.toUpperCase())) {
        direct = true;
        break;
      }
      if (
        citiesNorm.some((c) => c.includes(cand) || cand.includes(c)) ||
        regionsNorm.some((r) => r.includes(cand) || cand.includes(r)) ||
        (s.area_type === "local" && areaNorm.includes(cand))
      ) {
        direct = true;
        break;
      }
    }
  }

  if (direct) return { ok: true, direct: true };
  if (!localCategoryOnly && knownUsLocation && s.area_type === "nationwide") {
    return { ok: true, direct: false };
  }
  return { ok: false, direct: false };
}

function isKnownUsLocation(services: ServiceRecord[], locationRaw: string): boolean {
  const q = norm(locationRaw);
  const qUpper = locationRaw.trim().toUpperCase();
  if (!q) return false;
  if (q === "us" || q === "usa" || q === "united states" || q === "nationwide") return true;
  if (STATE_NAMES[qUpper]) return true;
  if (Object.values(STATE_NAMES).includes(q)) return true;
  if (LOCATION_ALIASES[q]) return true;
  return services.some(
    (s) =>
      s.cities.some((c) => norm(c).includes(q)) ||
      s.regions.some((r) => norm(r).includes(q)) ||
      s.states.some((st) => st.toLowerCase() === q)
  );
}

async function handleToolCall(
  name: string,
  args: Record<string, unknown>,
  request: Request,
  env: McpEnv | undefined
) {
  if (name === "get_true_cost") {
    const query = String(args.slug ?? args.name ?? "").trim();
    if (!query) {
      return toolErr("Provide either 'slug' or 'name' to look up a service.");
    }
    const data = await loadJson<ServicesPayload>(request, env, "/data/true-cost/services.json");
    const { match, suggestions } = resolveService(data.services, query);
    if (!match) {
      return toolErr(`No active meal service matched '${query}'.`, {
        suggestions,
        hint: "Try find_meal_prep to search across all active services, or compare_meal_planning_apps for meal planning apps.",
      });
    }
    const note =
      match.true_cost_per_meal !== null
        ? `Verified All-in public (D3) True Cost: $${match.true_cost_per_meal.toFixed(2)} per meal (before tax and tip), shipping and mandatory fees included.`
        : `Disclosure status: ${match.disclosure_status}. No all-in True Cost per meal is computed; headline price (${match.headline}) excludes shipping and fees unless stated.`;
    return toolOk({
      ...formatServiceRow(match),
      note,
      methodology_url: "https://mealprepfinder.com/standard/true-cost/",
      license: data.license,
      other_matches: suggestions.length ? suggestions : undefined,
    });
  }

  if (name === "compare_meal_services") {
    const rawList = args.services;
    if (!Array.isArray(rawList) || rawList.length < 2 || rawList.length > 5) {
      return toolErr("'services' must be an array of 2 to 5 service slugs or names.");
    }
    const data = await loadJson<ServicesPayload>(request, env, "/data/true-cost/services.json");
    const matched: ServiceRecord[] = [];
    const seen = new Set<string>();
    const notFound: string[] = [];

    for (const item of rawList) {
      const q = String(item ?? "").trim();
      const { match } = resolveService(data.services, q);
      if (!match) {
        notFound.push(q);
      } else if (!seen.has(match.slug)) {
        seen.add(match.slug);
        matched.push(match);
      }
    }

    if (matched.length < 2) {
      return toolErr("Need at least 2 distinct matched services to compare.", {
        matched: matched.map((s) => s.slug),
        not_found: notFound,
      });
    }

    const d3Only = matched
      .filter((s) => s.true_cost_per_meal !== null)
      .sort((a, b) => (a.true_cost_per_meal as number) - (b.true_cost_per_meal as number));
    const freshFrom = matched
      .filter((s) => s.headline_per_meal !== null && !s.price_stale)
      .sort((a, b) => (a.headline_per_meal as number) - (b.headline_per_meal as number));

    return toolOk({
      compared_count: matched.length,
      not_found: notFound,
      summary: {
        all_in_public_count: d3Only.length,
        lowest_verified_true_cost: d3Only[0]
          ? {
              slug: d3Only[0].slug,
              name: d3Only[0].name,
              true_cost_per_meal: d3Only[0].true_cost_per_meal,
              note: "Shipping and mandatory fees included (before tax and tip).",
            }
          : null,
        lowest_headline_from_price: freshFrom[0]
          ? {
              slug: freshFrom[0].slug,
              name: freshFrom[0].name,
              headline_per_meal: freshFrom[0].headline_per_meal,
              unit: freshFrom[0].unit,
              note: "From-price only: shipping and fees not included.",
            }
          : null,
        caveat:
          d3Only.length < matched.length
            ? "Not all compared services publish shipping and mandatory fees before sign-up; never equate a from-price with a verified True Cost."
            : "All compared services are verified All-in public (D3) under the MealPrepFinder True Cost Standard v1.0.",
      },
      services: matched.map(formatServiceRow),
      methodology_url: "https://mealprepfinder.com/standard/true-cost/",
      license: data.license,
    });
  }

  if (name === "find_meal_prep") {
    const data = await loadJson<ServicesPayload>(request, env, "/data/true-cost/services.json");
    const query = typeof args.query === "string" ? args.query.trim() : "";
    const category = typeof args.category === "string" ? args.category.trim().toLowerCase() : "";
    const maxPrice = typeof args.max_price === "number" && Number.isFinite(args.max_price) ? args.max_price : null;
    const diet = typeof args.diet === "string" ? slugNorm(args.diet) : "";
    const location = typeof args.location === "string" ? args.location.trim() : "";
    const noSub = args.no_subscription === true;
    const senior = args.senior_friendly === true;
    const tcOnly = args.true_cost_only === true;
    const sort = typeof args.sort === "string" && ["true_cost", "from_price", "name"].includes(args.sort) ? args.sort : "true_cost";
    const rawLimit = typeof args.limit === "number" && Number.isFinite(args.limit) ? Math.floor(args.limit) : 15;
    const limit = Math.max(1, Math.min(50, rawLimit));

    const knownLoc = location ? isKnownUsLocation(data.services, location) : false;
    const localOnly = category === "local";
    const qTokens = query ? norm(query).split(" ").filter(Boolean) : [];

    const directMap = new Map<string, boolean>();
    let filtered = data.services.filter((s) => {
      if (category && s.category !== category) return false;
      if (tcOnly && s.true_cost_per_meal === null) return false;
      if (noSub && !s.no_subscription) return false;
      if (senior && !s.senior_friendly) return false;
      if (diet) {
        const dietNorms = s.diets.map((d) => slugNorm(d));
        const normalizedTarget = diet === "glp1" ? "glp-1" : diet;
        if (!dietNorms.includes(normalizedTarget)) return false;
      }
      if (maxPrice !== null) {
        if (tcOnly) {
          if (s.true_cost_per_meal === null || s.true_cost_per_meal > maxPrice) return false;
        } else if (sort === "from_price") {
          if (s.price_stale || s.headline_per_meal === null || s.headline_per_meal > maxPrice) return false;
        } else {
          const tcMatch = s.true_cost_per_meal !== null && s.true_cost_per_meal <= maxPrice;
          const fpMatch = !s.price_stale && s.headline_per_meal !== null && s.headline_per_meal <= maxPrice;
          if (!tcMatch && !fpMatch) return false;
        }
      }
      if (location) {
        const loc = matchesLocation(s, location, knownLoc, localOnly);
        if (!loc.ok) return false;
        directMap.set(s.slug, loc.direct);
      }
      if (qTokens.length > 0) {
        const hay = norm(
          `${s.slug} ${s.name} ${s.category} ${s.description} ${s.diets.join(" ")} ${s.cities.join(" ")} ${s.area_label}`
        );
        if (!qTokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (location && sort === "name") {
        const ad = directMap.get(a.slug) ? 0 : 1;
        const bd = directMap.get(b.slug) ? 0 : 1;
        if (ad !== bd) return ad - bd;
      }
      if (sort === "true_cost") {
        const aHas = a.true_cost_per_meal !== null ? 0 : 1;
        const bHas = b.true_cost_per_meal !== null ? 0 : 1;
        if (aHas !== bHas) return aHas - bHas;
        if (aHas === 0 && a.true_cost_per_meal !== b.true_cost_per_meal) {
          return (a.true_cost_per_meal as number) - (b.true_cost_per_meal as number);
        }
        const aFp = !a.price_stale && a.headline_per_meal !== null ? a.headline_per_meal : Number.POSITIVE_INFINITY;
        const bFp = !b.price_stale && b.headline_per_meal !== null ? b.headline_per_meal : Number.POSITIVE_INFINITY;
        if (aFp !== bFp) return aFp - bFp;
        return a.name.localeCompare(b.name);
      }
      if (sort === "from_price") {
        const aFp = !a.price_stale && a.headline_per_meal !== null ? a.headline_per_meal : Number.POSITIVE_INFINITY;
        const bFp = !b.price_stale && b.headline_per_meal !== null ? b.headline_per_meal : Number.POSITIVE_INFINITY;
        if (aFp !== bFp) return aFp - bFp;
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });

    const totalMatches = filtered.length;
    const sliced = filtered.slice(0, limit).map(formatServiceRow);

    return toolOk({
      total_matches: totalMatches,
      returned: sliced.length,
      sort,
      filters_applied: {
        query: query || null,
        category: category || null,
        max_price: maxPrice,
        diet: diet || null,
        location: location || null,
        no_subscription: noSub || null,
        senior_friendly: senior || null,
        true_cost_only: tcOnly || null,
      },
      services: sliced,
      last_checked: data.last_checked,
      license: data.license,
    });
  }

  if (name === "get_true_cost_index") {
    const idx = await loadJson<TrueCostIndexData>(request, env, "/data/true-cost/index.json");
    return toolOk(idx);
  }

  if (name === "calculate_cook_vs_buy") {
    const mealsPerWeek = Number(args.meals_per_week);
    if (!Number.isFinite(mealsPerWeek) || mealsPerWeek < 1 || mealsPerWeek > 50) {
      return toolErr("'meals_per_week' must be a number between 1 and 50.");
    }
    const groceryPerMeal = args.grocery_per_meal !== undefined ? Number(args.grocery_per_meal) : 4.5;
    if (!Number.isFinite(groceryPerMeal) || groceryPerMeal < 0) {
      return toolErr("'grocery_per_meal' must be a non-negative number.");
    }
    const cookingHours = args.cooking_hours_per_week !== undefined ? Number(args.cooking_hours_per_week) : 0;
    const hourlyValue = args.hourly_value_usd !== undefined ? Number(args.hourly_value_usd) : 0;
    if (!Number.isFinite(cookingHours) || cookingHours < 0 || !Number.isFinite(hourlyValue) || hourlyValue < 0) {
      return toolErr("'cooking_hours_per_week' and 'hourly_value_usd' must be non-negative numbers.");
    }

    const serviceSlug = typeof args.service_slug === "string" ? args.service_slug.trim() : "";
    let deliveryPerMeal: number;
    let referenceLabel: string;
    let priceBasis: string;
    let sourceUrl: string;
    let checkedDate: string | null;

    if (serviceSlug) {
      const data = await loadJson<ServicesPayload>(request, env, "/data/true-cost/services.json");
      const { match, suggestions } = resolveService(data.services, serviceSlug);
      if (!match) {
        return toolErr(`No active service matched '${serviceSlug}'.`, { suggestions });
      }
      if (match.true_cost_per_meal !== null) {
        deliveryPerMeal = match.true_cost_per_meal;
        referenceLabel = `${match.name} (verified True Cost, shipping & fees in)`;
        priceBasis = "verified_true_cost_all_in";
        sourceUrl = match.page_url;
        checkedDate = match.checked_date;
      } else if (match.headline_per_meal !== null && !match.price_stale) {
        deliveryPerMeal = match.headline_per_meal;
        referenceLabel = `${match.name} (from-price only; shipping & fees not included)`;
        priceBasis = "from_price_excluding_shipping_and_fees";
        sourceUrl = match.page_url;
        checkedDate = match.checked_date;
      } else {
        return toolErr(
          `${match.name} does not have a current verified per-meal price in MealPrepFinder (status: ${match.disclosure_status}, headline: ${match.headline}).`,
          { page_url: match.page_url }
        );
      }
    } else {
      const idx = await loadJson<TrueCostIndexData>(request, env, "/data/true-cost/index.json");
      const prep = idx.segments.prepared;
      if (!prep || prep.median_usd === null) {
        return toolErr("Live prepared True Cost median is not currently published.");
      }
      deliveryPerMeal = prep.median_usd;
      referenceLabel = `MealPrepFinder Prepared True Cost Median (${prep.n} verified brands, shipping & fees in)`;
      priceBasis = "live_true_cost_index_prepared_median";
      sourceUrl = idx.index_page_url;
      checkedDate = idx.as_of;
    }

    const weeklyDelivery = round2(deliveryPerMeal * mealsPerWeek);
    const weeklyGrocery = round2(groceryPerMeal * mealsPerWeek);
    const weeklyTimeCost = round2(cookingHours * hourlyValue);
    const weeklyHomeTotal = round2(weeklyGrocery + weeklyTimeCost);
    const weeklySavingsCooking = round2(weeklyDelivery - weeklyHomeTotal);

    const monthlyDelivery = round2((weeklyDelivery * 52) / 12);
    const monthlyHomeTotal = round2((weeklyHomeTotal * 52) / 12);
    const monthlySavingsCooking = round2((weeklySavingsCooking * 52) / 12);

    const annualDelivery = round2(weeklyDelivery * 52);
    const annualHomeTotal = round2(weeklyHomeTotal * 52);
    const annualSavingsCooking = round2(weeklySavingsCooking * 52);

    const breakEvenHourly =
      cookingHours > 0 ? round2((weeklyDelivery - weeklyGrocery) / cookingHours) : null;

    return toolOk({
      inputs: {
        meals_per_week: mealsPerWeek,
        grocery_per_meal_usd: round2(groceryPerMeal),
        cooking_hours_per_week: cookingHours,
        hourly_value_usd: round2(hourlyValue),
        service_slug: serviceSlug || null,
      },
      delivery_benchmark: {
        label: referenceLabel,
        price_per_meal_usd: round2(deliveryPerMeal),
        price_basis: priceBasis,
        checked_date: checkedDate,
        source_url: sourceUrl,
      },
      weekly: {
        delivery_usd: weeklyDelivery,
        home_groceries_usd: weeklyGrocery,
        home_time_value_usd: weeklyTimeCost,
        home_total_usd: weeklyHomeTotal,
        cooking_savings_usd: weeklySavingsCooking,
      },
      monthly: {
        delivery_usd: monthlyDelivery,
        home_total_usd: monthlyHomeTotal,
        cooking_savings_usd: monthlySavingsCooking,
      },
      annual: {
        delivery_usd: annualDelivery,
        home_total_usd: annualHomeTotal,
        cooking_savings_usd: annualSavingsCooking,
      },
      break_even_hourly_rate_usd: breakEvenHourly,
      cheaper_option: weeklySavingsCooking > 0 ? "cooking_at_home" : weeklySavingsCooking < 0 ? "meal_delivery" : "tie",
      calculator_url: "https://mealprepfinder.com/calculator/",
      note: "All-in True Cost figures exclude tax and tip. Monthly figures equal weekly x 52 / 12.",
    });
  }

  if (name === "compare_meal_planning_apps") {
    const data = await loadJson<AppsPayload>(request, env, "/data/true-cost/apps.json");
    const query = typeof args.query === "string" ? args.query.trim() : "";
    const freeOnly = args.free_only === true;
    const maxMonthly =
      typeof args.max_monthly_price === "number" && Number.isFinite(args.max_monthly_price) ? args.max_monthly_price : null;
    const rawLimit = typeof args.limit === "number" && Number.isFinite(args.limit) ? Math.floor(args.limit) : 20;
    const limit = Math.max(1, Math.min(65, rawLimit));
    const qTokens = query ? norm(query).split(" ").filter(Boolean) : [];

    const filtered = data.apps.filter((app) => {
      if (freeOnly && !app.has_free_tier) return false;
      if (maxMonthly !== null) {
        if (app.estimated_monthly_usd === null || app.estimated_monthly_usd > maxMonthly) return false;
      }
      if (qTokens.length > 0) {
        const hay = norm(`${app.slug} ${app.name} ${app.description} ${app.display_text || ""} ${app.platforms || ""}`);
        if (!qTokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const aFree = a.has_free_tier ? 0 : 1;
      const bFree = b.has_free_tier ? 0 : 1;
      if (aFree !== bFree) return aFree - bFree;
      const aMo = a.estimated_monthly_usd !== null ? a.estimated_monthly_usd : Number.POSITIVE_INFINITY;
      const bMo = b.estimated_monthly_usd !== null ? b.estimated_monthly_usd : Number.POSITIVE_INFINITY;
      if (aMo !== bMo) return aMo - bMo;
      return a.name.localeCompare(b.name);
    });

    const sliced = filtered.slice(0, limit);
    return toolOk({
      total_matches: filtered.length,
      returned: sliced.length,
      filters_applied: {
        query: query || null,
        free_only: freeOnly || null,
        max_monthly_price: maxMonthly,
      },
      apps: sliced,
      compare_page_url: "https://mealprepfinder.com/compare/meal-planning-apps/",
      last_checked: data.last_checked,
      license: data.license,
    });
  }

  return null;
}

export async function handleMcpPost(request: Request, env?: McpEnv): Promise<Response> {
  let body: JsonRpcRequest;
  try {
    const raw = await request.text();
    body = JSON.parse(raw) as JsonRpcRequest;
  } catch {
    return rpcError(null, -32700, "Parse error: invalid JSON", 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return rpcError(null, -32600, "Invalid Request: expected JSON-RPC 2.0 object with 'method'", 400);
  }

  const id = body.id !== undefined ? body.id : null;
  const isNotification = body.id === undefined;
  const method = body.method;
  const params = body.params && typeof body.params === "object" ? body.params : {};

  if (method === "notifications/initialized" || (isNotification && method.startsWith("notifications/"))) {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }

  if (method === "initialize") {
    const clientVer = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
    const protocolVersion = SUPPORTED_PROTOCOLS.includes(clientVer) ? clientVer : DEFAULT_PROTOCOL;
    return rpcResult(id, {
      protocolVersion,
      capabilities: {
        tools: { listChanged: false },
      },
      serverInfo: SERVER_INFO,
      instructions:
        "Read-only MealPrepFinder True Cost MCP server (CC BY 4.0). Always distinguish verified All-in public (D3) True Cost per meal (shipping and mandatory fees included, before tax and tip) from headline from-prices (shipping and fees not included). Include checked dates and MealPrepFinder URLs. Never blend segment medians.",
    });
  }

  if (method === "ping") {
    return rpcResult(id, {});
  }

  if (method === "tools/list") {
    return rpcResult(id, { tools: TOOLS });
  }

  if (method === "tools/call") {
    const toolName = typeof params.name === "string" ? params.name : "";
    const toolArgs = params.arguments && typeof params.arguments === "object" ? (params.arguments as Record<string, unknown>) : {};
    const known = TOOLS.some((t) => t.name === toolName);
    if (!known) {
      return rpcError(id, -32602, `Unknown tool: ${toolName || "(missing)"}`);
    }
    try {
      const result = await handleToolCall(toolName, toolArgs, request, env);
      if (result === null) {
        return rpcError(id, -32602, `Unknown tool: ${toolName}`);
      }
      return rpcResult(id, result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Internal tool error";
      return rpcResult(id, toolErr(msg));
    }
  }

  return rpcError(id, -32601, `Method not found: ${method}`);
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const { request, env, next } = context;
  const accept = (request.headers.get("accept") || "").toLowerCase();
  const url = new URL(request.url);

  // Per MCP Streamable HTTP spec, a stateless server without SSE streams returns 405 on SSE/API GET probes.
  const wantsEventStream = accept.includes("text/event-stream");
  const wantsHtml = accept.includes("text/html");
  const isDocsPath = url.pathname === "/mcp/" && !wantsEventStream && !accept.includes("application/json");

  if (!wantsEventStream && (wantsHtml || isDocsPath)) {
    if (url.pathname === "/mcp" && env?.ASSETS) {
      const docsUrl = new URL("/mcp/", request.url);
      return env.ASSETS.fetch(new Request(docsUrl.toString(), { method: "GET", headers: request.headers }));
    }
    if (typeof next === "function") {
      return next();
    }
    if (env?.ASSETS) {
      return env.ASSETS.fetch(new Request(new URL("/mcp/", request.url).toString(), { method: "GET" }));
    }
  }

  return jsonResponse(
    {
      error: "Method Not Allowed",
      message: "Send JSON-RPC 2.0 requests via HTTP POST to https://mealprepfinder.com/mcp.",
      server: SERVER_INFO,
      docs_url: "https://mealprepfinder.com/mcp/",
      registry_descriptor: "https://mealprepfinder.com/mcp/server.json",
      static_api: {
        index: "https://mealprepfinder.com/data/true-cost/index.json",
        services: "https://mealprepfinder.com/data/true-cost/services.json",
        apps: "https://mealprepfinder.com/data/true-cost/apps.json",
      },
    },
    405,
    { Allow: "POST, OPTIONS" }
  );
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  return handleMcpPost(context.request, context.env);
}
