{
  const { EX, WEEK: WEEK6, WEEK3, PHASE, FOOD, GRAM, SLOTS, meal, opts } = GYM, GG = GYM.G, MS = GYM.MUS, PT = GYM.PART, $ = i => document.getElementById(i);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const p2 = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const at = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }, shift = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); };
  const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], nice = s => { const d = at(s); return DN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()]; };
  let today = iso(new Date()), cur = today, view = 'today', wd = at(today).getDay(), fd = wd;

  /* ---------- storage: one document per day plus "settings" and "shop".
     Kept on this device at once, and in the page's private database when it is available. ---------- */
  const DEF = { weight: '', height: '', diet: 'e', goal: 'gain', days: '3', side: '', ok: 0, wake: '05:45', gym: '06:30', os: '09:30', oe: '18:30', sleep: '22:30', start: today };
  const docs = {}, dirty = {}, busy = {}; let col = null, ready = false, stat = 'Saved on this device';
  try { Object.assign(docs, JSON.parse(localStorage.getItem('gymplan') || '{}')); } catch (e) { }
  const get = id => docs[id] || {}, first = () => Object.keys(docs).filter(k => k.startsWith('day-')).map(k => k.slice(4)).concat(today).sort()[0], set = () => ({ ...DEF, start: first(), ...get('settings') }), dayDoc = (d = cur) => get('day-' + d);
  const say = t => { stat = t; $('sv').textContent = t; };
  function put(id, patch) {
    docs[id] = { ...get(id), ...patch }; dirty[id] = { ...dirty[id], ...patch };
    try { localStorage.setItem('gymplan', JSON.stringify(docs)); } catch (e) { }
    push(id);
  }
  async function push(id) {
    if (!col || !ready || busy[id] || !dirty[id]) return; busy[id] = 1; const sent = dirty[id]; delete dirty[id]; say('Saving…');
    try { await col.doc(id).set(JSON.parse(JSON.stringify(docs[id]))); say('Saved to your private page'); } catch (e) { dirty[id] = { ...sent, ...dirty[id] }; say('Saved on this device. Will sync when you are back online.'); setTimeout(() => push(id), 15000); }
    busy[id] = 0; if (dirty[id] && stat.startsWith('Saved to')) push(id);
  }
  (async () => {
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
      col = db.collection('data/users/' + id);
      col.onSnapshot(sn => {
        let ch = false; for (const d of sn.docs) { const v = d.data(), m = { ...v, ...dirty[d.id] }; if (JSON.stringify(m) !== JSON.stringify(docs[d.id])) { docs[d.id] = m; ch = true; } }
        if (!sn.metadata?.fromCache && !ready) { ready = true; const have = new Set(sn.docs.map(d => d.id)); for (const k in docs) if (!have.has(k)) dirty[k] = { ...docs[k] }; for (const k in dirty) push(k); if (!Object.keys(dirty).length) say('Saved to your private page'); }
        if (ch) { try { localStorage.setItem('gymplan', JSON.stringify(docs)); } catch (e) { } if (!/INPUT|SELECT/.test(document.activeElement?.tagName)) draw(); }
      }, () => say('Saved on this device'));
    } catch (e) { }
  })();

  /* ---------- plan logic ---------- */
  const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; }, clock = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return (h % 12 || 12) + ':' + p2(m % 60) + (h < 12 ? ' am' : ' pm'); };
  const week = d => Math.max(1, Math.floor(Math.round((at(d) - at(set().start)) / 864e5) / 7) + 1), phase = d => { const w = week(d); return w < 5 ? 0 : w < 9 ? 1 : 2; };
  const nowWeight = () => { const k = Object.keys(docs).filter(k => k.startsWith('day-') && docs[k].kg).sort().pop(); return k ? docs[k].kg : +set().weight || 50; };
  const plan = () => set().days === '6' ? WEEK6 : WEEK3;
  const bmi = () => { const h = +set().height / 100; return h > 1 ? nowWeight() / h / h : 0; };
  /* daily need from weight and height (Mifflin-St Jeor, about age 27, x1.5 for desk job plus gym); under BMI 16 the extra food waits until week 3 */
  const target = () => { const w = nowWeight(), g = set().goal, h = +set().height, need = h > 100 ? (10 * w + 6.25 * h - 130) * 1.5 : w * 40, slow = bmi() && bmi() < 16 && week(cur) < 3; return { k: Math.round((need + (g === 'gain' ? (slow ? 50 : 300) : 0)) / 50) * 50, p: Math.round(w * 1.6), w: Math.round((w * 35 + 500) / 250) * 250 }; };
  const slots = () => set().goal === 'gain' ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 3, 4, 5];
  const kneeOf = d => { const q = dayDoc(d); if (q.pain == null) return ''; if (q.pain >= 5 || q.swell === 2 || q.gave) return 'r'; return q.pain >= 3 || q.swell === 1 ? 'y' : 'g'; };
  const blocked = (id, d) => { const e = EX[id], k = kneeOf(d); if (k === 'r' && e.load) return 'Skip today'; if (e.lock && !set().ok) return 'Needs physio OK'; if (e.lock && k === 'y') return 'Skip today'; return ''; };
  const dose = (id, d) => EX[id].d[phase(d)], nset = s => +(s.match(/^(\d+) ×/) || [0, 1])[1], reps = s => +(s.match(/× (\d+)/) || [])[1] || '', timed = s => { const m = s.match(/(\d+) (s|min)\b/); return m ? +m[1] * (m[2] === 'min' ? 60 : 1) : 0; };
  const isDone = (id, g, d) => { const q = dayDoc(d); if (g !== 'x') return !!q[g + ':' + id]; const a = q['x:' + id] || []; return a.length > 0 && a.filter(s => s && s.d).length >= nset(dose(id, d)); };
  const list = d => { const w = plan()[at(d).getDay()], o = []; for (const g of ['w', 'x', 'c']) for (const id of w[g]) o.push({ id, g }); return o; };
  const tally = d => {
    const L = list(d).filter(q => !blocked(q.id, d)), X = L.filter(q => q.g === 'x'), S = L.filter(q => q.g !== 'x'), q = dayDoc(d), t = target(), sl = slots(), f = (a, n) => ({ a, n, on: n > 0 && a >= n });
    return { x: f(X.filter(e => isDone(e.id, 'x', d)).length, X.length), m: f(sl.filter(i => q['m' + i]).length, sl.length), s: f(S.filter(e => isDone(e.id, e.g, d)).length, S.length), w: f(Math.round((q.ml || 0) / 250), t.w / 250), k: f(q.pain == null ? 0 : 1, 1), z: f(q['r:sleep'] ? 1 : 0, 1) };
  };
  const chosen = (d, i) => dayDoc(d)['o' + i] ?? get('settings')['o' + at(d).getDay() + '-' + i] ?? '', mealOn = (d, i) => meal(at(d).getDay(), i, set().diet, chosen(d, i));
  let swap = -1;
  const PL = [['x', 'Workout', 0xd62a1f, '#fff', 1, 'workout'], ['m', 'Meals', 0x1546c0, '#fff', .86, 'food'], ['s', 'Stretches', 0x17813f, '#fff', .73, 'workout'], ['w', 'Water', 0xffffff, '#17150f', .6, 'food'], ['k', 'Knee', 0x26231b, '#fff', .47, 'knee'], ['z', 'Sleep', 0xd62a1f, '#fff', .35, '']];

  /* ---------- views ---------- */
  const ck = (a, v, on, lab) => `<button class="ck" data-a="${a}" data-v="${v}" aria-pressed="${!!on}" aria-label="${esc(lab)}"></button>`;
  const rd = n => n < 30 ? Math.round(n) : Math.round(n / 5) * 5;
  const name = (i, q) => { const l = FOOD[i][0]; if (l.startsWith('×')) { const m = l.match(/× (\d+) g (.*)/); return Math.round(q * m[1]) + ' g ' + m[2]; } const n = { .5: '½', .7: '¾', 1.5: '1½', 1.3: '1⅓' }[q] || q, t = l.replace(/\s*\(.*\)/, ''); if (/^(bowl|glass|cup|plate|handful|tbsp|tsp)/.test(t)) { const [u, ...r] = t.split(' '); return n + ' ' + u + (q > 1 && !/^(tbsp|tsp)$/.test(u) ? (u === 'glass' ? 'es' : 's') : '') + ' ' + r.join(' '); } return n + ' ' + (q <= 1 ? { eggs: 'egg', 'slices brown bread': 'slice brown bread' }[t] || t : { banana: 'bananas' }[t] || t); };
  const weight = (i, q) => { const g = GRAM[i]; return g ? `${rd(g[0] * q)} ${g[1]}${g[2] ? ` (${rd(g[2] * q)} g ${g[3]})` : ''}` : ''; };
  const amount = (i, q) => { const w = weight(i, q); return `<span class="row sp" style="align-items:baseline"><span>${name(i, q)}</span>${w ? `<span class="mute sm" style="text-align:right">${w}</span>` : ''}</span>`; };
  const short = m => m.items.map(([f, q]) => { const g = GRAM[f]; return name(f, q) + (g ? ' ' + rd(g[0] * q) + ' ' + g[1].split(' ')[0] : ''); }).join(', ');
  const glasses = () => { const t = target().w / 250, n = Math.round((dayDoc().ml || 0) / 250); return `<div class="row sp"><h2>Water</h2><b>${((dayDoc().ml || 0) / 1000).toFixed(2)} of ${(t / 4).toFixed(2)} L</b></div><div class="gls">${Array.from({ length: t }, (_, i) => `<button data-a="gl" data-v="${i + 1}" class="${i < n ? 'on' : ''}" aria-label="Glass ${i + 1}"></button>`).join('')}</div><div class="row"><button class="gh" data-a="ml" data-v="250">Add 250 ml</button><button class="gh" data-a="ml" data-v="500">Add 500 ml</button><button class="gh" data-a="ml" data-v="-250">Undo</button></div>`; };
  /* ---------- alerts: worked out from what has been logged, shown on Today until dismissed ---------- */
  const heavier = (id, d) => { // last two sessions finished at the same weight with full reps
    const L = Object.keys(docs).filter(k => k.startsWith('day-') && k.slice(4) < d && docs[k]['x:' + id]?.some(s => s && s.d)).sort().slice(-2); if (L.length < 2) return 0;
    const S = L.map(k => ({ d: k.slice(4), a: docs[k]['x:' + id].filter(s => s && s.d) })), w = +S[1].a[0].w || 0, ok = q => { const t = dose(id, q.d); return q.a.length >= nset(t) && q.a.every(s => (+s.w || 0) >= w && (!reps(t) || (+s.r || 0) >= reps(t))); };
    if (!w || !S.every(ok)) return 0; if (EX[id].load && ['y', 'r'].includes(kneeOf(shift(S[1].d, 1)) || kneeOf(d))) return 0; return w;
  };
  function alerts() {
    const s = set(), A = [], add = (id, t, b, red) => s['al-' + id] || A.push({ id, t, b, red }), K = Object.keys(docs).filter(k => k.startsWith('day-') && docs[k].kg).map(k => [k.slice(4), +docs[k].kg]).sort((a, b) => a[0] < b[0] ? -1 : 1), days = (a, b) => Math.round((at(b) - at(a)) / 864e5), w0 = +s.weight || (K.length ? K[0][1] : 0), h = +s.height / 100, low = h > 1 ? Math.ceil(18.5 * h * h) : 0, wk = week(today);
    if (K.length) {
      const [ld, lw] = K[K.length - 1], old = K.filter(q => days(q[0], ld) >= 21).pop() || (days(s.start, ld) >= 21 ? [s.start, w0] : null);
      const mean = (x, y) => { const v = K.filter(q => { const n = days(q[0], ld); return n >= x && n <= y; }).map(q => q[1]); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }, now7 = mean(0, 6), then = old ? mean(21, 27) ?? old[1] : 0;
      const hit = [...new Set([...Array.from({ length: 20 }, (_, i) => 5 * Math.floor(w0 / 5) + 5 * (i + 1)), low])].filter(m => m > w0 && now7 >= m && (!low || m <= low)).sort((a, b) => a - b).pop();
      if (hit) add('kg' + hit, `You reached ${hit} kg`, hit === low ? 'You are now in the healthy range for your height. If your knee and sleep are good, you can move to the 6-day plan in Setup and pick a new weight goal.' : `Your daily target is now ${target().k} kcal. Keep the same exercises and add a little weight where sets feel easy.`);
      if (old && now7 <= then - 1) add('loss-w' + wk, 'Your weight is going down', `You are about ${(then - now7).toFixed(1)} kg lighter than 3 weeks ago. Tell your doctor, and do not add more training.`, 1);
      else if (old && s.goal === 'gain' && now7 - then < .3) add('stall-w' + wk, 'No weight gain in 3 weeks', 'Add about 150 kcal a day: one more glass of milk, or a handful of peanuts. If it still does not move after 6–8 weeks, see a doctor.');
      if (days(ld, today) >= 7) add('weigh' + today, 'Time to weigh yourself', 'Before gym or breakfast. Enter it below under Today’s weight.');
    } else if (days(s.start, today) >= 7) add('weigh' + today, 'Time to weigh yourself', 'Before gym or breakfast. Enter it below under Today’s weight.');
    if (wk === 5 || wk === 9) add('wk' + wk, `Week ${wk}: ${PHASE[phase(today)].n} phase starts`, wk === 5 ? 'Most exercises go up to 3 sets, and some holds get longer. Keep the same weights this week.' : 'Some exercises get more reps or longer holds. Good time to repeat the side-by-side leg test.');
    if (wk >= 13) add('wk13', '12 weeks done: time to refresh the plan', 'Ask your physio to test both legs again. Then ask Claude to change some exercises to suit your new level.');
    const sore = Array.from({ length: 7 }, (_, i) => kneeOf(shift(today, -i))).filter(k => k === 'y' || k === 'r').length; if (sore >= 3) add('knee' + today, 'Your knee was sore on ' + sore + ' of the last 7 days', 'Drop the leg weights and book a physio visit.', 1);
    const up = plan()[at(today).getDay()].x.filter(i => !blocked(i, today) && heavier(i, today)); if (up.length) add('up' + today, 'Ready to go a little heavier', up.map(i => `${EX[i].n} (now ${heavier(i, today)} kg)`).join(', ') + '. Try the next smallest weight today, and go back if your form slips.');
    return A;
  }
  const alertCards = () => cur !== today ? '' : alerts().map(a => `<div class="note ${a.red ? 'r' : 'y'}"><h3>${esc(a.t)}</h3><p style="margin-top:4px">${esc(a.b)}</p><button data-a="ack" data-v="${a.id}">OK, got it</button></div>`).join('');
  const weigh = () => { // before gym counts for the trend, after gym only shows sweat loss
    const q = dayDoc(), a = +q.kg || 0, b = +q.kg2 || 0, rest = plan()[at(cur).getDay()].rest, d = a && b ? Math.round((a - b) * 100) / 100 : null, prev = Object.keys(docs).filter(k => k.startsWith('day-') && k.slice(4) < cur && docs[k].kg).sort().pop(), F = (id, l, c, v) => `<label for="${id}">${l}<input id="${id}" type="number" inputmode="decimal" min="25" max="200" step="0.05" value="${esc(v || '')}" placeholder="kg" data-c="${c}"></label>`;
    let m = rest && !b ? 'Rest day, so one morning weight is enough.' : 'Weigh before gym after using the toilet, and after gym with sweat dried. Same scale, same light clothes.';
    if (d !== null) m = Math.abs(d) > 2 ? 'That gap is more than 2 kg. Check both numbers.' : d >= .1 ? `<b>${d.toFixed(2).replace(/0$/, '')} kg lighter after gym.</b> That is sweat, not lost muscle. Drink about ${Math.round(d * 1500 / 50) * 50} ml over the next 2 hours.` : d <= -.1 ? `<b>${(-d).toFixed(2).replace(/0$/, '')} kg heavier after gym.</b> That is the water you drank, not real gain.` : '<b>Almost the same.</b> You drank enough during the workout.';
    return `<div><div class="row sp"><h2>Today’s weight</h2>${prev ? `<span class="mute sm">Last: ${esc(docs[prev].kg)} kg, ${nice(prev.slice(4))}</span>` : ''}</div><div class="f" style="grid-template-columns:1fr 1fr;margin-top:8px">${F('kgA', rest ? 'Morning (kg)' : 'Before gym (kg)', 'kg', a)}${rest && !b ? '' : F('kgB', 'After gym (kg)', 'kg2', b)}</div><p class="sm" style="margin-top:8px" aria-live="polite">${m}</p></div>`;
  };
  const docCard = () => bmi() && bmi() < 16 && !set().doc ? `<div class="note r"><h3>See a doctor before you start</h3><p style="margin-top:4px">At ${nowWeight()} kg and ${esc(set().height)} cm your BMI is ${bmi().toFixed(1)}, which is severely underweight. Ask for a check-up and blood tests first. Until then keep to easy walking and stretches, and increase food slowly.</p><button data-a="doc">A doctor has checked me</button></div>` : '';
  const okCard = () => set().ok ? '' : `<div class="note"><h3>Get one check before loading the leg</h3><p style="margin-top:4px">If you had ACL surgery and stopped physio early, get the knee examined first. ${Object.values(EX).filter(e => e.lock).length} leg exercises stay locked until a surgeon or physio says yes. Upper body, core and gentle knee work are open now.</p><button data-a="ok">I have the OK, unlock them</button></div>`;

  function routine(d) {
    const s = set(), W = mins(s.wake), G = mins(s.gym), O = mins(s.os), E = Math.max(mins(s.oe), O + 60), Z = mins(s.sleep), dow = at(d).getDay(), w = plan()[dow], off = dow === 0, sl = slots(), tm = plan()[(dow + 1) % 7], M = i => { const m = mealOn(d, i); return { a: 'm', v: i, on: dayDoc(d)['m' + i], n: SLOTS[i] + ': ' + m.t, t: `${m.k} kcal, ${m.p} g protein` }; }, R = (k, n, t) => ({ a: 'r', v: k, on: dayDoc(d)['r:' + k], n, t });
    const x = tally(d).x;
    const o = [[W, R('wake', 'Wake up, drink 2 glasses of water', 'Then do the 10-second knee check.')], [W + 15, M(0)], [G, { a: 'go', v: 'workout', on: x.on, n: w.n, t: w.rest ? 'Easy walk and gentle stretches. No gym today.' : `Warm-up 10 min, training 40, stretching 8. ${x.a} of ${x.n} exercises done.`, go: 1 }], [G + 80, M(1)],
      [O, off ? R('desk', 'Sunday prep, 60 minutes', 'Soak rajma and moong, boil eggs, wash salad, knead dough.') : R('office', 'Office: fill a 1-litre bottle', 'Finish it by lunch, fill it again.')], [O + 90, M(2), 2],
      off ? null : [O + 165, R('desk', 'Desk knee break', 'Straighten the knee fully 10 times, 10 calf raises. Stand up every hour.')], [O + 225, M(3)], [O + 255, R('lwalk', '10-minute walk after lunch', 'Flat and easy.')], [E - 90, M(4)], [E + 105, M(5)],
      [Z - 75, R('prep', 'Set up tomorrow', `${tm.rest ? 'Rest day. No alarm for the gym.' : 'Pack the gym bag for ' + tm.n.toLowerCase() + '.'} Fill your bottle, check tiffin.`)], [Z - 45, M(6), 6], [Z - 30, R('wind', 'Phone away, legs up', '5 slow heel slides on the operated side.')], [Z, R('sleep', 'Sleep', `${(((W - Z + 1440) % 1440) / 60).toFixed(1).replace('.0', '')} hours until the alarm. Muscle is built here.`)]].filter(q => q && !(q[2] && !sl.includes(q[2])));
    return o;
  }
  function options(d, m) {
    const dow = at(d).getDay(), open = swap === m.i, all = [{ ...meal(dow, m.i, set().diet), plan: 1 }, ...opts(m.i, set().diet)].filter((o, i, a) => a.findIndex(x => x.t === o.t) === i), always = (get('settings')['o' + dow + '-' + m.i] ?? '') === m.id;
    return `<div class="op"><button class="gh" id="sw${m.i}" data-a="swap" data-v="${m.i}" aria-expanded="${open}">${open ? 'Close choices' : `Change meal (${all.length - 1} more)`}</button>${open ? `<div class="ol">${all.map(o => `<button data-a="pick" data-k="${m.i}" data-v="${o.id}" aria-pressed="${o.id === m.id}"><b>${esc(o.t)}${o.plan ? ' (planned)' : ''}</b><span class="sm">${short(o)}</span><span class="sm" style="font-weight:600">${o.k} kcal, ${o.p} g protein</span></button>`).join('')}</div>` : ''}${always ? '' : `<button class="gh" data-a="keep" data-k="${m.i}" data-v="${m.id}">Use this every ${DN[dow]}</button>`}</div>`;
  }
  const V = {
    today() {
      const R = routine(cur), n = new Date(), nm = n.getHours() * 60 + n.getMinutes(); let hi = -1; if (cur === today) R.forEach((q, i) => { if (q[0] <= nm) hi = i; });
      const k = kneeOf(cur);
      return `<section class="sec two"><div class="stk">${k === 'r' ? '<div class="note r"><h3>Knee is irritated: no leg work today</h3><p>Upper body and core are still open. See the Knee page for when to call your surgeon.</p></div>' : ''}${docCard()}${alertCards()}${okCard()}${weigh()}<div style="padding-top:12px">${glasses()}</div></div>
      <div><h2>Morning to night</h2><ol class="tl">${R.map((q, i) => `<li class="${i === hi ? 'now' : ''}"><time>${clock(q[0])}</time><div><h3>${esc(q[1].n)}</h3><p class="mute sm">${esc(q[1].t)}</p></div>${q[1].go ? `<button class="${i === hi ? 'pri' : 'yb'}" style="padding:0 8px;justify-self:end" data-a="go" data-v="workout">${q[1].on ? 'Done' : 'Go'}</button>` : ck(q[1].a, q[1].v, q[1].on, q[1].n)}</li>`).join('')}</ol></div></section>`;
    },
    workout() {
      const d = wdate(), w = plan()[wd], ph = PHASE[phase(d)], k = kneeOf(d), G = { w: ['Warm-up and stretches first', '10 minutes. Never skip this on a cold morning.'], x: [w.rest ? 'Today’s walk' : 'Training', k === 'y' ? 'Knee is a little sore: loaded leg exercises are off today.' : ph.t], c: ['Stretch to finish', 'Slow holds, no bouncing.'] };
      const next = list(d).findIndex(q => !blocked(q.id, d) && !isDone(q.id, q.g, d));
      return `<section class="sec stk"><div class="days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button data-a="wd" data-v="${i}" aria-pressed="${i === wd}" class="${i === at(today).getDay() ? 't' : ''}">${DN[i]}</button>`).join('')}</div>
      <div><h1>${w.n}</h1><p class="mute">${w.f}. ${ph.w}: ${ph.n}. Logging for ${nice(d)}.</p></div><button class="yb" style="width:100%;min-height:52px;font-size:18px" data-a="open" data-v="${Math.max(0, next)}">${next < 0 ? 'All done. Review it' : next ? 'Continue workout' : 'Start workout'}</button>${docCard()}${okCard()}
      ${['w', 'x', 'c'].map(g => `<div style="padding-top:12px"><h2>${G[g][0]}</h2><p class="mute">${G[g][1]}</p><div class="exs">${list(d).map((q, i) => ({ ...q, i })).filter(q => q.g === g).map(q => { const b = blocked(q.id, d), dn = isDone(q.id, g, d); return `<button data-a="open" data-v="${q.i}" class="${b ? 'off' : ''}">${b ? `<em>${b}</em>` : dn ? '<em class="dn">Done</em>' : ''}${thumbs[q.id] ? `<img alt="" src="${thumbs[q.id]}">` : `<span class="ph" data-t="${q.id}"></span>`}<div class="b"><h3>${EX[q.id].n}</h3><span class="mute sm">${dose(q.id, d)}</span></div></button>`; }).join('')}</div></div>`).join('')}</section>`;
    },
    food() {
      const s = set(), t = target(), d = fdate(), q = dayDoc(d), M = slots().map(i => ({ i, ...mealOn(d, i) })), eat = M.filter(m => q['m' + m.i]), S = (a, k) => a.reduce((x, m) => x + m[k], 0), bar = (l, a, b, u) => `<div><div class="row sp"><b>${l}</b><span>${a} of ${b} ${u}</span></div><div class="pb"><i style="width:${Math.min(100, a / b * 100)}%"></i></div></div>`;
      const shop = {}; for (let i = 0; i < 7; i++) for (const j of slots()) for (const [f, n] of mealOn(sameWeek(i), j).items) for (const e of FOOD[f].slice(3)) { const o = shop[e[0]] = shop[e[0]] || { q: 0, u: e[2] }; o.q += e[1] * n; }
      const sh = get('shop'), amt = o => o.u === 'g' ? (o.q >= 1000 ? (Math.ceil(o.q / 100) / 10) + ' kg' : Math.ceil(o.q / 50) * 50 + ' g') : o.u === 'L' ? (Math.ceil(o.q * 2) / 2) + ' L' : Math.ceil(o.q) + ' ' + o.u;
      return `<section class="sec stk"><h1>${DN[fd]}’s meals</h1><div class="days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button data-a="fd" data-v="${i}" aria-pressed="${i === fd}" class="${i === at(today).getDay() ? 't' : ''}">${DN[i]}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Diet">${[['v', 'Vegetarian'], ['e', 'With eggs'], ['n', 'Non-veg']].map(([k, l]) => `<button data-a="cfg" data-k="diet" data-v="${k}" aria-pressed="${s.diet === k}">${l}</button>`).join('')}</div>
      <div class="two" style="gap:14px 48px">${bar('Protein eaten', S(eat, 'p'), t.p, 'g')}${bar('Calories eaten', S(eat, 'k'), t.k, 'kcal')}</div><p class="mute sm">Full menu for this day: about ${S(M, 'k')} kcal and ${S(M, 'p')} g protein. Weights are as served, with the dry or raw weight in brackets. All numbers are estimates. A cheap kitchen scale helps for the first 2 weeks.</p>${t.k - S(M, 'k') > 75 ? `<p class="sm" style="font-weight:600">This menu is about ${Math.round((t.k - S(M, 'k')) / 10) * 10} kcal under your target. Add a glass of milk (150) or a handful of peanuts (170).</p>` : ''}</section>
      <section class="two" style="padding-bottom:28px"><div>${M.map(m => `<article class="meal"><div><p class="mute sm">${SLOTS[m.i]}</p><h3>${esc(m.t)}</h3><ul class="it">${m.items.map(([f, n]) => `<li>${amount(f, n)}</li>`).join('')}</ul><p class="sm mute">${m.h}</p><p class="sm" style="font-weight:600">${m.k} kcal, ${m.p} g protein</p></div>${ck('fm', m.i, q['m' + m.i], 'Ate ' + SLOTS[m.i])}${options(d, m)}</article>`).join('')}</div>
      <div class="stk">${d === cur ? `<div>${glasses()}</div>` : ''}<div class="mute sm">Drink 2 glasses on waking, sip 500 ml in the gym, and spread the rest through the day. In summer or after heavy sweating add 1–2 glasses. If you have kidney or heart disease, follow your doctor’s limit.</div>
      <div style="padding-top:12px"><h2>Shopping for the week</h2><p class="mute sm">For one person. Changes when you change meals or diet.</p><ul class="cl">${Object.keys(shop).sort((a, b) => a.localeCompare(b)).map(k => `<li><button data-a="shop" data-v="${esc(k)}" aria-pressed="${!!sh[k]}"><i></i><span class="row sp"><span>${k}</span><b>${amt(shop[k])}</b></span></button></li>`).join('')}</ul><button class="gh" data-a="shopx">Clear ticks</button></div>
      <div style="padding-top:12px"><h2>Easy swaps</h2><p>No time to cook: 2 boiled eggs or 100 g paneer with canteen dal and roti. Out of milk: 200 g curd. Bloated by chole or rajma: moong dal. ICMR advises against protein powder as a routine, and this menu reaches your target from food.</p></div></div></section>`;
    },
    knee() {
      const q = dayDoc(), k = kneeOf(cur), s = set(), T = [['bal', 'Single-leg balance', 'seconds, eyes open'], ['calf', 'Single-leg calf raises', 'good reps'], ['thigh', 'Thigh size, 10 cm above kneecap', 'cm']], wk = [...Object.keys(docs)].filter(x => x.startsWith('day-') && T.some(t => docs[x]['t' + t[0] + 'O'])).sort().pop(), last = wk ? docs[wk] : {};
      const GATE = ['Knee straightens fully, same as the other side', 'Knee bends almost as far as the other side (95%)', 'No swelling, during or after exercise', 'Quad strength at least 80% of the other leg, measured by a physio', 'Repeated single-leg hops without pain, tested by a physio', 'Physio or surgeon says yes to running'];
      const RES = { g: ['', 'Knee is calm. Do the full plan.'], y: ['y', 'A little irritated. Do the plan without the loaded leg exercises, and keep weights where they are.'], r: ['r', 'No leg work today. Rest it, raise it, and train upper body only.'] };
      return `<section class="sec two"><div class="stk"><h1>Knee check</h1><div><label class="row sp" for="pain"><b>Pain right now</b><b id="po">${q.pain == null ? 'Slide to answer' : q.pain + ' of 10'}</b></label><input type="range" id="pain" min="0" max="10" step="1" value="${q.pain ?? 0}" data-c="pain"></div>
      <div><p class="lb" style="margin-bottom:6px">Swelling</p><div class="seg">${['None', 'A little', 'Clearly swollen'].map((l, i) => `<button data-a="kn" data-k="swell" data-v="${i}" aria-pressed="${(q.swell ?? (q.pain == null ? -1 : 0)) === i}">${l}</button>`).join('')}</div></div>
      <div><p class="lb" style="margin-bottom:6px">Did it give way or lock?</p><div class="seg">${['No', 'Yes'].map((l, i) => `<button data-a="kn" data-k="gave" data-v="${i}" aria-pressed="${(q.gave ?? (q.pain == null ? -1 : 0)) === i}">${l}</button>`).join('')}</div></div>
      ${k ? `<div class="note ${RES[k][0]}"><h3>${RES[k][1]}</h3></div>` : '<button class="yb" data-a="nopain">No pain, no swelling, all stable</button>'}
      <div style="padding-top:12px"><h2>See your surgeon or physio soon if</h2><ul style="padding-left:20px;margin:8px 0"><li>the knee gives way, locks or catches</li><li>swelling comes back or stays more than 2 days</li><li>you cannot straighten it fully</li><li>pain is 5 or more, or wakes you at night</li></ul><p><b>Same day:</b> a hot, red, very swollen knee with fever, or a painful swollen calf. Calf swelling with breathlessness or chest pain is an emergency: call 112.</p></div></div>
      <div class="stk"><div><h2>Leg weights</h2><p class="mute">${s.ok ? 'Unlocked. You told the page a surgeon or physio has cleared strength work.' : 'Locked until a surgeon or physio has examined the knee.'}</p><button class="${s.ok ? 'gh' : 'yb'}" data-a="ok" style="margin-top:8px">${s.ok ? 'Lock them again' : 'I have the OK, unlock them'}</button></div>
      <div style="padding-top:12px"><h2>Weekly side-by-side test</h2><p class="mute sm">Once a week, Sunday is good. For balance and calf raises, aim for 90% or more of the other leg. For thigh size, aim for within 1 cm. Stop if it hurts.${wk ? ' Last test: ' + nice(wk.slice(4)) + '.' : ''}</p>${T.map(([a, n, u]) => { const o = q['t' + a + 'O'] ?? last['t' + a + 'O'] ?? '', g = q['t' + a + 'G'] ?? last['t' + a + 'G'] ?? '', pc = o && g ? Math.round(o / g * 100) : 0; return `<div style="padding-top:14px"><b>${n}</b> <span class="mute sm">${u}</span><div class="f" style="grid-template-columns:1fr 1fr;margin-top:4px"><label class="sm" for="t${a}O">Operated leg<input id="t${a}O" type="number" inputmode="decimal" min="0" value="${esc(o)}" data-c="t${a}O"></label><label class="sm" for="t${a}G">Other leg<input id="t${a}G" type="number" inputmode="decimal" min="0" value="${esc(g)}" data-c="t${a}G"></label></div>${pc && a === 'thigh' ? `<p class="sm" style="margin-top:6px">${+g - +o > 0 ? `Operated thigh is ${+(g - o).toFixed(1)} cm smaller.` : 'Operated thigh is the same size or bigger.'}</p>` : pc ? `<div class="pb"><i style="width:${Math.min(100, pc)}%"></i></div><p class="sm">Operated leg is at ${pc}% of the other.</p>` : ''}</div>`; }).join('')}</div>
      <div style="padding-top:12px"><h2>Running stays locked until</h2><ul class="cl">${GATE.map((g, i) => `<li><button data-a="gate" data-v="${i}" aria-pressed="${!!s['g' + i]}"><i></i><span>${g}</span></button></li>`).join('')}</ul><p class="sm mute">${GATE.every((_, i) => s['g' + i]) ? 'All six ticked. Ask your physio for a walk-jog plan to start with.' : 'Based on the Aspetar clinical guideline for ACL rehab (Br J Sports Med, 2023). Time since surgery alone is not enough.'}</p></div></div></section>`;
    },
    progress() {
      const D = Object.keys(docs).filter(k => k.startsWith('day-')).map(k => k.slice(4)).sort(), kg = D.filter(d => docs['day-' + d].kg).map(d => [d, docs['day-' + d].kg]), pain = D.filter(d => docs['day-' + d].pain != null).map(d => [d, docs['day-' + d].pain]);
      const lifts = {}; for (const d of D) for (const k in docs['day-' + d]) if (k.startsWith('x:')) { const b = Math.max(0, ...(docs['day-' + d][k] || []).filter(s => s && s.d).map(s => +s.w || 0)); if (b && EX[k.slice(2)]) (lifts[k.slice(2)] = lifts[k.slice(2)] || []).push([d, b]); }
      const L = Object.keys(lifts); if (!L.includes(lift)) lift = L[0] || ''; const s0 = shift(today, -((at(today).getDay() + 6) % 7) - 28); let trained = 0; const cells = Array.from({ length: 35 }, (_, i) => { const d = shift(s0, i), t = tally(d), n = docs['day-' + d] ? PL.filter(p => t[p[0]].on).length : 0; if (docs['day-' + d] && t.x.on) trained++; return `<button data-a="jump" data-v="${d}" ${d > today ? 'disabled style="opacity:.35"' : ''} class="${n >= 5 ? 'p3' : n >= 3 ? 'p2' : n ? 'p1' : ''} ${d === today ? 'td' : ''}" aria-label="${nice(d)}, ${n} plates">${at(d).getDate()}</button>`; });
      CH = { kg: [kg, 'kg'], pain: [pain, 'of 10', 0, 10], lift: [lifts[lift] || [], 'kg', 0] };
      const box = (id, e) => CH[id][0].length ? `<p class="sm" id="r-${id}" style="font-weight:600;min-height:21px"></p><svg class="ch" data-ch="${id}" role="img" aria-label="Line chart, values in the table below"></svg><details class="sm"><summary style="padding:10px 0">Show the numbers</summary>${CH[id][0].slice().reverse().map(r => `<div class="row sp"><span>${nice(r[0])}</span><span>${esc(r[1])} ${CH[id][1]}</span></div>`).join('')}</details>` : `<p class="mute">${e}</p>`;
      return `<section class="sec two"><div class="stk"><h1>Progress</h1><p>${trained ? `${trained} full workout${trained > 1 ? 's' : ''} in the last 5 weeks.` : 'Your first finished workout will show here.'}</p><div><h2>Last 5 weeks</h2><div class="cal">${cells.join('')}</div><p class="sm mute" style="margin-top:8px">Pale yellow 1–2 plates, yellow 3–4, blue 5–6. Tap a day to open it.</p></div>
      <div style="padding-top:12px"><h2>Knee pain</h2>${box('pain', 'Do the knee check each morning to see the trend.')}</div></div>
      <div class="stk"><div><h2>Body weight</h2><label class="lb" for="kg" style="margin-top:8px">Before-gym weight on ${nice(cur)} (kg)<input id="kg" type="number" inputmode="decimal" min="25" max="200" step="0.1" value="${esc(dayDoc().kg ?? '')}" placeholder="${esc(set().weight)}" data-c="kg"></label><p class="sm mute" style="margin:6px 0">${set().goal === 'gain' ? 'Look at the week-to-week trend. Daily ups and downs of 0.5–1 kg are normal. Gaining 0.25–0.5 kg a week is a good pace.' : 'Weigh yourself once a week before breakfast.'}</p>${box('kg', 'Enter your first weight above.')}</div>
      <div style="padding-top:12px"><h2>Strength</h2>${L.length ? `<label class="lb" for="lf">Exercise<select id="lf" data-c="lift">${L.map(i => `<option value="${i}" ${i === lift ? 'selected' : ''}>${EX[i].n}</option>`).join('')}</select></label>` : ''}${box('lift', 'Log the weight you lift in a workout and your best set appears here.')}</div></div></section>`;
    },
    setup() {
      const s = set(), h = +s.height / 100, b = h > 1 ? nowWeight() / h / h : 0, F = (k, l, t, x = '') => `<label for="s-${k}">${l}<input id="s-${k}" type="${t}" ${x} value="${esc(s[k])}" data-c="s:${k}"></label>`, G = (k, o) => `<div class="seg" style="margin-top:6px">${o.map(([v, l]) => `<button data-a="cfg" data-k="${k}" data-v="${v}" aria-pressed="${s[k] === v}">${l}</button>`).join('')}</div>`;
      return `<section class="sec two"><div class="stk"><h1>Setup</h1><div class="f">${F('weight', 'Starting weight (kg)', 'number', 'min="25" max="200" step="0.1"')}${F('height', 'Height (cm)', 'number', 'min="120" max="220" placeholder="Add yours"')}</div>
      ${b ? `<p class="${b < 16 ? 'note r' : b < 18.5 ? 'note y' : 'mute'}">BMI ${b.toFixed(1)}. ${b < 16 ? 'That is severely underweight. See a doctor before starting hard training or eating much more. A healthy weight for this height starts at about ' + Math.ceil(18.5 * h * h) + ' kg.' : b < 18.5 ? 'That is under 18.5, the underweight line. Keep the goal on building muscle, and mention it to your doctor.' : b < 23 ? 'In the healthy range for Indian adults (18.5–22.9).' : 'Above 23, the Indian cut-off. Keeping weight steady while you train is a sensible start.'}</p>` : '<p class="mute sm">Add your height and the page checks whether your weight is in a healthy range.</p>'}
      <div><p class="lb">Goal</p>${G('goal', [['gain', 'Build muscle'], ['keep', 'Keep weight steady']])}</div><div><p class="lb">Gym days a week</p>${G('days', [['3', '3 days, full body'], ['6', '6 days, push pull legs']])}<p class="mute sm" style="margin-top:6px">Start with 3. Move to 6 only after your weight, sleep and knee are doing well.</p></div><div><p class="lb">Food</p>${G('diet', [['v', 'Vegetarian'], ['e', 'With eggs'], ['n', 'Non-veg']])}</div><div><p class="lb">Operated knee</p>${G('side', [['L', 'Left'], ['R', 'Right']])}<p class="mute sm" style="margin-top:6px">The 3D trainer then wears a yellow sleeve on that knee.</p></div></div>
      <div class="stk"><h2 style="padding-top:8px">Your day</h2><div class="f">${F('wake', 'Wake up', 'time')}${F('gym', 'Gym starts', 'time')}${F('os', 'Office starts', 'time')}${F('oe', 'Office ends', 'time')}${F('sleep', 'Sleep', 'time')}${F('start', 'Plan start date', 'date')}</div><p class="mute sm">Every time on the Today page moves with these.</p><button class="yb" style="width:100%;min-height:52px;font-size:18px" data-a="saved">Save and go to Today</button><p class="mute sm">Your choices are also saved as you make them.</p>
      <div style="padding-top:12px"><h2>Backup</h2><p class="mute sm">Your records are kept only in this browser. Clearing browser data or changing phone removes them, so save a backup every month.</p><div class="row wr" style="margin-top:8px"><button class="gh" data-a="backup">Download backup</button><button class="gh" data-a="restore">Restore backup</button><input id="bk" type="file" accept=".json,application/json" hidden></div></div>
      <div style="padding-top:12px"><h2>Where the numbers come from</h2><ul style="padding-left:20px;margin:8px 0"><li>Protein ${target().p} g: 1.6 g per kg, the level above which extra protein stopped adding muscle in <a href="https://pubmed.ncbi.nlm.nih.gov/28698222/" style="color:var(--blue)">Morton et al., 2018</a>.</li><li>Calories ${target().k}: an estimate from your weight and height for a desk job plus gym (Mifflin-St Jeor formula)${s.goal === 'gain' ? ', plus extra to gain. Under BMI 16 the extra starts small for 2 weeks' : ''}. If your weight does not move in 3 weeks, change it by 150.</li><li>Water ${(target().w / 1000).toFixed(2)} L: 35 ml per kg plus 500 ml for training, a common rule of thumb.</li><li>Knee rules: <a href="https://pubmed.ncbi.nlm.nih.gov/36731908/" style="color:var(--blue)">Aspetar guideline, 2023</a>. The traffic-light limits are cautious working rules, not a medical test.</li></ul></div></div></section>`;
    }
  };
  const wdate = () => sameWeek(wd), fdate = () => sameWeek(fd);
  const sameWeek = i => { const m = shift(cur, -((at(cur).getDay() + 6) % 7)); return shift(m, (i + 6) % 7); };
  let lift = '', CH = {}; const thumbs = {};

  function hero() {
    const t = tally(cur), w = plan()[at(cur).getDay()], n = PL.filter(p => t[p[0]].on).length;
    $('date').textContent = nice(cur); $('ttl').textContent = w.rest ? 'Rest day' : w.n; $('sub').textContent = w.rest ? 'Walk and gentle stretches. Muscles grow today.' : `Week ${week(cur)}, ${PHASE[phase(cur)].n.toLowerCase()} phase. Gym at ${clock(mins(set().gym))}, about an hour.`;
    $('plates').textContent = n === 6 ? 'Full bar. That is a complete day.' : `${n} of 6 plates on the bar`;
    $('chips').innerHTML = PL.map(([k, l, c, , , go]) => `<button data-a="${go ? 'go' : 'r'}" data-v="${go || 'sleep'}" class="${t[k].on ? 'on' : ''}" style="--c:#${c.toString(16).padStart(6, '0')}"><i></i><b>${l}</b><span>${k === 'k' ? (t.k.on ? { g: 'Calm', y: 'A bit sore', r: 'Rest it' }[kneeOf(cur)] : 'Not done') : k === 'z' ? (t.z.on ? 'On time' : 'Tap tonight') : t[k].a + ' of ' + t[k].n}</span></button>`).join('');
    bar?.set(PL.map(p => t[p[0]].on), still);
  }
  function draw() {
    $('hero').hidden = view !== 'today'; hero(); $('v').innerHTML = V[view]();
    $('nav').innerHTML = [['today', 'Today'], ['workout', 'Workout'], ['food', 'Food'], ['knee', 'Knee'], ['progress', 'Progress']].map(([k, l]) => `<button data-a="go" data-v="${k}" ${view === k ? 'aria-current="page"' : ''}>${l}</button>`).join('');
    say(stat); document.querySelectorAll('svg.ch').forEach(chart); makeThumbs();
  }
  function route() { const h = location.hash.slice(1), n = h === 'set-up' ? 'setup' : V[h] ? h : 'today'; if (n !== view) { view = n; if (n === 'workout') wd = at(cur).getDay(); if (n === 'food') fd = at(cur).getDay(); scrollTo(0, 0); } draw(); }
  const go = v => { const h = v === 'setup' ? 'set-up' : v; if (location.hash.slice(1) === h || (v === 'today' && !location.hash)) { route(); scrollTo(0, 0); } else location.hash = h; };

  function chart(svg) {
    const [data, unit, lo, hi] = CH[svg.dataset.ch], W = svg.clientWidth || 320, H = 170, l = 34, r = 14, t = 10, b = 26, v = data.map(d => +d[1]); let a = lo ?? Math.floor(Math.min(...v) - 1), z = hi ?? Math.ceil(Math.max(...v) + 1); if (z === a) z++;
    const t0 = +at(data[0][0]), t1 = +at(data[data.length - 1][0]), X = d => t1 === t0 ? (l + W - r) / 2 : l + (at(d) - t0) / (t1 - t0) * (W - l - r), Y = q => t + (z - q) / (z - a) * (H - t - b), out = $('r-' + svg.dataset.ch), pick = i => { out.textContent = `${nice(data[i][0])}: ${data[i][1]} ${unit}`; const m = svg.querySelector('.m'); m.setAttribute('cx', X(data[i][0])); m.setAttribute('cy', Y(v[i])); };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = [a, (a + z) / 2, z].map(q => `<line x1="${l}" x2="${W - r}" y1="${Y(q)}" y2="${Y(q)}" stroke="var(--line)"/><text x="${l - 8}" y="${Y(q) + 4}" text-anchor="end">${+q.toFixed(1)}</text>`).join('') + `<polyline fill="none" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round" points="${data.map((d, i) => X(d[0]) + ',' + Y(v[i])).join(' ')}"/>` + (data.length < 25 ? data.map((d, i) => `<circle cx="${X(d[0])}" cy="${Y(v[i])}" r="4" fill="var(--blue)"/>`).join('') : '') + `<circle class="m" r="6" fill="var(--blue)" stroke="var(--bg)" stroke-width="2"/><text x="${l}" y="${H - 4}">${nice(data[0][0]).slice(4)}</text>${data.length > 1 ? `<text x="${W - r}" y="${H - 4}" text-anchor="end">${nice(data[data.length - 1][0]).slice(4)}</text>` : ''}`;
    pick(data.length - 1); svg.onpointermove = svg.onpointerdown = e => { const x = (e.clientX - svg.getBoundingClientRect().left); let k = 0; data.forEach((d, i) => { if (Math.abs(X(d[0]) - x) < Math.abs(X(data[k][0]) - x)) k = i; }); pick(k); }; svg.onpointerleave = () => pick(data.length - 1);
  }

  /* ---------- 3D ---------- */
  let bar = null, tr = null, pl = null, raf = 0, lt = 0, busyT = false, gl = true;
  const load = (src, alt) => new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = y; s.onerror = () => alt ? load(alt).then(y, n) : n(); document.body.append(s); });
  const trainer = () => { if (!tr && window.GYM3D && gl) try { tr = GYM3D.Trainer($('cv')); } catch (e) { gl = false; } return tr; };
  load('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js').then(() => load('figure.js')).then(() => document.fonts?.load('800 40px "Big Shoulders Display"').catch(() => 0)).then(() => {
    try { bar = GYM3D.Barbell($('bar'), PL.map(p => ({ n: p[1], c: p[2], ink: p[3], r: p[4] }))); const c = $('bar'), fit = () => c.clientWidth && bar.size(c.clientWidth, c.clientHeight); const ro = new ResizeObserver(fit); ro.observe(c); fit(); let px = null; c.onpointerdown = e => px = e.clientX; addEventListener('pointermove', e => { if (px !== null) { bar.drag(e.clientX - px); px = e.clientX; } }); addEventListener('pointerup', () => px = null); addEventListener('pointercancel', () => px = null); const t = tally(cur); bar.set(PL.map(() => false), true); bar.set(PL.map(p => t[p[0]].on), still); } catch (e) { $('bar').hidden = true; gl = false; }
    makeThumbs(); if (pl) show(pl.i); lt = performance.now(); raf = requestAnimationFrame(loop);
  }).catch(() => { gl = false; $('bar').hidden = true; if (pl) $('cu').textContent = '3D could not load. Follow the steps below.'; });
  function loop(n) {
    raf = requestAnimationFrame(loop); const dt = Math.min(.05, (n - lt) / 1000); lt = n; if (document.hidden) return;
    if (pl && tr) { tr.tick(dt); cue(); overlay(); } else if (view === 'today' && bar && scrollY < innerHeight) bar.tick(dt, still);
  }
  async function makeThumbs() {
    if (busyT || pl || view !== 'workout' || !trainer()) return; busyT = true; const side = set().side;
    for (let el; !pl && (el = document.querySelector('.ph[data-t]'));) { const id = el.dataset.t; tr.side(side); tr.size(300, 225, 1); tr.load(id, GG[id]); const e = tr.ex; tr.t = e.fn ? e.dur * .2 : (e.w?.[0] || 0) + e.t[0] * .999; tr.pose(); tr.render(); thumbs[id] = $('cv').toDataURL('image/jpeg', .82); document.querySelectorAll(`.ph[data-t="${id}"]`).forEach(p => { const m = new Image(); m.alt = ''; m.src = thumbs[id]; p.replaceWith(m); }); await new Promise(r => setTimeout(r, 12)); }
    busyT = false;
  }
  /* ---------- labels, posture points and angles drawn over the 3D figure ---------- */
  let mode = 'm', sel = null, lab = {};
  const pts = () => Object.keys(GG[pl.id].p), mus = () => [...GG[pl.id].a, ...GG[pl.id].b];
  function overlay(reset) {
    const ov = $('ov'), W = $('cvw').clientWidth, H = $('cvw').clientHeight; if (!tr || !tr.J) return;
    if (reset) { lab = {}; $('dots').innerHTML = mode === 'p' ? pts().map((p, i) => `<button data-a="pt" data-v="${p}" class="${sel === p ? 'on' : sel ? 'off' : ''}" aria-label="${PT[p]}"><i>${i + 1}</i></button>`).join('') : ''; ov.innerHTML = ''; for (const [a, k] of [['mm', 'm'], ['mp', 'p']]) $(a).setAttribute('aria-pressed', mode === k); const o = sel && (mode === 'p' ? [PT[sel] + '.', GG[pl.id].p[sel]] : [MS[sel][0] + '.', MS[sel][2]]); $('tip').hidden = !o; if (o) { $('tn').textContent = o[0]; $('tt').textContent = o[1]; } }
    if (mode === 'm') {
      const L = tr.muscles(sel ? [sel] : mus().slice(0, 5)), top = 70, bot = H - 66, side = { l: [], r: [] };
      for (const [n, x, y, vis] of L) { const q = lab[n] || (lab[n] = { r: x > W / 2, y }); if (q.r && x < W / 2 - 30) q.r = false; else if (!q.r && x > W / 2 + 30) q.r = true; side[q.r ? 'r' : 'l'].push({ n, x, y, vis, q }); }
      let h = ''; for (const k of ['l', 'r']) { const a = side[k].sort((p, q) => p.y - q.y); let y = top; a.forEach((o, i) => { o.t = Math.max(y, Math.min(bot - (a.length - 1 - i) * 24, o.y - 8)); y = o.t + 24; }); for (const o of a) { o.q.y += (o.t - o.q.y) * (reset ? 1 : .18); const r = k === 'r', tx = r ? W - 10 : 10, w = MS[o.n][0].length * 7.4 + 6, m = GG[pl.id].a.includes(o.n); h += `<path d="M${r ? tx - w : tx + w} ${o.q.y} L${o.x} ${o.y}" stroke="${m ? '#fff' : '#ffc2a8'}" stroke-width="1.5" fill="none" ${o.vis ? '' : 'stroke-dasharray="3 4" opacity=".55"'}/>${o.vis ? `<circle cx="${o.x}" cy="${o.y}" r="4" fill="#fff" stroke="#0b2a7a" stroke-width="1.5"/>` : ''}<text x="${tx}" y="${o.q.y + 5}" text-anchor="${r ? 'end' : 'start'}" style="fill:${m ? '#fff' : '#ffd0bb'}">${MS[o.n][0]}</text>`; } }
      ov.innerHTML = h;
    } else {
      const P = tr.parts(pts()), B = $('dots').children; for (let k = 0; k < 6; k++) for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { const a = P[i], b = P[j], dx = a[1] - b[1], dy = a[2] - b[2], d = Math.hypot(dx, dy), g = 31 - d; if (g > 0) { const ux = d > 1 ? dx / d : 1, uy = d > 1 ? dy / d : 0, wa = a[0] === sel ? 0 : b[0] === sel ? 1 : .5; a[1] += ux * g * wa; a[2] += uy * g * wa; b[1] -= ux * g * (1 - wa); b[2] -= uy * g * (1 - wa); } }
      P.forEach(([p, x, y], i) => { const b = B[i]; if (!b) return; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; b.style.visibility = x < 8 || y < 8 || x > W - 8 || y > H - 8 ? 'hidden' : ''; });
      let h = ''; const li = (a, c, d) => `<polyline points="${a.map(q => q.map(v => v.toFixed(1)).join()).join(' ')}" fill="none" stroke="${c}" stroke-width="${d ? 2.5 : 3}" stroke-linecap="round" ${d ? 'stroke-dasharray="1 7"' : ''}/>`;
      if (!sel || /bk|he|hi/.test(sel)) h += li(tr.spine(), '#ffc818', 1); if (sel === 'ft') { const f = tr.feet(); if (f) h += li(f, '#ffc818'); }
      const m = sel && tr.measure(sel); if (m && m.arc.length) { const v = Math.round(m.deg / 5) * 5, r = m.at[0] < W / 2; h += li([m.u, m.at, m.w], '#fff') + li(m.arc, '#ffc818') + `<text x="${m.at[0] + (r ? 34 : -34)}" y="${m.at[1] + 34}" text-anchor="${r ? 'start' : 'end'}" style="font-size:17px">${v < 10 ? 'Straight' : v + '° bend'}</text>`; }
      ov.innerHTML = h;
    }
  }
  function pick(v, m) { mode = m; sel = v; if (tr) { if (v) tr.focus(m === 'p' ? { part: v } : { mus: v }); else tr.home(); } overlay(true); $('tx').textContent = 'Next'; document.querySelectorAll('.pt button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); }
  function cue() { const s = tr.phase, e = EX[pl.id], t = e.c[s.i % e.c.length]; if ($('cu').textContent !== t) $('cu').textContent = t; $('cp').style.width = s.u * 100 + '%'; }
  function show(i) {
    const d = wdate(), L = list(d); i = Math.max(0, Math.min(L.length - 1, i)); const q = L[i], first = !pl || pl.id !== q.id; if (first) sel = null; if (!pl) { last = document.activeElement; } pl = { i, ...q, d }; $('pl').hidden = false; document.body.style.overflow = 'hidden';
    if (trainer()) { const c = $('cvw'); tr.side(set().side); tr.size(c.clientWidth, c.clientHeight); tr.load(q.id, GG[q.id]); overlay(true); tr.playing = !still; $('play').textContent = still ? 'Play' : 'Pause'; tr.pose(); tr.render(); cue(); } else $('cu').textContent = gl ? 'Loading 3D…' : '3D is not available here. Follow the steps below.';
    sheet(); if (first) { $('sh').scrollTop = 0; } if (document.activeElement === document.body || first) $('dn').focus({ preventScroll: true });
  }
  const sheetSel = () => document.querySelectorAll('.pt button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === sel));
  let last = null;
  const prevLift = (id, d) => { const k = Object.keys(docs).filter(k => k.startsWith('day-') && k.slice(4) < d && docs[k]['x:' + id]?.some(s => s && s.d)).sort().pop(); return k ? docs[k]['x:' + id].filter(s => s && s.d).pop() : null; };
  function sheet() {
    const { id, g, d, i } = pl, e = EX[id], ds = dose(id, d), b = blocked(id, d), n = nset(ds), T = timed(ds), A = dayDoc(d)['x:' + id] || [], P = prevLift(id, d), L = list(d);
    $('sh').innerHTML = `<div id="tmr"></div><p class="mute sm">${{ w: 'Warm-up', x: 'Training', c: 'Stretch' }[g]}, ${i + 1} of ${L.length}</p><h2 id="pn">${e.n}</h2><p style="margin-top:4px"><b>${ds}</b>${e.rest ? `, rest ${e.rest} s` : ''}.</p>
    ${b ? `<div class="note y" style="margin-top:12px"><h3>${b === 'Skip today' ? 'Skip this one today. Your knee check says it needs a break.' : 'Locked until a surgeon or physio clears you. Watch the form for now.'}</h3></div>` : g === 'x' ? `<div style="margin-top:12px">${e.w ? `<p class="sm mute">${P && P.w ? `Last time ${esc(P.w)} kg × ${esc(P.r || '')}` : 'Start with: ' + e.w}${heavier(id, d) ? '. <b>Ready for the next smallest weight.</b>' : ''}</p>` : ''}${Array.from({ length: n }, (_, j) => { const s = A[j] || {}; return `<div class="set"><b>Set ${j + 1}</b>${T ? `<button class="gh" style="grid-column:2/4" data-a="time" data-v="${T}">Start ${T >= 60 ? T / 60 + ' min' : T + ' s'} timer</button>` : `<label><input type="number" inputmode="decimal" min="0" step="0.5" id="w${j}" data-c="set" data-j="${j}" data-f="w" value="${esc(s.w ?? '')}" placeholder="${esc(P?.w ?? '0')}" aria-label="Weight for set ${j + 1}"><span>kg</span></label><label><input type="number" inputmode="numeric" min="0" id="r${j}" data-c="set" data-j="${j}" data-f="r" value="${esc(s.r ?? '')}" placeholder="${reps(ds)}" aria-label="Reps for set ${j + 1}"><span>reps</span></label>`}${ck('set', j, s.d, 'Set ' + (j + 1) + ' done')}</div>`; }).join('')}</div>` : T ? `<button class="gh" style="margin-top:12px" data-a="time" data-v="${T}">Start ${T >= 60 ? T / 60 + ' min' : T + ' s'} timer</button>` : ''}
    <h3 style="margin-top:20px">Body position</h3><p class="sm mute">Tap a point to zoom in on it.</p><ul class="pt">${Object.entries(GG[id].p).map(([p, t], i) => `<li><button data-a="pt" data-v="${p}" aria-pressed="${sel === p}"><i>${i + 1}</i><span><b>${PT[p]}.</b> ${t}</span></button></li>`).join('')}</ul>
    <h3 style="margin-top:20px">Muscles ${g === 'c' ? 'stretched' : 'working'}</h3><p class="sm mute">Red ${g === 'c' ? 'is stretched most' : 'works hardest'}, orange ${g === 'c' ? 'also stretches' : 'helps'}. Tap one to turn the figure to it.</p><ul class="pt">${[['a', 'mn'], ['b', 'hp']].map(([k, c]) => GG[id][k].map(m => `<li><button data-a="mu" data-v="${m}" aria-pressed="${sel === m}"><i class="${c}"></i><span><b>${MS[m][0]}</b> <span class="mute sm">${MS[m][1]}</span><br>${MS[m][2]}</span></button></li>`).join('')).join('')}</ul>
    <h3 style="margin-top:18px">How to do it</h3><ol>${e.s.map(s => `<li>${s}</li>`).join('')}</ol><h3 style="margin-top:16px">Avoid</h3><ul>${e.x.map(s => `<li>${s}</li>`).join('')}</ul>${e.k ? `<h3 style="margin-top:16px">For your knee</h3><p>${e.k}</p>` : ''}`;
    $('dn').textContent = b ? 'Next exercise' : i === L.length - 1 ? 'Done, finish' : 'Done, next'; tshow();
  }
  let tEnd = 0, tLab = '', tInt = 0, ac = null;
  function timer(s, lab) { try { ac = ac || new (window.AudioContext || webkitAudioContext)(); ac.resume(); } catch (e) { } tEnd = Date.now() + s * 1000; tLab = lab; clearInterval(tInt); tInt = setInterval(tshow, 250); tshow(); $('sh').scrollTop = 0; }
  function tshow() {
    const b = $('tmr'); if (!b) return; if (!tEnd) { b.innerHTML = ''; return; } const r = Math.ceil((tEnd - Date.now()) / 1000);
    if (r <= 0) { tEnd = 0; clearInterval(tInt); b.innerHTML = `<div class="tm"><b>${tLab === 'Rest' ? 'Rest over. Next set.' : 'Time. Well held.'}</b></div>`; try { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.2, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .7); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .7); } catch (e) { } return; }
    const t = r >= 60 ? Math.floor(r / 60) + ':' + p2(r % 60) : r + ' s'; if (!b.querySelector('.big')) b.innerHTML = `<div class="tm row sp"><b>${tLab}</b><span class="big"></span><button data-a="tstop" class="pri">Stop</button></div>`; b.querySelector('.big').textContent = t;
  }
  const close = () => { pl = null; tEnd = 0; clearInterval(tInt); $('pl').hidden = true; document.body.style.overflow = ''; draw(); };

  /* ---------- actions ---------- */
  const D = (patch, d = cur) => put('day-' + d, patch);
  const saveSet = (j, f) => { const k = 'x:' + pl.id, a = (dayDoc(pl.d)[k] || []).map(s => ({ ...s })); while (a.length <= j) a.push({}); f(a[j]); D({ [k]: a }, pl.d); };
  const A = {
    go: v => go(v), day: v => { cur = shift(cur, +v); draw(); }, jump: v => { cur = v; go('today'); }, wd: v => { wd = +v; draw(); }, fd: v => { fd = +v; swap = -1; draw(); }, swap: v => { swap = swap === +v ? -1 : +v; draw(); $('sw' + v)?.focus({ preventScroll: true }); }, pick: (v, b) => { D({ ['o' + b.dataset.k]: v }, fdate()); swap = -1; draw(); $('sw' + b.dataset.k)?.focus({ preventScroll: true }); $('sw' + b.dataset.k)?.closest('article').scrollIntoView({ block: 'nearest' }); }, keep: (v, b) => { put('settings', { ['o' + fd + '-' + b.dataset.k]: v }); draw(); },
    m: v => { D({ ['m' + v]: dayDoc()['m' + v] ? 0 : 1 }); draw(); }, fm: v => { const d = fdate(); D({ ['m' + v]: dayDoc(d)['m' + v] ? 0 : 1 }, d); draw(); }, r: v => { D({ ['r:' + v]: dayDoc()['r:' + v] ? 0 : 1 }); draw(); },
    gl: v => { const n = v * 250; D({ ml: dayDoc().ml === n ? n - 250 : n }); draw(); }, ml: v => { D({ ml: Math.max(0, (dayDoc().ml || 0) + +v) }); draw(); },
    backup: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'my-gym-plan', docs })], { type: 'application/json' })); a.download = 'gym-plan-backup-' + today + '.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Backup downloaded'); },
    restore: () => { const f = $('bk'); f.onchange = async () => { try { const j = JSON.parse(await f.files[0].text()); if (j.app !== 'my-gym-plan' || typeof j.docs !== 'object') throw 0; for (const k in j.docs) if (/^(settings|shop|day-\d{4}-\d\d-\d\d)$/.test(k)) docs[k] = j.docs[k]; localStorage.setItem('gymplan', JSON.stringify(docs)); draw(); toast('Backup restored'); } catch (e) { toast('That is not a gym plan backup file'); } }; f.click(); },
    saved: () => { document.activeElement?.blur(); go('today'); toast('Setup saved'); }, ack: v => { put('settings', { ['al-' + v]: 1 }); draw(); }, doc: () => { put('settings', { doc: 1 }); draw(); }, ok: () => { put('settings', { ok: set().ok ? 0 : 1 }); draw(); }, cfg: (v, b) => { put('settings', { [b.dataset.k]: v }); if (b.dataset.k === 'side') for (const k in thumbs) delete thumbs[k]; draw(); }, gate: v => { put('settings', { ['g' + v]: set()['g' + v] ? 0 : 1 }); draw(); },
    shop: v => { put('shop', { [v]: get('shop')[v] ? 0 : 1 }); draw(); }, shopx: () => { put('shop', Object.fromEntries(Object.keys(get('shop')).map(k => [k, 0]))); draw(); },
    kn: (v, b) => { const q = dayDoc(); D({ pain: q.pain ?? 0, [b.dataset.k]: +v }); draw(); }, nopain: () => { D({ pain: 0, swell: 0, gave: 0 }); draw(); },
    open: v => show(+v), close, prev: () => { tEnd = 0; show(pl.i - 1); }, next: () => { tEnd = 0; pl.i >= list(pl.d).length - 1 ? close() : show(pl.i + 1); },
    done: () => { const { id, g, d } = pl; if (!blocked(id, d)) { if (g === 'x') { const ds = dose(id, d), P = prevLift(id, d), a = (dayDoc(d)['x:' + id] || []).map(s => ({ ...s })); for (let j = 0; j < nset(ds); j++) a[j] = fill(a[j], P, ds); D({ ['x:' + id]: a }, d); } else D({ [g + ':' + id]: 1 }, d); } A.next(); },
    set: v => { const ds = dose(pl.id, pl.d), P = prevLift(pl.id, pl.d); let on; saveSet(+v, s => { on = !s.d; if (on) Object.assign(s, fill(s, P, ds)); else s.d = 0; }); sheet(); if (on && EX[pl.id].rest) timer(EX[pl.id].rest, 'Rest'); },
    time: v => timer(+v, 'Hold'), tstop: () => { tEnd = 0; clearInterval(tInt); tshow(); }, view: v => { if (!tr) return; sel = null; tr.view(set().side === 'R' ? -v : +v, 8); overlay(true); sheetSel(); }, mode: v => pick(null, v), pt: v => pick(sel === v ? null : v, 'p'), mu: v => { pick(sel === v ? null : v, 'm'); }, tall: () => pick(null, mode), tnext: () => { const a = mode === 'p' ? pts() : mus(); pick(a[(a.indexOf(sel) + 1) % a.length], mode); }, big: () => { const on = $('pl').classList.toggle('full'); $('big').textContent = on ? 'Smaller' : 'Bigger'; $('big').setAttribute('aria-pressed', on); }, play: () => { if (!tr) return; tr.playing = !tr.playing; $('play').textContent = tr.playing ? 'Pause' : 'Play'; }, slow: () => { if (!tr) return; tr.speed = tr.speed === 1 ? .4 : 1; $('slow').textContent = tr.speed === 1 ? 'Slow' : 'Normal'; }
  };
  let tt = 0; const toast = t => { let e = $('toast'); if (!e) { e = document.createElement('p'); e.id = 'toast'; e.setAttribute('role', 'status'); e.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);background:#17150f;color:#fff;padding:12px 20px;border-radius:10px;font-weight:700;z-index:9;border:2px solid #ffc818'; document.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 2600); };
  let held = false; addEventListener('pointerdown', () => held = true, true); for (const x of ['pointerup', 'pointercancel']) addEventListener(x, () => held = false, true);
  const fill = (s = {}, P, ds) => ({ w: s.w || P?.w || '', r: s.r || reps(ds), d: 1 });
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.v, b); });
  document.addEventListener('input', e => { if (e.target.id === 'pain') $('po').textContent = e.target.value + ' of 10'; });
  document.addEventListener('change', e => {
    const t = e.target, c = t.dataset.c; if (!c) return; const num = t.value === '' ? '' : +t.value;
    if (c === 'set') return saveSet(+t.dataset.j, s => { s[t.dataset.f] = num; }); if (c === 'lift') { lift = t.value; return draw(); }
    if (c === 'pain') D({ pain: num, swell: dayDoc().swell ?? 0, gave: dayDoc().gave ?? 0 });
    else if (c === 'kg' || c === 'kg2') { if (num !== '' && (num < 25 || num > 200)) { toast('Enter a weight between 25 and 200 kg'); return; } D({ [c]: num || 0 }); }
    else if (c.startsWith('s:')) { const k = c.slice(2); if (t.value === '' && k !== 'height') { t.value = set()[k]; return; } if (k === 'weight' && (num < 25 || num > 200)) { t.value = set().weight; return; } put('settings', { [k]: t.type === 'number' ? num : t.value }); }
    else D({ [c]: num });
    const id = t.id, redo = () => { if (held) return setTimeout(redo, 80); const f = document.activeElement?.id; draw(); $(f && f !== id ? f : id)?.focus({ preventScroll: true }); }; setTimeout(redo, 0);
  });
  addEventListener('keydown', e => { if (!pl) return; if (e.key === 'Escape') close(); if (e.key === 'Tab') { const f = [...$('pl').querySelectorAll('button,input')], i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } });
  { // drag to turn, pinch or scroll to zoom
    const P = new Map(), c = $('cv'), gap = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    c.onpointerdown = e => { P.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch (x) { } };
    c.onpointermove = e => { const o = P.get(e.pointerId); if (!o || !tr) return; const g = P.size === 2 ? gap() : 0; P.set(e.pointerId, [e.clientX, e.clientY]); if (g) tr.zoom(g / Math.max(1, gap())); else if (P.size === 1) tr.orbit(e.clientX - o[0], e.clientY - o[1]); };
    c.onpointerup = c.onpointercancel = e => P.delete(e.pointerId); c.addEventListener('wheel', e => { e.preventDefault(); tr?.zoom(e.deltaY > 0 ? 1.08 : .93); }, { passive: false });
    const ro2 = new ResizeObserver(() => { if (pl && tr && $('cvw').clientHeight) tr.size($('cvw').clientWidth, $('cvw').clientHeight); }); ro2.observe($('cvw'));
  }
  addEventListener('hashchange', () => { if (pl) { pl = null; $('pl').hidden = true; document.body.style.overflow = ''; } route(); });
  const tickDay = () => { const n = iso(new Date()); if (n !== today) { const was = cur === today; today = n; if (was) { cur = n; wd = fd = at(n).getDay(); } if (!pl) draw(); } }; document.addEventListener('visibilitychange', () => !document.hidden && tickDay()); setInterval(tickDay, 60000);
  window.claude?.hot?.snapshot?.(() => ({ cur, wd, fd, i: pl ? pl.i : -1 }));
  if (!docs.settings && !location.hash) history.replaceState(null, '', '#set-up'); // first visit opens Setup
  const start = d => { if (d && d.cur) { cur = d.cur; } route(); if (d && d.cur) { wd = d.wd; fd = d.fd; draw(); if (d.i >= 0) show(d.i); } };
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
