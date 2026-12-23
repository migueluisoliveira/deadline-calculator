// A second, slower way to the same dates, written separately and sharing nothing with src/:
// dates are text in a long list that comes from Date in UTC, Easter from Gauss's method instead of a formula in src,
// and the lengths are typed again by hand from the articles.

const cache = new Map<number, Set<string>>();
const p2 = (n: number) => String(n).padStart(2, "0");
const days: string[] = [];
const index = new Map<string, number>();
for (let t = Date.UTC(2015, 0, 1); t < Date.UTC(2062, 0, 1); t += 864e5) {
  const s = new Date(t).toISOString().slice(0, 10);
  index.set(s, days.push(s) - 1);
}
const plus = (s: string, n: number) => days[index.get(s)! + n]!;

export function gaussEaster(y: number): string {
  const k = Math.floor(y / 100);
  const M = (15 - Math.floor((13 + 8 * k) / 25) + k - Math.floor(k / 4)) % 30;
  const N = (4 + k - Math.floor(k / 4)) % 7;
  const d = (19 * (y % 19) + M) % 30;
  const e = (2 * (y % 4) + 4 * (y % 7) + 6 * d + N) % 7;
  if (d === 29 && e === 6) return `${y}-04-19`;
  if (d === 28 && e === 6 && (11 * M + 11) % 30 < 19) return `${y}-04-18`;
  return plus(`${y}-03-22`, d + e);
}

function holidays(y: number): Set<string> {
  let set = cache.get(y);
  if (!set) {
    const e = gaussEaster(y);
    set = new Set(["01-01", "04-25", "05-01", "06-10", "08-15", "10-05", "11-01", "12-01", "12-08", "12-25"].map((d) => `${y}-${d}`));
    for (const n of [-2, 0, 60]) set.add(plus(e, n));
    cache.set(y, set);
  }
  return set;
}

const isHoliday = (s: string) => holidays(Number(s.slice(0, 4))).has(s);
const wd = (s: string) => (index.get(s)! + 4) % 7; // the list starts on 1 January 2015, a Thursday

const known = new Map<string, boolean>();
function inCourtHolidays(s: string): boolean {
  let is = known.get(s);
  if (is === undefined) known.set(s, (is = lookUp(s)));
  return is;
}

function lookUp(s: string): boolean {
  const md = s.slice(5);
  if (md >= "12-22" || md <= "01-03" || (md >= "07-16" && md <= "08-31")) return true;
  if (md < "03-10" || md > "05-01") return false;
  const e = gaussEaster(Number(s.slice(0, 4)));
  return s >= plus(e, -7) && s <= plus(e, 1);
}

type Kind = "court" | "urgent" | "act" | "action" | "letter";

/** [number, unit, kind] */
export const LENGTHS: Record<string, [number, "d" | "m", Kind]> = {
  defence: [30, "d", "court"],
  "civil-appeal": [30, "d", "court"],
  "enforcement-opposition": [20, "d", "court"],
  "civil-general": [10, "d", "court"],
  "payment-order-opposition": [15, "d", "court"],
  "criminal-appeal": [30, "d", "court"],
  "criminal-general": [10, "d", "court"],
  "labour-appeal": [30, "d", "court"],
  "administrative-appeal": [30, "d", "court"],
  dismissal: [60, "d", "action"],
  "collective-dismissal": [6, "m", "action"],
  "administrative-act": [3, "m", "act"],
  tender: [1, "m", "action"],
  "labour-claims": [12, "m", "action"],
  damages: [36, "m", "action"],
  "limitation-general": [240, "m", "action"],
  "limitation-periodic": [60, "m", "action"],
  "defect-goods": [30, "d", "letter"],
  "defect-building": [12, "m", "letter"],
};

export function slowEnd(event: string, n: number, unit: "d" | "m", kind: Kind): string {
  let s = event;
  if (unit === "m") {
    let [y, m] = event.split("-").map(Number) as [number, number];
    for (let i = 0; i < n; i++) if (++m === 13) { m = 1; y++; }
    let d = Number(event.slice(8));
    // Try the day itself, then the one before it, until the month has it.
    while (plus(`${y}-${p2(m)}-01`, d - 1).slice(5, 7) !== p2(m)) d--;
    s = `${y}-${p2(m)}-${p2(d)}`;
  } else {
    for (let left = n; left > 0; ) {
      s = plus(s, 1);
      if (!(kind === "court" && inCourtHolidays(s))) left--;
    }
  }
  const shut = (d: string): boolean => {
    if (isHoliday(d) || wd(d) === 0) return true;
    if (kind === "action" || kind === "letter") return false;
    if (wd(d) === 6) return true;
    return kind === "act" && inCourtHolidays(d);
  };
  while (shut(s)) s = plus(s, 1);
  return s;
}
