/**
 * Work out the real storages behind a set of shares.
 *
 * Unraid reports one size per share. A share that may use both the array and a
 * pool reports the two added together, which looks like a third, larger disk.
 * Such a group is recognised because both its size and its free space equal the
 * sum of other groups, and it is folded into them instead of being shown.
 *
 * @param {{name: string, total: number, free: number}[]} shares
 */
export function findStores(shares) {
  const groups = [];
  for (const s of shares) {
    // Free space drifts between two reads on a busy server, so allow some slack.
    const same = groups.find((g) => g.total === s.total && Math.abs(g.free - s.free) <= s.total / 1000);
    if (same) same.shares.push(s.name); else groups.push({ total: s.total, free: s.free, shares: [s.name] });
  }
  groups.sort((a, b) => a.total - b.total);

  const stores = [];
  const parts = new Map(); // group -> the real stores it is made of
  for (const g of groups) {
    const slack = g.total / 200;
    const sum = g.total > 0 && combinations(stores).find((c) =>
      Math.abs(c.reduce((n, x) => n + x.total, 0) - g.total) <= slack
      && Math.abs(c.reduce((n, x) => n + x.free, 0) - g.free) <= slack);
    if (sum) parts.set(g, sum); else { stores.push(g); parts.set(g, [g]); }
  }
  stores.sort((a, b) => b.total - a.total);
  const on = Object.fromEntries(groups.flatMap((g) => g.shares.map((s) => [s, stores.flatMap((x, i) => (parts.get(g).includes(x) ? i : []))])));
  return { stores, on, combined: stores.length < groups.length };
}

/** Every choice of two or more stores. */
function combinations(stores) {
  const list = stores.slice(-10), out = [];
  for (let bits = 1; bits < 1 << list.length; bits++) {
    const c = list.filter((_, i) => bits & (1 << i));
    if (c.length > 1) out.push(c);
  }
  return out.sort((a, b) => a.length - b.length);
}
