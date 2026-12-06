// Rubik's Cube solver: original Kociemba two-phase implementation.
// Move tables are built at runtime; search is node-budgeted and deterministic.
// No clock, network, or environment reads affect the solutions.
// My own Kociemba two-phase solver core (original implementation).
// Cubie model: cp/co for 8 corners, ep/eo for 12 edges.
// Corner order: URF UFL ULB UBR DFR DLF DBL DRB
// Edge order:    UR UF UL UB DR DF DL DB FR FL BL BR
// Move m = face*3 + power (power 0 = quarter, 1 = half, 2 = counter-quarter).

const FACES = 'URFDLB';

// Quarter-turn data: for face f, newCp[to] = oldCp[CP[f][to]],
// newCo[to] = (oldCo[CP[f][to]] + CO[f][to]) % 3, likewise edges.
const CP = [
  [3, 0, 1, 2, 4, 5, 6, 7],
  [4, 1, 2, 0, 7, 5, 6, 3],
  [1, 5, 2, 3, 0, 4, 6, 7],
  [0, 1, 2, 3, 5, 6, 7, 4],
  [0, 2, 6, 3, 4, 1, 5, 7],
  [0, 1, 3, 7, 4, 5, 2, 6],
];
const CO = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 1, 1, 0, 0, 2],
  [1, 2, 0, 0, 2, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 2, 0, 0, 2, 1, 0],
  [0, 0, 1, 2, 0, 0, 2, 1],
];
const EP = [
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11],
  [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0],
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11],
  [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11],
  [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],
];
const EO = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
];

// Facelet positions (54-string, faces U R F D L B, row-major).
const CF = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EF = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
const CCOL = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const ECOL = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

function newCube() {
  return { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
}

function quarter(c, f) {
  const cp = c.cp, co = c.co, ep = c.ep, eo = c.eo;
  const p = CP[f], q = CO[f], r = EP[f], s = EO[f];
  const ncp = new Array(8), nco = new Array(8), nep = new Array(12), neo = new Array(12);
  for (let i = 0; i < 8; i++) { ncp[i] = cp[p[i]]; nco[i] = (co[p[i]] + q[i]) % 3; }
  for (let i = 0; i < 12; i++) { nep[i] = ep[r[i]]; neo[i] = (eo[r[i]] + s[i]) % 2; }
  c.cp = ncp; c.co = nco; c.ep = nep; c.eo = neo;
  return c;
}

function turn(c, m) {
  const f = (m / 3) | 0;
  const n = (m % 3) + 1;
  for (let k = 0; k < n; k++) quarter(c, f);
  return c;
}

function isSolved(c) {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

function toFacelets(c) {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) out[CF[i][(n + c.co[i]) % 3]] = CCOL[c.cp[i]][n];
  for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) out[EF[i][(n + c.eo[i]) % 2]] = ECOL[c.ep[i]][n];
  return out.join('');
}

function fromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = newCube();
  const seenC = new Set(), seenE = new Set();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CF[i][ori]] !== 'U' && s[CF[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const a = s[CF[i][(ori + 1) % 3]], b = s[CF[i][(ori + 2) % 3]];
    const j = CCOL.findIndex((cc) => cc[0] === s[CF[i][ori]] && cc[1] === a && cc[2] === b);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j); c.cp[i] = j; c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EF[i][0]], b = s[EF[i][1]];
    let j = ECOL.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) { j = ECOL.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j); c.ep[i] = j; c.eo[i] = o;
  }
  if (toFacelets(c) !== s) return null;
  return c;
}

const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

// ---- combinatorics ----
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const CNK = [];
for (let n = 0; n <= 12; n++) { CNK.push([]); for (let k = 0; k <= 12; k++) CNK[n].push(k > n ? 0 : k === 0 || k === n ? 1 : CNK[n - 1][k - 1] + CNK[n - 1][k]); }
const Cnk = (n, k) => (k < 0 || k > n || n < 0 ? 0 : CNK[n][k]);

// Subset coordinate: perm holds cubies; S = [lo..hi], n = |S|, N = perm length.
// index = combRank * n! + lehmerRank, combRank = sum C(pos[k], k+1) over sorted subset positions.
function subsetGet(perm, lo, hi) {
  const n = hi - lo + 1;
  let a = 0, k = 0;
  const order = [];
  for (let i = 0; i < perm.length; i++) {
    if (perm[i] >= lo && perm[i] <= hi) { a += Cnk(i, k + 1); order.push(perm[i]); k++; }
  }
  let b = 0;
  const rest = [];
  for (let v = lo; v <= hi; v++) rest.push(v);
  for (let j = 0; j < n; j++) {
    const r = rest.indexOf(order[j]);
    b += r * FACT[n - 1 - j];
    rest.splice(r, 1);
  }
  return a * FACT[n] + b;
}

// Inverse of subsetGet for a partial placement: returns array of length N with
// subset cubies placed and -1 elsewhere.
function subsetPlace(index, lo, hi, N) {
  const n = hi - lo + 1;
  let b = index % FACT[n];
  let a = (index / FACT[n]) | 0;
  const order = [];
  const rest = [];
  for (let v = lo; v <= hi; v++) rest.push(v);
  for (let j = 0; j < n; j++) {
    const f = FACT[n - 1 - j];
    const d = (b / f) | 0;
    b %= f;
    order.push(rest[d]);
    rest.splice(d, 1);
  }
  const pos = new Array(n);
  for (let k = n - 1; k >= 0; k--) {
    let p = k;
    while (Cnk(p + 1, k + 1) <= a) p++;
    pos[k] = p;
    a -= Cnk(p, k + 1);
  }
  const out = new Array(N).fill(-1);
  for (let k = 0; k < n; k++) out[pos[k]] = order[k];
  return out;
}

// Fill a partial placement's -1 slots with the remaining cubie values ascending.
function completePlacement(part, lo, hi) {
  const used = new Set(part.filter((v) => v >= 0));
  const rest = [];
  for (let v = 0; v < part.length; v++) if (!used.has(v)) rest.push(v);
  const out = part.slice();
  let j = 0;
  for (let i = 0; i < out.length; i++) if (out[i] === -1) out[i] = rest[j++];
  return out;
}

function twistGet(c) { let v = 0; for (let i = 0; i < 7; i++) v = 3 * v + c.co[i]; return v; }
function twistSet(c, v) {
  let s = 0;
  for (let i = 6; i >= 0; i--) { c.co[i] = v % 3; s += c.co[i]; v = (v / 3) | 0; }
  c.co[7] = (3 - (s % 3)) % 3;
}
function flipGet(c) { let v = 0; for (let i = 0; i < 11; i++) v = 2 * v + c.eo[i]; return v; }
function flipSet(c, v) {
  let s = 0;
  for (let i = 10; i >= 0; i--) { c.eo[i] = v % 2; s += c.eo[i]; v = (v / 2) | 0; }
  c.eo[11] = (2 - (s % 2)) % 2;
}

function cornerParity(c) {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (c.cp[j] > c.cp[i]) s++;
  return s % 2;
}

// ---- tables ----
const N = { twist: 2187, flip: 2048, frtobr: 11880, urftodlf: 20160, urtodf: 20160, urtoul: 1320, ubtodf: 1320 };
const SLICE_N = 495;

function buildMoveTable(kind, size, setFn, getFn) {
  const tab = new Int32Array(size * 18);
  const c = newCube();
  for (let i = 0; i < size; i++) {
    const base = newCube();
    setFn(base, i);
    for (let f = 0; f < 6; f++) {
      c.cp = base.cp.slice(); c.co = base.co.slice(); c.ep = base.ep.slice(); c.eo = base.eo.slice();
      for (let p = 0; p < 3; p++) {
        quarter(c, f);
        tab[i * 18 + f * 3 + p] = getFn(c);
      }
    }
  }
  return tab;
}

function bfsPrune(size, moves, nextFn, origin = 0) {
  const tab = new Uint8Array(size).fill(255);
  tab[origin] = 0;
  const q = new Int32Array(size);
  let qh = 0, qt = 0;
  q[qt++] = origin;
  while (qh < qt) {
    const i = q[qh++];
    const d = tab[i] + 1;
    for (const m of moves) {
      const j = nextFn(i, m);
      if (tab[j] === 255) { tab[j] = d; q[qt++] = j; }
    }
  }
  return tab;
}

function buildTables() {
  const T = {};
  const setTwist = (c, i) => twistSet(c, i);
  const setFlip = (c, i) => flipSet(c, i);
  const setCornerSub = (lo, hi) => (c, i) => { c.cp = completePlacement(subsetPlace(i, lo, hi, 8), lo, hi); };
  const setEdgeSub = (lo, hi) => (c, i) => { c.ep = completePlacement(subsetPlace(i, lo, hi, 12), lo, hi); };
  T.twist = buildMoveTable('twist', N.twist, setTwist, twistGet);
  T.flip = buildMoveTable('flip', N.flip, setFlip, flipGet);
  T.frtobr = buildMoveTable('frtobr', N.frtobr, setEdgeSub(8, 11), (c) => subsetGet(c.ep, 8, 11));
  T.urftodlf = buildMoveTable('urftodlf', N.urftodlf, setCornerSub(0, 5), (c) => subsetGet(c.cp, 0, 5));
  T.urtodf = buildMoveTable('urtodf', N.urtodf, setEdgeSub(0, 5), (c) => subsetGet(c.ep, 0, 5));
  T.urtoul = buildMoveTable('urtoul', N.urtoul, setEdgeSub(0, 2), (c) => subsetGet(c.ep, 0, 2));
  T.ubtodf = buildMoveTable('ubtodf', N.ubtodf, setEdgeSub(3, 5), (c) => subsetGet(c.ep, 3, 5));

  const ALL = Array.from({ length: 18 }, (_, m) => m);
  const sliceOf = (fr) => (fr / 24) | 0;
  // Phase-1 pruning: (flip, slice) and (twist, slice); slice transition uses perm=0 representative.
  // Solved slice is AH (slice edges at positions 8..11), so BFS starts there.
  const AH0 = (() => { let a = 0; const pos = [8, 9, 10, 11]; for (let k = 0; k < 4; k++) a += Cnk(pos[k], k + 1); return a; })();
  T.sliceFlip = bfsPrune(N.flip * SLICE_N, ALL, (i, m) => {
    const slice = i % SLICE_N, flip = (i / SLICE_N) | 0;
    return T.flip[flip * 18 + m] * SLICE_N + sliceOf(T.frtobr[slice * 24 * 18 + m]);
  }, AH0);
  T.sliceTwist = bfsPrune(N.twist * SLICE_N, ALL, (i, m) => {
    const slice = i % SLICE_N, twist = (i / SLICE_N) | 0;
    return T.twist[twist * 18 + m] * SLICE_N + sliceOf(T.frtobr[slice * 24 * 18 + m]);
  }, AH0);
  // Joint (flip, twist) phase-1 pruning table — built but unused by the
  // shipped driver (measured: it halves node rate without changing results).
  // Phase-2 moves: U,U2,U',R2,F2,D,D2,D',L2,B2
  const M2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
  // Slice combination of the subgroup state: slice edges at positions 8..11.
  const AH = AH0;
  T.sliceH = AH;
  const parityMove = (parity, m) => parity ^ ((m % 3 === 1) ? 0 : 1);
  const mkPhase2 = (coordTab) => bfsPrune(N.urftodlf * 24 * 2, M2, (i, m) => {
    const parity = i % 2;
    const rest = (i / 2) | 0;
    const perm = rest % 24;
    const coord = (rest / 24) | 0;
    const coord2 = coordTab[coord * 18 + m];
    const perm2 = T.frtobr[(AH * 24 + perm) * 18 + m] % 24;
    return (coord2 * 24 + perm2) * 2 + parityMove(parity, m);
  });
  T.corner2 = mkPhase2(T.urftodlf);
  T.edge2 = mkPhase2(T.urtodf);
  T.M2 = M2;
  T.parityMove = parityMove;
  return T;
}

// Merge URtoUL + UBtoDF coordinates into a URtoDF coordinate (decode both,
// build the partial edge placement, read the combined coordinate).
function mergeURtoDF(urtoul, ubtodf) {
  const a = subsetPlace(urtoul, 0, 2, 12);
  const b = subsetPlace(ubtodf, 3, 5, 12);
  const ep = new Array(12).fill(-1);
  for (let i = 0; i < 12; i++) if (a[i] >= 0) ep[i] = a[i];
  for (let i = 0; i < 12; i++) if (b[i] >= 0) ep[i] = b[i];
  return subsetGet(ep, 0, 5);
}

// Whole-cube rotations derived from the net geometry (3D facelet coords).
// Rotation R: newString[dest] = oldString[perm[dest]]; centreMap maps a face
// letter naming a POSITION in the rotated frame to the face letter (centre
// colour) it is in the original frame.

function faceletGeom() {
  const pos = [], nrm = [];
  for (let f = 0; f < 6; f++) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        let p, n;
        if (f === 0) { p = [c - 1, 1, r - 1]; n = [0, 1, 0]; }
        if (f === 1) { p = [1, 1 - r, 1 - c]; n = [1, 0, 0]; }
        if (f === 2) { p = [c - 1, 1 - r, 1]; n = [0, 0, 1]; }
        if (f === 3) { p = [c - 1, -1, 1 - r]; n = [0, -1, 0]; }
        if (f === 4) { p = [-1, 1 - r, c - 1]; n = [-1, 0, 0]; }
        if (f === 5) { p = [1 - c, 1 - r, -1]; n = [0, 0, -1]; }
        pos.push(p); nrm.push(n);
      }
    }
  }
  return { pos, nrm };
}

function applyMat(M, v) {
  return [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
}
function transpose(M) { return [[M[0][0], M[1][0], M[2][0]], [M[0][1], M[1][1], M[2][1]], [M[0][2], M[1][2], M[2][2]]]; }

function makeRotation(M) {
  const { pos, nrm } = faceletGeom();
  const Minv = transpose(M);
  const lookup = new Map();
  for (let i = 0; i < 54; i++) lookup.set(pos[i].join(',') + '|' + nrm[i].join(','), i);
  const perm = new Array(54);
  for (let d = 0; d < 54; d++) {
    const sp = applyMat(Minv, pos[d]);
    const sn = applyMat(Minv, nrm[d]);
    perm[d] = lookup.get(sp.join(',') + '|' + sn.join(','));
  }
  // centreMap: position face letter -> original face letter at that position.
  const centreMap = {};
  const faceNormal = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
  for (let f = 0; f < 6; f++) {
    const srcN = applyMat(Minv, faceNormal[f]);
    const srcFace = faceNormal.findIndex((n) => n.join(',') === srcN.join(','));
    centreMap[FACES[f]] = FACES[srcFace];
  }
  // Rotating the whole cube relabels face letters (centres stay in place in
  // this format): sigma maps an original face letter to the position face
  // its centre moves to, i.e. the inverse of centreMap.
  const sigma = {};
  for (const [pos, src] of Object.entries(centreMap)) sigma[src] = pos;
  return {
    perm,
    centreMap,
    sigma,
    rotateString: (s) => perm.map((i) => sigma[s[i]]).join(''),
    // map a rotated-frame move number back to an original-frame move number
    unmapMove: (m) => {
      const faceLetter = FACES[(m / 3) | 0];
      const orig = centreMap[faceLetter];
      return FACES.indexOf(orig) * 3 + (m % 3);
    },
  };
}

const ROTATIONS = [
  makeRotation([[1, 0, 0], [0, 1, 0], [0, 0, 1]]),
  makeRotation([[0, -1, 0], [1, 0, 0], [0, 0, 1]]), // about F axis
  makeRotation([[1, 0, 0], [0, 0, -1], [0, 1, 0]]), // about R axis
];

// Search driver (v6): Kociemba two-phase, phase-1 depth loop ascending.
// h1 = max(sliceFlip, sliceTwist). Phase 2 attempted at every
// phase-1 leaf in the subgroup with iterative deepening, capped only by
// the shared node budget. Deterministic: node budget, fixed move order.

const NEXT1 = [];
for (let last = 0; last < 7; last++) {
  const out = [];
  for (let f = 0; f < 6; f++) {
    if (last === 6 || (f !== last && f !== last - 3)) for (let p = 0; p < 3; p++) out.push(f * 3 + p);
  }
  NEXT1.push(out);
}
const NEXT2 = [];
for (let last = 0; last < 7; last++) {
  NEXT2.push([0, 1, 2, 4, 7, 9, 10, 11, 13, 16].filter((m) => last === 6 || (((m / 3) | 0) !== last && ((m / 3) | 0) !== last - 3)));
}
const IN_M2 = new Uint8Array(18);
for (const m of [0, 1, 2, 4, 7, 9, 10, 11, 13, 16]) IN_M2[m] = 1;

function makeSolver(T) {
  const { twist, flip, frtobr, urftodlf, urtodf, urtoul, ubtodf, sliceFlip, sliceTwist, corner2, edge2, parityMove, sliceH } = T;

  const h1 = (fl, tw, sl) => {
    const a = sliceFlip[fl * SLICE_N + sl];
    const b = sliceTwist[tw * SLICE_N + sl];
    return a > b ? a : b;
  };
  const h2 = (ud, cc, perm, par) => {
    const a = edge2[(ud * 24 + perm) * 2 + par];
    const b = corner2[(cc * 24 + perm) * 2 + par];
    return a > b ? a : b;
  };

  function solveCube(cube, budget, maxLen = 22, initBest = 0) {
    const flip0 = flipGet(cube);
    const twist0 = twistGet(cube);
    const fr0 = subsetGet(cube.ep, 8, 11);
    const slice0 = (fr0 / 24) | 0;
    const parity0 = cornerParity(cube);
    const c0 = subsetGet(cube.cp, 0, 5);
    const uul0 = subsetGet(cube.ep, 0, 2);
    const ubd0 = subsetGet(cube.ep, 3, 5);

    const path = new Int8Array(32);
    let best = null;
    let bestLen = initBest > 0 ? initBest : maxLen + 1;
    let spent = 0;
    let stop = false;

    function phase2u(depth, togo, ud, cc, perm, par, last) {
      if (++spent > budget) { stop = true; return -1; }
      const h = h2(ud, cc, perm, par);
      if (togo === 0) return h === 0 ? 0 : -1;
      if (h > togo) return -1;
      const next = NEXT2[last];
      for (let k = 0; k < next.length; k++) {
        const m = next[k];
        path[depth] = m;
        const r = phase2u(depth + 1, togo - 1, urtodf[ud * 18 + m], urftodlf[cc * 18 + m], frtobr[(sliceH * 24 + perm) * 18 + m] % 24, parityMove(par, m), (m / 3) | 0);
        if (r >= 0) return r + 1;
        if (stop) return -1;
      }
      return -1;
    }

    function tryLeaf(depth, cc, fr, par, uul, ubd, last) {
      const ud = mergeURtoDF(uul, ubd);
      const perm = fr % 24;
      for (let d2 = h2(ud, cc, perm, par); depth + d2 < bestLen; d2++) {
        const used = phase2u(depth, d2, ud, cc, perm, par, last);
        if (used >= 0) {
          best = Array.from(path.subarray(0, depth + used));
          bestLen = depth + used;
          return;
        }
        if (stop) return;
      }
    }

    function phase1(depth, togo, fl, tw, sl, cc, fr, par, uul, ubd, last) {
      if (++spent > budget) { stop = true; return; }
      if (togo === 0) {
        if (h1(fl, tw, sl) === 0 && (depth === 0 || !IN_M2[path[depth - 1]])) {
          tryLeaf(depth, cc, fr, par, uul, ubd, last);
        }
        return;
      }
      if (h1(fl, tw, sl) > togo) return;
      const next = NEXT1[last];
      for (let k = 0; k < next.length; k++) {
        const m = next[k];
        path[depth] = m;
        phase1(depth + 1, togo - 1,
          flip[fl * 18 + m], twist[tw * 18 + m], (frtobr[sl * 24 * 18 + m] / 24) | 0,
          urftodlf[cc * 18 + m], frtobr[fr * 18 + m], parityMove(par, m),
          urtoul[uul * 18 + m], ubtodf[ubd * 18 + m], (m / 3) | 0);
        if (stop) return;
      }
    }

    for (let d1 = 0; d1 < bestLen && !stop; d1++) {
      phase1(0, d1, flip0, twist0, slice0, c0, fr0, parity0, uul0, ubd0, 6);
      if (best !== null && bestLen <= d1 + 1) break;
    }
    return { moves: best, nodes: spent };
  }

  return { solveCube };
}

{ moveName };


// ---- entry point: read every cube, solve, write solution.txt ----
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const BUDGET = 6000000;

function normalize(moves) {
  const q = (p) => (p === 0 ? 1 : p === 1 ? 2 : 3);
  const out = [];
  for (const m of moves) {
    const f = (m / 3) | 0, p = m % 3;
    if (out.length && ((out[out.length - 1] / 3) | 0) === f) {
      const last = out.pop();
      const tot = (q(last % 3) + q(p)) % 4;
      if (tot === 1) out.push(f * 3);
      else if (tot === 2) out.push(f * 3 + 1);
      else if (tot === 3) out.push(f * 3 + 2);
    } else out.push(m);
  }
  return out;
}

const T = buildTables();
const { solveCube } = makeSolver(T);
for (const id of readdirSync(I).sort()) {
  const s = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  let best = null, bestLen = 0;
  for (const R of ROTATIONS) {
    const r = solveCube(fromFacelets(R.rotateString(s)), BUDGET, 22, bestLen);
    if (r.moves && (bestLen === 0 || r.moves.length < bestLen)) {
      bestLen = r.moves.length;
      best = r.moves.map((m) => R.unmapMove(m));
    }
    if (bestLen <= 16) break;
  }
  const moves = best ? normalize(best) : [];
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
