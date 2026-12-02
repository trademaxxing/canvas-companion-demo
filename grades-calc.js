// Grade math shared by the dashboard (in the browser) and the server/tools.
// Mirrors how Canvas computes a course grade: weighted groups (rescaled to the
// groups that have grades) or total points, with "drop lowest" rules.

export const DEFAULT_SCHEME = [['A', 94], ['A-', 90], ['B+', 87], ['B', 84], ['B-', 80], ['C+', 77], ['C', 74], ['C-', 70], ['D+', 67], ['D', 64], ['D-', 61], ['F', 0]];

export function letterFor(pct, scheme = DEFAULT_SCHEME) {
  if (pct == null || isNaN(pct)) return null;
  for (const [name, min] of scheme) if (pct >= min - 1e-9) return name;
  return scheme[scheme.length - 1][0];
}

/**
 * course: { weighted, groups: [{ id, name, weight, rules: { drop_lowest, drop_highest, never_drop } }] }
 * items:  [{ key, title, groupId, points, score, excused, omit, due }]
 * overrides: { [key]: percent } hypothetical scores for ungraded items
 * assumeRest: 'ignore' (only graded count, like Canvas "current") | 'group' (ungraded count at their group's average)
 */
export function computeGrade(course, items, { overrides = {}, assumeRest = 'ignore' } = {}) {
  const groups = (course.groups || []).map(g => ({ ...g, items: [] }));
  const byId = new Map(groups.map(g => [String(g.id), g]));
  const other = { id: 'other', name: 'Other', weight: 0, rules: {}, items: [] };
  for (const it of items) {
    if (it.omit) continue;
    (byId.get(String(it.groupId)) || other).items.push(it);
  }
  if (other.items.length) groups.push(other);

  const result = { groups: [], weighted: !!course.weighted };
  let wSum = 0, wScore = 0, ptsEarned = 0, ptsPossible = 0;
  for (const g of groups) {
    // Scored entries: real grades, hypothetical overrides, or (optionally) the group's average.
    const graded = [], remaining = [];
    for (const it of g.items) {
      if (it.excused) continue;
      // An override wins over a real score, so "what if my attendance were 100%" works on graded items too.
      if (overrides[it.key] != null) graded.push({ ...it, earned: (overrides[it.key] / 100) * (it.points || 0), possible: it.points || 0, hypothetical: true });
      else if (it.score != null) graded.push({ ...it, earned: it.score, possible: it.points || 0 });
      else remaining.push(it);
    }
    // Drop lowest/highest by percentage (never-drop items are kept).
    const never = new Set((g.rules?.never_drop || []).map(String));
    const droppable = graded.filter(x => x.possible > 0 && !never.has(String(x.canvasId)));
    const pct = x => x.earned / x.possible;
    let dropped = [];
    const dl = g.rules?.drop_lowest || 0, dh = g.rules?.drop_highest || 0;
    if (dl && droppable.length > dl) dropped = dropped.concat([...droppable].sort((a, b) => pct(a) - pct(b)).slice(0, dl));
    if (dh && droppable.length - dropped.length > dh) dropped = dropped.concat([...droppable].filter(x => !dropped.includes(x)).sort((a, b) => pct(b) - pct(a)).slice(0, dh));
    const kept = graded.filter(x => !dropped.includes(x));
    let earned = kept.reduce((s, x) => s + x.earned, 0);
    let possible = kept.reduce((s, x) => s + x.possible, 0);
    const avg = possible > 0 ? earned / possible : null;
    if (assumeRest === 'group' && avg != null) {
      for (const it of remaining) { earned += avg * (it.points || 0); possible += it.points || 0; }
    }
    const gPct = possible > 0 ? (earned / possible) * 100 : null;
    result.groups.push({ id: g.id, name: g.name, weight: g.weight || 0, pct: gPct, earned, possible, graded: graded.length, dropped: dropped.map(d => d.title), remaining: remaining.map(r => ({ key: r.key, title: r.title, points: r.points, due: r.due })), rules: g.rules || {} });
    if (course.weighted) {
      if (gPct != null && (g.weight || 0) > 0) { wSum += g.weight; wScore += g.weight * gPct / 100; }
    } else { ptsEarned += earned; ptsPossible += possible; }
  }
  if (course.weighted) result.percent = wSum > 0 ? (wSum < 100 ? wScore * 100 / wSum : wScore) : null;
  else result.percent = ptsPossible > 0 ? (ptsEarned / ptsPossible) * 100 : null;
  return result;
}

/**
 * The score needed on one remaining item to finish at or above `targetPct`,
 * assuming everything else still ungraded comes in at its group's current average.
 * Returns a percent (can be > 100 = not reachable, or <= 0 = already safe).
 */
export function neededOn(course, items, key, targetPct, overrides = {}) {
  const at = x => computeGrade(course, items, { overrides: { ...overrides, [key]: x }, assumeRest: 'group' }).percent ?? 0;
  if (at(0) >= targetPct) return 0;
  if (at(150) < targetPct) return Infinity;
  let lo = 0, hi = 150;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (at(mid) >= targetPct) hi = mid; else lo = mid; }
  return hi;
}

// --- Attendance -------------------------------------------------------------------

/** Canvas Roll Call, or anything called attendance / participation (item or category). */
export function isAttendance(item, groupName = '') {
  return /attendance|roll call/i.test(item.title || '') || /attendance/i.test(groupName || '');
}

/**
 * Syllabus attendance rules, applied after the grade is calculated.
 * rule: { text, free (absences allowed before it applies), type: 'percent' | 'letter' | 'fail', amount, each }
 *   percent: take `amount` percentage points off the final grade
 *   letter:  lower the final grade by `amount` letter steps (B+ -> B is one step)
 *   fail:    the course grade becomes F
 *   each:    apply again for every absence past `free` (otherwise once)
 */
export function applyAttendanceRules(percent, rules, absences, scheme = DEFAULT_SCHEME) {
  const out = { percent, letter: letterFor(percent, scheme), penalties: [] };
  if (percent == null) return out;
  let steps = 0, fail = false;
  for (const r of rules || []) {
    const over = absences - (Number(r.free) || 0);
    if (over <= 0) continue;
    const times = r.each ? over : 1;
    if (r.type === 'fail') { fail = true; out.penalties.push({ rule: r, effect: 'course grade becomes F' }); }
    else if (r.type === 'letter') { steps += (Number(r.amount) || 1) * times; out.penalties.push({ rule: r, effect: `${(Number(r.amount) || 1) * times} letter step${(Number(r.amount) || 1) * times === 1 ? '' : 's'} lower` }); }
    else { const pts = (Number(r.amount) || 0) * times; out.percent -= pts; out.penalties.push({ rule: r, effect: `${pts} point${pts === 1 ? '' : 's'} off` }); }
  }
  out.letter = letterFor(out.percent, scheme);
  if (steps) { const i = scheme.findIndex(([n]) => n === out.letter); out.letter = scheme[Math.min(scheme.length - 1, i + steps)][0]; }
  if (fail) out.letter = scheme[scheme.length - 1][0];
  return out;
}

/** What the next absence would trigger (for the Today warning). */
export function nextAbsencePenalty(rules, absences) {
  return (rules || []).filter(r => absences + 1 > (Number(r.free) || 0) && (r.each || absences <= (Number(r.free) || 0)));
}

/**
 * Attendance score at the end of the term if you miss `missMore` of the classes left.
 * Uses the share of classes attended so far (Roll Call's percentage) and the class count.
 */
export function projectedAttendance(currentPct, sessions, missMore = 0) {
  const past = sessions?.past || 0, left = sessions?.left || 0;
  if (currentPct == null || past + left === 0) return null;
  const attended = (currentPct / 100) * past + Math.max(0, left - missMore);
  return Math.max(0, Math.min(100, (attended / (past + left)) * 100));
}

/** Overrides that set every attendance item that counts to `pct`. */
export function attendanceOverrides(att, pct) {
  return Object.fromEntries((att?.items || []).filter(i => i.counts).map(i => [i.key, pct]));
}
