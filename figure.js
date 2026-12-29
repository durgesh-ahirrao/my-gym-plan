/* 3D trainer: a jointed figure that performs each exercise from key poses.
   Pose units are metres. Figure faces +z, up is +y, its left side is +x.
   Limb targets: [x,y,z] = wrist/ankle position solved with two-bone IK,
   {t,k,s} = leg angles, {f,e,s} = arm angles (degrees), 'ankleL'/'kneeL' = hold that joint. */
(function () {
  if (!window.THREE) return;
  const T = THREE, D = Math.PI / 180;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const L = { th: .43, sh: .42, ua: .29, fa: .25, tr: .47, hw: .095, sw: .19 };
  const COL = { stage: 0x1546c0, floor: 0x2458d6, body: 0xf3f1ea, dark: 0x17150f, work: 0xe02b20, sleeve: 0xffc818, steel: 0xc9d2e6, pad: 0x101c40 };

  /* ---------- key poses ---------- */
  const S = { h: [0, .95, 0], p: 0, F: { t: 2, k: 4 }, H: { f: 4, s: 9, e: 14 } };          // relaxed standing
  const S2 = { h: [0, .945, 0], p: 0, F: [.11, .08, 0], H: { f: 4, s: 9, e: 14 } };          // standing, feet planted
  const UP = [0, 1, 0];
  const LIE = { h: [0, .11, 0], p: -90, kp: UP, fp: 80, H: [.33, .05, .02], F: { t: 90, k: 0 } };
  const LIEB = { h: [0, .11, 0], p: -90, kp: UP, fp: 0, H: [.33, .05, .02], F: [.12, .08, .48] };
  const QUAD = { h: [0, .5, -.25], p: 82, H: [.19, .035, .22], F: [.1, .06, -.67], kp: [0, -1, 1], fp: 180, ep: [.2, 0, -1] };
  const SEAT = { h: [0, .6, -.1], p: -8, H: [.27, .52, .02], ep: [.4, 0, -1], F: { t: 90, k: 90 }, fp: 0 };
  const gait = (u, sp, arm) => {
    const a = u * 2 * Math.PI, leg = q => { const t = 22 * Math.sin(q) + 4, k = 8 + 46 * Math.pow(Math.max(0, Math.cos(q)), 1.4); return { t, k }; };
    const l = leg(a), r = leg(a + Math.PI);
    return { h: [0, .95, 0], p: 4, FL: l, FR: r, fpL: (l.t - l.k) * .55, fpR: (r.t - r.k) * .55, ground: 1,
      HL: arm || { f: -20 * Math.sin(a), s: 7, e: 28 }, HR: arm || { f: 20 * Math.sin(a), s: 7, e: 28 } };
  };
  const POSE = {
    /* warm-up */
    bike: { cam: [72, 10, 2.9], dur: 1.7, fn: u => {
      const a = -u * 2 * Math.PI, c = (q, x) => [x, .37 + .15 * Math.sin(q), .3 + .15 * Math.cos(q)];
      return { h: [0, 1.0, -.12], p: 24, hd: -14, H: [.2, 1.08, .42], ep: [.4, -.6, -.6], FL: c(a, .1), FR: c(a + Math.PI, -.1), fp: -8 };
    }, eq: 'bike' },
    march: { cam: [58, 8, 3.1], k: [{ ...S, FL: { t: 78, k: 85 }, FR: { t: 0, k: 2 }, HL: { f: -28, s: 7, e: 50 }, HR: { f: 35, s: 7, e: 60 } }, { ...S, FL: { t: 0, k: 2 }, FR: { t: 78, k: 85 }, HL: { f: 35, s: 7, e: 60 }, HR: { f: -28, s: 7, e: 50 } }], t: [.7, .7] },
    legswing: { cam: [70, 8, 3.1], k: [{ ...S, FL: { t: -22, k: 14 }, FR: { t: 0, k: 3 }, HL: { f: 10, s: 30, e: 10 }, HR: [-.46, 1.12, .12] }, { ...S, FL: { t: 48, k: 8 }, FR: { t: 0, k: 3 }, HL: { f: -10, s: 30, e: 10 }, HR: [-.46, 1.12, .12] }], t: [.9, .9], eq: 'post' },
    armcircle: { cam: [25, 8, 3], dur: 1.8, fn: u => { const a = u * 2 * Math.PI; return { ...S2, H: [.71, 1.41 + .13 * Math.cos(a), .13 * Math.sin(a)], ep: [0, -1, -.4] }; } },
    catcow: { cam: [78, 10, 2.8], k: [{ ...QUAD, ar: .055, hd: -34 }, { ...QUAD, ar: -.1, hd: 34 }], t: [2, 2], eq: 'mat' },
    twist: { cam: [28, 12, 3], k: [{ ...S2, tw: 42, Hc: [-.1, -.1, .19], ep: [.8, -1, 0] }, { ...S2, tw: -42, Hc: [-.1, -.1, .19], ep: [.8, -1, 0] }], t: [1.3, 1.3] },
    heelslide: { cam: [66, 16, 2.8], k: [{ ...LIE, FL: [.11, .07, .867], FR: [-.11, .07, .867] }, { ...LIE, FL: [.11, .08, .44], FR: [-.11, .07, .867], fpL: 10 }], t: [1.8, 1.8], eq: 'mat' },
    anklerock: { cam: [74, 8, 3], k: [{ h: [0, .86, -.05], p: 5, FL: [.1, .08, .12], FR: [-.1, .1, -.42], fpR: -14, H: [.2, 1.25, .5], ep: [.5, -1, 0] }, { h: [0, .81, .12], p: 5, FL: [.1, .08, .12], FR: [-.1, .16, -.4], fpR: -42, H: [.2, 1.25, .5], ep: [.5, -1, 0] }], t: [1.3, 1.3], eq: 'wallF' },
    bandpull: { cam: [30, 12, 3], k: [{ ...S2, H: [.16, 1.38, .5], ep: [1, -.2, 0] }, { ...S2, H: [.68, 1.4, .16], ep: [.3, -.2, -1] }], t: [1.2, 1.6], eq: 'handband' },
    wallslide: { cam: [38, 8, 3.1], k: [{ ...S2, H: [.42, 1.62, -.07], ep: [1, -1, 0] }, { ...S2, H: [.24, 1.9, -.05], ep: [1, 0, 0] }], t: [1.8, 1.8], eq: 'wallB' },
    /* cool-down */
    quadst: { cam: [82, 8, 3.1], hold: 1, k: [{ ...S, FL: { t: -4, k: 70 }, FR: { t: 0, k: 3 }, HL: { f: -30, s: 8, e: 8 }, HR: [-.46, 1.12, .12], fpL: -70 }, { ...S, FL: { t: -6, k: 118 }, FR: { t: 0, k: 3 }, HL: { f: -38, s: 8, e: 30 }, HR: [-.46, 1.12, .12], fpL: -120 }], t: [1.6, 1.6], w: [0, 3], eq: 'postStrap' },
    hamst: { cam: [82, 8, 3], hold: 1, k: [{ h: [0, .92, -.06], p: 6, FL: [.1, .28, .52], FR: [-.1, .08, -.02], fpL: 62, H: [.21, .98, -.02], ep: [1, 0, -1] }, { h: [0, .92, -.1], p: 36, hd: -10, FL: [.1, .28, .52], FR: [-.1, .08, -.02], fpL: 66, H: [.21, .98, -.04], ep: [1, 0, -1] }], t: [1.6, 1.6], w: [0, 3], eq: 'stepLow' },
    calfst: { cam: [78, 8, 3.1], hold: 1, k: [{ h: [0, .85, -.2], p: 10, FR: [-.1, .08, .16], FL: [.1, .1, -.52], fpL: -10, H: [.2, 1.26, .47], ep: [.5, -1, 0] }, { h: [0, .83, -.09], p: 13, FR: [-.1, .08, .16], FL: [.1, .08, -.52], fpL: 0, H: [.2, 1.26, .47], ep: [.5, -1, 0] }], t: [1.6, 1.6], w: [0, 3], eq: 'wallF' },
    doorway: { cam: [32, 10, 3.1], hold: 1, k: [{ h: [0, .93, 0], p: 0, FL: [.1, .08, .22], FR: [-.1, .08, -.14], H: [.5, 1.62, .1], ep: [1, -1, .2] }, { h: [0, .91, .13], p: 3, FL: [.1, .08, .22], FR: [-.1, .1, -.14], fpR: -14, H: [.5, 1.62, .1], ep: [1, -1, .2] }], t: [1.6, 1.6], w: [0, 3], eq: 'door' },
    crossbody: { cam: [18, 10, 2.9], hold: 1, k: [{ ...S2, HL: [.1, 1.34, .46], HR: [-.1, 1.2, .34], ep: [.6, -1, 0] }, { ...S2, HL: [-.27, 1.36, .22], HR: [.1, 1.36, .26], ep: [.6, -.7, .4], epR: [-.6, -1, .3] }], t: [1.6, 1.6], w: [0, 3] },
    kneechest: { cam: [66, 16, 2.7], hold: 1, k: [{ ...LIEB, FL: { t: 150, k: 110 }, FR: [-.12, .08, .48], fpL: 20 }, { ...LIEB, FL: { t: 218, k: 118 }, FR: [-.12, .08, .48], H: 'thighL', ep: [1, -.3, 0], fpL: 40 }], t: [1.6, 1.6], w: [0, 3], eq: 'mat' },
    /* legs */
    slr: { cam: [66, 14, 2.9], k: [{ ...LIEB, FL: { t: 91, k: 0 }, FR: [-.12, .08, .46], fpL: 78 }, { ...LIEB, FL: { t: 128, k: 0 }, FR: [-.12, .08, .46], fpL: 116 }], t: [1.5, 2.2], w: [.3, .8], eq: 'mat' },
    bridge: { cam: [68, 12, 2.8], k: [{ ...LIEB }, { ...LIEB, h: [0, .36, -.066], p: -121, hd: 31 }], t: [1.3, 2.2], w: [.2, .9], eq: 'mat' },
    boxsquat: { cam: [62, 8, 3.1], k: [{ ...S2, h: [0, .94, 0], F: [.14, .08, 0], H: { f: 12, s: 6, e: 8 } }, { h: [0, .575, -.36], p: 34, hd: -16, F: [.14, .08, 0], H: { f: 84, s: 6, e: 8 } }], t: [2.2, 1.4], w: [.2, .4], eq: 'boxB' },
    legpress: { cam: [70, 14, 3], k: [{ h: [0, .43, -.1], p: -42, hd: 14, kp: UP, F: [.13, .745, .65], fp: 115, H: [.3, .37, .0], ep: [.4, 0, -1] }, { h: [0, .43, -.1], p: -42, hd: 14, kp: UP, F: [.13, .655, .45], fp: 115, H: [.3, .37, .0], ep: [.4, 0, -1] }], t: [2.4, 1.5], w: [.2, .2], eq: 'press' },
    calfraise: { cam: [66, 8, 3.1], k: [{ ...S2, HR: [-.46, 1.12, .12] }, { ...S2, h: [0, 1.028, .035], F: [.11, .165, .035], fp: -40, HR: [-.46, 1.16, .12] }], t: [1.1, 2.2], w: [.7, .1], eq: 'post' },
    legcurl: { cam: [70, 10, 2.8], k: [{ ...SEAT, F: { t: 90, k: 12 }, fp: 78 }, { ...SEAT, F: { t: 90, k: 88 }, fp: 4 }], t: [1.4, 2.3], w: [.2, .4], eq: 'curlM' },
    legext: { cam: [70, 10, 2.8], k: [{ ...SEAT, F: { t: 90, k: 90 }, fp: 0 }, { ...SEAT, F: { t: 90, k: 45 }, fp: 45 }], t: [1.4, 2.3], w: [.2, .7], eq: 'extM' },
    stepup: { cam: [70, 8, 3.2], k: [{ h: [0, .88, .1], p: 14, FL: [.1, .23, .32], FR: [-.1, .1, -.1], fpR: -14, HL: { f: -5, s: 8, e: 20 }, HR: { f: 14, s: 8, e: 25 } }, { h: [0, 1.093, .3], p: 3, FL: [.1, .23, .32], FR: [-.1, .25, .3], HL: { f: 6, s: 8, e: 20 }, HR: { f: 6, s: 8, e: 20 } }], t: [1.4, 2.4], w: [.3, .3], eq: 'step' },
    rdl: { cam: [76, 8, 3.1], k: [{ ...S2, h: [0, .935, 0], p: 2, H: { f: 6, s: 4, e: 4 } }, { h: [0, .885, -.2], p: 66, hd: -22, F: [.11, .08, 0], H: { f: -9, s: 2, e: 2 } }], t: [2.4, 1.6], w: [.2, .3], eq: 'dbx' },
    bandside: { cam: [14, 10, 3.1], k: [{ h: [-.11, .87, -.08], p: 24, hd: -12, FL: [.01, .08, 0], FR: [-.23, .08, 0], H: [.14, 1.08, .3], ep: [1, -1, 0] }, { h: [0, .86, -.08], p: 24, hd: -12, FL: [.23, .08, 0], FR: [-.23, .08, 0], H: [.14, 1.08, .3], ep: [1, -1, 0] }, { h: [.11, .87, -.08], p: 24, hd: -12, FL: [.23, .08, 0], FR: [-.01, .08, 0], H: [.14, 1.08, .3], ep: [1, -1, 0] }, { h: [0, .86, -.08], p: 24, hd: -12, FL: [.23, .08, 0], FR: [-.23, .08, 0], H: [.14, 1.08, .3], ep: [1, -1, 0] }], t: [.7, .7, .7, .7], w: [.2, .2, .2, .2], eq: 'kneeband' },
    wallsit: { cam: [70, 8, 3.1], hold: 1, k: [{ h: [0, .85, -.03], p: -2, F: [.13, .08, .3], H: { f: 10, s: 12, e: 5 } }, { h: [0, .74, -.03], p: -2, F: [.13, .08, .3], H: { f: 18, s: 14, e: 5 } }], t: [2, 1.6], w: [.2, 3], eq: 'wallB' },
    slbalance: { cam: [30, 8, 3.1], hold: 1, k: [{ ...S2, H: { f: 8, s: 20, e: 10 } }, { h: [.06, .925, 0], p: 4, FL: [.1, .08, 0], FR: [-.09, .36, -.12], fpR: -30, H: { f: 10, s: 46, e: 12 } }], t: [1.2, 1.2], w: [.3, 3.2] },
    /* core */
    deadbug: { cam: [64, 14, 2.9], k: [{ ...LIE, F: { t: 180, k: 90 }, H: { f: 180, s: 4, e: 2 }, fp: 60 }, { ...LIE, FL: { t: 104, k: 4 }, FR: { t: 180, k: 90 }, HL: { f: 180, s: 4, e: 2 }, HR: { f: 250, s: 4, e: 2 }, fp: 60, fpL: 80 }, { ...LIE, F: { t: 180, k: 90 }, H: { f: 180, s: 4, e: 2 }, fp: 60 }, { ...LIE, FR: { t: 104, k: 4 }, FL: { t: 180, k: 90 }, HR: { f: 180, s: 4, e: 2 }, HL: { f: 250, s: 4, e: 2 }, fp: 60, fpR: 80 }], t: [2, 1.6, 2, 1.6], w: [.2, .4, .2, .4], eq: 'mat' },
    birddog: { cam: [72, 12, 3], k: [{ ...QUAD }, { ...QUAD, FL: [.1, .52, -1.113], kpL: [0, -1, 0], fpL: -80, HR: [-.19, .58, .73], epR: [0, -1, 0] }, { ...QUAD }, { ...QUAD, FR: [-.1, .52, -1.113], kpR: [0, -1, 0], fpR: -80, HL: [.19, .58, .73], epL: [0, -1, 0] }], t: [1.6, 1.4, 1.6, 1.4], w: [.2, 1, .2, 1], eq: 'mat' },
    plank: { cam: [76, 10, 2.9], hold: 1, k: [{ h: [0, .19, -.02], p: 68, hd: -10, F: [.1, .14, -.855], fp: -80, H: [.19, .05, .67], ep: [0, -1, -.4], kp: [0, -1, 0] }, { h: [0, .29, 0], p: 81, F: [.1, .14, -.855], fp: -80, H: [.19, .05, .70], ep: [0, -1, -.4], kp: [0, -1, 0] }], t: [1.4, 1.4], w: [.2, 3.4], eq: 'mat' },
    sideplank: { cam: [14, 12, 2.7], hold: 1, k: [{ h: [-.02, .17, 0], p: 0, r: 62, FL: [-.4, .06, -.42], FR: [-.36, .18, -.42], fp: 180, kp: [-1, -.2, 1], kpR: [-1, -.2, 1], HL: [.46, .05, .26], HR: [.02, .42, .06], ep: [.1, -1, -.3], epR: [.4, 1, -.2] }, { h: [0, .31, 0], p: 0, r: 72, FL: [-.4, .06, -.42], FR: [-.34, .2, -.42], fp: 180, kp: [-1, -.2, 1], kpR: [-1, -.2, 1], HL: [.46, .05, .26], HR: [.04, .47, .06], ep: [.1, -1, -.3], epR: [.4, 1, -.2] }], t: [1.4, 1.4], w: [.2, 3.2], eq: 'mat' },
    /* push */
    bench: { cam: [48, 18, 2.9], k: [{ h: [0, .54, .1], p: -90, kp: [0, 1, .6], F: [.24, .08, .46], H: [.2, 1.073, -.36], ep: [1, -1, .3] }, { h: [0, .54, .1], p: -90, kp: [0, 1, .6], F: [.24, .08, .46], H: [.39, .735, -.185], ep: [.5, -1, .9] }], t: [2.2, 1.3], w: [.2, .2], eq: 'benchF' },
    shoulderp: { cam: [32, 8, 2.9], k: [{ h: [0, .57, 0], p: -6, F: [.18, .08, .4], H: [.36, 1.2, .06], ep: [.6, -1, .3] }, { h: [0, .57, 0], p: -6, F: [.18, .08, .4], H: [.21, 1.563, .0], ep: [1, 0, .4] }], t: [1.4, 2.2], w: [.2, .2], eq: 'seatDb' },
    inclinepush: { cam: [78, 8, 3], k: [{ h: [0, .735, -.15], p: 45, F: [.1, .13, -.775], fp: -62, H: [.22, .575, .34], ep: [.6, 0, -1], kp: [0, -1, 1] }, { h: [0, .56, -.022], p: 58, F: [.1, .13, -.775], fp: -70, H: [.22, .575, .34], ep: [.7, .2, -1], kp: [0, -1, 1] }], t: [2.2, 1.3], w: [.2, .2], eq: 'benchPush' },
    lateral: { cam: [18, 8, 3], k: [{ ...S2, p: 3, H: { f: 6, s: 9, e: 12 } }, { ...S2, p: 3, H: { f: 14, s: 82, e: 50, o: 12 } }], t: [1.4, 2.4], w: [.2, .3], eq: 'dbz' },
    pushdown: { cam: [64, 8, 3.1], k: [{ ...S2, p: 9, H: { f: 4, s: 2, e: 100 } }, { ...S2, p: 9, H: { f: 2, s: 2, e: 14 } }], t: [1.2, 2.2], w: [.2, .4], eq: 'cableHi' },
    /* pull */
    pulldown: { cam: [36, 8, 3.2], k: [{ h: [0, .56, 0], p: -6, F: [.18, .08, .42], H: [.36, 1.5, .08], ep: [1, -.4, 0] }, { h: [0, .56, 0], p: -13, hd: -6, F: [.18, .08, .42], H: [.36, 1.13, .1], ep: [.7, -1, -.5] }], t: [1.3, 2.4], w: [.2, .4], eq: 'pulldown' },
    row: { cam: [66, 10, 3], k: [{ h: [0, .5, -.12], p: 12, kp: UP, F: [.13, .42, .7], fp: 80, H: [.09, .84, .48], ep: [.4, -1, 0] }, { h: [0, .5, -.12], p: -3, kp: UP, F: [.13, .42, .7], fp: 80, H: [.13, .76, .06], ep: [.3, -.3, -1] }], t: [1.3, 2.3], w: [.2, .6], eq: 'rowM' },
    facepull: { cam: [42, 10, 3], k: [{ ...S2, FL: [.12, .08, .1], FR: [-.12, .08, -.14], H: [.08, 1.45, .5], ep: [1, -.4, 0] }, { ...S2, FL: [.12, .08, .1], FR: [-.12, .08, -.14], H: [.3, 1.52, .13], ep: [1, .1, -.5] }], t: [1.3, 2.2], w: [.2, .6], eq: 'cableFace' },
    curl: { cam: [48, 8, 3], k: [{ ...S2, H: { f: 2, s: 4, e: 8 } }, { ...S2, H: { f: 8, s: 4, e: 128 } }], t: [1.3, 2.4], w: [.2, .3], eq: 'dbx' },
    farmer: { cam: [48, 8, 3.1], dur: 1.35, fn: u => ({ ...gait(u, 1, { f: 2, s: 7, e: 3 }), p: 1 }), eq: 'dbz' },
    walk: { cam: [66, 8, 3.1], dur: 1.15, fn: u => gait(u), eq: 'treadmill' }
  };

  /* hands: [1 grip / 0 flat, palm of the left hand, palm of the right hand, finger direction when flat on something]
     palm: 'f' biceps side, 'i' inward, 'b' back of the forearm, or a world direction (mirrored for the right hand) */
  const DN = [0, -1, 0], FW = [0, 0, 1], IN = [-1, 0, 0];
  const HAND = { bike: [1, DN], march: [1, 'i'], legswing: [0, 'i', DN], armcircle: [0, DN], catcow: [0, DN, DN, FW], twist: [0, [0, 0, -1]], heelslide: [0, DN], anklerock: [0, FW, FW, UP], bandpull: [1, DN], wallslide: [0, FW],
    quadst: [1, 'i', DN], hamst: [0, IN], calfst: [0, FW, FW, UP], doorway: [0, FW], crossbody: [0, DN, [0, 0, -1]], kneechest: [0, [0, -1, .6], [0, 0, 1]], slr: [0, DN], bridge: [0, DN], boxsquat: [0, DN], legpress: [1, IN], calfraise: [0, 'i', DN], legcurl: [1, IN], legext: [1, IN], stepup: [1, 'i'], rdl: [1, 'b'], bandside: [1, IN], wallsit: [0, 'b'], slbalance: [0, 'i'],
    deadbug: [0, 'i'], birddog: [0, DN, DN, FW], plank: [0, DN], sideplank: [0, DN, DN], bench: [1, FW], shoulderp: [1, FW], inclinepush: [0, DN, DN, FW], lateral: [1, 'i'], pushdown: [1, [0, -1, -1]], pulldown: [1, FW], row: [1, IN], facepull: [1, IN], curl: [1, 'f'], farmer: [1, 'i'], walk: [1, 'i'] };

  /* ---------- solving ---------- */
  const lerp = (a, b, u) => a + (b - a) * u, l3 = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
  const mir = a => [-a[0], a[1], a[2]];
  const isV = Array.isArray;
  function norm(p) {
    const o = { ...p };
    o.HL = p.HL || p.H; o.HR = p.HR || (isV(p.H) ? mir(p.H) : p.H);
    o.FL = p.FL || p.F; o.FR = p.FR || (isV(p.F) ? mir(p.F) : p.F);
    const ep = p.ep || [.35, -.5, -1], kp = p.kp || [.06, 0, 1];
    o.epL = p.epL || ep; o.epR = p.epR || mir(ep); o.kpL = p.kpL || kp; o.kpR = p.kpR || mir(kp);
    o.fpL = p.fpL ?? p.fp ?? 0; o.fpR = p.fpR ?? p.fp ?? 0;
    for (const k of ['p', 'r', 'tw', 'ar', 'hd']) o[k] = p[k] || 0;
    return o;
  }
  const dir = (a, s, side) => { a *= D; s *= D; return V(side * Math.sin(s), -Math.cos(a) * Math.cos(s), Math.sin(a) * Math.cos(s)); };
  const perp = (v, n) => v.clone().addScaledVector(n, -v.dot(n));
  function ik(a, target, l1, l2, pole) {
    const d = target.clone().sub(a); let len = d.length(); const n = d.normalize();
    len = Math.min(len, l1 + l2 - .002); len = Math.max(len, Math.abs(l1 - l2) + .02);
    const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const q = perp(V(...pole), n); if (q.lengthSq() < 1e-6) q.set(0, 0, 1); q.normalize();
    return { a, m: a.clone().addScaledVector(n, x).addScaledVector(q, h), b: a.clone().addScaledVector(n, len), q };
  }
  function solve(p) {
    const h = V(...p.h), R = new T.Matrix4().makeRotationZ(-p.r * D).multiply(new T.Matrix4().makeRotationX(p.p * D));
    const up = V(0, 1, 0).applyMatrix4(R), fr = V(0, 0, 1).applyMatrix4(R), si = V(1, 0, 0).applyMatrix4(R);
    const tq = new T.Quaternion().setFromAxisAngle(up, p.tw * D), csi = si.clone().applyQuaternion(tq), cfr = fr.clone().applyQuaternion(tq);
    const c = h.clone().addScaledVector(up, L.tr), J = { h, up, fr, si, csi, cfr, c };
    J.mid = h.clone().addScaledVector(up, L.tr * .45).addScaledVector(fr, p.ar);
    J.chest = h.clone().addScaledVector(up, L.tr * .74).addScaledVector(fr, p.ar * .7);
    J.neck = c.clone().addScaledVector(up, .035);
    const hq = new T.Quaternion().setFromAxisAngle(si, p.hd * D); J.hup = up.clone().applyQuaternion(hq); J.hfr = cfr.clone().applyQuaternion(hq);
    J.head = J.neck.clone().addScaledVector(J.hup, .165).addScaledVector(J.hfr, .012);
    for (const s of ['L', 'R']) {
      const k = s === 'L' ? 1 : -1, hip = h.clone().addScaledVector(si, k * L.hw).addScaledVector(up, -.02), F = p['F' + s];
      if (isV(F)) { const r = ik(hip, V(...F), L.th, L.sh, p['kp' + s]); J['leg' + s] = r; }
      else { const d1 = dir(F.t, F.s || 0, k), d2 = dir(F.t - F.k, F.s || 0, k), m = hip.clone().addScaledVector(d1, L.th); J['leg' + s] = { a: hip, m, b: m.clone().addScaledVector(d2, L.sh), q: V(0, Math.sin(F.t * D), Math.cos(F.t * D)) }; }
      J['fp' + s] = p['fp' + s];
    }
    for (const s of ['L', 'R']) {
      const k = s === 'L' ? 1 : -1, sh = c.clone().addScaledVector(csi, k * L.sw); let H = p['H' + s];
      if (p.Hc) H = c.clone().addScaledVector(csi, k * p.Hc[0]).addScaledVector(up, p.Hc[1]).addScaledVector(cfr, p.Hc[2]).toArray();
      if (typeof H === 'string') { const g = J['leg' + H.slice(-1)]; H = (H[0] === 't' ? g.m.clone().lerp(g.a, .3).addScaledVector(g.q, -.065).addScaledVector(si, k * .035) : H[0] === 'k' ? g.m.clone().addScaledVector(g.q, .07) : g.b.clone()).toArray(); }
      if (isV(H)) { const r = ik(sh, V(...H), L.ua, L.fa, p['ep' + s]); r.q.negate(); J['arm' + s] = r; }
      else { const d1 = dir(H.f, H.s || 0, k), d2 = dir(H.f + H.e, (H.s || 0) - (H.o || 0), k), m = sh.clone().addScaledVector(d1, L.ua); J['arm' + s] = { a: sh, m, b: m.clone().addScaledVector(d2, L.fa), q: V(0, Math.sin(H.f * D), Math.cos(H.f * D)) }; }
    }
    if (p.ground) { const dy = .08 - Math.min(J.legL.b.y, J.legR.b.y); for (const v of [J.h, J.c, J.mid, J.chest, J.neck, J.head, J.legL.a, J.legL.m, J.legL.b, J.legR.a, J.legR.m, J.legR.b, J.armL.a, J.armL.m, J.armL.b, J.armR.a, J.armR.m, J.armR.b]) v.y += dy; }
    return J;
  }
  function blend(A, B, u) {
    const o = {}, Ja = solve(A), Jb = solve(B);
    for (const k of ['p', 'r', 'tw', 'ar', 'hd', 'fpL', 'fpR']) o[k] = lerp(A[k], B[k], u);
    for (const k of ['h', 'epL', 'epR', 'kpL', 'kpR']) o[k] = l3(A[k], B[k], u);
    for (const s of ['L', 'R']) for (const [q, leg] of [['H', 'arm'], ['F', 'leg']]) {
      const a = A[q + s], b = B[q + s];
      if (a && b && !isV(a) && !isV(b) && typeof a === 'object' && typeof b === 'object') { const r = {}; for (const k of q === 'H' ? ['f', 'e', 's', 'o'] : ['t', 'k', 's']) r[k] = lerp(a[k] || 0, b[k] || 0, u); o[q + s] = r; }
      else o[q + s] = l3(isV(a) ? a : Ja[leg + s].b.toArray(), isV(b) ? b : Jb[leg + s].b.toArray(), u);
    }
    if (A.Hc) o.Hc = l3(A.Hc, B.Hc, u);
    return o;
  }
  const ease = u => u * u * (3 - 2 * u);
  /* time in seconds -> {pose, phase}. phase i = moving away from key i (or holding key i+1) */
  function sample(ex, t) {
    if (ex.fn) { const u = (t / ex.dur) % 1; return { p: norm(ex.fn(u)), i: u < .5 ? 0 : 1, u }; }
    const n = ex.k.length, K = ex._k || (ex._k = ex.k.map(norm)), w = ex.w || [], tot = ex.t.reduce((a, b) => a + b, 0) + ex.k.reduce((a, _, i) => a + (w[i] || 0), 0);
    t %= tot; const cyc = t / tot;
    for (let i = 0; i < n; i++) {
      if (t < (w[i] || 0)) return { p: K[i], i: (i + n - 1) % n, u: cyc, held: 1 }; t -= w[i] || 0;
      if (t < ex.t[i]) return { p: blend(K[i], K[(i + 1) % n], ease(t / ex.t[i])), i, u: cyc }; t -= ex.t[i];
    }
    return { p: K[0], i: 0, u: 0 };
  }

  /* ---------- body ---------- */
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const mat = (c, r = .62, m = 0) => new T.MeshStandardMaterial({ color: lin(c), roughness: r, metalness: m });
  const lathe = (len, pr) => { const pts = [V(0, 0, 0)]; const c = new T.CatmullRomCurve3(pr.map(([y, r]) => V(r, y * len, 0))); for (const q of c.getPoints(14)) pts.push(V(Math.max(.001, q.x), q.y, 0)); pts.push(V(.0005, len * pr[pr.length - 1][0], 0)); return new T.LatheGeometry(pts.map(q => new T.Vector2(q.x, q.y)), 18); };
  const ball = new T.SphereGeometry(1, 22, 16);

  /* Muscles: strands from origin a to insertion b that pass through m. Points are [segment, sideways (+ = outer side), along, front].
     Torso segments (pel, mid, chest, head) run upward, limb segments (ua, fa, th, sh, ft) run away from the body. w, d = half width and depth. */
  const STR = [
    ['chest', ['chest', .018, .128, .083], ['chest', .088, .118, .088], ['ua', -.004, .085, .026], .03, .016], ['chest', ['chest', .012, .082, .097], ['chest', .088, .082, .104], ['ua', -.006, .078, .026], .031, .019], ['chest', ['chest', .012, .036, .1], ['chest', .088, .046, .106], ['ua', -.008, .07, .024], .031, .019], ['chest', ['chest', .02, -.006, .094], ['chest', .09, .014, .098], ['ua', -.01, .064, .02], .028, .016],
    ['fdelt', ['chest', .125, .142, .046], ['ua', -.002, .03, .046], ['ua', .008, .15, .02], .029, .02], ['sdelt', ['chest', .172, .152, .0], ['ua', .046, .025, 0], ['ua', .016, .155, .004], .033, .02], ['rdelt', ['chest', .125, .128, -.055], ['ua', .008, .03, -.046], ['ua', .01, .145, -.012], .029, .02],
    ['lats', ['chest', .016, -.02, -.092], ['chest', .1, .0, -.09], ['ua', -.016, .06, -.014], .034, .012], ['lats', ['chest', .022, -.075, -.086], ['chest', .118, -.035, -.074], ['ua', -.018, .065, -.012], .034, .013], ['lats', ['pel', .04, .115, -.07], ['chest', .13, -.07, -.05], ['ua', -.02, .07, -.008], .032, .013], ['lats', ['pel', .075, .095, -.045], ['chest', .14, -.06, -.02], ['ua', -.02, .075, -.004], .024, .012],
    ['traps', ['chest', .014, .245, -.022], ['chest', .062, .176, -.026], ['chest', .165, .152, -.008], .026, .016], ['traps', ['chest', .008, .15, -.07], ['chest', .075, .142, -.084], ['chest', .155, .135, -.036], .028, .013], ['traps', ['chest', .008, -.005, -.098], ['chest', .044, .07, -.102], ['chest', .105, .118, -.074], .028, .012],
    ['midback', ['chest', .03, .078, -.094], ['chest', .07, .055, -.1], ['chest', .112, .03, -.082], .026, .011], ['midback', ['chest', .085, .022, -.088], ['chest', .13, .066, -.082], ['ua', .008, .03, -.028], .026, .014],
    ['lowback', ['pel', .026, .0, -.078], ['mid', .034, .0, -.09], ['chest', .03, -.03, -.09], .023, .02],
    ['abs', ['chest', .031, -.052, .09, 1], ['chest', .031, -.08, .095], ['chest', .03, -.112, .088], .028, .013, 1], ['abs', ['mid', .03, .066, .084], ['mid', .031, .036, .09], ['mid', .03, .004, .087], .028, .013, 1], ['abs', ['mid', .03, -.002, .087], ['mid', .029, -.034, .09], ['mid', .028, -.066, .085], .027, .013, 1], ['abs', ['mid', .027, -.07, .086], ['pel', .024, .075, .09], ['pel', .012, .0, .082], .025, .012],
    ['obliques', ['chest', .118, -.03, .055], ['mid', .1, .03, .066], ['pel', .07, .075, .074], .027, .012], ['obliques', ['chest', .136, -.06, .015], ['mid', .118, .0, .028], ['pel', .108, .07, .035], .03, .013], ['obliques', ['chest', .128, -.09, -.03], ['mid', .112, -.01, -.024], ['pel', .108, .065, -.014], .028, .013],
    ['x', ['chest', .15, .03, .0], ['chest', .134, .0, .048], ['chest', .104, -.012, .078], .013, .009], ['x', ['chest', .15, -.004, -.0], ['chest', .134, -.032, .044], ['chest', .1, -.046, .074], .013, .009], ['x', ['chest', .146, -.036, -.0], ['chest', .13, -.062, .038], ['chest', .1, -.074, .066], .013, .009],
    ['x', ['chest', .016, .148, .056], ['chest', .034, .205, .034], ['head', .05, -.05, -.02], .012, .011],
    ['glutes', ['pel', .016, .055, -.07], ['pel', .078, .022, -.104], ['th', .046, .1, -.018], .036, .03], ['glutes', ['pel', .012, .012, -.076], ['pel', .068, -.026, -.112], ['th', .036, .13, -.024], .038, .034], ['glutes', ['pel', .014, -.03, -.068], ['pel', .056, -.07, -.098], ['th', .02, .155, -.03], .036, .03],
    ['sidehip', ['pel', .07, .085, -.034], ['pel', .13, .03, -.03], ['th', .052, .05, -.004], .032, .018], ['sidehip', ['pel', .088, .085, .02], ['pel', .134, .03, .02], ['th', .052, .055, .008], .03, .018],
    ['quads', ['pel', .09, .035, .055], ['th', .002, .19, .068], ['th', 0, .398, .042], .034, .024], ['quads', ['th', .05, .07, .012], ['th', .054, .235, .032], ['th', .022, .395, .036], .036, .026], ['quads', ['th', -.026, .15, .036], ['th', -.04, .32, .038], ['th', -.018, .408, .034], .03, .024],
    ['hams', ['pel', .062, -.05, -.05], ['th', .026, .22, -.058], ['sh', .03, .04, -.02], .031, .026], ['hams', ['pel', .042, -.055, -.048], ['th', -.024, .22, -.058], ['sh', -.028, .045, -.018], .031, .026],
    ['adduct', ['pel', .02, -.052, .022], ['th', -.054, .11, .012], ['th', -.026, .28, .004], .032, .026], ['adduct', ['pel', .022, -.055, -.014], ['th', -.05, .17, -.02], ['th', -.026, .35, -.01], .03, .024],
    ['calves', ['th', -.022, .4, -.026], ['sh', -.024, .1, -.05], ['sh', -.004, .245, -.034], .027, .025], ['calves', ['th', .022, .4, -.026], ['sh', .026, .092, -.048], ['sh', .004, .235, -.034], .026, .024], ['calves', ['sh', .022, .09, -.018], ['sh', .024, .21, -.024], ['sh', .004, .33, -.026], .026, .016], ['t', ['sh', 0, .22, -.036], ['sh', 0, .31, -.034], ['ft', 0, -.03, -.045], .012, .008],
    ['shins', ['sh', .018, .04, .024], ['sh', .026, .15, .034], ['sh', .0, .35, .024], .019, .015],
    ['biceps', ['ua', -.012, .02, .024], ['ua', -.012, .165, .034], ['fa', -.002, .04, .02], .022, .025], ['biceps', ['ua', .012, .02, .022], ['ua', .014, .16, .033], ['fa', .006, .04, .02], .021, .024], ['biceps', ['ua', .026, .14, .002], ['ua', .034, .21, .01], ['fa', .008, .04, .012], .015, .016],
    ['triceps', ['ua', -.018, .03, -.022], ['ua', -.02, .135, -.036], ['ua', 0, .285, -.026], .023, .024], ['triceps', ['ua', .02, .06, -.02], ['ua', .026, .15, -.032], ['ua', .004, .285, -.026], .022, .023],
    ['forearm', ['ua', -.022, .265, .008], ['fa', -.026, .075, .014], ['fa', -.006, .215, .012], .021, .019], ['forearm', ['ua', .022, .225, .006], ['fa', .027, .05, .014], ['fa', .012, .225, .008], .018, .017], ['forearm', ['ua', .02, .28, -.012], ['fa', .014, .08, -.026], ['fa', .002, .215, -.014], .021, .017]
  ];
  const NR = 11, NS = 9; // rings per strand, points per ring
  const C = { rest: lin(0xc3c8d2), tend: lin(0xf4efe4), main: lin(0xd8180e), help: lin(0xff8a5c), dim: lin(0x9aa6c4) };

  function Figure() {
    const g = new T.Group(), M = { body: mat(0xe9e7e2, .6), dark: mat(COL.dark, .7), sleeve: mat(COL.sleeve, .7), eye: mat(0x222222, .3) };
    const add = (par, geo, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; par.add(o); return o; };
    const grp = () => { const q = new T.Group(); g.add(q); return q; };
    const P = { pel: grp(), mid: grp(), chest: grp(), head: grp() };
    add(P.pel, ball, M.dark, 0, .012, 0, .118, .09, .082); add(P.mid, ball, M.body, 0, 0, 0, .104, .15, .077); add(P.chest, ball, M.body, 0, 0, 0, .138, .162, .092); add(P.chest, ball, M.body, 0, .1, -.005, .15, .06, .058);
    add(P.head, ball, M.body, 0, .012, -.008, .077, .094, .09); add(P.head, ball, M.body, 0, -.045, .024, .054, .058, .062);
    add(P.head, ball, M.dark, 0, .034, -.02, .081, .086, .09);
    add(P.head, ball, M.body, 0, -.01, .084, .009, .02, .013); for (const x of [-1, 1]) { add(P.head, ball, M.eye, x * .029, .006, .076, .009, .006, .006); add(P.head, ball, M.body, x * .078, -.012, -.01, .01, .024, .016); } add(P.head, ball, M.eye, 0, -.05, .083, .019, .003, .004);
    add(P.head, new T.CylinderGeometry(.04, .05, .13, 16), M.body, 0, -.115, -.018);
    const thG = lathe(L.th, [[-.04, .04], [.06, .062], [.3, .06], [.65, .048], [.9, .042], [1.02, .038]]), shG = lathe(L.sh, [[-.03, .036], [.08, .042], [.3, .04], [.6, .032], [.9, .027], [1.0, .03]]);
    const uaG = lathe(L.ua, [[-.06, .032], [.05, .036], [.4, .033], [.8, .032], [1.03, .03]]), faG = lathe(L.fa, [[-.04, .03], [.18, .032], [.5, .028], [.9, .023], [1.02, .023]]);
    const slA = lathe(.09, [[0, .058], [.5, .056], [1, .055]]), slB = lathe(.085, [[0, .055], [.5, .056], [1, .054]]);
    const limbs = {}; let sleeves = [];
    for (const s of ['L', 'R']) {
      const th = grp(), sh = grp(), ua = grp(), fa = grp(), ft = grp(), hd = grp(), k = s === 'L' ? -1 : 1; // k: local x of the outer side
      add(th, thG, M.body); add(sh, ball, M.body, 0, 0, .012, .04, .044, .042); add(sh, shG, M.body); add(ua, uaG, M.body); add(ua, ball, M.body, 0, .005, 0, .044); add(fa, ball, M.body, 0, 0, 0, .033); add(fa, faG, M.body);
      // hand: y = fingers, z = palm, thumb on the inner side when the palm faces front it points outward
      const palm = add(hd, ball, M.body, 0, .036, 0, .037, .044, .017), fist = new T.Group(), open = new T.Group(); hd.add(fist, open);
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .018, o = [.036, .04, .038, .031][k < 0 ? 3 - i : i]; add(open, ball, M.body, x, .078 + o * .5, .002, .0088, o, .009); add(fist, ball, M.body, x, .07, .017, .0098, .017, .02); add(fist, ball, M.body, x, .052, .036, .0095, .018, .01); }
      add(open, ball, M.body, k * .043, .045, .008, .011, .032, .011).rotation.z = -k * .55; add(fist, ball, M.body, k * .03, .056, .034, .011, .024, .011).rotation.z = k * .9;
      add(ft, ball, M.dark, 0, -.035, .055, .044, .042, .128); add(ft, new T.BoxGeometry(.078, .018, .235), M.body, 0, -.071, .055); add(ft, ball, M.dark, 0, -.005, -.015, .037, .045, .045);
      if (s === 'L') sleeves = [add(th, slA, M.sleeve, 0, L.th - .09, .004), add(sh, slB, M.sleeve, 0, 0, .002), add(sh, ball, M.sleeve, 0, 0, .012, .056)];
      limbs[s] = { th, sh, ua, fa, ft, hd, fist, open, palm };
    }
    /* one mesh holds every muscle; its points are rebuilt each frame so bellies shorten and bulge */
    const strands = []; for (const s of ['L', 'R']) for (const q of STR) strands.push({ n: q[0], s, a: q[1], m: q[2], b: q[3], w: q[4], d: q[5], block: q[6], len: 0, mid: V(), nor: V() });
    const nv = strands.length * NR * NS, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [];
    strands.forEach((_, i) => { for (let r = 0; r < NR; r++) for (let c = 0; c < NS; c++) { const v = (i * NR + r) * NS + c; uv[v * 2] = c / (NS - 1); uv[v * 2 + 1] = r / (NR - 1); if (r < NR - 1 && c < NS - 1) idx.push(v, v + 1, v + NS, v + 1, v + NS + 1, v + NS); } });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const fc = document.createElement('canvas'); fc.width = 128; fc.height = 8; const fx = fc.getContext('2d'); fx.fillStyle = '#fff'; fx.fillRect(0, 0, 128, 8); for (let i = 0; i < 128; i += 8) { fx.fillStyle = `rgba(40,30,40,${.16 + .12 * Math.sin(i * 1.7)})`; fx.fillRect(i, 0, 3, 8); }
    const ftx = new T.CanvasTexture(fc); ftx.encoding = T.sRGBEncoding; ftx.wrapS = T.RepeatWrapping; ftx.anisotropy = 4;
    const mm = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, map: ftx, roughness: .48, side: T.DoubleSide })); mm.castShadow = true; mm.frustumCulled = false; g.add(mm);

    const X = V(), Z = V(), Y = V(), MM = new T.Matrix4(), FR = {};
    const place = (o, p, y, z, key) => { Y.copy(y).normalize(); Z.copy(z).addScaledVector(Y, -z.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(.001, 0, 1).addScaledVector(Y, -Y.z); Z.normalize(); X.crossVectors(Y, Z); MM.makeBasis(X, Y, Z); o.quaternion.setFromRotationMatrix(MM); o.position.copy(p); if (key) { const f = FR[key] || (FR[key] = { p: V(), x: V(), y: V(), z: V() }); f.p.copy(p); f.x.copy(X); f.y.copy(Y); f.z.copy(Z); } };
    const sub = (a, b) => a.clone().sub(b), torso = { pel: 1, mid: 1, chest: 1, head: 1 };
    const pt = (q, s, o) => { const tr = torso[q[0]], f = FR[tr ? q[0] : q[0] + s], k = (s === 'L') === !!tr ? 1 : -1; return o.copy(f.p).addScaledVector(f.x, q[1] * k).addScaledVector(f.y, q[2]).addScaledVector(f.z, q[3]); };
    const A = V(), B = V(), Q = V(), Cc = V(), Tn = V(), N = V(), W = V(), N2 = V(), PP = V(), CD = []; for (let c = 0; c < NS; c++) CD.push([Math.cos(c / (NS - 1) * 2 * Math.PI), Math.sin(c / (NS - 1) * 2 * Math.PI)]);
    const prof = [], profB = []; for (let r = 0; r < NR; r++) { const t = r / (NR - 1); prof.push(Math.max(.1, Math.pow(Math.sin(Math.PI * t), .62))); profB.push(Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 5)), .5) || .02); }
    function flesh(first) {
      let v = 0;
      for (const q of strands) {
        pt(q.a, q.s, A); pt(q.b, q.s, B); pt(q.m, q.s, Q);
        Tn.copy(B).sub(A); const len = Tn.length() || .001; Tn.multiplyScalar(1 / len); N.copy(Q).sub(A).addScaledVector(Tn, -Q.clone().sub(A).dot(Tn)); const bow = N.length(); if (bow < .003) { const f = FR[torso[q.m[0]] ? q.m[0] : q.m[0] + q.s]; N.copy(f.z).multiplyScalar(q.m[3] < 0 ? -1 : 1).addScaledVector(Tn, -f.z.dot(Tn)); } N.normalize();
        Cc.copy(Q).multiplyScalar(2).addScaledVector(A, -.5).addScaledVector(B, -.5);
        const path = A.distanceTo(Q) + Q.distanceTo(B); if (first) q.len = path; const fat = Math.max(.82, Math.min(1.32, Math.sqrt(q.len / path))); q.mid.copy(Q); q.nor.copy(N); q.short = q.len / path;
        for (let r = 0; r < NR; r++) {
          const t = r / (NR - 1), u = 1 - t, R = (q.block ? profB : prof)[r] * fat;
          PP.set(0, 0, 0).addScaledVector(A, u * u).addScaledVector(Cc, 2 * u * t).addScaledVector(B, t * t);
          Tn.set(0, 0, 0).addScaledVector(A, -2 * u).addScaledVector(Cc, 2 * (u - t)).addScaledVector(B, 2 * t).normalize(); W.crossVectors(Tn, N).normalize(); N2.crossVectors(W, Tn);
          for (let c = 0; c < NS; c++, v += 3) { const [co, si] = CD[c], a = q.w * R * co, b = q.d * R * si; pos[v] = PP.x + W.x * a + N2.x * b; pos[v + 1] = PP.y + W.y * a + N2.y * b; pos[v + 2] = PP.z + W.z * a + N2.z * b; const p = co / q.w, z = si / q.d, l = 1 / Math.hypot(p, z); nor[v] = (W.x * p + N2.x * z) * l; nor[v + 1] = (W.y * p + N2.y * z) * l; nor[v + 2] = (W.z * p + N2.z * z) * l; }
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    }
    const tmp = new T.Color(); let main = [], help = [], sel = null;
    function paint(glow = 0) {
      let v = 0; for (const q of strands) {
        const on = main.includes(q.n) ? C.main : help.includes(q.n) ? C.help : null, base = q.n === 't' ? C.tend : sel ? (q.n === sel ? on || C.main : on ? C.rest : C.rest) : on || C.rest, gl = q.n === sel ? .35 * glow : 0;
        for (let r = 0; r < NR; r++) { const t = Math.abs(2 * r / (NR - 1) - 1), m = q.block ? 0 : Math.max(0, (t - .72) / .28) * .8; tmp.copy(base).lerp(C.tend, m); for (let c = 0; c < NS; c++, v += 3) { col[v] = tmp.r + gl; col[v + 1] = tmp.g + gl * .12; col[v + 2] = tmp.b + gl * .08; } }
      } geo.attributes.color.needsUpdate = true;
    }
    const fig = { g, strands, FR, hand: HAND.march, set(J, first) {
      place(P.pel, J.h, J.up, J.fr, 'pel'); place(P.mid, J.mid, sub(J.chest, J.h), J.fr.clone().add(J.cfr), 'mid'); place(P.chest, J.chest, sub(J.neck, J.mid), J.cfr, 'chest'); place(P.head, J.head, J.hup, J.hfr, 'head');
      for (const s of ['L', 'R']) {
        const l = limbs[s], a = J['arm' + s], g = J['leg' + s], f = J['fp' + s] * D, H = fig.hand, sx = s === 'L' ? 1 : -1;
        place(l.th, g.a, sub(g.m, g.a), g.q, 'th' + s); const kz = perp(g.q, sub(g.b, g.m).normalize()); place(l.sh, g.m, sub(g.b, g.m), kz.lengthSq() > .01 ? kz : g.q, 'sh' + s);
        const toe = V(0, Math.sin(f), Math.cos(f)), top = V(0, Math.cos(f), -Math.sin(f)); place(l.ft, g.b, top, toe, 'ft' + s);
        place(l.ua, a.a, sub(a.m, a.a), a.q, 'ua' + s); const ez = perp(a.q, sub(a.b, a.m).normalize()), fz = ez.lengthSq() > .01 ? ez.normalize() : a.q; place(l.fa, a.m, sub(a.b, a.m), fz, 'fa' + s);
        const F = FR['fa' + s], pm = (s === 'R' && H[2]) || H[1], dirY = H[3] ? V(...H[3]) : F.y.clone(), pz = pm === 'f' ? F.z.clone() : pm === 'b' ? F.z.clone().negate() : pm === 'i' ? F.x.clone().multiplyScalar(sx) : V(pm[0] * sx, pm[1], pm[2]);
        place(l.hd, a.b, dirY, pz, 'hd' + s); l.fist.visible = !!H[0]; l.open.visible = !H[0];
      }
      flesh(first);
    }, work(a, b) { main = a; help = b; sel = null; paint(); }, pick(n, glow) { sel = n; paint(glow); }, sleeve(on) { sleeves.forEach(o => o.visible = on); } };
    fig.set(solve(norm(S)), true); paint(); return fig;
  }

  /* ---------- equipment ---------- */
  function Gear(name) {
    const g = new T.Group(), pad = mat(COL.pad, .55), st = mat(COL.steel, .35, .55), dk = mat(COL.dark, .6), yel = mat(COL.sleeve, .6), red = mat(COL.work, .55), glass = new T.MeshStandardMaterial({ color: lin(0x9fbcff), transparent: true, opacity: .28, roughness: .4, side: T.DoubleSide, depthWrite: false });
    const box = (x, y, z, w, h, d, m = pad, rx = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = m !== glass; o.receiveShadow = true; g.add(o); return o; };
    const cyl = (a, b, r = .018, m = st) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, 1, 14), m); o.castShadow = true; g.add(o); o.link = (p, q) => { const d = q.clone().sub(p); o.position.copy(p).addScaledVector(d, .5); o.scale.y = Math.max(.001, d.length()); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }; o.link(V(...a), V(...b)); return o; };
    const roll = (r, w, m) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, w, 24), m); o.rotation.z = Math.PI / 2; o.castShadow = true; g.add(o); return o; };
    const db = () => { const q = new T.Group(); const h = new T.Mesh(new T.CylinderGeometry(.014, .014, .14, 10), st); h.rotation.z = Math.PI / 2; q.add(h); for (const s of [-1, 1]) { const a = new T.Mesh(new T.CylinderGeometry(.052, .052, .055, 6), dk); a.rotation.z = Math.PI / 2; a.position.x = s * .092; a.castShadow = true; q.add(a); const b = new T.Mesh(new T.CylinderGeometry(.03, .03, .006, 16), yel); b.rotation.z = Math.PI / 2; b.position.x = s * .122; q.add(b); } g.add(q); return q; };
    const grip = (J, s, k = .062) => { const a = J['arm' + s]; return a.b.clone().addScaledVector(a.b.clone().sub(a.m).normalize(), k); };
    const post = () => { cyl([-.5, 0, .12], [-.5, 1.18, .12], .026); box(-.5, .012, .12, .3, .024, .3, dk); cyl([-.5, 1.12, -.08], [-.5, 1.12, .32], .022, yel); };
    const dbs = () => { const a = db(), b = db(), m4 = new T.Matrix4(); return (J, F) => { for (const [o, s] of [[a, 'L'], [b, 'R']]) { const f = F['hd' + s]; o.position.copy(f.p).addScaledVector(f.y, .062).addScaledVector(f.z, .02); m4.makeBasis(f.x, f.y, f.z); o.quaternion.setFromRotationMatrix(m4); } }; };
    const cable = (from, half, drop) => { const c = cyl([0, 0, 0], [0, 1, 0], .006, dk), b = cyl([0, 0, 0], [1, 0, 0], .015, st); return J => { const l = grip(J, 'L', .05), r = grip(J, 'R', .05), m = l.clone().lerp(r, .5), d = l.clone().sub(r).normalize(); b.link(m.clone().addScaledVector(d, half), m.clone().addScaledVector(d, -half)); c.link(V(...from), m); }; };
    let up = null;
    const K = {
      mat: () => box(0, .008, .05, .72, .016, 2.05, yel),
      post, postStrap: () => { post(); const c = cyl([0, 0, 0], [0, 1, 0], .012, yel); up = J => c.link(grip(J, 'L', .04), J.legL.b.clone()); },
      wallF: () => box(0, .95, .62, 1.3, 1.9, .06, glass), wallB: () => box(0, 1.0, -.16, 1.3, 2.0, .06, glass),
      door: () => { box(.62, 1, .16, .1, 2, .12, st); box(-.62, 1, .16, .1, 2, .12, st); box(0, 2.03, .16, 1.34, .08, .12, st); },
      stepLow: () => { box(0, .1, .56, .6, .2, .3); box(0, .205, .56, .6, .012, .3, yel); }, step: () => { box(0, .075, .36, .62, .15, .36); box(0, .152, .36, .62, .01, .36, yel); },
      boxB: () => { box(0, .44, -.46, .46, .07, .4); for (const x of [-.18, .18]) { box(x, .2, -.46, .04, .4, .32, st); } },
      benchF: () => { box(0, .4, -.12, .28, .08, 1.15); box(0, .18, .28, .07, .36, .07, st); box(0, .18, -.5, .07, .36, .07, st); box(0, .02, .28, .4, .04, .07, st); box(0, .02, -.5, .4, .04, .07, st); up = dbs('x'); },
      benchPush: () => { box(0, .51, .36, .9, .08, .3); for (const x of [-.34, .34]) box(x, .235, .36, .05, .47, .22, st); },
      seatDb: () => { box(0, .43, -.02, .34, .07, .38); box(0, .79, -.2, .3, .66, .07, pad, -.1); box(0, .2, -.02, .07, .4, .07, st); box(0, .02, -.02, .42, .04, .4, st); up = dbs('x'); },
      dbx: () => { up = dbs('x'); }, dbz: () => { up = dbs('z'); },
      handband: () => { const c = cyl([0, 0, 0], [0, 1, 0], .012, yel); up = J => c.link(grip(J, 'L', .04), grip(J, 'R', .04)); },
      kneeband: () => { const c = cyl([0, 0, 0], [0, 1, 0], .02, yel), d = cyl([0, 0, 0], [0, 1, 0], .02, yel); up = J => { const l = J.legL.m.clone().lerp(J.legL.a, .16), r = J.legR.m.clone().lerp(J.legR.a, .16), f = V(0, .03, .058); c.link(l.clone().add(f), r.clone().add(f)); d.link(l.clone().sub(f), r.clone().sub(f)); }; },
      bike: () => {
        box(0, .02, .55, .5, .04, .1, dk); box(0, .02, -.5, .5, .04, .1, dk); cyl([0, .04, -.5], [0, .3, .3], .028); cyl([0, .3, .3], [0, .9, -.17], .026); cyl([0, .3, .3], [0, 1.0, .5], .026); cyl([0, .04, .55], [0, 1.0, .5], .026);
        box(0, .905, -.15, .2, .06, .28, dk); cyl([-.24, 1.03, .46], [.24, 1.03, .46], .017, dk); const w = roll(.24, .05, yel); w.position.set(0, .3, .56); const c1 = cyl([0, 0, 0], [0, 1, 0], .012, dk), c2 = cyl([0, 0, 0], [0, 1, 0], .012, dk);
        const p1 = box(0, 0, 0, .1, .02, .1, dk), p2 = box(0, 0, 0, .1, .02, .1, dk); up = J => { for (const [c, p, s, x] of [[c1, p1, 'L', .05], [c2, p2, 'R', -.05]]) { const a = J['leg' + s].b.clone().add(V(0, -.085, .05)); p.position.copy(a); c.link(V(x, .285, .35), V(x, a.y, a.z)); } };
      },
      press: () => {
        box(0, .3, -.12, .46, .09, .42); box(0, .6, -.42, .44, .74, .09, pad, -.74); box(0, .13, -.12, .3, .26, .3, st); cyl([.34, .1, -.3], [.34, .92, 1.15], .024); cyl([-.34, .1, -.3], [-.34, .92, 1.15], .024); cyl([.34, 0, 1.1], [.34, .92, 1.1], .024); cyl([-.34, 0, 1.1], [-.34, .92, 1.1], .024);
        const p = box(0, .8, .8, .66, .5, .045, yel, 0); const a = roll(.17, .08, red), b = roll(.17, .08, red); up = J => { const m = J.legL.b.clone().lerp(J.legR.b, .5), n = V(0, .418, .908); p.position.copy(m).addScaledVector(n, .105).add(V(0, .05, -.02)); p.rotation.x = -.431; a.position.copy(p.position).addScaledVector(n, .1); a.position.x = .4; b.position.copy(a.position); b.position.x = -.4; };
      },
      curlM: () => { K.chair(); const r = roll(.05, .4, yel), arm = cyl([0, 0, 0], [0, 1, 0], .02); up = J => { const k = J.legL, d = k.b.clone().sub(k.m).normalize(), b = perp(k.q, d).normalize(); if (!isFinite(b.x)) b.set(0, 1, 0); const at = k.b.clone().addScaledVector(d, -.05).addScaledVector(b, -.085); at.x = 0; r.position.copy(at); arm.link(V(.24, k.m.y, k.m.z), V(.24, at.y, at.z)); }; const t = roll(.045, .4, yel); t.position.set(0, .71, .14); },
      extM: () => { K.chair(); const r = roll(.05, .4, yel), arm = cyl([0, 0, 0], [0, 1, 0], .02); up = J => { const k = J.legL, d = k.b.clone().sub(k.m).normalize(), a = (F => V(0, -d.z, d.y).multiplyScalar(-1))(); const at = k.b.clone().addScaledVector(d, -.05).addScaledVector(a, .085); at.x = 0; r.position.copy(at); arm.link(V(.24, k.m.y, k.m.z), V(.24, at.y, at.z)); }; },
      chair: () => { box(0, .475, .04, .46, .08, .5); box(0, .83, -.27, .44, .68, .08, pad, -.13); box(0, .22, .0, .3, .44, .34, st); box(0, .02, 0, .6, .04, .7, dk); cyl([.27, .3, 0], [.27, .53, .02], .018, yel); cyl([-.27, .3, 0], [-.27, .53, .02], .018, yel); },
      stack: (z = 1.15) => { box(0, 1.1, z, .1, 2.2, .1, st); box(0, .03, z, .6, .06, .4, dk); for (let i = 0; i < 6; i++) box(0, .12 + i * .075, z + .12, .3, .06, .12, i ? dk : yel); },
      cableHi: () => { K.stack(.72); box(0, 2.1, .56, .08, .08, .4, st); up = cable([0, 2.06, .42], .2); },
      cableFace: () => { K.stack(1.15); up = cable([0, 1.56, 1.1], .05); },
      pulldown: () => { K.stack(-.5); box(0, 2.24, -.2, .08, .08, .7, st); box(0, .43, -.02, .36, .07, .36); box(0, .2, -.02, .07, .4, .07, st); const r = roll(.05, .5, yel); r.position.set(0, .68, .26); cyl([0, .3, .3], [0, .68, .26], .02); up = cable([0, 2.2, .1], .5); },
      rowM: () => { K.stack(1.15); box(0, .36, -.12, .36, .08, .4); box(0, .17, -.12, .07, .3, .07, st); box(0, .03, .4, .1, .06, 1.4, st); box(0, .42, .8, .5, .34, .04, yel); up = cable([0, .78, 1.1], .1); },
      treadmill: () => { box(0, -.0, .05, .62, .03, 1.5, dk); box(.36, .02, .05, .08, .07, 1.5, yel); box(-.36, .02, .05, .08, .07, 1.5, yel); cyl([.36, 0, .72], [.36, 1.12, .8], .024); cyl([-.36, 0, .72], [-.36, 1.12, .8], .024); box(0, 1.14, .8, .74, .2, .05, pad, -.4); cyl([.36, 1, .78], [.36, .98, .4], .02); cyl([-.36, 1, .78], [-.36, .98, .4], .02); }
    };
    if (name && K[name]) K[name]();
    return { g, update: (J, F) => up && up(J, F) };
  }

  /* ---------- scene + player ---------- */
  function Trainer(canvas) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.outputEncoding = T.sRGBEncoding; r.setClearColor(COL.stage, 1);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 30); sc.fog = new T.Fog(lin(COL.stage), 6, 11);
    sc.add(new T.HemisphereLight(0xffffff, 0x6f8fe0, .62)); const sun = new T.DirectionalLight(0xffffff, .72); sun.position.set(1.8, 3.6, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 2.4, bottom: -1.2, near: .5, far: 9 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .02; sc.add(sun);
    const rim = new T.DirectionalLight(0xbcd0ff, .35); rim.position.set(-2, 2, -3); sc.add(rim);
    const floor = new T.Mesh(new T.CircleGeometry(1.75, 64), mat(COL.floor, .95)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
    const ring = new T.Mesh(new T.RingGeometry(1.68, 1.75, 64), new T.MeshBasicMaterial({ color: lin(COL.sleeve) })); ring.rotation.x = -Math.PI / 2; ring.position.y = .002; sc.add(ring);
    const root = new T.Group(), fig = Figure(); root.add(fig.g); sc.add(root);
    let gear = null, ex = null, t = 0, side = '', J = null, foc = null, W = 300, H = 300, glow = 0;
    const cur = { az: 60, el: 10, d: 3, x: 0, y: .8, z: 0 }, goal = { ...cur }; let base = { ...cur }, user = false;
    const flip = () => root.scale.x, near = () => Math.sin(cur.az * D) * flip() >= 0 ? 'L' : 'R';
    const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b) / (a.length() * b.length() || 1)))) / D;
    const PT = { ft: s => J['leg' + s].b.clone().add(V(0, -.03, .06)), kn: s => J['leg' + s].m, hi: s => J['leg' + s].a.clone().addScaledVector(J.si, s === 'L' ? .03 : -.03), bk: () => J.mid.clone().addScaledVector(J.fr, -.07), sh: s => J['arm' + s].a, el: s => J['arm' + s].m, ha: s => fig.FR['hd' + s].p.clone().addScaledVector(fig.FR['hd' + s].y, .05), he: () => J.head };
    const sideOf = (p, u) => u && (p === 'kn' || p === 'ft' || p === 'hi') ? 'L' : near();
    const world = v => v.clone().setX(v.x * flip());
    const px = v => { const q = world(v).project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; };
    const fit = () => { const f = Math.tan(16 * D) * 2; base.d = Math.max(api.hh / f, api.w / (f * cam.aspect), 2) * (H < 520 && H > 260 ? H / (H - 84) : 1) + .35; };
    const strandsOf = n => fig.strands.filter(q => q.n === n && q.s === near());
    const api = {
      r, get ex() { return ex; }, get t() { return t; }, set t(v) { t = v; }, speed: 1, playing: true, phase: null, get FR() { return fig.FR; }, get J() { return J; },
      side(s) { side = s; root.scale.x = s === 'R' ? -1 : 1; fig.sleeve(!!s); },
      load(i, mu) {
        ex = POSE[i]; t = 0; foc = null; api.uni = !!mu.u; if (gear) { root.remove(gear.g); gear.g.traverse(o => o.geometry && o.geometry.dispose()); } gear = Gear(ex.eq); root.add(gear.g); fig.hand = HAND[i] || HAND.march; fig.work(mu.a, mu.b); api.pose();
        const b = new T.Box3(); for (let q = 0; q < 8; q++) { const s = solve(sample(ex, api.total() * q / 8).p); for (const v of [s.head, s.legL.b, s.legR.b, s.armL.b, s.armR.b, s.h, s.legL.m]) b.expandByPoint(v); } const c = b.getCenter(V()), z = b.getSize(V());
        let [az, el] = ex.cam; if (side === 'R') az = -az; base = { az, el, d: 3, x: flip() * c.x, y: Math.max(.42, c.y), z: c.z }; api.w = Math.max(z.z * Math.abs(Math.sin(az * D)) + z.x * Math.abs(Math.cos(az * D)), .7) + .42; api.hh = z.y + .42; fit(); Object.assign(goal, base); Object.assign(cur, base); user = false;
      },
      total() { return ex.fn ? ex.dur : ex.t.reduce((a, b) => a + b, 0) + (ex.w || []).reduce((a, b) => a + b, 0); },
      pose() { const s = sample(ex, t); J = solve(s.p); fig.set(J); gear.update(J, fig.FR); api.phase = s; return s; },
      view(a, e = 8) { foc = null; fig.pick(null); Object.assign(goal, base, { az: a, el: e }); },
      home() { foc = null; fig.pick(null); Object.assign(goal, base); },
      orbit(dx, dy) { goal.az = cur.az = cur.az - dx * .5; goal.el = cur.el = Math.max(-4, Math.min(82, cur.el + dy * .4)); },
      zoom(k) { goal.d = Math.max(.9, Math.min(7, goal.d * k)); },
      /* {part} or {mus}: fly to a joint or to the side where a muscle shows */
      focus(f) {
        foc = f; fig.pick(f.mus || null, 0); if (f.part) { const v = { ft: [22, 24, .62], kn: [null, 8, .6], hi: [null, 8, .66], bk: [null, 8, .72], sh: [null, 12, .58], el: [null, 10, .6], ha: [null, 12, .5], he: [null, 8, .55] }[f.part]; goal.az = f.part === 'ft' && Math.abs(base.az) < 85 && J.up.y > .3 ? v[0] * (side === 'R' ? -1 : 1) : base.az; goal.el = Math.max(base.el, v[1]); goal.d = Math.max(1.35, base.d * v[2]); }
        else { const q = fig.strands.filter(o => o.n === f.mus && o.s === 'L'), n = V(), c = V(); q.forEach(o => { n.add(o.nor); c.add(o.mid); }); const N = world(n.normalize()); let a = Math.atan2(N.x, N.z) / D; if (Math.hypot(N.x, N.z) < .35) a = base.az; while (a - cur.az > 180) a -= 360; while (a - cur.az < -180) a += 360; goal.az = a; goal.el = Math.max(2, Math.min(62, Math.asin(N.y) / D * .8 + 8)); goal.d = Math.max(1.35, base.d * .62); }
      },
      size(w, h, dpr = Math.min(2, devicePixelRatio || 1)) { W = w; H = h; r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (ex) { const o = base.d; fit(); goal.d *= base.d / o; cur.d *= base.d / o; } },
      /* overlay data in canvas pixels */
      parts(list) { return list.map(p => { const s = sideOf(p, api.uni); return [p, ...px(PT[p](s))]; }); },
      muscles(list) { const c = V(Math.sin(cur.az * D), 0, Math.cos(cur.az * D)); return list.map(n => { let best = null; for (const q of fig.strands) if (q.n === n) { const f = world(q.nor).dot(c); if (!best || f > best.f + .02) best = { q, f }; } const m = best.q.mid.clone().addScaledVector(best.q.nor, best.q.d); return [n, ...px(m), best.f > -.15]; }); },
      spine() { return [J.head, J.neck, J.chest, J.mid, J.h].map(px); },
      measure(p) {
        const s = sideOf(p, api.uni); let o, a, b, lab; if (p === 'kn') { const l = J['leg' + s]; o = l.m; a = l.m.clone().sub(l.a); b = l.b.clone().sub(l.m); lab = 'bend'; } else if (p === 'el') { const l = J['arm' + s]; o = l.m; a = l.m.clone().sub(l.a); b = l.b.clone().sub(l.m); lab = 'bend'; } else if (p === 'hi') { const l = J['leg' + s]; o = l.a; a = J.up.clone().negate(); b = l.m.clone().sub(l.a); lab = 'bend'; } else return null;
        const deg = angle(a, b), u = a.clone().normalize(), w = b.clone().normalize(), n = w.clone().addScaledVector(u, -w.dot(u)); if (n.length() < .02) return { deg, arc: [], lab, at: px(o) }; n.normalize(); const arc = []; for (let i = 0; i <= 12; i++) { const q = deg * D * i / 12; arc.push(px(o.clone().addScaledVector(u, .15 * Math.cos(q)).addScaledVector(n, .15 * Math.sin(q)))); } return { deg, lab, at: px(o), arc, u: px(o.clone().addScaledVector(u, .2)), w: px(o.clone().addScaledVector(w, .2)) };
      },
      feet() { return Math.abs(J.legL.b.y - J.legR.b.y) < .06 ? [px(J.legL.b.clone().setY(J.legL.b.y - .07)), px(J.legR.b.clone().setY(J.legR.b.y - .07))] : null; },
      render(dt = 9) {
        if (foc) { const s = foc.part ? sideOf(foc.part, api.uni) : 0, p = world(foc.part ? PT[foc.part](s) : (() => { const c = V(), q = strandsOf(foc.mus); q.forEach(o => c.add(o.mid)); return c.multiplyScalar(1 / q.length); })()); const k = .75; goal.x = base.x + (p.x - base.x) * k; goal.y = Math.max(.15, base.y + (p.y - base.y) * k); goal.z = base.z + (p.z - base.z) * k; if (foc.mus) { glow += dt; fig.pick(foc.mus, .5 + .5 * Math.sin(glow * 5)); } }
        const k = 1 - Math.exp(-dt * 5); for (const q in cur) cur[q] += (goal[q] - cur[q]) * k;
        const a = cur.az * D, e = cur.el * D; cam.position.set(cur.x + cur.d * Math.sin(a) * Math.cos(e), Math.max(.1, cur.y + cur.d * Math.sin(e)), cur.z + cur.d * Math.cos(a) * Math.cos(e)); cam.lookAt(cur.x, cur.y, cur.z); cam.updateMatrixWorld(); r.render(sc, cam);
      },
      tick(dt) { if (api.playing) t += dt * api.speed; api.pose(); api.render(dt); }
    };
    api.side(''); return api;
  }

  /* ---------- hero barbell: one plate per finished habit ---------- */
  function Barbell(canvas, plates) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.outputEncoding = T.sRGBEncoding;
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 40);
    sc.add(new T.HemisphereLight(0xffffff, 0xe0a200, .75)); const sun = new T.DirectionalLight(0xffffff, .85); sun.position.set(3.5, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .03; sc.add(sun);
    const w = new T.Group(); sc.add(w);
    const steel = mat(0xe4e6ea, .28, .25), cyl = (a, b, x0, x1, m, seg = 40) => { const o = new T.Mesh(new T.CylinderGeometry(b, a, x1 - x0, seg), m); o.rotation.z = -Math.PI / 2; o.position.x = (x0 + x1) / 2; o.castShadow = o.receiveShadow = true; return o; };
    w.add(cyl(.07, .07, -7, -.9, mat(0xc4c7ce, .4, .25))); w.add(cyl(.17, .17, -.98, -.8, steel)); w.add(cyl(.105, .105, -.8, 2.35, steel)); w.add(cyl(.112, .112, 2.3, 2.36, mat(0x55585f, .4, .6)));
    const fl = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: .2 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -1.02; fl.receiveShadow = true; sc.add(fl);
    let x = -.76; const items = plates.map(p => {
      const g = new T.Group(), th = p.th || .24, R = p.r, face = document.createElement('canvas'); face.width = face.height = 512; const c = face.getContext('2d'); const hex = '#' + p.c.toString(16).padStart(6, '0');
      c.fillStyle = hex; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.strokeStyle = p.ink; c.globalAlpha = .35; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 244, 0, 7); c.stroke(); c.globalAlpha = 1; c.fillStyle = p.ink;
      const fs = Math.min(60, 26 / R + 10), rad = 250 - fs * .92; c.font = `800 ${fs}px "Big Shoulders Display","Arial Narrow",sans-serif`; c.textAlign = 'center'; const word = p.n.toUpperCase();
      for (const base of [0, Math.PI]) { const step = fs * .56 / rad; [...word].forEach((ch, i) => { c.save(); c.rotate(base + (i - (word.length - 1) / 2) * step); c.fillText(ch, 0, -rad); c.restore(); }); }
      const tx = new T.CanvasTexture(face); tx.encoding = T.sRGBEncoding; tx.anisotropy = 8; const side = mat(p.c, .55), fm = new T.MeshStandardMaterial({ map: tx, roughness: .55 });
      const sh = new T.Shape(); sh.absarc(0, 0, R, 0, Math.PI * 2); const hole = new T.Path(); hole.absarc(0, 0, .11, 0, Math.PI * 2, true); sh.holes.push(hole);
      const b = .03, geo = new T.ExtrudeGeometry(sh, { depth: th - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, curveSegments: 48, bevelSegments: 3 }); const uv = geo.attributes.uv, po = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, po.getX(i) / R / 2 + .5, po.getY(i) / R / 2 + .5);
      const m = new T.Mesh(geo, [fm, side]); m.rotation.y = Math.PI / 2; m.position.x = b; m.castShadow = m.receiveShadow = true; g.add(m); const hub = cyl(.2, .2, th - .004, th + .012, steel); if (R > .4) g.add(hub);
      const gh = new T.Mesh(new T.TorusGeometry(R - .012, .012, 8, 72), new T.MeshBasicMaterial({ color: lin(0x17150f), transparent: true, opacity: .42 })); gh.rotation.y = Math.PI / 2; gh.position.x = x + th / 2; w.add(gh);
      const ghost = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .32, roughness: .6, depthWrite: false })); ghost.rotation.y = Math.PI / 2; ghost.position.x = x + b; w.add(ghost);
      w.add(g); const it = { g, gh, ghost, home: x, x: 4.5, v: 0, on: false }; g.visible = false; x += th + .03; return it;
    });
    let yaw = 0, tyaw = 0, idle = 0;
    const api = { set(on, snap) { on.forEach((o, i) => { const it = items[i]; if (o === it.on && !snap) return; it.on = o; if (snap) { it.x = o ? it.home : 4.5; it.g.visible = o; } else if (o) { it.x = 4.5; it.g.visible = true; } }); },
      drag(dx) { tyaw = Math.max(-.5, Math.min(.5, tyaw + dx * .006)); },
      size(W, H) { r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(W, H, false); cam.aspect = W / H; const d = 6.4 * Math.max(1, 1.12 / cam.aspect); cam.position.set(d * .74, d * .27, d * .62); cam.lookAt(cam.aspect > 1.4 ? -.1 : .12, -.06, 0); cam.updateProjectionMatrix(); },
      tick(dt, still) { idle += dt; if (!still) yaw += ((tyaw + Math.sin(idle * .5) * .05) - yaw) * Math.min(1, dt * 5); w.rotation.y = yaw;
        for (const it of items) { const goal = it.on ? it.home : 4.6; it.x = still ? goal : it.x + (goal - it.x) * Math.min(1, dt * 6); it.g.position.x = it.x; it.g.rotation.x = (it.x - it.home) * 2; it.g.visible = it.on || it.x < 4.4; it.gh.visible = it.ghost.visible = !(it.on && it.x < it.home + .3); } r.render(sc, cam); } };
    return api;
  }
  window.GYM3D = { POSE, Trainer, Barbell };
})();
