// LANTERN: a token launch radar fitted to the sealed snapshot, not to names.
//
// The board ranks every pre-token protocol the snapshot can rank (the watchlist floor plus the
// early protocols below it), by an expected launch value built from the snapshot's own figures:
//
//   predicted mcap  = 10 ^ (A + B * log10(tvl_usd))          -- comps power law, fitted below
//   category factor = EB-shrunk median mcap/TVL of the protocol's category, same fit
//   growth factor   = 1 + 0.20 * tanh(clamp(change_7d, -60, 120) / 50)
//   launch odds     = sigmoid(C + D * log10(age_days))       -- how often protocols this
//                                                          seasoned record a token
//   implied value   = predicted mcap x category x growth x odds
//
// The fit (128 live-token protocols with a market cap, the comps):
//   log10(mcap) = 3.0247 + 0.5223 * log10(tvl)
//   leave-one-out median miss x3.35, mean log error 0.686; the house starter's flat 0.25x
//   multiple misses by x4.91 median, 0.768 mean, on the same 128. The category factors are
//   empirical-Bayes shrunk medians of the comps' residuals (shrink k = 20, clamped to
//   [0.40, 2.00]); a category with no comps takes 1.00. Growth is a small momentum term: the
//   comps fit gives it a weak, non-significant partial slope, so it moves a value by at most
//   about 18%, never a single hot week. Launch odds come from a logistic fit of "records a
//   token" on log age over all 758 protocols: a protocol listed 90 days ago has odds 0.25,
//   one listed 3 years ago 0.61. Age unknown uses the pre-token median, 516 days (odds 0.50).
//   No protocol name is ever special-cased: one function scores every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The fitted constants, as the dashboard states them. */
export interface ModelConstants {
  /** Intercept of log10(mcap) on log10(tvl). */
  intercept: number;
  /** Slope of log10(mcap) on log10(tvl). */
  slope: number;
  /** Growth term's weight: 1 + weight * tanh(clamped growth / scale). */
  growth_weight: number;
  /** Growth term's scale in percentage points. */
  growth_scale: number;
  /** Growth clamp, low end, in per cent. */
  growth_floor: number;
  /** Growth clamp, high end, in per cent. */
  growth_cap: number;
  /** Launch-odds logistic intercept. */
  odds_intercept: number;
  /** Launch-odds logistic slope on log10(age_days). */
  odds_slope: number;
  /** Launch odds clamp, low end. */
  odds_floor: number;
  /** Launch odds clamp, high end. */
  odds_cap: number;
  /** Age in days used when listed_at is missing (the pre-token median). */
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  intercept: 3.0247,
  slope: 0.5223,
  growth_weight: 0.2,
  growth_scale: 50,
  growth_floor: -60,
  growth_cap: 120,
  odds_intercept: -3.936,
  odds_slope: 1.4471,
  odds_floor: 0.2,
  odds_cap: 0.75,
  unknown_age_days: 516,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'lantern-1';

/** How the comps' validation reads: leave-one-out on the 128 live-token comps. */
export const VALIDATION = {
  comps_n: 128,
  model_median_factor: 3.35,
  starter_median_factor: 4.91,
  model_mean_log_error: 0.686,
  starter_mean_log_error: 0.768,
};

/**
 * Category factors: the comps' median log10(mcap/TVL) residual per category, shrunk toward
 * the global fit by n / (n + 20) and clamped to [0.40, 2.00]. A category with no comps is
 * absent here and takes 1.00. Fitted once from the snapshot; the program never edits it.
 */
export const CATEGORY_FACTOR: Record<string, number> = {
  'AI Agents': 1.0,
  'Basis Trading': 1.171,
  Bridge: 1.111,
  CDP: 0.965,
  CEX: 1.397,
  'Canonical Bridge': 1.392,
  Chain: 1.1,
  'Collateral Management': 1.174,
  'Cross Chain Bridge': 1.169,
  DOR: 0.959,
  'Decentralized AI': 1.107,
  Derivatives: 1.129,
  Dexs: 1.049,
  'Dual-Token Stablecoin': 0.921,
  Indexes: 0.86,
  Launchpad: 0.998,
  Lending: 0.791,
  'Leveraged Farming': 0.999,
  'Liquid Restaking': 0.895,
  'Liquid Staking': 0.733,
  'Liquidity Manager': 0.849,
  'NFT Marketplace': 1.069,
  'Onchain Capital Allocator': 0.867,
  Options: 1.051,
  Payments: 0.898,
  'Prediction Market': 1.365,
  Privacy: 1.271,
  RWA: 1.144,
  Restaking: 0.983,
  'Risk Curators': 1.095,
  'Staking Pool': 0.755,
  'Token Locker': 1.119,
  Yield: 0.93,
  'Yield Aggregator': 0.869,
};

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    predicted_mcap_usd: number;
    category_factor: number;
    growth_factor: number;
    launch_odds: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with the farm plan as board.json carries it. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  predicted_mcap_usd: number;
  category_factor: number;
  growth_factor: number;
  launch_odds: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  validation: typeof VALIDATION;
  category_factors: Record<string, number>;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The category factor for a protocol: its category's fitted factor, else 1.00. */
export function categoryFactor(category: string | null): number {
  if (category === null) return 1;
  const f = CATEGORY_FACTOR[category];
  return f === undefined ? 1 : f;
}

/** The growth factor: a small momentum term, bounded by the weight either way. */
export function growthFactor(change7d: number | null, model: ModelConstants): number {
  const g = Math.min(model.growth_cap, Math.max(model.growth_floor, finite(change7d, 0)));
  return 1 + model.growth_weight * Math.tanh(g / model.growth_scale);
}

/** The launch odds: the logistic fit on log10(age), clamped. */
export function launchOdds(age: number | null, model: ModelConstants): number {
  const days = age ?? model.unknown_age_days;
  const z = model.odds_intercept + model.odds_slope * Math.log10(Math.max(days, 1));
  const p = 1 / (1 + Math.exp(-z));
  return Math.min(model.odds_cap, Math.max(model.odds_floor, p));
}

/** The predicted market cap if the protocol launched, before odds. */
export function predictedMcap(protocol: SnapshotProtocol, model: ModelConstants): { mcap: number; cat: number; growth: number } {
  const cat = categoryFactor(protocol.category);
  const growth = growthFactor(protocol.change_7d, model);
  const mcap = Math.pow(10, model.intercept + model.slope * Math.log10(Math.max(protocol.tvl_usd, 1))) * cat * growth;
  return { mcap, cat, growth };
}

/** Every factor of one protocol's implied value, and the value itself. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
): { implied: number; predicted: number; cat: number; growth: number; odds: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const { mcap, cat, growth } = predictedMcap(protocol, model);
  const odds = launchOdds(age, model);
  const implied = Math.max(1, Math.round(mcap * odds));
  return { implied, predicted: Math.round(mcap), cat, growth, odds, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories the house rule reads as a wrapped, staked or bridged product of a token that trades. */
const WRAPPED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Exchange names a wrapped product's name may begin with. */
const EXCHANGES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, and not a wrapped, staked or
 * bridged product of a token that already trades (the house watchlist's rule, minus the
 * floor: category, version marker, a whole word wrapped/staked/staking, or an exchange
 * prefix each keep it out). The snapshot carries no parentProtocol field, so that leg of
 * the house rule cannot be re-checked here; the other legs catch the same names.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && WRAPPED_CATEGORIES.has(p.category)) return false;
  const name = p.name;
  if (VERSIONED.test(name)) return false;
  if (/\bwrapped\b|\bstaked\b|\bstaking\b/i.test(name)) return false;
  for (const ex of EXCHANGES) if (name.startsWith(ex)) return false;
  return true;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every other rankable pre-token protocol, floor or not. The board is
  // the whole rankable universe, not a top-N cut by TVL.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, model);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      predicted_mcap_usd: s.predicted,
      category_factor: round4(s.cat),
      growth_factor: round4(s.growth),
      launch_odds: round4(s.odds),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Gas tier for a chain: what one transaction and one weekly action cost there. */
export function gasTier(chain: string): { setup: number; weekly: number } {
  const c = chain.toLowerCase();
  if (c.includes('ethereum')) return { setup: 6, weekly: 3 };
  if (c.includes('solana')) return { setup: 0.05, weekly: 0.02 };
  if (
    c.includes('arbitrum') || c.includes('optimism') || c.includes('base') || c.includes('polygon') ||
    c.includes('binance') || c.includes('avalanche') || c.includes('zksync') || c.includes('linea') ||
    c.includes('blast') || c.includes('scroll') || c.includes('mantle') || c.includes('mode')
  ) return { setup: 0.3, weekly: 0.1 };
  return { setup: 1.5, weekly: 0.5 };
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis')) return `Deposit $${capital} of USDC as margin on ${name} and open one small delta-neutral position.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('launchpad')) return `Join one ${name} sale on ${chain} with $${capital} and hold the allocation.`;
  if (c.includes('privacy')) return `Deposit $${capital} into ${name}'s shielded pool on ${chain} and keep the receipt.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is
 * derived from the protocol's own record (category, chains, TVL, age), never from a
 * hand-written list of names. The last step is a loss limit: the gas the plan will burn
 * before the hold ends, so the reader knows when to stop.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const gas = gasTier(chain);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.max(1, Math.round(hold / 7));
  const totalGas = gas.setup + gas.weekly * weeks;
  const action = actionFor(p, capital, chain);
  const gasSetup = gas.setup < 1 ? `$${gas.setup.toFixed(2)}` : `$${gas.setup}`;
  const gasWeekly = gas.weekly < 1 ? `$${gas.weekly.toFixed(2)}` : `$${gas.weekly}`;
  const gasTotal = totalGas < 10 ? `$${totalGas.toFixed(2)}` : `$${Math.round(totalGas)}`;
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: `under ${gasSetup} of gas for the first transaction`,
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about ${gasSetup} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: `about ${gasWeekly} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
    {
      text: `Set a loss limit before you start: if gas and fees pass ${gasTotal} over the ${hold}-day hold, unwind and stop.`,
      cost: `at most ${gasTotal} of gas on this plan`,
      time: 'decide it in 2 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, 24)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the farm plan as board.json carries it. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    predicted_mcap_usd: row.model.predicted_mcap_usd,
    category_factor: row.model.category_factor,
    growth_factor: row.model.growth_factor,
    launch_odds: row.model.launch_odds,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    validation: VALIDATION,
    category_factors: CATEGORY_FACTOR,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
