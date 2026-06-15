// lib/trading.js — Forex constants + pip / R:R / analytics math

export const PAIRS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'USDCAD', 'AUDUSD', 'NZDUSD',
  'EURGBP', 'EURJPY', 'GBPJPY', 'EURCHF', 'AUDJPY', 'CHFJPY', 'EURAUD',
  'EURCAD', 'GBPCHF', 'GBPCAD', 'AUDCAD', 'AUDNZD', 'NZDJPY', 'XAUUSD',
];

// JPY pairs use 2-decimal pip; XAU (gold) uses 1.0; everything else 4-decimal.
export function pipSize(pair) {
  if (pair.endsWith('JPY')) return 0.01;
  if (pair.startsWith('XAU')) return 0.1;
  return 0.0001;
}

export function pips(pair, from, to) {
  return Number(((to - from) / pipSize(pair)).toFixed(1));
}

// Planned reward:risk from entry / SL / TP.
export function plannedRR(entry, sl, tp) {
  const risk = Math.abs(entry - sl);
  const reward = Math.abs(tp - entry);
  if (!risk) return 0;
  return Number((reward / risk).toFixed(2));
}

// Validate SL/TP sit on the correct side for the direction.
export function validateLevels({ direction, entry, sl, tp }) {
  const errors = [];
  if (direction === 'long') {
    if (sl >= entry) errors.push('For a long, stop loss must be below entry.');
    if (tp <= entry) errors.push('For a long, take profit must be above entry.');
  } else {
    if (sl <= entry) errors.push('For a short, stop loss must be above entry.');
    if (tp >= entry) errors.push('For a short, take profit must be below entry.');
  }
  return errors;
}

// Pips earned/lost once a trade is closed at exit_price.
export function realizedPips(pair, direction, entry, exit) {
  const raw = pips(pair, entry, exit);
  return direction === 'long' ? raw : -raw;
}

// Aggregate a list of closed trades into a performance summary.
export function summarize(trades) {
  const closed = trades.filter((t) => t.status !== 'open');
  const wins = closed.filter((t) => t.status === 'win');
  const losses = closed.filter((t) => t.status === 'loss');
  const totalPips = closed.reduce((s, t) => s + (Number(t.pips) || 0), 0);

  const grossWin = wins.reduce((s, t) => s + (Number(t.pips) || 0), 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + (Number(t.pips) || 0), 0));

  const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
  const avgWin = wins.length ? grossWin / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;
  const expectancy = closed.length
    ? (winRate / 100) * avgWin - (1 - winRate / 100) * avgLoss
    : 0;
  const profitFactor = grossLoss ? grossWin / grossLoss : grossWin ? Infinity : 0;
  const avgRR = closed.length
    ? closed.reduce((s, t) => s + (Number(t.rr_planned) || 0), 0) / closed.length
    : 0;

  return {
    total: trades.length,
    open: trades.length - closed.length,
    closed: closed.length,
    wins: wins.length,
    losses: losses.length,
    winRate: Number(winRate.toFixed(1)),
    totalPips: Number(totalPips.toFixed(1)),
    avgWin: Number(avgWin.toFixed(1)),
    avgLoss: Number(avgLoss.toFixed(1)),
    expectancy: Number(expectancy.toFixed(2)),
    profitFactor: profitFactor === Infinity ? '∞' : Number(profitFactor.toFixed(2)),
    avgRR: Number(avgRR.toFixed(2)),
  };
}

// Running equity curve (cumulative pips) for charting.
export function equityCurve(trades) {
  const closed = trades
    .filter((t) => t.status !== 'open' && t.closed_at)
    .sort((a, b) => new Date(a.closed_at) - new Date(b.closed_at));
  let cum = 0;
  return closed.map((t, i) => {
    cum += Number(t.pips) || 0;
    return { n: i + 1, cumPips: Number(cum.toFixed(1)), date: t.closed_at };
  });
}

// ---- R-multiple performance (for students using TP/SL/BE labels) ----
// TP = +planned R:R, SL = -1, BE = 0. Open trades contribute nothing.
export function rMultiple(trade) {
  if (trade.status === 'win') return Number(trade.rr_planned) || 0;
  if (trade.status === 'loss') return -1;
  if (trade.status === 'breakeven') return 0;
  return null; // open
}

// Cumulative R curve over closed trades, oldest first.
export function rCurve(trades) {
  const closed = trades
    .filter((t) => t.status !== 'open' && t.closed_at)
    .sort((a, b) => new Date(a.closed_at) - new Date(b.closed_at));
  let cum = 0;
  return closed.map((t, i) => {
    cum += rMultiple(t) || 0;
    return { n: i + 1, cumR: Number(cum.toFixed(2)), date: t.closed_at };
  });
}

// Per-day net R, keyed by YYYY-MM-DD, for the calendar heatmap.
export function dailyR(trades) {
  const map = {};
  trades
    .filter((t) => t.status !== 'open' && t.closed_at)
    .forEach((t) => {
      const day = new Date(t.closed_at).toISOString().slice(0, 10);
      map[day] = (map[day] || 0) + (rMultiple(t) || 0);
    });
  return map;
}

// Dollar P&L for a trade: Win = +Risk x R:R, Loss = -Risk, BE = 0.
export function pnlDollar(trade) {
  const risk = Number(trade.risk_amount) || 0;
  const rr = Number(trade.rr_planned) || 0;
  if (trade.status === 'win') return Number((risk * rr).toFixed(2));
  if (trade.status === 'loss') return Number((-risk).toFixed(2));
  return 0; // breakeven or open
}

// Per-day net $ P&L, keyed by YYYY-MM-DD, for the calendar.
export function dailyPnl(trades) {
  const map = {};
  trades
    .filter((t) => t.status !== 'open' && t.closed_at)
    .forEach((t) => {
      const day = new Date(t.closed_at).toISOString().slice(0, 10);
      map[day] = (map[day] || 0) + pnlDollar(t);
    });
  return map;
}

// Net total $ P&L across all closed trades.
export function netPnl(trades) {
  return Number(
    trades.reduce((sum, t) => sum + (pnlDollar(t)), 0).toFixed(2)
  );
}

// Max drawdown in $ from the running cumulative P&L curve.
export function maxDrawdown(trades) {
  const closed = trades
    .filter((t) => t.status !== 'open' && t.closed_at)
    .sort((a, b) => new Date(a.closed_at) - new Date(b.closed_at));
  let peak = 0, cum = 0, maxDD = 0;
  closed.forEach((t) => {
    cum += pnlDollar(t);
    if (cum > peak) peak = cum;
    const dd = cum - peak; // negative or 0
    if (dd < maxDD) maxDD = dd;
  });
  return Number(maxDD.toFixed(2));
}

// Average win $ and average loss $ (loss as positive magnitude).
export function avgWinLoss(trades) {
  const wins = trades.filter((t) => t.status === 'win');
  const losses = trades.filter((t) => t.status === 'loss');
  const aw = wins.length
    ? wins.reduce((s, t) => s + pnlDollar(t), 0) / wins.length
    : 0;
  const al = losses.length
    ? Math.abs(losses.reduce((s, t) => s + pnlDollar(t), 0)) / losses.length
    : 0;
  return { avgWin: Number(aw.toFixed(2)), avgLoss: Number(al.toFixed(2)) };
}

// A 0-100 "JournalX score" from normalized metrics (radar + headline).
export function journalScore(trades) {
  const sm = summarize(trades);
  const { avgWin, avgLoss } = avgWinLoss(trades);
  const winPct = sm.winRate; // 0-100
  const pf = sm.profitFactor === '∞' ? 3 : Number(sm.profitFactor) || 0;
  const profitFactorScore = Math.min(pf / 3, 1) * 100; // cap pf at 3
  const consistency = (() => {
    // fewer big swings = more consistent; use win/loss balance proxy
    if (!avgLoss) return winPct; // no losses
    const ratio = avgWin / avgLoss;
    return Math.min(ratio / 2, 1) * 100;
  })();
  const dd = Math.abs(maxDrawdown(trades));
  const net = netPnl(trades);
  const ddScore = net > 0 ? Math.max(0, 100 - (dd / (net + dd || 1)) * 100) : 20;
  const avgWLScore = avgLoss ? Math.min(avgWin / avgLoss / 2, 1) * 100 : 80;
  // recovery factor = net profit / max drawdown (capped, normalized)
  const recovery = dd > 0 ? Math.min(net / dd / 3, 1) * 100 : net > 0 ? 100 : 0;

  const axes = {
    'Win %': Math.round(winPct),
    'Profit factor': Math.round(profitFactorScore),
    'Avg win/loss': Math.round(avgWLScore),
    'Recovery factor': Math.round(Math.max(0, recovery)),
    'Max drawdown': Math.round(ddScore),
    Consistency: Math.round(consistency),
  };
  const overall = Math.round(
    Object.values(axes).reduce((a, b) => a + b, 0) / Object.keys(axes).length
  );
  return { axes, overall };
}

// Per-month net $ P&L, keyed by 'YYYY-MM', for the monthly bar chart.
export function monthlyPnl(trades) {
  const map = {};
  trades
    .filter((t) => t.status !== 'open' && t.closed_at)
    .forEach((t) => {
      const m = new Date(t.closed_at).toISOString().slice(0, 7); // YYYY-MM
      map[m] = (map[m] || 0) + pnlDollar(t);
    });
  return map;
}