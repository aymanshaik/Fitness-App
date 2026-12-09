// Geometry QA for every exercise animation.
global.window = undefined;

require(require('path').join(__dirname,'../figures.js'));
const F = globalThis.Figures;
const pts = ['hip','shoulder','head','ne','nh','fe','fh','nk','na','fk','fa','ntoe','ftoe'];
const R = { head: 9.5, hip: 7, shoulder: 7, ne: 4.5, nh: 4, fe: 4.5, fh: 4, nk: 5, fk: 5, na: 4, fa: 4, ntoe: 3, ftoe: 3 };
const report = [];
for (const k of F.list()) {
  const ex = F.get(k); F._prep(k);
  const issues = [];
  const N = 41; let prev = null;
  const floorY = {}; // track grounded points
  // which points sit on the floor in pose A (standing feet etc)
  const a0 = F._frame(k, 0, 0);
  const grounded = pts.filter(p => a0[p][1] - (R[p]||0) < 3 && a0[p][1] < 14);
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const s = F._frame(k, t, t);
    // 1. nothing below the floor (allow 2px for stroke)
    pts.forEach(p => { const low = s[p][1] - (R[p] || 0); if (low < -3) issues.push(`${p} below floor by ${(-low).toFixed(1)} at t=${t.toFixed(2)}`); });
    // 2. no sudden jumps between consecutive frames (long-way swings)
    if (prev) pts.forEach(p => { const d = Math.hypot(s[p][0] - prev[p][0], s[p][1] - prev[p][1]); if (d > 12) issues.push(`${p} jumps ${d.toFixed(1)}px between frames near t=${t.toFixed(2)}`); });
    // 3. grounded points should stay put (feet that start on the floor stay planted), unless the move lifts them
    // 4. pinned hands
    if (ex.pinHands) ['nh','fh'].forEach(p => { const d = Math.hypot(s[p][0] - ex['_' + p][0], s[p][1] - ex['_' + p][1]); if (d > 1.5) issues.push(`${p} slips off pin by ${d.toFixed(1)} at t=${t.toFixed(2)}`); });
    // 5. limb lengths (IK clamp) and IK unreachable targets
    const len = (a, b) => Math.hypot(s[a][0] - s[b][0], s[a][1] - s[b][1]);
    [['shoulder','ne',26],['ne','nh',24],['hip','nk',36],['nk','na',36],['hip','fk',36],['fk','fa',36]].forEach(([a,b,L]) => { if (Math.abs(len(a,b) - L) > 0.6) issues.push(`${a}-${b} length ${len(a,b).toFixed(1)} != ${L}`); });
    // 6. knees should not bend backwards (hyperextension) for standing legs: knee must be in front of hip-ankle line or on it
    prev = s;
  }
  // 3. planted feet drift
  const sA = F._frame(k, 0, 0), sB = F._frame(k, 1, 0.5);
  if (!ex.cycle) ['na','fa'].forEach(p => {
    if (grounded.includes(p)) { const d = Math.hypot(sA[p][0] - sB[p][0], sA[p][1] - sB[p][1]); const liftOk = ['march','high-knee-march','knee-drive','walk','treadmill','step-up','db-step-up','calf-raise','cable-kickback','dead-bug','bird-dog','leg-curl'].includes(k); if (d > 3 && !liftOk) issues.push(`${p} slides ${d.toFixed(1)}px though it should stay planted`); }
  });
  // also check reachability: IK targets further than limb length
  const uniq = [...new Set(issues.map(x => x.replace(/ at t=.*| near t=.*/, '')))];
  report.push({ k, n: issues.length, issues: uniq.slice(0, 6) });
}
const bad = report.filter(r => r.n);
console.log(`checked ${report.length} exercises x 41 frames; ${bad.length} with issues`);
bad.forEach(r => console.log(`- ${r.k}: ${r.issues.join(' | ')}`));
