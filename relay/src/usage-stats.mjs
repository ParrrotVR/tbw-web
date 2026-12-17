// Anonymous usage counts for Harbor.
// Each device sends a random id it made itself; only a salted hash of it is kept, never an
// IP address or anything else about the person. The counts live in memory and, when
// HARBOR_STATS_GIST_TOKEN and HARBOR_STATS_GIST_ID are set, are saved to that private gist
// (Render's free plan forgets its disk whenever the service sleeps).
import { createHash } from 'node:crypto';

const FILE = 'harbor-stats.json';
const KEEP_DAYS = 120;
const MAX_DEVICES = 50000;
const FEATURES = new Set(['browse', 'games', 'tbw', 'gd', 'movies', 'gnmath', 'truffled', 'lucide', 'bull33']);
const day = (time = Date.now()) => new Date(time).toISOString().slice(0, 10);

export function createUsageStats(env = process.env) {
  const salt = env.HARBOR_STATS_SALT || 'harbor-usage';
  const token = env.HARBOR_STATS_GIST_TOKEN || '';
  const gistId = env.HARBOR_STATS_GIST_ID || '';
  let data = { version: 1, since: day(), days: {}, devices: {} };
  let dirty = false, loaded = !token, saving = null;
  const hits = new Map(); // simple per-device flood guard

  const hash = id => createHash('sha256').update(salt + ':' + id).digest('base64url').slice(0, 16);
  const github = (method, body) => fetch('https://api.github.com/gists/' + encodeURIComponent(gistId), {
    method, body: body && JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'harbor-relay', 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
  });

  async function load() {
    if (!token || !gistId) return;
    try {
      const response = await github('GET');
      if (!response.ok) throw new Error('gist ' + response.status);
      const file = (await response.json()).files?.[FILE];
      let text = file?.content;
      if (file?.truncated && file.raw_url) text = await (await fetch(file.raw_url, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15000) })).text();
      if (text) {
        const saved = JSON.parse(text);
        // merge anything counted while the gist was loading
        for (const [date, entry] of Object.entries(data.days)) mergeDay(saved.days[date] ??= blankDay(), entry);
        for (const [id, device] of Object.entries(data.devices)) {
          const old = saved.devices[id];
          saved.devices[id] = old ? { first: old.first < device.first ? old.first : device.first, last: old.last > device.last ? old.last : device.last, opens: old.opens + device.opens, v: device.v || old.v } : device;
        }
        data = saved;
      }
      loaded = true;
    } catch (error) { console.error('Usage stats could not be loaded:', error.message); setTimeout(load, 60000).unref(); }
  }
  async function save() {
    if (!token || !gistId || !loaded || !dirty || saving) return saving;
    dirty = false;
    saving = github('PATCH', { files: { [FILE]: { content: JSON.stringify(data) } } })
      .then(response => { if (!response.ok) throw new Error('gist ' + response.status); })
      .catch(error => { dirty = true; console.error('Usage stats could not be saved:', error.message); })
      .finally(() => { saving = null; });
    return saving;
  }
  const blankDay = () => ({ opens: 0, devices: [], uses: {}, versions: {} });
  function mergeDay(into, from) {
    into.opens += from.opens;
    into.devices = [...new Set([...into.devices, ...from.devices])];
    for (const [key, count] of Object.entries(from.uses)) into.uses[key] = (into.uses[key] || 0) + count;
    for (const [key, count] of Object.entries(from.versions)) into.versions[key] = (into.versions[key] || 0) + count;
  }
  function prune() {
    const cutoff = day(Date.now() - KEEP_DAYS * 86400000);
    for (const date of Object.keys(data.days)) if (date < cutoff) delete data.days[date];
    const ids = Object.keys(data.devices);
    if (ids.length > MAX_DEVICES) ids.sort((a, b) => data.devices[a].last.localeCompare(data.devices[b].last)).slice(0, ids.length - MAX_DEVICES).forEach(id => delete data.devices[id]);
  }

  // body: {d: device id, v: harbor version, t: 'open'|'use', f: feature}
  function record(body) {
    const id = typeof body?.d === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(body.d) ? body.d : null;
    if (!id) return false;
    const now = Date.now(), key = hash(id);
    const flood = key + (body.t === 'use' ? ':' + body.f : ':open');
    if (now - (hits.get(flood) || 0) < 1500) return false;
    hits.set(flood, now); if (hits.size > 20000) hits.delete(hits.keys().next().value);
    const today = day(now), entry = data.days[today] ??= blankDay();
    const version = typeof body.v === 'string' ? body.v.slice(0, 24).replace(/[^\w.-]/g, '') : '';
    if (body.t === 'use') {
      if (!FEATURES.has(body.f)) return false;
      entry.uses[body.f] = (entry.uses[body.f] || 0) + 1;
    } else {
      entry.opens += 1;
      if (version) entry.versions[version] = (entry.versions[version] || 0) + 1;
      const device = data.devices[key] ??= { first: today, last: today, opens: 0 };
      device.last = today; device.opens += 1; if (version) device.v = version;
    }
    if (!entry.devices.includes(key)) entry.devices.push(key);
    dirty = true;
    return true;
  }

  function summary() {
    prune();
    const now = Date.now(), dates = [];
    for (let i = 29; i >= 0; i--) dates.push(day(now - i * 86400000));
    const unique = list => new Set(list.flatMap(date => data.days[date]?.devices || [])).size;
    const devices = Object.values(data.devices);
    const uses = {};
    for (const date of dates) for (const [key, count] of Object.entries(data.days[date]?.uses || {})) uses[key] = (uses[key] || 0) + count;
    const versions = {};
    const weekAgo = day(now - 6 * 86400000);
    for (const device of devices) if (device.last >= weekAgo && device.v) versions[device.v] = (versions[device.v] || 0) + 1;
    return {
      since: data.since, timezone: 'UTC', stored: token && gistId ? (loaded ? 'gist' : 'gist (loading)') : 'memory only',
      people: { today: unique(dates.slice(-1)), week: unique(dates.slice(-7)), month: unique(dates), allTime: devices.length },
      daily: dates.map(date => ({ date, people: data.days[date]?.devices.length || 0, opens: data.days[date]?.opens || 0, newPeople: devices.filter(device => device.first === date).length })),
      uses, versions,
    };
  }

  load();
  const timer = setInterval(save, 10 * 60000); timer.unref();
  return { record, summary, save };
}
