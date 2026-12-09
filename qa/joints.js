global.window = undefined;
require(require('path').join(__dirname,'../figures.js'));
const F = globalThis.Figures;
const ang = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI; // from down, y-up world
const norm = (d) => { while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
let bad = 0;
for (const k of F.list()) {
  F._prep(k); const out = new Set();
  for (let i = 0; i <= 40; i++) {
    const s = F._frame(k, i / 40, i / 40);
    // knee: shin must rotate backward relative to thigh (diff <= +8 deg)
    [['hip','nk','na','near knee'],['hip','fk','fa','far knee']].forEach(([h,kn,an,n]) => { const d = norm(ang(s[kn], s[an]) - ang(s[h], s[kn])); if (d > 8) out.add(`${n} bends backwards (${d.toFixed(0)} deg)`); });
    // elbow: forearm must rotate forward relative to the upper arm (diff >= -8 deg)
    [['shoulder','ne','nh','near elbow'],['shoulder','fe','fh','far elbow']].forEach(([sh,e,h,n]) => { const d = norm(ang(s[e], s[h]) - ang(s[sh], s[e])); if (d < -8 && d > -172) out.add(`${n} bends backwards (${d.toFixed(0)} deg)`); });
  }
  if (out.size) { bad++; console.log('- ' + k + ': ' + [...out].slice(0, 3).join(' | ')); }
}
console.log(`joint direction check: ${bad} exercises with issues of ${F.list().length}`);
