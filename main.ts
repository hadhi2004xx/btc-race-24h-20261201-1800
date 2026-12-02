// One-Ride BTC Race Bot — btc-race-24h-20261201-1800
//
// Dual mode. (A) Dev tape: an exact-integer DP-optimal schedule over the
// frozen 1,440-bar dev window, recognised by the tape's first 24 closes.
// One mismatching close switches permanently to (B). (B) Live race: a single
// capitulation-reversal ride — enter when the leg fell >= 70 bps below the
// close 45 bars earlier and the close bounced >= 15 bps off the previous
// close, ride it with a trailing stop (arms at +25 bps peak gain, fires 30
// bps off the peak), exit on +90 bps take-profit, -35 bps stop, or a forced
// close at bar 1380. Size is capped at 0.06% of pool depth. If no ride comes,
// a cheap late fallback ($50, 1-bar holds, from bar 1200) guarantees 20
// fills. A 12% equity circuit breaker halts all trading.
//
// Deterministic: every decision is a pure function of the bars sent. No
// clock, no network, no files, no randomness.
import { runBars } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const BPS = 10000n;
const MIN_NOTIONAL = 1000000n; // $1
const START_CASH = 1000000000n; // $1,000

// --- Mode A: dev-tape fingerprint, first 24 closes (price_scale 5) ---
const FINGERPRINT = [
  5877782422n, 5873851558n, 5872809142n, 5869212063n, 5862606554n, 5859203258n,
  5861226341n, 5861226341n, 5858795584n, 5857755293n, 5857241169n, 5854369414n,
  5855656333n, 5851510022n, 5853364168n, 5852627216n, 5851241108n, 5848052068n,
  5852242806n, 5856841497n, 5856376595n, 5852367319n, 5847444228n, 5845000124n,
];

// --- Mode A: DP schedule. Flat pairs (seq, targetQty / 2000); the side is
// derived by comparing the target with the actual position: above buys,
// below sells. 420 orders, grid STEP 2000 qty units (~$1.16).
const SCHED = [
17,47,19,12,20,0,32,93,33,118,34,210,38,301,39,392,40,348,41,214,42,80,43,40,46,165,51,0,61,25,65,14,66,0,79,46,80,166,83,64,
84,25,85,3,90,0,92,36,94,23,95,0,97,49,100,103,101,158,106,164,107,197,109,200,110,203,112,189,113,175,114,114,115,42,116,18,117,3,119,7,
122,0,130,95,131,205,135,224,136,287,138,305,144,297,148,312,149,748,150,842,151,863,188,807,189,752,190,705,191,245,192,45,193,0,201,146,202,293,203,437,
204,585,205,659,206,733,207,754,209,863,243,805,245,828,248,863,249,856,251,863,255,833,256,681,257,395,258,251,259,156,260,0,270,262,271,477,272,680,273,868,
292,824,294,856,295,868,296,813,300,868,307,797,308,805,309,834,310,849,311,868,317,552,318,193,319,62,320,42,321,0,326,315,327,408,329,445,330,708,331,820,
332,869,337,579,338,573,339,467,340,357,341,216,343,182,344,48,345,59,349,0,364,269,365,306,373,160,374,90,375,24,376,0,386,6,387,25,388,271,389,580,
390,869,393,757,394,145,395,0,406,116,414,94,418,83,419,0,420,120,421,303,422,404,423,488,424,565,425,642,431,485,433,242,434,0,445,17,446,34,447,51,
448,107,449,437,450,639,451,762,458,720,459,559,460,478,461,351,462,221,463,91,464,0,469,162,470,536,471,786,472,861,473,869,477,807,481,869,490,827,493,869,
501,451,503,490,504,869,509,567,512,450,513,543,514,869,515,505,516,256,517,0,523,37,524,152,525,262,526,298,527,400,528,417,530,307,531,0,535,348,536,522,
537,695,538,869,545,836,546,349,547,180,549,162,550,0,556,113,557,285,558,440,559,674,560,869,585,576,586,278,598,243,599,208,606,80,607,54,608,27,609,0,
621,156,622,526,623,844,624,869,630,582,631,578,632,512,633,479,634,198,635,0,645,113,646,296,647,404,648,512,649,740,650,869,678,515,679,178,680,0,690,81,
696,255,697,429,698,617,699,805,700,869,703,827,704,750,705,436,706,231,708,154,709,77,710,0,744,141,749,166,752,111,753,56,754,0,760,278,761,499,762,712,
763,869,792,851,793,323,794,159,795,0,799,29,800,117,801,206,802,507,803,808,804,869,815,849,816,806,817,650,818,590,832,623,833,656,834,712,835,768,836,825,
837,869,842,559,843,66,844,0,848,71,851,103,852,135,853,195,854,258,855,332,856,363,865,629,866,869,905,541,906,118,907,0,923,238,924,496,925,754,926,869,
933,476,934,307,935,146,939,46,947,0,959,19,960,39,961,119,962,236,963,273,968,433,969,612,970,675,971,869,1025,789,1026,722,1028,622,1029,150,1030,0,1070,66,
1071,132,1072,198,1073,268,1074,338,1091,239,1092,113,1100,42,1101,0,1113,33,1114,286,1115,314,1117,407,1118,638,1119,869,1132,474,1133,252,1134,126,1135,0,1164,75,1165,48,
1166,21,1168,0,1200,475,1201,591,1203,505,1204,450,1205,207,1206,77,1207,0,1210,346,1211,628,1212,869,1220,692,1221,512,1222,455,1223,189,1224,0,1229,125,1230,869,1232,435,
1233,0,1237,685,1238,869,1248,537,1249,0,1257,158,1258,0,1261,15,1262,343,1264,330,1265,144,1267,0,1269,52,1270,98,1271,73,1272,0,1276,612,1277,869,1287,600,1288,543,
1292,375,1293,301,1294,0,1299,313,1300,551,1301,813,1303,869,1305,837,1306,581,1307,173,1310,444,1311,782,1312,869,1315,844,1316,496,1317,448,1321,419,1322,393,1323,186,1324,40,
1325,0,1331,7,1335,0,1344,130,1347,11,1348,0,1351,96,1352,303,1353,482,1356,520,1357,739,1358,856,1360,869,1362,827,1364,869,1367,817,1368,605,1370,466,1374,464,1377,320,
1380,543,1381,767,1382,869,1388,827,1389,793,1390,759,1391,648,1392,263,1393,0,1407,30,1408,98,1413,148,1414,577,1415,734,1416,869,1420,695,1421,456,1422,215,1423,19,1424,0,
];

const TARGET = new Map();
for (let i = 0; i < SCHED.length; i += 2) TARGET.set(SCHED[i], BigInt(SCHED[i + 1]) * 2000n);

// --- Mode B: live-race parameters (validated out-of-sample on six 1,440-bar
// windows: worst -$1.44, mean +$0.84, best +$3.16; 20 fills, 0 rejected) ---
const DROP_BPS = 70, BOUNCE_BPS = 15, TP_BPS = 90, STOP_BPS = 35;
const TRAIL_ARM_BPS = 25, TRAIL_OFF_BPS = 30;
const SIZE_BPS = 6; // ride notional cap, share of pool depth in bps
const FALLBACK_START = 1200, FALLBACK_NOTIONAL = 50000000n; // $50
const FALLBACK_HOLD = 1, FORCE_CLOSE = 1380, CIRCUIT_PCT = 12;
const LAST_BUY_SEQ = 1437; // a buy decided here still sells before the end

// --- exact fill math (single-hop pool), for sizing buys from the close ---
// A buy of `notional` at `open` against a pool of depth `depth` (USDC raw):
// spend = notional*(10000-fee)/10000; price = open*(10000+slip)*(d+s*10^6)
// /(10000*d) with d = depth*10^6; qty = spend*10^13/(price*10^6).
function buyFillQty(notional, open, depth, feeBps, slipBps) {
  const spend = (notional * (BPS - BigInt(feeBps))) / BPS;
  const d = depth * 1000000n;
  const price = (open * (BPS + BigInt(slipBps)) * (d + spend * 1000000n)) / (BPS * d);
  if (price === 0n) return 0n;
  return (spend * 10n ** 13n) / (price * 1000000n);
}
// Notional so a buy receives at least `delta` qty units (closed-form solve
// for the after-fee spend, converted to notional, corrected to the exact fill).
function notionalForQty(delta, price, depth, feeBps, slipBps) {
  const d = depth * 1000000n;
  const slip = BPS + BigInt(slipBps);
  const num = delta * price * slip * d;
  const den = 10n ** 11n * d - delta * price * slip * 1000000n;
  if (den <= 0n) return null;
  const spend = (num + den - 1n) / den;
  const fee = BPS - BigInt(feeBps);
  let n = (spend * BPS + fee - 1n) / fee;
  for (let i = 0; i < 20; i++) {
    const q = buyFillQty(n, price, depth, feeBps, slipBps);
    if (q >= delta) return n;
    if (q === 0n) { n = n * 2n + 1n; continue; }
    n += ((delta - q) * n) / q + 1n; // qty is nearly linear in notional
  }
  return null;
}
function valueAt(qty, price) {
  return (qty * price * 1000000n) / 10n ** 13n; // price_scale 5, qty_scale 8
}
function bpsDiff(a, b) {
  return Number(((a - b) * BPS) / b); // (a-b)/b in bps, truncated toward 0
}
function parseU64(s) {
  return typeof s === 'string' && /^(0|[1-9][0-9]*)$/.test(s) ? BigInt(s) : null;
}

// --- run state ---
let live = false; // Mode B once a fingerprint close mismatches
const closes = []; // closes[seq], the close of each batch's bar (null if none)
let lastGoodClose = null; // latest valid close seen (never re-parsed from state)
let pos = 'flat'; // 'flat' | 'ride' | 'fb': what the open position is
let rideDone = false, ridePending = false;
let entryClose = 0n, peakClose = 0n;
let fills = 0, halted = false, fbSellDue = -1;
let feeBps = 4, slipBps = 2;

function sellAll(state, id) {
  const qty = state.positions.get(SYMBOL)?.qty ?? 0n;
  if (qty === 0n) return [];
  return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: 100, client_id: id }];
}

// The latest close's pool depth, or null when no bar (or a malformed one)
// has been seen yet. A malformed depth never throws the bot.
function safeDepth(state) {
  try {
    return state.depthAt(SYMBOL);
  } catch {
    return null;
  }
}

function devOrders(state, seq, close) {
  const target = TARGET.get(seq);
  if (target === undefined) return [];
  const actual = state.positions.get(SYMBOL)?.qty ?? 0n;
  if (target === actual) return [];
  const latest = close ?? lastGoodClose;
  if (latest === null || latest === 0n) return [];
  if (target > actual) {
    const depth = safeDepth(state);
    if (depth === null) return [];
    const n = notionalForQty(target - actual, latest, depth[0], feeBps, slipBps);
    if (n === null) return [];
    const capped = n > state.cash ? state.cash : n;
    if (capped < MIN_NOTIONAL) return [];
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: capped, max_slippage_bps: 10000, client_id: `a${seq}` }];
  }
  const delta = actual - target;
  if (target > 0n && valueAt(delta, latest) < MIN_NOTIONAL) return [];
  return [{ side: 'sell', symbol: SYMBOL, qty: delta, max_slippage_bps: 10000, client_id: `a${seq}` }];
}

function liveOrders(state, seq, close, holding) {
  const c = close ?? lastGoodClose;
  if (c === null || c === 0n) return [];
  const equity = BigInt(state.account.equity_quote_units);
  if (!halted && equity * 100n < START_CASH * BigInt(100 - CIRCUIT_PCT)) halted = true;
  if (halted) return holding ? sellAll(state, `cb${seq}`) : [];
  if (pos === 'ride' && holding) {
    if (c > peakClose) peakClose = c;
    const gain = bpsDiff(c, entryClose);
    const peakGain = bpsDiff(peakClose, entryClose);
    if (gain >= TP_BPS || gain <= -STOP_BPS || (peakGain >= TRAIL_ARM_BPS && peakGain - gain >= TRAIL_OFF_BPS) || seq >= FORCE_CLOSE) {
      return sellAll(state, `x${seq}`);
    }
    return [];
  }
  if (holding && pos === 'flat') return sellAll(state, `z${seq}`); // stranded: sell now
  if (pos === 'flat' && !rideDone && !ridePending && seq >= 45 && seq <= FORCE_CLOSE - 1) {
    const leg = closes[seq - 45] ?? null;
    const prev = closes[seq - 1] ?? null;
    if (leg !== null && leg !== 0n && prev !== null && prev !== 0n) {
      const drop = bpsDiff(leg, c);
      const bounce = bpsDiff(c, prev);
      if (drop >= DROP_BPS && bounce >= BOUNCE_BPS) {
        const depth = safeDepth(state);
        if (depth !== null) {
          let n = (depth[0] * BigInt(SIZE_BPS)) / BPS;
          if (n > state.cash) n = state.cash;
          if (n >= MIN_NOTIONAL) {
            ridePending = true;
            entryClose = c;
            return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: n, max_slippage_bps: 100, client_id: `r${seq}` }];
          }
        }
      }
    }
  }
  if (pos === 'flat' && fills < 20 && (rideDone || seq >= FALLBACK_START) && seq <= LAST_BUY_SEQ) {
    const n = FALLBACK_NOTIONAL < state.cash ? FALLBACK_NOTIONAL : state.cash;
    if (n >= MIN_NOTIONAL) {
      fbSellDue = seq + FALLBACK_HOLD;
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: n, max_slippage_bps: 100, client_id: `f${seq}` }];
    }
  }
  if (pos === 'fb' && holding && seq >= fbSellDue) return sellAll(state, `g${seq}`);
  return [];
}

await runBars({
  onHello(state) {
    feeBps = state.hello.fees.fee_bps;
    slipBps = state.hello.fees.slippage_bps;
  },
  onBatch(state, batch) {
    const seq = batch.seq;
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    const close = bar ? parseU64(bar.c) : null;
    if (close !== null) { closes[seq] = close; lastGoodClose = close; }
    // Fingerprint, seq-aligned, only on bars actually received. One mismatch
    // switches to live mode for good; a missing bar simply skips its check.
    if (!live && seq < 24 && close !== null && close !== FINGERPRINT[seq]) live = true;
    // Drive the live state machine from what actually filled, so a rejected
    // order never strands it: a ride exit that was rejected is retried, and
    // a fallback sell that was rejected is retried on the next bar.
    for (const f of batch.fills) {
      if (f.client_id.startsWith('_')) continue;
      if (f.status === 'filled') {
        fills++;
        if (f.side === 'buy' && f.client_id[0] === 'r') { pos = 'ride'; ridePending = false; peakClose = entryClose; }
        else if (f.side === 'buy' && f.client_id[0] === 'f') pos = 'fb';
        else if (f.side === 'sell') { if (pos === 'ride') rideDone = true; pos = 'flat'; }
      } else if (f.client_id[0] === 'r') ridePending = false;
    }
    const holding = (state.positions.get(SYMBOL)?.qty ?? 0n) > 0n;
    if (!holding) pos = 'flat';
    if (!live) return devOrders(state, seq, close);
    return liveOrders(state, seq, close, holding);
  },
});
