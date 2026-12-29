---
license: cc-by-4.0
task_categories:
  - tabular-regression
  - question-answering
  - text-retrieval
language:
  - en
pretty_name: MealPrepFinder US Meal Delivery True Cost Dataset
tags:
  - meal-prep
  - meal-delivery
  - pricing
  - true-cost
  - mcp
  - open-data
size_categories:
  - n<1K
---

# MealPrepFinder Open Data & True Cost MCP Server

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-tommyturbotech-mealprepfinder-open-data-616184fb/badge.svg)](https://www.tensorblock.co/mcp/servers/github-tommyturbotech-mealprepfinder-open-data-616184fb)

Open CC BY 4.0 US meal delivery True Cost dataset and free, read-only Remote Model Context Protocol (MCP) server covering 649 active listings (587 food services and 62 meal planning apps), 25 verified All-in public (D3) brands, and 470 local meal prep kitchens from [MealPrepFinder](https://mealprepfinder.com/).

Refreshed from the live public feeds on [mealprepfinder.com](https://mealprepfinder.com/mcp/); this snapshot describes the files published on **2026-12-27** (prices last checked **2026-12-21**).

- **Hosted Remote MCP Endpoint:** `https://mealprepfinder.com/mcp` (Streamable HTTP, JSON-RPC 2.0, stateless, zero auth)
- **Interactive Docs:** [https://mealprepfinder.com/mcp/](https://mealprepfinder.com/mcp/)
- **True Cost Standard v1.0:** [https://mealprepfinder.com/standard/true-cost/](https://mealprepfinder.com/standard/true-cost/)
- **Zenodo DOI:** [10.5281/zenodo.25539916](https://doi.org/10.5281/zenodo.25539916)
- **Kaggle Dataset:** [auralogicinc/us-meal-delivery-true-cost-index](https://www.kaggle.com/datasets/auralogicinc/us-meal-delivery-true-cost-index)
- **License:** CC BY 4.0 for data (`data/*`); MIT for code (`functions/*`). Attribution: `MealPrepFinder (https://mealprepfinder.com/)`.


## Glama MCP Directory & Inspector

[![MealPrepFinder MCP connector](https://glama.ai/mcp/connectors/com.mealprepfinder/true-cost-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/com.mealprepfinder/true-cost-mcp)

Try the MealPrepFinder True Cost Remote MCP server online via our [Glama Remote Connector listing](https://glama.ai/mcp/connectors/com.mealprepfinder/true-cost-mcp):

- Browse all 6 read-only tools and check the connector's quality score
- Test live tool calls in your browser using [Glama MCP Inspector](https://glama.ai/mcp/inspector)
- Verified on the [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=com.mealprepfinder) (`com.mealprepfinder/true-cost-mcp`)
## Zero-Affiliate Independence

MealPrepFinder uses **no affiliate links** and accepts no referral commissions for rankings or pricing coverage. Every price is dated and linked to a first-party public provider source, and shipping and mandatory fees are explicitly separated from advertised headline "from-prices." MealPrepFinder is operated by AuraLogic Inc., the team behind MealConductor (which is transparently badged as `"Our app"` / `is_own: true` in `data/apps.json`).

## Remote MCP Quickstart (Zero Auth)

Connect any MCP-compatible client directly to `https://mealprepfinder.com/mcp`. No API key, account, or OAuth login is required. All 6 tools are read-only (`readOnlyHint: true`) with CORS enabled.

### Cursor (`.cursor/mcp.json` or `~/.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "mealprepfinder": {
      "url": "https://mealprepfinder.com/mcp"
    }
  }
}
```

### Claude.ai & Claude Desktop

In **Claude.ai** (`Settings -> Connectors -> Add custom connector`), paste `https://mealprepfinder.com/mcp` with Authentication set to None.

In **Claude Desktop** (`claude_desktop_config.json`), connect via `mcp-remote`:

```json
{
  "mcpServers": {
    "mealprepfinder": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://mealprepfinder.com/mcp"
      ]
    }
  }
}
```

### ChatGPT (Developer Mode / Custom MCP Connector)

In `Settings -> Apps & Connectors -> Create`, paste `https://mealprepfinder.com/mcp` with Authentication set to None:

```json
{
  "name": "MealPrepFinder True Cost",
  "url": "https://mealprepfinder.com/mcp",
  "transport": "streamable-http",
  "authentication": "none"
}
```

### Cline (`cline_mcp_settings.json`)

```json
{
  "mcpServers": {
    "mealprepfinder": {
      "type": "streamableHttp",
      "url": "https://mealprepfinder.com/mcp",
      "disabled": false
    }
  }
}
```

### Quick `curl` Smoke Test

```bash
curl -sS -X POST https://mealprepfinder.com/mcp \
  -H "Content-Type: application/json" \
  -H "Mcp-Protocol-Version: 2025-06-18" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_true_cost_index","arguments":{}}}'
```

## Available Read-Only MCP Tools (6)

The hosted Cloudflare Pages Function (`functions/mcp.ts`) exposes 6 read-only tools backed by static CC BY 4.0 JSON snapshots:

| Tool | Parameters | Description |
|---|---|---|
| `get_true_cost` | `slug` or `name` | Look up one meal delivery service, meal kit, or local kitchen: verified all-in True Cost per meal (when D3), headline from-price, shipping, markup %, disclosure tier, checked date, and source URL. |
| `compare_meal_services` | `services` (required, 2 to 5 slugs/names) | Compare 2 to 5 services side by side on verified all-in True Cost, headline from-price, shipping, subscription terms, diet tags, and source links. |
| `find_meal_prep` | `query`, `category`, `max_price`, `diet`, `location`, `no_subscription`, `senior_friendly`, `true_cost_only`, `sort`, `limit` | Search and filter active prepared meal services, meal kits, local kitchens, and personal chefs across the US. |
| `get_true_cost_index` | none | Return the live unblended True Cost Index segment medians, legacy from-price medians, brand counts, coverage %, and CC BY 4.0 CSV/JSON links. |
| `calculate_cook_vs_buy` | `meals_per_week` (required), `grocery_per_meal`, `service_slug`, `cooking_hours_per_week`, `hourly_value_usd` | Calculate weekly, monthly, and annual cost comparisons between home cooking and meal delivery plus break-even hourly rate using live True Cost data. |
| `compare_meal_planning_apps` | `query`, `free_only`, `max_monthly_price`, `limit` | Search and compare 62 active meal planning apps by free tier, estimated monthly cost, platforms, and source URLs. |

## Verified Snapshot Stats (2026-12-27)

All figures below come directly from [`data/index.json`](data/index.json) (True Cost Standard v1.0, `blended: false`, prices checked `2026-12-21`):

| Metric | Value |
|---|---|
| Total active listings | 649 (587 food services + 62 meal planning apps) |
| Food service breakdown | 52 prepared meal brands, 14 meal kits, 470 local kitchens (36 US metros), 51 personal chefs |
| Verified All-in public (D3) brands | 25 total (20 prepared meals, 5 meal kits, 0 local kitchens) |
| Prepared meals True Cost median (D3) | $14.74 per meal (before tax and tip; shipping & mandatory fees in; n=20, 38.5% coverage; 9 to 12 meal plans) |
| Prepared meals legacy from-price median | $11.87 per meal (n=28, range $6.99 to $22.00; excludes shipping and fees) |
| Meal kits verified D3 count | 5 brands (35.7% coverage; median withheld below min_n=10) |
| Meal kits legacy from-price median | $8.99 per serving (n=9, range $5.99 to $22.49) |
| Local kitchens legacy from-price median | $12.95 per meal (n=170 of 470 listed, range $5.00 to $50.00) |

## Methodology Rules

- **All-in public (D3) vs. from-price:** A verified True Cost per meal is computed only when a provider publicly discloses item prices, shipping, and mandatory fees before account sign-up (before tax and tip). Advertised from-prices are never equated with all-in True Cost.
- **Unblended segment medians:** Prepared meals, meal kits, and local kitchens are never blended into a single combined average, and segment medians require at least `min_n = 10` verified D3 brands to publish.

## File Inventory

| File | Live Public Feed | Description |
|---|---|---|
| `data/index.json` | [https://mealprepfinder.com/data/true-cost/index.json](https://mealprepfinder.com/data/true-cost/index.json) | Live True Cost Index summary: unblended segment medians, legacy from-price medians, brand counts, coverage %, DOI, and URLs. |
| `data/services.json` | [https://mealprepfinder.com/data/true-cost/services.json](https://mealprepfinder.com/data/true-cost/services.json) | All 587 active prepared meal services, meal kits, local kitchens, and personal chefs with verified True Cost, shipping, markup %, diets, subscription terms, locations, and sources. |
| `data/apps.json` | [https://mealprepfinder.com/data/true-cost/apps.json](https://mealprepfinder.com/data/true-cost/apps.json) | All 62 active meal planning apps with free tiers, estimated monthly prices, platforms, and source URLs. |
| `data/true-cost-index-preview.csv` | [https://mealprepfinder.com/price-index/true-cost/true-cost-index-preview.csv](https://mealprepfinder.com/price-index/true-cost/true-cost-index-preview.csv) | Tabular CSV snapshot of the True Cost Index preview edition (536 service rows). |
| `functions/mcp.ts` | Cloudflare Pages Function (`/mcp`) | Stateless TypeScript Streamable HTTP MCP server source powering `https://mealprepfinder.com/mcp`. |
| `server.json` | [https://mealprepfinder.com/mcp/server.json](https://mealprepfinder.com/mcp/server.json) | Official MCP Registry manifest (`com.mealprepfinder/true-cost`, v1.0.0). |
| `CITATION.cff` | Repository root | Citation File Format 1.2.0 metadata with Zenodo DOI `10.5281/zenodo.25539916`. |
| `LICENSE` | Repository root | Dual license: CC BY 4.0 for data (`data/*`) and MIT for code (`functions/*`). |

## License

- **Data (`data/*`):** Licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). Attribution: `MealPrepFinder (https://mealprepfinder.com/)`.
- **Code (`functions/*`):** Licensed under the MIT License. See [`LICENSE`](LICENSE) for full terms.

## Citation

If you use this dataset or MCP server in research, articles, or software, please cite it using [`CITATION.cff`](CITATION.cff) and the Zenodo DOI:

> AuraLogic Inc. (2026). *MealPrepFinder US Meal Delivery True Cost Dataset* (Version 1.0.0) [Data set]. MealPrepFinder. https://doi.org/10.5281/zenodo.25539916 (CC BY 4.0)

```bibtex
@dataset{auralogic_mealprepfinder_2026,
  author       = {{AuraLogic Inc.}},
  title        = {{MealPrepFinder US Meal Delivery True Cost Dataset}},
  year         = {2026},
  version      = {1.0.0},
  publisher    = {Zenodo},
  doi          = {10.5281/zenodo.25539916},
  url          = {https://doi.org/10.5281/zenodo.25539916},
  note         = {Live site: https://mealprepfinder.com/. GitHub mirror: https://github.com/TommyTurboTech/mealprepfinder-open-data. License: CC BY 4.0}
}
```
