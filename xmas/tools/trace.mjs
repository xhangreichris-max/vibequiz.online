// trace.mjs: a Performance trace + a JS CPU profile around a test ride (cdp.mjs browser), then the long tasks with what
// was inside them: the biggest child events (script, style, layout, paint, image decode, GC…) and the JS stacks.
//   const t = await startTrace(b); …ride…; const report = await stopTrace(b, t, { min: 200 });
// The trace streams to the test only at the end (Tracing ReturnAsStream), so it does not load the page connection
// during the ride.
const CATS = ['-*', 'toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'v8.execute', 'disabled-by-default-v8.gc', 'blink', 'loading', 'media'];

export async function startTrace(b) {
  await b.send('Profiler.enable'); await b.send('Profiler.setSamplingInterval', { interval: 1000 }); await b.send('Profiler.start');
  await b.send('Tracing.start', { traceConfig: { includedCategories: CATS.filter(c => c !== '-*'), excludedCategories: ['*'], recordMode: 'recordContinuously' }, transferMode: 'ReturnAsStream', streamCompression: 'none' });
  return {};
}

/** read a trace stream and keep the events that matter (complete events ≥ 2 ms, thread names) */
async function readStream(b, handle) {
  const keep = []; let buf = '', depth = 0, inStr = false, esc = false, start = -1, eof = false;
  while (!eof) {
    const r = await b.send('IO.read', { handle, size: 4 << 20 }); eof = r.eof;
    const chunk = r.base64Encoded ? Buffer.from(r.data, 'base64').toString('utf8') : r.data;
    const base = buf.length; buf += chunk;
    for (let i = base; i < buf.length; i++) {   // the events are the objects at depth 2: {"traceEvents":[ {…}, {…} ]}
      const ch = buf.charCodeAt(i);
      if (inStr) { if (esc) esc = false; else if (ch === 92) esc = true; else if (ch === 34) inStr = false; continue; }
      if (ch === 34) inStr = true;
      else if (ch === 123) { depth++; if (depth === 2) start = i; }
      else if (ch === 125) {
        if (depth === 2 && start >= 0) {
          const s = buf.slice(start, i + 1); start = -1;
          if (s.includes('"ph":"X"') || s.includes('"ph":"M"')) { try { const e = JSON.parse(s); if (e.ph === 'M' || (e.dur || 0) >= 100) keep.push(e); } catch (err) { /* partial */ } }
        }
        depth--;
      }
    }
    if (start >= 0) { buf = buf.slice(start); start = 0; } else buf = '';   // keep only an unfinished event
  }
  await b.send('IO.close', { handle });
  return keep;
}

function detail(e) {
  const d = (e.args && e.args.data) || {};
  if (e.name === 'FunctionCall' || e.name === 'v8.callFunction') return `${d.functionName || '(anonymous)'} ${String(d.url || '').split('/').pop()}:${(d.lineNumber ?? -1) + 1}`;
  if (e.name === 'EventDispatch') return d.type || '';
  if (e.name === 'EvaluateScript' || e.name === 'v8.compile') return String(d.url || '').split('/').pop();
  if (e.name === 'TimerFire') return 'timer ' + (d.timerId || '');
  if (/Decode/.test(e.name)) return String(d.url || (e.args && e.args.imageType) || '').split('/').pop();
  if (e.name === 'ParseHTML') return 'innerHTML / HTML';
  return '';
}

export async function stopTrace(b, _t, { min = 200 } = {}) {
  const { profile } = await b.send('Profiler.stop');
  const done = new Promise(r => { const h = m => { if (m.method === 'Tracing.tracingComplete') { b.off(h); r(m.params.stream); } }; b.on(h); });
  await b.send('Tracing.end');
  const evs = await readStream(b, await done);
  const main = evs.find(e => e.ph === 'M' && e.name === 'thread_name' && e.args && e.args.name === 'CrRendererMain');
  const onMain = evs.filter(e => e.ph === 'X' && main && e.pid === main.pid && e.tid === main.tid);
  const tasks = onMain.filter(e => (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') && e.dur >= min * 1000)
    .sort((x, y) => x.ts - y.ts).filter((e, i, a) => !a.slice(0, i).some(p => p.ts <= e.ts && p.ts + p.dur >= e.ts + e.dur));   // outermost only
  // the CPU profile: sample times → node ids; node → parent
  const node = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map();
  profile.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
  const times = []; let t = profile.startTime; profile.timeDeltas.forEach(d => { t += d; times.push(t); });
  const name = n => { const f = n.callFrame; return `${f.functionName || '(anonymous)'}${f.url ? ' ' + f.url.split('/').pop() + ':' + (f.lineNumber + 1) : ''}`; };
  let t0 = Infinity; for (const e of onMain) if (e.ts < t0) t0 = e.ts; if (t0 === Infinity) t0 = 0;
  return tasks.map(task => {
    const inside = onMain.filter(e => e !== task && e.ts >= task.ts && e.ts + e.dur <= task.ts + task.dur && !/RunTask/.test(e.name));
    const kids = inside.slice().sort((x, y) => y.dur - x.dur).slice(0, 6).map(e => `${e.name}${detail(e) ? ' (' + detail(e) + ')' : ''} ${Math.round(e.dur / 1000)} ms`);
    const sum = new Map(); inside.forEach(e => { const k = e.name + (detail(e) ? ' (' + detail(e) + ')' : ''); const v = sum.get(k) || [0, 0]; v[0] += e.dur; v[1]++; sum.set(k, v); });
    const many = [...sum].filter(([, v]) => v[1] > 3).sort((x, y) => y[1][0] - x[1][0]).slice(0, 4).map(([k, v]) => `${k} ×${v[1]} = ${Math.round(v[0] / 1000)} ms`);
    // JS self time inside the task, by function, and the heaviest one's stack
    const self = new Map(); let n = 0;
    profile.samples.forEach((id, i) => { if (times[i] < task.ts || times[i] > task.ts + task.dur) return; n++; self.set(id, (self.get(id) || 0) + 1); });
    const top = [...self].map(([id, c]) => [node.get(id), c]).filter(([nd]) => !/^\((idle|program|root)\)$/.test(nd.callFrame.functionName)).sort((x, y) => y[1] - x[1]).slice(0, 3);
    const stack = top[0] ? (() => { const s = []; let id = top[0][0].id; while (id && s.length < 8) { const nd = node.get(id); if (nd.callFrame.functionName !== '(root)') s.push(name(nd)); id = parent.get(id); } return s; })() : [];
    return { at: Math.round((task.ts - t0) / 100000) / 10, ms: Math.round(task.dur / 1000), kids, many, js: top.map(([nd, c]) => `${name(nd)} ${c} ms`), stack, samples: n };
  });
}
