// Animated exercise demos: an original side-view figure drawn in SVG.
// World coords: x forward, y up from the floor. Angles are measured from "straight down"
// (0 = down, 90 = forward, 180 = up, -90 = backward).
(function (global) {
  const L = { torso: 48, neck: 7, head: 9.5, ua: 26, fa: 24, th: 36, sh: 36, foot: 11 };
  const W = { torso: 15, th: 11, sh: 9, ua: 9, fa: 8, foot: 6 };
  const COL = { near: '#e9e9ee', far: '#6c6c77', hl: '#ff5fa2', hlFar: '#a8416f', prop: '#3a3a44', propLine: '#55555f', ground: '#2c2c33' };
  const rad = (d) => d * Math.PI / 180;
  const dir = (a) => [Math.sin(rad(a)), -Math.cos(rad(a))];
  const add = (p, a, len) => { const d = dir(a); return [p[0] + d[0] * len, p[1] + d[1] * len]; };

  // Two-bone IK. bend: 'f' forward (+x), 'b' back, 'u' up, 'd' down.
  function ik(o, t, a, b, bend) {
    let dx = t[0] - o[0], dy = t[1] - o[1];
    let d = Math.hypot(dx, dy);
    const max = a + b - 0.01;
    if (d > max) { dx *= max / d; dy *= max / d; d = max; }
    if (d < 1e-3) d = 1e-3;
    const base = Math.atan2(dy, dx);
    const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
    const A = Math.acos(cosA);
    const j1 = [o[0] + Math.cos(base + A) * a, o[1] + Math.sin(base + A) * a];
    const j2 = [o[0] + Math.cos(base - A) * a, o[1] + Math.sin(base - A) * a];
    const end = [o[0] + dx, o[1] + dy];
    let j;
    if (bend === 'f') j = j1[0] >= j2[0] ? j1 : j2;
    else if (bend === 'b') j = j1[0] <= j2[0] ? j1 : j2;
    else if (bend === 'u') j = j1[1] >= j2[1] ? j1 : j2;
    else j = j1[1] <= j2[1] ? j1 : j2;
    return [j, end];
  }

  function limb(origin, spec, l1, l2, relTo) {
    if (Array.isArray(spec)) {
      const r = relTo || 0;
      const j = add(origin, spec[0] + r, l1);
      return [j, add(j, spec[1] + r, l2)];
    }
    return ik(origin, spec.to, l1, l2, spec.bend || 'f');
  }

  // Solve a pose into points.
  function solve(p) {
    const hip = p.hip;
    const sh = add(hip, 180 + 0, 0); // placeholder
    const td = [Math.sin(rad(p.t)), Math.cos(rad(p.t))];
    const shoulder = [hip[0] + td[0] * L.torso, hip[1] + td[1] * L.torso];
    const ha = p.h !== undefined ? p.h : p.t;
    const hd = [Math.sin(rad(ha)), Math.cos(rad(ha))];
    const head = [shoulder[0] + hd[0] * (L.neck + L.head), shoulder[1] + hd[1] * (L.neck + L.head)];
    const rel = p.arel ? p.t : 0;
    const [ne, nh] = limb(shoulder, p.a || [4, 4], L.ua, L.fa, rel);
    const [fe, fh] = limb(shoulder, p.b || p.a || [-4, -4], L.ua, L.fa, rel);
    const [nk, na] = limb(hip, p.l || [0, 0], L.th, L.sh);
    const [fk, fa] = limb(hip, p.r || p.l || [0, 0], L.th, L.sh);
    const ntoe = add(na, p.lf !== undefined ? p.lf : 90, L.foot);
    const ftoe = add(fa, p.rf !== undefined ? p.rf : (p.lf !== undefined ? p.lf : 90), L.foot);
    return { hip, shoulder, head, ne, nh, fe, fh, nk, na, fk, fa, ntoe, ftoe, arch: p.arch || 0 };
  }

  // Interpolate two pose specs (numbers, arrays and {to:[x,y]} targets).
  function lerpSpec(a, b, k) {
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k;
    if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => lerpSpec(v, b[i], k));
    if (a && b && typeof a === 'object') {
      const o = {};
      for (const key in a) o[key] = key in b ? lerpSpec(a[key], b[key], k) : a[key];
      return o;
    }
    return k < 0.5 ? a : b;
  }
  function blend(A, B, k) {
    const out = {};
    const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
    keys.forEach((key) => {
      if (key in A && key in B) out[key] = lerpSpec(A[key], B[key], k);
      else out[key] = key in A ? A[key] : B[key];
    });
    return out;
  }

  // ---------- Exercise library ----------
  const STAND = { hip: [0, 77], t: 2, l: { to: [3, 5], bend: 'f' }, r: { to: [-3, 5], bend: 'f' } };
  const S = (o) => Object.assign({}, STAND, o);

  const EX = {
    'chair-squat': {
      name: 'Chair Squat', hl: ['legs', 'glutes'], props: [{ type: 'chair', x1: -52, x2: -12, seat: 33 }],
      A: S({ a: [12, 12], b: [8, 8] }),
      B: S({ hip: [-25, 41], t: 40, a: [86, 86], b: [82, 82] }),
      cues: ['Feet hip-width, chair behind you', 'Sit hips back until you tap the chair', 'Push through your heels to stand tall'],
      easier: 'Sit fully down, then stand. Use your hands on your thighs if needed.',
      muscles: 'Thighs and glutes'
    },
    'squat': {
      name: 'Bodyweight Squat', hl: ['legs', 'glutes'],
      A: S({ a: [10, 10], b: [6, 6] }),
      B: S({ hip: [-22, 39], t: 38, a: [88, 88], b: [84, 84] }),
      cues: ['Feet hip-width, toes slightly out', 'Sit back like there is a chair behind you', 'Chest up, knees follow your toes'],
      easier: 'Do Chair Squats and only go as low as feels comfortable.',
      muscles: 'Thighs and glutes'
    },
    'glute-bridge': {
      name: 'Glute Bridge', hl: ['glutes', 'hams'], props: [{ type: 'mat' }],
      A: { hip: [10, 8], t: -90, h: -90, a: [86, 90], l: { to: [48, 5], bend: 'u' }, lf: 90 },
      B: { hip: [6, 34], t: -120, h: -95, a: [86, 90], l: { to: [48, 5], bend: 'u' }, lf: 90 },
      cues: ['Lie on your back, knees bent, feet flat', 'Squeeze your glutes and lift your hips', 'Pause at the top, lower slowly'],
      easier: 'Lift halfway and hold for 2 seconds each time.',
      muscles: 'Glutes and hamstrings'
    },
    'wall-pushup': {
      name: 'Wall Push-up', hl: ['arms', 'chest'], props: [{ type: 'wall', x: 85 }], pinHands: true, cam: [-0.75, 0.22],
      A: { hip: [18.6, 74.5], t: 15, h: 15, a: [100, 92], l: { to: [0, 5] }, r: { to: [-2, 5] } },
      B: { hip: [33.8, 68.6], t: 28, h: 28, a: [100, 92], l: { to: [0, 5] }, r: { to: [-2, 5] } },
      handBend: 'd',
      cues: ['Hands on the wall at chest height', 'Keep a straight line from head to heels', 'Bend elbows to bring chest to the wall, then push away'],
      easier: 'Step your feet closer to the wall.',
      muscles: 'Chest, shoulders and arms'
    },
    'incline-pushup': {
      name: 'Incline Push-up', hl: ['arms', 'chest'], props: [{ type: 'bench', x1: 56, x2: 104, h: 32 }], pinHands: true,
      A: { hip: [28.6, 54.5], t: 52, h: 60, a: [8, 4], l: { to: [-28, 10] }, lf: 30 },
      B: { hip: [35.6, 43.8], t: 62, h: 70, a: [8, 4], l: { to: [-28, 10] }, lf: 30 },
      handBend: 'b',
      cues: ['Hands on a sturdy bench or couch edge', 'Body straight like a plank', 'Lower chest toward the edge, push back up'],
      easier: 'Use a higher surface, like a kitchen bench or the wall.',
      muscles: 'Chest, shoulders and arms'
    },
    'pushup': {
      name: 'Push-up', hl: ['arms', 'chest'], props: [{ type: 'mat' }], pinHands: true,
      A: { hip: [4.7, 36.5], t: 68, h: 74, a: [0, 0], l: { to: [-62, 12] }, lf: 25 },
      B: { hip: [9.6, 18], t: 82, h: 86, a: [0, 0], l: { to: [-62, 12] }, lf: 25 },
      handBend: 'b',
      cues: ['Hands under shoulders', 'Brace your tummy, body straight', 'Lower with control, push the floor away'],
      easier: 'Do Incline Push-ups on a bench, or drop to your knees.',
      muscles: 'Chest, shoulders and arms'
    },
    'knee-plank': {
      name: 'Knee Plank', hl: ['core'], props: [{ type: 'mat' }], period: 3.6,
      A: { hip: [4.2, 17.1], t: 72, h: 78, a: [0, 90], l: { to: [-66, 7], bend: 'd' }, lf: -90 },
      B: { hip: [4.2, 19.1], t: 71, h: 76, a: [0, 90], l: { to: [-66, 7], bend: 'd' }, lf: -90 },
      cues: ['Elbows under shoulders, knees on the mat', 'Tuck your tailbone, squeeze your tummy', 'Breathe slowly and hold'],
      easier: 'Hold for 10 to 15 seconds, rest, repeat.',
      muscles: 'Core'
    },
    'plank': {
      name: 'Plank', hl: ['core'], props: [{ type: 'mat' }], period: 3.6,
      A: { hip: [0.8, 22.6], t: 79, h: 84, a: [0, 90], l: { to: [-70, 12] }, lf: 20 },
      B: { hip: [0.8, 24.6], t: 78, h: 82, a: [0, 90], l: { to: [-70, 12] }, lf: 20 },
      cues: ['Elbows under shoulders, on your toes', 'Body in one straight line', 'Squeeze glutes and tummy, breathe'],
      easier: 'Drop to a Knee Plank.',
      muscles: 'Core'
    },
    'dead-bug': {
      name: 'Dead Bug', hl: ['core'], props: [{ type: 'mat' }], period: 3,
      A: { hip: [20, 10], t: -90, h: -90, a: [180, 180], b: [180, 180], l: [180, 90], r: [180, 90], lf: 180, rf: 180 },
      B: { hip: [20, 10], t: -90, h: -90, a: [262, 262], b: [180, 180], l: [180, 90], r: [96, 96], lf: 180, rf: 96 },
      cues: ['Lie on your back, arms up, knees over hips', 'Lower one arm and the opposite leg slowly', 'Keep your lower back pressed into the floor'],
      easier: 'Move only the legs, tapping a heel to the floor.',
      muscles: 'Core'
    },
    'bird-dog': {
      name: 'Bird Dog', hl: ['core', 'glutes'], props: [{ type: 'mat' }], period: 3.2,
      A: { hip: [-20, 42], t: 73, h: 80, a: [0, 0], b: [0, 0], l: { to: [-56, 7], bend: 'f' }, r: [0, -90], lf: -90, rf: -90 },
      B: { hip: [-20, 42], t: 73, h: 84, a: [96, 96], b: [0, 0], l: { to: [-56, 7], bend: 'f' }, r: [-92, -92], lf: -90, rf: -92 },
      cues: ['Hands under shoulders, knees under hips', 'Reach one arm forward and the opposite leg back', 'Keep hips level, return slowly, swap sides'],
      easier: 'Slide just the leg back, keep both hands down.',
      muscles: 'Core, back and glutes'
    },
    'good-morning': {
      name: 'Hip Hinge', hl: ['hams', 'glutes'], period: 2.8,
      A: S({ arel: true, a: [28, 172], b: [24, 170] }),
      B: S({ hip: [-19, 71], t: 70, arel: true, a: [28, 172], b: [24, 170] }),
      cues: ['Hands on chest, soft knees', 'Push your hips back, flat back', 'Squeeze glutes to stand tall'],
      easier: 'Hinge only a little and keep your hands on your thighs.',
      muscles: 'Hamstrings and glutes'
    },
    'rdl': {
      name: 'Dumbbell Deadlift', hl: ['hams', 'glutes'], props: [{ type: 'db' }], period: 2.8,
      A: S({ a: [2, 2], b: [-2, -2] }),
      B: S({ hip: [-20, 71], t: 70, a: [3, 3], b: [0, 0] }),
      cues: ['Hold weights in front of your thighs', 'Push hips back, slide weights down your legs', 'Flat back, stand up by squeezing glutes'],
      easier: 'Use water bottles or no weight at all.',
      muscles: 'Hamstrings, glutes and back'
    },
    'split-squat': {
      name: 'Split Squat', hl: ['legs', 'glutes'],
      A: { hip: [-3, 73], t: 2, a: [6, 6], b: [2, 2], l: { to: [30, 5], bend: 'f' }, r: { to: [-38, 11], bend: 'd' }, lf: 90, rf: 30 },
      B: { hip: [-5, 41], t: 3, a: [8, 8], b: [4, 4], l: { to: [30, 5], bend: 'f' }, r: { to: [-38, 11], bend: 'd' }, lf: 90, rf: 30 },
      cues: ['One foot forward, one back, on the back toes', 'Lower straight down, both knees bend', 'Push through the front heel to rise'],
      easier: 'Hold a chair or wall for balance and only go halfway.',
      muscles: 'Thighs and glutes'
    },
    'march': {
      name: 'March in Place', hl: ['legs'], period: 1.3,
      A: { hip: [0, 77], t: 2, l: [70, -5], r: [0, 0], lf: 100, rf: 90, a: [-28, -10], b: [35, 80] },
      B: { hip: [0, 77], t: 2, l: [0, 0], r: [70, -5], lf: 90, rf: 100, a: [35, 80], b: [-28, -10] },
      cues: ['Stand tall, lift one knee at a time', 'Swing your arms naturally', 'Land softly, keep breathing'],
      easier: 'Lift your knees lower and go slower.',
      muscles: 'Legs and heart'
    },
    'high-knee-march': {
      name: 'High-Knee March', hl: ['legs', 'core'], period: 1.1,
      A: { hip: [0, 77], t: 4, l: [92, 0], r: [0, 0], lf: 100, rf: 90, a: [-35, -20], b: [60, 140] },
      B: { hip: [0, 77], t: 4, l: [0, 0], r: [92, 0], lf: 90, rf: 100, a: [60, 140], b: [-35, -20] },
      cues: ['Drive each knee to hip height', 'Pump your arms', 'Stay light on your feet, no jumping'],
      easier: 'Do a regular March in Place.',
      muscles: 'Legs, core and heart'
    },
    'knee-drive': {
      name: 'Standing Knee Drive', hl: ['core', 'legs'], period: 1.6,
      A: { hip: [0, 76], t: -4, h: -2, l: [-24, -30], r: [0, 0], lf: 40, rf: 90, a: [168, 178], b: [163, 175] },
      B: { hip: [0, 77], t: 14, h: 22, l: [96, 2], r: [0, 0], lf: 100, rf: 90, a: [55, 150], b: [50, 140] },
      cues: ['Reach both arms up, one foot back', 'Pull elbows down as the knee comes up', 'Step back and repeat, switch sides halfway'],
      easier: 'Lift the knee lower and keep a hand on a wall.',
      muscles: 'Core and legs'
    },
    'step-up': {
      name: 'Step-Up', hl: ['legs', 'glutes'], props: [{ type: 'step', x1: 10, x2: 62, h: 24 }], period: 2.4,
      A: { hip: [0, 77], t: 10, l: { to: [30, 29], bend: 'f' }, r: { to: [-10, 5], bend: 'f' }, a: [-20, -10], b: [25, 50] },
      B: { hip: [27, 101], t: 3, l: { to: [30, 29], bend: 'f' }, r: { to: [36, 64], bend: 'f' }, rf: 100, a: [25, 50], b: [-20, -10] },
      cues: ['Place your whole foot on a low step', 'Push through that heel to stand up tall', 'Step down with control, switch legs halfway'],
      easier: 'Use the bottom stair and hold the rail.',
      muscles: 'Thighs and glutes'
    },
    'shoulder-press': {
      name: 'Shoulder Press', hl: ['ua'], props: [{ type: 'db' }],
      A: S({ a: [25, 175], b: [20, 172] }),
      B: S({ a: [174, 178], b: [170, 176] }),
      cues: ['Weights at shoulder height', 'Press straight up overhead', 'Lower slowly back to shoulders'],
      easier: 'Use light weights or water bottles, or sit on a chair.',
      muscles: 'Shoulders and arms'
    },
    'bicep-curl': {
      name: 'Bicep Curl', hl: ['ua'], props: [{ type: 'db' }],
      A: S({ a: [4, 6], b: [0, 2] }),
      B: S({ a: [8, 160], b: [4, 155] }),
      cues: ['Elbows tucked by your sides', 'Curl the weights up to your shoulders', 'Lower slowly all the way'],
      easier: 'Use lighter weights or a resistance band.',
      muscles: 'Biceps'
    },
    'row': {
      name: 'Bent-Over Row', hl: ['back', 'ua'], props: [{ type: 'db' }],
      A: { hip: [-14, 70], t: 55, h: 62, a: [0, 0], b: [-2, -2], l: { to: [3, 5] }, r: { to: [-3, 5] } },
      B: { hip: [-14, 70], t: 55, h: 62, a: [-70, 0], b: [-72, -2], l: { to: [3, 5] }, r: { to: [-3, 5] } },
      cues: ['Hinge forward, flat back, soft knees', 'Pull elbows back toward your hips', 'Squeeze shoulder blades, lower slowly'],
      easier: 'Rest one hand on a bench and row one arm at a time.',
      muscles: 'Upper back and arms'
    },
    'walk': {
      name: 'Brisk Walk', hl: ['legs'], period: 1.2,
      A: { hip: [0, 75], t: 4, l: [25, 10], r: [-20, -35], lf: 100, rf: 50, a: [-25, -12], b: [30, 55] },
      B: { hip: [0, 75], t: 4, l: [-20, -35], r: [25, 10], lf: 50, rf: 100, a: [30, 55], b: [-25, -12] },
      cues: ['Walk at a pace where you can talk but not sing', 'Swing your arms', 'Best within 30 minutes after a meal'],
      easier: 'Walk slower and shorter, then build up.',
      muscles: 'Legs and heart'
    },
    'calf-raise': {
      name: 'Calf Raise', hl: ['calves'], period: 2,
      A: { hip: [0, 77], t: 2, l: [0, 0], r: [0, 0], lf: 90, a: [6, 6], b: [2, 2] },
      B: { hip: [0, 85], t: 2, l: [0, 0], r: [0, 0], lf: 42, a: [6, 6], b: [2, 2] },
      cues: ['Stand tall, hand on a wall for balance', 'Rise up onto your toes', 'Lower slowly'],
      easier: 'Hold the wall with both hands.',
      muscles: 'Calves'
    },
    'cat-cow': {
      name: 'Cat-Cow', hl: ['back'], props: [{ type: 'mat' }], period: 4,
      A: { hip: [-20, 42], t: 73, h: 30, arch: 10, a: [0, 0], b: [0, 0], l: { to: [-56, 7], bend: 'f' }, lf: -90 },
      B: { hip: [-20, 42], t: 73, h: 112, arch: -7, a: [0, 0], b: [0, 0], l: { to: [-56, 7], bend: 'f' }, lf: -90 },
      cues: ['On hands and knees', 'Round your back up and tuck your chin', 'Then drop your belly and look up, slowly'],
      easier: 'Make the movement smaller, move with your breath.',
      muscles: 'Back and hips (mobility)'
    },
    'childs-pose': {
      name: "Child's Pose Rock", hl: ['back', 'glutes'], props: [{ type: 'mat' }], period: 5,
      A: { hip: [-20, 42], t: 73, h: 80, a: { to: [46, 8], bend: 'd' }, l: [0, -90], lf: -90 },
      B: { hip: [-48, 28], t: 96, h: 94, a: { to: [46, 8], bend: 'd' }, l: [51.8, -90], lf: -90 },
      cues: ['Start on hands and knees', 'Sit your hips back toward your heels', 'Reach arms forward, breathe deeply'],
      easier: 'Put a pillow under your hips or chest.',
      muscles: 'Back and hips (stretch)'
    },
    'db-bench-press': {
      name: 'Dumbbell Bench Press', g: 'push', gym: 'Bench + dumbbells', hl: ['chest', 'arms'], period: 2.6, cam: [0.3, 0.35],
      props: [
        { type: 'rect', x: -74, y: 0, w: 98, h: 20, r: 2, fill: '#3a3a44' },
        { type: 'rect', x: -78, y: 19, w: 104, h: 7, r: 3, fill: '#4a4a56' },
        { type: 'db' }
      ],
      A: { hip: [0, 33], t: -90, h: -90, a: { to: [-40, 52], bend: 'd' }, l: { to: [36, 5], bend: 'u' }, lf: 90 },
      B: { hip: [0, 33], t: -90, h: -90, a: { to: [-46, 82], bend: 'd' }, l: { to: [36, 5], bend: 'u' }, lf: 90 },
      cues: ['Lie on the bench, dumbbells at chest level', 'Press them up until arms are straight', 'Lower slowly back to your chest'],
      easier: 'Lighter dumbbells, or use the Chest Press Machine.',
      muscles: 'Chest, shoulders and triceps'
    },
    'close-grip-pushup': {
      name: 'Close-Grip Push-up', g: 'triceps', hl: ['ua', 'chest'], props: [{ type: 'mat' }], pinHands: true, handBend: 'b',
      A: { hip: [4.7, 36.5], t: 68, h: 74, a: [0, 0], l: { to: [-62, 12] }, lf: 25 },
      B: { hip: [9.6, 18], t: 82, h: 86, a: [0, 0], l: { to: [-62, 12] }, lf: 25 },
      cues: ['Hands just inside shoulder width', 'Elbows brush your sides as you lower', 'Push back up, body in one straight line'],
      easier: 'Do it with hands on a bench or the wall, or drop to your knees.',
      muscles: 'Triceps and chest'
    },
    'tricep-pushdown': {
      name: 'Tricep Pushdown', g: 'triceps', gym: 'Cable machine', hl: ['ua'], period: 2.2,
      props: [
        { type: 'rect', x: 60, y: 0, w: 14, h: 160, r: 3, fill: '#3a3a44' },
        { type: 'circle', c: [58, 152], r: 4 }
      ],
      dyn: [{ type: 'cable', from: [58, 152] }, { type: 'grip' }],
      A: S({ t: 8, a: [5, 150], b: [3, 145] }),
      B: S({ t: 8, a: [5, 15], b: [3, 12] }),
      cues: ['Rope or bar on the top pulley, elbows tucked at your sides', 'Push down until your arms are straight', 'Let it rise slowly, elbows stay still'],
      easier: 'Lighter weight, or try Bench Dips with bent knees.',
      muscles: 'Triceps (back of the arms)'
    },
    'overhead-extension': {
      name: 'Overhead Tricep Extension', g: 'triceps', gym: 'Dumbbell', hl: ['ua'], period: 2.4,
      dyn: [{ type: 'goblet' }],
      A: S({ a: [172, 335], b: [170, 332] }),
      B: S({ a: [172, 176], b: [170, 174] }),
      cues: ['Hold one dumbbell overhead with both hands', 'Bend your elbows to lower it behind your head', 'Straighten your arms to lift it back up'],
      easier: 'Sit on a bench with back support and use a light dumbbell.',
      muscles: 'Triceps (back of the arms)'
    },
    'bench-dip': {
      name: 'Bench Dip', g: 'triceps', gym: 'Bench', hl: ['ua', 'chest'], pinHands: true, handBend: 'b', period: 2.4,
      props: [
        { type: 'rect', x: -54, y: 0, w: 42, h: 28, r: 2, fill: '#3a3a44' },
        { type: 'rect', x: -56, y: 27, w: 46, h: 7, r: 3, fill: '#4a4a56' }
      ],
      A: { hip: [2.2, 38.2], t: -5, h: 0, a: [-12, -10], l: { to: [48, 5], bend: 'u' }, lf: 90 },
      B: { hip: [3.2, 14.2], t: -5, h: 0, a: [-12, -10], l: { to: [48, 5], bend: 'u' }, lf: 90 },
      cues: ['Hands on the bench edge behind you, fingers forward', 'Bend your elbows to lower your hips', 'Push back up until arms are straight'],
      easier: 'Keep your knees bent and feet close. Only go a little way down.',
      muscles: 'Triceps and chest'
    },
    'hammer-curl': {
      name: 'Hammer Curl', g: 'biceps', gym: 'Dumbbells', hl: ['ua'], props: [{ type: 'db' }],
      A: S({ a: [4, 6], b: [0, 2] }),
      B: S({ a: [10, 158], b: [6, 152] }),
      cues: ['Palms facing each other, elbows by your sides', 'Curl the weights up to your shoulders', 'Lower slowly all the way'],
      easier: 'Lighter weights, or curl one arm at a time.',
      muscles: 'Biceps and forearms'
    },
    'cable-curl': {
      name: 'Cable Curl', g: 'biceps', gym: 'Cable machine', hl: ['ua'],
      props: [
        { type: 'rect', x: 62, y: 0, w: 14, h: 150, r: 3, fill: '#3a3a44' },
        { type: 'circle', c: [60, 12], r: 4 }
      ],
      dyn: [{ type: 'cable', from: [60, 12] }, { type: 'bar' }],
      A: S({ a: [4, 8], b: [2, 6] }),
      B: S({ a: [10, 160], b: [8, 156] }),
      cues: ['Short bar on the low pulley, stand facing the machine', 'Curl the bar to your chest, elbows still', 'Lower slowly'],
      easier: 'Lower the weight and slow the movement.',
      muscles: 'Biceps'
    },
    'back-extension': {
      name: 'Back Extension', g: 'pull', gym: 'Back extension bench', hl: ['back', 'glutes', 'hams'], period: 2.8, cam: [0.5, 0.2],
      props: [
        { type: 'rect', x: -70, y: 0, w: 100, h: 5, r: 2, fill: '#3a3a44' },
        { type: 'line', p: [[-60, 4], [4, 54]], w: 6 },
        { type: 'line', p: [[2, 52], [14, 66]], w: 11, c: '#4a4a56' },
        { type: 'line', p: [[-62, 10], [-50, 26]], w: 6, c: '#4a4a56' }
      ],
      A: { hip: [0, 67], t: 145, h: 150, arel: true, a: [20, 160], l: { to: [-51, 16] }, lf: 130 },
      B: { hip: [0, 67], t: 45, h: 50, arel: true, a: [20, 160], l: { to: [-51, 16] }, lf: 130 },
      cues: ['Hips on the pad, heels hooked under the rollers', 'Lower your chest toward the floor with a flat back', 'Lift until your body is in one straight line'],
      easier: 'Smaller range, and do not lift higher than straight.',
      muscles: 'Lower back, glutes and hamstrings'
    },
    // ---------- Abs ----------
    'crunch': {
      name: 'Crunch', g: 'core', hl: ['core'], props: [{ type: 'mat' }], period: 2.4,
      A: { hip: [20, 10], t: -90, h: -90, a: { to: [-16, 28], bend: 'f' }, l: { to: [54, 5], bend: 'u' }, lf: 90 },
      B: { hip: [20, 10], t: -66, h: -48, a: { to: [-8, 42], bend: 'f' }, l: { to: [54, 5], bend: 'u' }, lf: 90 },
      cues: ['Lie on your back, knees bent, hands crossed on your chest', 'Breathe out and curl your shoulders off the floor', 'Lower slowly, keep your chin off your chest'],
      easier: 'Smaller lift, or keep one hand under your head for support.',
      muscles: 'Abs'
    },
    'reverse-crunch': {
      name: 'Reverse Crunch', g: 'core', hl: ['core'], props: [{ type: 'mat' }], period: 2.6,
      A: { hip: [20, 10], t: -90, h: -90, a: [86, 90], l: [180, 90], lf: 180 },
      B: { hip: [18, 16], t: -100, h: -92, a: [86, 90], l: [225, 135], lf: 225 },
      cues: ['Lie on your back, knees bent at 90° over your hips', 'Use your abs to curl your knees toward your chest', 'Lower slowly, do not swing'],
      easier: 'Keep your hips on the floor and just bring the knees in a little.',
      muscles: 'Lower abs'
    },
    'leg-raise': {
      name: 'Lying Leg Raise', g: 'core', hl: ['core', 'legs'], props: [{ type: 'mat' }], period: 3,
      A: { hip: [20, 10], t: -90, h: -90, a: [86, 90], l: [97, 97], lf: 180 },
      B: { hip: [20, 10], t: -90, h: -90, a: [86, 90], l: [178, 178], lf: 268 },
      cues: ['Lie flat, hands by your sides or under your hips', 'Raise your legs up to the ceiling', 'Lower slowly, keep your lower back on the floor'],
      easier: 'Bend your knees, or lower only halfway.',
      muscles: 'Lower abs and hip flexors'
    },
    'slow-mountain-climber': {
      name: 'Slow Mountain Climber', g: 'core', hl: ['core', 'legs'], props: [{ type: 'mat' }], pinHands: true, handBend: 'b', period: 2,
      A: { hip: [4.7, 36.5], t: 68, h: 74, a: [0, 0], l: { to: [-62, 12], bend: 'd' }, r: { to: [-62, 12], bend: 'd' }, lf: 25, rf: 25 },
      B: { hip: [4, 50], t: 85, h: 88, a: [0, 0], l: { to: [-10, 34], bend: 'd' }, r: { to: [-62, 12], bend: 'd' }, lf: 25, rf: 25 },
      cues: ['Start in a high plank, hands under shoulders', 'Bring one knee toward your chest, then step it back', 'Switch legs each rep, move slowly and keep breathing'],
      easier: 'Put your hands on a bench or step.',
      muscles: 'Abs, shoulders and hip flexors'
    },
    'cable-crunch': {
      name: 'Cable Crunch', g: 'core', gym: 'Cable machine', hl: ['core'], period: 2.6, cam: [0.55, 0.22],
      props: [
        { type: 'mat', x1: -60, x2: 70 },
        { type: 'rect', x: 92, y: 0, w: 14, h: 165, r: 3, fill: '#3a3a44' },
        { type: 'circle', c: [90, 158], r: 4 }
      ],
      dyn: [{ type: 'cable', from: [90, 158] }, { type: 'grip' }],
      A: { hip: [0, 42], t: 20, h: 20, a: { to: [22, 100], bend: 'f' }, l: [0, -90], lf: -90 },
      B: { hip: [0, 42], t: 110, h: 130, a: { to: [50, 30], bend: 'f' }, l: [0, -90], lf: -90 },
      cues: ['Kneel facing the machine, rope from the top pulley by your ears', 'Curl down, bringing your elbows toward your knees', 'Rise slowly, hips stay still'],
      easier: 'Lighter weight and a smaller curl.',
      muscles: 'Abs'
    },
    // ---------- Gym: machines, cables, dumbbells ----------
    'leg-press': {
      name: 'Leg Press', g: 'squat', gym: 'Machine', hl: ['legs', 'glutes'], period: 3, cam: [-0.55, 0.3],
      props: [
        { type: 'rect', x: -76, y: 0, w: 140, h: 6, r: 3, fill: '#3a3a44' },
        { type: 'line', p: [[-20, 4], [-20, 18]], w: 6 },
        { type: 'rect', x: -36, y: 17, w: 30, h: 6, r: 3, fill: '#4a4a56' },
        { type: 'line', p: [[-26, 22], [-64, 58]], w: 10, c: '#4a4a56' },
        { type: 'line', p: [[-2, 38], [44, 100]], w: 5 },
        { type: 'line', p: [[44, 100], [56, 4]], w: 4 }
      ],
      dyn: [{ type: 'lp-plate', d: [0.6, 0.8] }],
      A: { hip: [-20, 30], t: -48, h: -30, a: { to: [-14, 30], bend: 'd' }, l: { to: [4, 62], bend: 'u' }, r: { to: [1, 64], bend: 'u' }, lf: -127 },
      B: { hip: [-20, 30], t: -48, h: -30, a: { to: [-14, 30], bend: 'd' }, l: { to: [18, 81], bend: 'u' }, r: { to: [15, 83], bend: 'u' }, lf: -127 },
      cues: ['Sit back into the pad, feet hip-width on the platform', 'Lower until knees are near your chest', 'Push through your heels, stop before knees lock'],
      easier: 'Use a light weight and a smaller range.',
      muscles: 'Thighs and glutes'
    },
    'goblet-squat': {
      name: 'Goblet Squat', g: 'squat', gym: 'Dumbbell', hl: ['legs', 'glutes'],
      dyn: [{ type: 'goblet' }],
      A: S({ arel: true, a: [20, 165], b: [18, 160] }),
      B: S({ hip: [-22, 39], t: 38, arel: true, a: [20, 165], b: [18, 160] }),
      cues: ['Hold one dumbbell upright at your chest', 'Sit hips back and down, chest tall', 'Drive through your heels to stand'],
      easier: 'Squat to a bench behind you.',
      muscles: 'Thighs and glutes'
    },
    'hip-thrust': {
      name: 'Hip Thrust', g: 'hinge', gym: 'Bench + dumbbell', hl: ['glutes', 'hams'], period: 2.8,
      props: [
        { type: 'rect', x: -80, y: 0, w: 42, h: 20, r: 2, fill: '#3a3a44' },
        { type: 'rect', x: -82, y: 19, w: 46, h: 7, r: 3, fill: '#55555f' },
        { type: 'mat', x1: -36, x2: 60 }
      ],
      dyn: [{ type: 'hipdb' }],
      A: { hip: [6, 10], t: -65, h: -50, a: { to: [8, 20], bend: 'd' }, l: { to: [36, 5], bend: 'u' }, lf: 90 },
      B: { hip: [8, 40], t: -96, h: -72, a: { to: [10, 50], bend: 'd' }, l: { to: [36, 5], bend: 'u' }, lf: 90 },
      cues: ['Upper back on the bench, dumbbell on your hips', 'Feet flat, knees bent', 'Squeeze glutes to lift hips level with the bench'],
      easier: 'Do it with no weight, or use the hip thrust machine if free.',
      muscles: 'Glutes and hamstrings'
    },
    'chest-press': {
      name: 'Chest Press Machine', g: 'push', gym: 'Machine', hl: ['chest', 'arms'],
      props: [
        { type: 'rect', x: -44, y: 0, w: 120, h: 5, r: 2, fill: '#3a3a44' },
        { type: 'line', p: [[3, 4], [3, 32]], w: 6 },
        { type: 'rect', x: -14, y: 31, w: 34, h: 6, r: 3, fill: '#4a4a56' },
        { type: 'line', p: [[-10, 40], [-17, 100]], w: 10, c: '#4a4a56' },
        { type: 'line', p: [[-28, 4], [-28, 122], [32, 132]], w: 6 }
      ],
      dyn: [{ type: 'lever', from: [32, 132] }, { type: 'grip' }],
      A: { hip: [0, 44], t: -8, h: -4, a: { to: [14, 84], bend: 'd' }, l: { to: [36, 6], bend: 'u' }, r: { to: [32, 6], bend: 'u' } },
      B: { hip: [0, 44], t: -8, h: -4, a: { to: [42, 86], bend: 'd' }, l: { to: [36, 6], bend: 'u' }, r: { to: [32, 6], bend: 'u' } },
      cues: ['Set the seat so handles are at chest height', 'Back flat on the pad, push the handles forward', 'Return slowly until hands are by your chest'],
      easier: 'Lower the weight, or do Incline Push-ups.',
      muscles: 'Chest, shoulders and arms'
    },
    'lat-pulldown': {
      name: 'Lat Pulldown', g: 'pull', gym: 'Cable machine', hl: ['back', 'ua'],
      props: [
        { type: 'rect', x: -30, y: 0, w: 100, h: 5, r: 2, fill: '#3a3a44' },
        { type: 'line', p: [[2, 4], [2, 34]], w: 6 },
        { type: 'rect', x: -14, y: 33, w: 32, h: 6, r: 3, fill: '#4a4a56' },
        { type: 'rect', x: 22, y: 54, w: 20, h: 6, r: 3, fill: '#4a4a56' },
        { type: 'line', p: [[42, 57], [60, 57]], w: 4 },
        { type: 'line', p: [[60, 4], [60, 184], [8, 184]], w: 7 },
        { type: 'circle', c: [8, 179], r: 5 }
      ],
      dyn: [{ type: 'cable', from: [8, 179] }, { type: 'bar' }],
      A: { hip: [0, 46], t: -12, h: -6, a: { to: [6, 140], bend: 'd' }, l: { to: [36, 6], bend: 'u' }, r: { to: [33, 6], bend: 'u' } },
      B: { hip: [0, 46], t: -14, h: -10, a: { to: [6, 101], bend: 'd' }, l: { to: [36, 6], bend: 'u' }, r: { to: [33, 6], bend: 'u' } },
      cues: ['Knees under the pad, hands wider than shoulders', 'Pull the bar to your upper chest, elbows down', 'Let it rise slowly with arms straight'],
      easier: 'Use a lighter weight, or a Seated Cable Row.',
      muscles: 'Back and arms'
    },
    'seated-row': {
      name: 'Seated Cable Row', g: 'pull', gym: 'Cable machine', hl: ['back', 'ua'], cam: [-0.5, 0.25],
      props: [
        { type: 'rect', x: -42, y: 14, w: 92, h: 8, r: 3, fill: '#4a4a56' },
        { type: 'line', p: [[-34, 0], [-34, 14]], w: 5 }, { type: 'line', p: [[40, 0], [40, 14]], w: 5 },
        { type: 'rect', x: 64, y: 10, w: 5, h: 34, r: 2, fill: '#55555f' },
        { type: 'rect', x: 80, y: 0, w: 18, h: 120, r: 3, fill: '#3a3a44' },
        { type: 'circle', c: [78, 46], r: 4 }
      ],
      dyn: [{ type: 'cable', from: [78, 46] }, { type: 'grip' }],
      A: { hip: [0, 30], t: 16, h: 20, a: { to: [58, 50], bend: 'b' }, l: { to: [60, 22], bend: 'u' }, r: { to: [57, 24], bend: 'u' }, lf: 170 },
      B: { hip: [0, 30], t: -6, h: -2, a: { to: [16, 58], bend: 'b' }, l: { to: [60, 22], bend: 'u' }, r: { to: [57, 24], bend: 'u' }, lf: 170 },
      cues: ['Sit tall, feet on the plate, knees soft', 'Pull the handle to your belly, elbows back', 'Squeeze shoulder blades, then reach forward slowly'],
      easier: 'Lighter weight, or a Dumbbell Row on a bench.',
      muscles: 'Upper back and arms'
    },
    'leg-extension': {
      name: 'Leg Extension', g: 'squat', gym: 'Machine', hl: ['legs'],
      props: [
        { type: 'rect', x: -40, y: 0, w: 100, h: 5, r: 2, fill: '#3a3a44' },
        { type: 'line', p: [[8, 4], [8, 34]], w: 6 },
        { type: 'rect', x: -14, y: 33, w: 50, h: 6, r: 3, fill: '#4a4a56' },
        { type: 'line', p: [[-12, 40], [-16, 98]], w: 10, c: '#4a4a56' },
        { type: 'circle', c: [36, 46], r: 4 }
      ],
      dyn: [{ type: 'roller', pivot: [36, 46], side: 1 }],
      A: { hip: [0, 46], t: -6, h: -2, a: { to: [8, 40], bend: 'b' }, l: [90, 4], lf: 95 },
      B: { hip: [0, 46], t: -6, h: -2, a: { to: [8, 40], bend: 'b' }, l: [90, 78], lf: 170 },
      cues: ['Knees line up with the machine pivot', 'Straighten your legs to lift the pad', 'Lower slowly, do not let the weights crash'],
      easier: 'Use a light weight and pause at the top.',
      muscles: 'Front of thighs'
    },
    'leg-curl': {
      name: 'Lying Leg Curl', g: 'hinge', gym: 'Machine', hl: ['hams'],
      props: [
        { type: 'rect', x: -70, y: 0, w: 140, h: 5, r: 2, fill: '#3a3a44' },
        { type: 'line', p: [[-40, 4], [-40, 24]], w: 5 }, { type: 'line', p: [[40, 4], [40, 24]], w: 5 },
        { type: 'rect', x: -50, y: 23, w: 110, h: 7, r: 3, fill: '#4a4a56' },
        { type: 'circle', c: [-38, 34], r: 4 }
      ],
      dyn: [{ type: 'roller', pivot: [-38, 34], side: -1 }],
      A: { hip: [0, 38], t: 92, h: 100, a: { to: [50, 18], bend: 'b' }, l: [-90, -90], lf: -100 },
      B: { hip: [0, 38], t: 92, h: 100, a: { to: [50, 18], bend: 'b' }, l: [-90, -210], lf: -160 },
      cues: ['Lie face down, pad just above your heels', 'Curl your heels toward your glutes', 'Lower slowly, hips stay on the bench'],
      easier: 'Light weight, or try the seated leg curl.',
      muscles: 'Hamstrings'
    },
    'cable-kickback': {
      name: 'Cable Glute Kickback', g: 'hinge', gym: 'Cable machine', hl: ['glutes', 'hams'], period: 2.4,
      props: [
        { type: 'rect', x: 62, y: 0, w: 14, h: 140, r: 3, fill: '#3a3a44' },
        { type: 'circle', c: [60, 12], r: 4 },
        { type: 'line', p: [[60, 94], [44, 94]], w: 5 }
      ],
      dyn: [{ type: 'cable', from: [60, 12], at: 'na' }, { type: 'cuff' }],
      A: { hip: [0, 77], t: 20, h: 24, a: { to: [46, 94], bend: 'd' }, l: [-4, -6], r: [0, 0], lf: 90, rf: 90 },
      B: { hip: [0, 77], t: 24, h: 28, a: { to: [46, 94], bend: 'd' }, l: [-40, -48], r: [0, 0], lf: 60, rf: 90 },
      cues: ['Ankle strap on, hold the machine, slight lean', 'Kick the leg straight back, squeeze your glute', 'Return slowly, switch legs halfway'],
      easier: 'Lighter weight and a smaller kick.',
      muscles: 'Glutes'
    },
    'db-step-up': {
      name: 'Dumbbell Step-Up', g: 'squat', gym: 'Box + dumbbells', hl: ['legs', 'glutes'], props: [{ type: 'step', x1: 10, x2: 62, h: 24 }, { type: 'db' }], period: 2.6,
      A: { hip: [0, 77], t: 8, l: { to: [30, 29], bend: 'f' }, r: { to: [-10, 5], bend: 'f' }, a: [0, 0], b: [-2, -2] },
      B: { hip: [27, 101], t: 3, l: { to: [30, 29], bend: 'f' }, r: { to: [36, 64], bend: 'f' }, rf: 100, a: [0, 0], b: [-2, -2] },
      cues: ['Hold light dumbbells by your sides', 'Whole foot on the box, push through that heel', 'Step down with control, switch legs halfway'],
      easier: 'No dumbbells, and a lower box.',
      muscles: 'Thighs and glutes'
    },
    'treadmill': {
      name: 'Incline Treadmill Walk', g: 'cardio', gym: 'Treadmill', hl: ['legs'], period: 1.2,
      props: [
        { type: 'rect', x: -72, y: 0, w: 128, h: 12, r: 5, fill: '#3a3a44' },
        { type: 'line', p: [[-66, 12], [50, 12]], w: 2, c: '#55555f' },
        { type: 'line', p: [[54, 6], [68, 104]], w: 6 },
        { type: 'rect', x: 56, y: 100, w: 28, h: 12, r: 3, fill: '#55555f' },
        { type: 'line', p: [[64, 92], [30, 92]], w: 4 }
      ],
      A: { hip: [0, 86], t: 6, l: [25, 10], r: [-20, -35], lf: 100, rf: 50, a: [-25, -12], b: [30, 55] },
      B: { hip: [0, 86], t: 6, l: [-20, -35], r: [25, 10], lf: 50, rf: 100, a: [30, 55], b: [-25, -12] },
      cues: ['Start at 4 to 5 km/h with a 3 to 6% incline', 'Arms swing, do not hold the rails', 'You should be able to talk, but not sing'],
      easier: 'Lower the incline to 0 to 2% and slow down.',
      muscles: 'Legs and heart'
    },
    'bike': {
      name: 'Stationary Bike', g: 'cardio', gym: 'Bike', hl: ['legs'], period: 1.4,
      cycle: { c: [26, 32], r: 14 },
      props: [
        { type: 'line', p: [[-22, 4], [72, 4]], w: 6 },
        { type: 'line', p: [[0, 74], [26, 32], [48, 4]], w: 5 },
        { type: 'line', p: [[48, 4], [52, 104], [62, 108]], w: 5 },
        { type: 'rect', x: -12, y: 73, w: 24, h: 5, r: 2, fill: '#55555f' },
        { type: 'circle', c: [58, 30], r: 15, ring: true }
      ],
      dyn: [{ type: 'crank', c: [26, 32] }],
      A: { hip: [0, 84], t: 32, h: 40, a: { to: [56, 108], bend: 'd' }, l: { to: [40, 32], bend: 'f' }, lf: 95 },
      B: { hip: [0, 84], t: 32, h: 40, a: { to: [56, 108], bend: 'd' }, l: { to: [40, 32], bend: 'f' }, lf: 95 },
      cues: ['Seat at hip height, slight bend in the knee at the bottom', 'Pedal smoothly at a steady pace', 'Add resistance when it starts to feel easy'],
      easier: 'Lower the resistance and pedal slower.',
      muscles: 'Legs and heart'
    },
    'rower': {
      name: 'Rowing Machine', g: 'cardio', gym: 'Rower', hl: ['legs', 'back'], period: 3,
      props: [
        { type: 'rect', x: -84, y: 8, w: 134, h: 5, r: 2, fill: '#3a3a44' },
        { type: 'line', p: [[-80, 0], [-80, 10]], w: 5 },
        { type: 'line', p: [[48, 10], [60, 4]], w: 5 },
        { type: 'circle', c: [68, 28], r: 16, fill: '#3a3a44' },
        { type: 'line', p: [[30, 10], [22, 34]], w: 5, c: '#55555f' }
      ],
      dyn: [{ type: 'seat' }, { type: 'cable', from: [56, 32] }, { type: 'grip' }],
      A: { hip: [-12, 24], t: 24, h: 30, a: { to: [38, 44], bend: 'd' }, l: { to: [24, 18], bend: 'u' }, lf: 160 },
      B: { hip: [-44, 24], t: -18, h: -12, a: { to: [-34, 52], bend: 'b' }, l: { to: [24, 18], bend: 'u' }, lf: 160 },
      cues: ['Push with your legs first', 'Then lean back slightly and pull the handle to your ribs', 'Reverse it: arms, body, then knees'],
      easier: 'Row gently with low damper setting (3 to 4).',
      muscles: 'Legs, back and heart'
    }
  };


  const GROUP = { 'chair-squat': 'squat', 'squat': 'squat', 'split-squat': 'squat', 'step-up': 'squat', 'calf-raise': 'squat',
    'glute-bridge': 'hinge', 'good-morning': 'hinge', 'rdl': 'hinge',
    'wall-pushup': 'push', 'incline-pushup': 'push', 'pushup': 'push', 'shoulder-press': 'push',
    'row': 'pull', 'bicep-curl': 'biceps',
    'dead-bug': 'core', 'bird-dog': 'core', 'knee-plank': 'core', 'plank': 'core',
    'march': 'cardio', 'high-knee-march': 'cardio', 'knee-drive': 'cardio', 'walk': 'cardio',
    'cat-cow': 'mobility', 'childs-pose': 'mobility' };
  const GEAR = { 'rdl': 'Dumbbells', 'shoulder-press': 'Dumbbells', 'bicep-curl': 'Dumbbells', 'row': 'Dumbbells', 'incline-pushup': 'Bench', 'step-up': 'Step or box' };
  Object.keys(EX).forEach((k) => { const e = EX[k]; e.key = k; if (!e.g) e.g = GROUP[k] || 'other'; if (!e.gym && GEAR[k]) e.gym = GEAR[k]; });

  const SETUP = {
 "tricep-pushdown": ["Attach a rope or short bar to the top pulley", "Stand close with a slight forward lean", "Start with a light weight on the stack"],
 "cable-curl": ["Attach a short straight bar to the low pulley", "Stand one small step back from the machine"],
 "back-extension": ["Set the hip pad just below your hip bones", "Hook your heels under the foot rollers"],
 "cable-crunch": ["Attach a rope to the top pulley", "Kneel on a mat about half a metre from the machine", "Start light, the abs tire quickly"],
 "db-bench-press": ["Sit on the end of the bench with the dumbbells on your thighs", "Lie back and bring them to your chest together", "Use a flat bench for beginners"],
 "leg-press": [
  "Set the back rest so your knees bend to about 90° at the bottom",
  "Feet flat, hip-width, in the middle of the platform",
  "Release the safety handles before you start and lock them again when done"
 ],
 "chest-press": [
  "Raise or lower the seat so the handles line up with mid-chest",
  "Pick a weight you can push 12 times with good form",
  "Grip the handles with straight wrists"
 ],
 "lat-pulldown": [
  "Adjust the thigh pad so your legs are snug under it",
  "Stand to grab the bar wider than your shoulders, then sit",
  "Lean back slightly before you pull"
 ],
 "seated-row": [
  "Clip a close-grip (V) handle to the low cable",
  "Feet on the plate, knees slightly bent",
  "Sit tall before you take the weight"
 ],
 "leg-extension": [
  "Line your knee up with the machine's pivot",
  "Set the shin pad just above your ankles",
  "Adjust the back pad so your back is supported"
 ],
 "leg-curl": [
  "The pad sits just above your heels",
  "Knees just off the end of the bench",
  "Hold the handles to keep your hips down"
 ],
 "hip-thrust": [
  "Put the bench against a wall or rack so it cannot slide",
  "Rest the bottom of your shoulder blades on the bench edge",
  "Put a pad or towel under the dumbbell"
 ],
 "cable-kickback": [
  "Attach the ankle strap to the lowest pulley",
  "Strap on, face the machine and hold the frame",
  "Start light and kick slowly"
 ],
 "treadmill": [
  "Clip the safety key to your clothing",
  "Start walking slowly before adding incline",
  "Press stop to finish, do not jump off the belt"
 ],
 "bike": [
  "Seat level with your hip bone when you stand beside the bike",
  "Handlebars at a comfortable reach",
  "Start with resistance around 3 to 5"
 ],
 "rower": [
  "Strap your feet across the widest part",
  "Damper setting 3 to 5 is plenty",
  "Legs, body, then arms on the way back"
 ],
 "goblet-squat": [
  "Start with a 4 to 8 kg dumbbell",
  "Hold it vertically by the top plate"
 ],
 "rdl": [
  "Start with 4 to 8 kg dumbbells",
  "Keep them close to your legs the whole time"
 ],
 "shoulder-press": [
  "Start with 2 to 5 kg dumbbells",
  "Sit on a bench with back support if standing feels wobbly"
 ],
 "db-step-up": [
  "Use a box or step about knee height or lower",
  "Make sure the box will not slide"
 ]
};
  Object.keys(SETUP).forEach((k) => { if (EX[k]) EX[k].setup = SETUP[k]; });
  const SWAP_EXTRA = { cardio: ['step-up', 'db-step-up'], biceps: ['row', 'seated-row', 'lat-pulldown'], triceps: ['pushup', 'incline-pushup', 'chest-press', 'db-bench-press'] };
  function alternatives(name) {
    const k = keyFor(name); if (!k) return [];
    const g = EX[k].g;
    const out = Object.keys(EX).filter((x) => EX[x].g === g);
    (SWAP_EXTRA[g] || []).forEach((x) => { if (!out.includes(x)) out.push(x); });
    return out;
  }

  // Names used elsewhere in the app that share a demo.
  const ALIAS = {
    'squats': 'squat', 'squat': 'squat', 'chair squat': 'chair-squat', 'sit-to-stand': 'chair-squat',
    'glute bridges': 'glute-bridge', 'glute bridge': 'glute-bridge',
    'push-ups': 'pushup', 'push-up': 'pushup', 'incline push-ups': 'incline-pushup', 'incline push-up': 'incline-pushup',
    'wall push-up': 'wall-pushup', 'wall push-ups': 'wall-pushup', 'close-grip push-ups': 'pushup',
    'plank': 'plank', 'knee plank': 'knee-plank', 'dead bug': 'dead-bug', 'bird dog': 'bird-dog',
    'good mornings': 'good-morning', 'hip hinge': 'good-morning', 'romanian deadlift': 'rdl', 'dumbbell deadlift': 'rdl',
    'lunges': 'split-squat', 'split squat': 'split-squat', 'bulgarian split squat': 'split-squat',
    'high knees': 'high-knee-march', 'high-knee march': 'high-knee-march', 'march in place': 'march',
    'standing knee drive': 'knee-drive', 'step-up': 'step-up', 'step-ups': 'step-up',
    'shoulder press': 'shoulder-press', 'arnold press': 'shoulder-press', 'bicep curl': 'bicep-curl', 'hammer curl': 'bicep-curl',
    'bent-over row': 'row', 'renegade row': 'row', 'brisk walk': 'walk', 'after-meal walk': 'walk',
    'calf raises': 'calf-raise', 'calf raise': 'calf-raise', 'cat-cow': 'cat-cow', "child's pose rock": 'childs-pose'
  };
  function keyFor(name) {
    if (!name) return null;
    if (EX[name]) return name;
    const low = String(name).toLowerCase();
    if (ALIAS[low]) return ALIAS[low];
    if (!keyFor._names) { keyFor._names = {}; Object.keys(EX).forEach((k) => keyFor._names[EX[k].name.toLowerCase()] = k); }
    return keyFor._names[low] || null;
  }

  // ---------- Precompute per exercise (pins, bounds) ----------
  function prepare(ex) {
    if (ex._ready) return ex;
    const a = solve(ex.A);
    if (ex.pinHands) { ex._nh = a.nh.slice(); ex._fh = (a.fh).slice(); }
    const pts = [];
    [0, 0.25, 0.5, 0.75, 1].forEach((k) => {
      const s = frame(ex, k, k);
      ['hip', 'shoulder', 'nh', 'fh', 'na', 'fa', 'nk', 'fk', 'ne', 'fe', 'ntoe', 'ftoe'].forEach((n) => pts.push(s[n]));
      pts.push([s.head[0] - 11, s.head[1] + 11], [s.head[0] + 11, s.head[1] + 11]);
    });
    (ex.props || []).forEach((p) => {
      if (p.type === 'wall') pts.push([p.x + 6, 10]);
      if (p.type === 'bench' || p.type === 'step') { pts.push([p.x1, 0], [p.x2, p.h]); }
      if (p.type === 'chair') { pts.push([p.x1, 80], [p.x2, 0]); }
      if (p.type === 'rect') { pts.push([p.x, p.y], [p.x + p.w, p.y + p.h]); }
      if (p.type === 'line') { p.p.forEach((q) => pts.push(q)); }
      if (p.type === 'circle') { pts.push([p.c[0] - p.r, p.c[1] + p.r], [p.c[0] + p.r, 0]); }
    });
    let x1 = Infinity, x2 = -Infinity, y2 = 0;
    pts.forEach((p) => { x1 = Math.min(x1, p[0]); x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]); });
    const pad = 14;
    x1 -= pad; x2 += pad; y2 += pad;
    let w = x2 - x1, h = y2 + 10;
    const ratio = 4 / 3;
    if (w / h < ratio) { const nw = h * ratio; x1 -= (nw - w) / 2; w = nw; }
    else { h = w / ratio; }
    ex._vb = [x1, -(h - 10), w, h];
    ex._ready = true;
    return ex;
  }

  function frame(ex, k, ph) {
    const p = blend(ex.A, ex.B, k);
    if (ex.cycle) {
      const a = -2 * Math.PI * (ph === undefined ? k / 2 : ph), c = ex.cycle.c, r = ex.cycle.r;
      p.l = { to: [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)], bend: 'f' };
      p.r = { to: [c[0] - r * Math.cos(a), c[1] - r * Math.sin(a)], bend: 'f' };
    }
    const s = solve(p);
    if (ex.pinHands && ex._nh) {
      const bend = ex.handBend || 'b';
      [s.ne, s.nh] = ik(s.shoulder, ex._nh, L.ua, L.fa, bend);
      [s.fe, s.fh] = ik(s.shoulder, ex._fh, L.ua, L.fa, bend);
    }
    return s;
  }

  // ---------- Rendering ----------
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const isHl = (ex, part) => {
    const h = ex.hl || [];
    if (part === 'th') return h.includes('legs') || h.includes('hams');
    if (part === 'sh') return h.includes('legs') || h.includes('calves');
    if (part === 'ua') return h.includes('arms') || h.includes('ua');
    if (part === 'fa') return h.includes('arms');
    return false;
  };

  function drawProps(ex, g) {
    const vb = ex._vb;
    (ex.props || []).forEach((p) => {
      if (p.type === 'mat') { const x1 = p.x1 !== undefined ? p.x1 : vb[0] + 10, x2 = p.x2 !== undefined ? p.x2 : vb[0] + vb[2] - 10; el('rect', { x: x1, y: -1, width: x2 - x1, height: 4, rx: 2, fill: '#3b2a35' }, g); }
      if (p.type === 'rect') el('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: p.r || 0, fill: p.fill || COL.prop }, g);
      if (p.type === 'line') el('polyline', { points: p.p.map((q) => q.join(',')).join(' '), fill: 'none', stroke: p.c || COL.propLine, 'stroke-width': p.w || 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      if (p.type === 'circle') el('circle', { cx: p.c[0], cy: p.c[1], r: p.r, fill: p.ring ? 'none' : (p.fill || COL.propLine), stroke: p.ring ? COL.propLine : 'none', 'stroke-width': 4 }, g);
      if (p.type === 'wall') el('rect', { x: p.x, y: -2, width: 8, height: 170, rx: 2, fill: COL.prop }, g);
      if (p.type === 'bench' || p.type === 'step') {
        el('rect', { x: p.x1, y: p.h - 7, width: p.x2 - p.x1, height: 7, rx: 3, fill: COL.propLine }, g);
        el('rect', { x: p.x1 + 3, y: 0, width: p.x2 - p.x1 - 6, height: p.h - 7, rx: 2, fill: COL.prop }, g);
      }
      if (p.type === 'chair') {
        const c = { fill: 'none', stroke: COL.propLine, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
        el('path', Object.assign({ d: `M${p.x1} 0 L${p.x1} ${p.seat} L${p.x2} ${p.seat} L${p.x2} 0 M${p.x1} ${p.seat} L${p.x1 - 3} ${p.seat + 44}` }, c), g);
      }
    });
  }

  function build(container, key, opts) {
    const ex = prepare(EX[key]);
    const vb = ex._vb;
    const svg = el('svg', { viewBox: vb.join(' '), class: 'fig-svg', 'aria-label': ex.name + ' demo', role: 'img' });
    el('line', { x1: vb[0], x2: vb[0] + vb[2], y1: 0, y2: 0, stroke: COL.ground, 'stroke-width': 2 }, svg);
    const g = el('g', { transform: 'scale(1,-1)' }, svg);
    drawProps(ex, g);
    const seg = (w, c) => el('line', { 'stroke-width': w, stroke: c, 'stroke-linecap': 'round' }, g);
    const hlTorso = (ex.hl || []).some((x) => x === 'core' || x === 'back' || x === 'chest');
    const parts = {
      fua: seg(W.ua, isHl(ex, 'ua') ? COL.hlFar : COL.far), ffa: seg(W.fa, isHl(ex, 'fa') ? COL.hlFar : COL.far),
      fth: seg(W.th, isHl(ex, 'th') ? COL.hlFar : COL.far), fsh: seg(W.sh, isHl(ex, 'sh') ? COL.hlFar : COL.far), ffoot: seg(W.foot, COL.far),
      torso: el('path', { 'stroke-width': W.torso, stroke: COL.near, fill: 'none', 'stroke-linecap': 'round' }, g),
      torsoHl: hlTorso ? el('path', { 'stroke-width': W.torso - 5, stroke: COL.hl, fill: 'none', 'stroke-linecap': 'round' }, g) : null,
      glute: (ex.hl || []).includes('glutes') ? el('circle', { r: 8.5, fill: COL.hl }, g) : null,
      head: el('circle', { r: L.head, fill: COL.near }, g),
      nth: seg(W.th, isHl(ex, 'th') ? COL.hl : COL.near), nsh: seg(W.sh, isHl(ex, 'sh') ? COL.hl : COL.near), nfoot: seg(W.foot, COL.near),
      nua: seg(W.ua, isHl(ex, 'ua') ? COL.hl : COL.near), nfa: seg(W.fa, isHl(ex, 'fa') ? COL.hl : COL.near),
      dyn: ex.dyn ? el('g', {}, g) : null,
      dbs: (ex.props || []).some((p) => p.type === 'db') ? [el('rect', { width: 16, height: 7, rx: 2, fill: '#8b8b96' }, g), el('rect', { width: 16, height: 7, rx: 2, fill: '#b9b9c4' }, g)] : null
    };
    container.innerHTML = '';
    container.appendChild(svg);
    const inst = { ex, parts, container, period: (ex.period || 2.6) * 1000, offset: opts && opts.offset || 0 };
    render(inst, 0);
    return inst;
  }

  const C = '#9a9aa6', PAD = '#5b5b68';
  function dynSvg(ex, s) {
    let o = '';
    const ln = (a, b, w, c) => { o += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`; };
    const rc = (cx, cy, w, h, c, r) => { o += `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${r || 2}" fill="${c}"/>`; };
    ex.dyn.forEach((d) => {
      const at = s[d.at || 'nh'];
      if (d.type === 'cable') ln(d.from, at, 1.6, C);
      if (d.type === 'lever') ln(d.from, at, 5, COL.propLine);
      if (d.type === 'grip') rc(s.nh[0], s.nh[1], 6, 14, '#b9b9c4', 2);
      if (d.type === 'bar') rc(s.nh[0], s.nh[1], 34, 5, '#b9b9c4', 2);
      if (d.type === 'goblet') rc(s.nh[0] - 3, s.nh[1] + 2, 9, 20, '#b9b9c4', 3);
      if (d.type === 'hipdb') rc(s.hip[0], s.hip[1] + 10, 22, 9, '#b9b9c4', 3);
      if (d.type === 'cuff') o += `<circle cx="${s.na[0]}" cy="${s.na[1]}" r="4.5" fill="#b9b9c4"/>`;
      if (d.type === 'seat') rc(s.hip[0], 17, 26, 6, COL.propLine, 2);
      if (d.type === 'crank') { ln(d.c, s.na, 3, C); ln(d.c, s.fa, 3, '#6c6c77'); o += `<circle cx="${d.c[0]}" cy="${d.c[1]}" r="4" fill="${C}"/>`; }
      if (d.type === 'lp-plate') {
        const u = d.d, pp = [-u[1], u[0]], a = s.na;
        const c0 = [a[0] + u[0] * 7, a[1] + u[1] * 7];
        ln([c0[0] - pp[0] * 12, c0[1] - pp[1] * 12], [c0[0] + pp[0] * 26, c0[1] + pp[1] * 26], 6, COL.propLine);
      }
      if (d.type === 'roller') {
        const sx = (s.na[0] - s.nk[0]) / L.sh, sy = (s.na[1] - s.nk[1]) / L.sh;
        const nx = -sy * d.side, ny = sx * d.side;
        const c = [s.na[0] + nx * 8 - sx * 4, s.na[1] + ny * 8 - sy * 4];
        ln(d.pivot, c, 5, COL.propLine);
        o += `<circle cx="${c[0]}" cy="${c[1]}" r="6.5" fill="${PAD}"/>`;
      }
    });
    return o;
  }
  const setL = (e, a, b) => { e.setAttribute('x1', a[0]); e.setAttribute('y1', a[1]); e.setAttribute('x2', b[0]); e.setAttribute('y2', b[1]); };
  function render(inst, k, ph) {
    const s = frame(inst.ex, k, ph), P = inst.parts;
    if (P.dyn) P.dyn.innerHTML = dynSvg(inst.ex, s);
    setL(P.fua, s.shoulder, s.fe); setL(P.ffa, s.fe, s.fh);
    setL(P.fth, s.hip, s.fk); setL(P.fsh, s.fk, s.fa); setL(P.ffoot, s.fa, s.ftoe);
    const dx = s.shoulder[0] - s.hip[0], dy = s.shoulder[1] - s.hip[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const cx = (s.hip[0] + s.shoulder[0]) / 2 + nx * s.arch * 2, cy = (s.hip[1] + s.shoulder[1]) / 2 + ny * s.arch * 2;
    P.torso.setAttribute('d', `M${s.hip[0]} ${s.hip[1]} Q${cx} ${cy} ${s.shoulder[0]} ${s.shoulder[1]}`);
    if (P.torsoHl) {
      const h = inst.ex.hl;
      let a = 0.18, b = 0.82;
      if (h.includes('chest') || h.includes('back')) { a = 0.5; b = 0.9; }
      if (h.includes('core')) { a = 0.15; b = h.includes('back') ? 0.9 : 0.6; }
      const pt = (u) => [(1 - u) * (1 - u) * s.hip[0] + 2 * (1 - u) * u * cx + u * u * s.shoulder[0], (1 - u) * (1 - u) * s.hip[1] + 2 * (1 - u) * u * cy + u * u * s.shoulder[1]];
      const p1 = pt(a), pm = pt((a + b) / 2), p2 = pt(b);
      P.torsoHl.setAttribute('d', `M${p1[0]} ${p1[1]} L${pm[0]} ${pm[1]} L${p2[0]} ${p2[1]}`);
    }
    if (P.glute) { P.glute.setAttribute('cx', s.hip[0] - Math.cos(Math.atan2(dy, dx)) * 2); P.glute.setAttribute('cy', s.hip[1] - Math.sin(Math.atan2(dy, dx)) * 2); }
    P.head.setAttribute('cx', s.head[0]); P.head.setAttribute('cy', s.head[1]);
    setL(P.nth, s.hip, s.nk); setL(P.nsh, s.nk, s.na); setL(P.nfoot, s.na, s.ntoe);
    setL(P.nua, s.shoulder, s.ne); setL(P.nfa, s.ne, s.nh);
    if (P.dbs) {
      [[P.dbs[0], s.fh], [P.dbs[1], s.nh]].forEach(([r, h]) => { r.setAttribute('x', h[0] - 8); r.setAttribute('y', h[1] - 3.5); });
    }
  }

  // One animation loop for every mounted demo.
  const live = new Set();
  let raf = null;
  const reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function loop(ts) {
    live.forEach((inst) => {
      if (!inst.container.isConnected) { live.delete(inst); return; }
      if (inst.paused) return;
      const ph = ((ts + inst.offset) % inst.period) / inst.period;
      // ease in-out with a short hold at each end
      let k = 0.5 - 0.5 * Math.cos(2 * Math.PI * ph);
      k = Math.min(1, Math.max(0, (k - 0.06) / 0.88));
      render(inst, k, ph);
    });
    raf = live.size ? requestAnimationFrame(loop) : null;
  }

  function mount(container, name, opts) {
    const key = keyFor(name);
    if (!key) return null;
    const inst = build(container, key, opts);
    inst.set = (k) => render(inst, k);
    if (reduce) { render(inst, 1); return inst; }
    live.add(inst);
    if (!raf) raf = requestAnimationFrame(loop);
    return inst;
  }

  function info(name) { const k = keyFor(name); return k ? EX[k] : null; }

  global.Figures = { mount, has: (n) => !!keyFor(n), info, keyFor, alternatives, get: (k) => EX[k], list: () => Object.keys(EX), _frame: (k, t, ph) => frame(prepare(EX[k]), t, ph), _prep: (k) => prepare(EX[k]), _ex: EX };
})(typeof window !== 'undefined' ? window : globalThis);
