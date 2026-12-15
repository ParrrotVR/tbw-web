// Old Harbor releases live at frozen commit links that can't be edited. Their
// background workers, though, serve the Harbor page from Cache Storage, which
// every page on this origin shares. When someone opens the current Harbor, this
// swaps the cached page of each retired release on that device for a short
// "Harbor has moved" notice. The Tactical Breach Wizards game commit is never
// listed here, so its saves and files are untouched.
const RETIRED = new Set(["c7158a4e504124240d43360c87b44cea989c0d3a","d93448bca29615d33fe3c800e415fd874221732e","32ed326f8e47e61e1645ef0b1ada0902b1589fa6","60c75781a95bf9ee03c6914a0975ded78e6f520d","d9bcab5e3d1123770fa91f8be6fc694c8e545171","35d4b281e51e8537518bd56d499c807774b9691a","849f379caade6866d656f1c619515cb6f006bfcd","67775388142c9c888543e37f49397b6d4f61e0b4","b52ce885e155e9ef77fe3747df148c3e337590b4","1ee0566da4d1d2c16908d84d8f593cab89aa4479","5a15797625b17fb179de3f50aac73bf2073c358f","c55ad28cf543dc191670f6608a1039f0363b8b02","6989a3ff8107167c39721dd76d8b6e88e65d23dd","96c1f54bf43dd32beb5b2213d8f33a84d83df6a4","c6519fafed84cee6c1ecf2829267eab7e6469908","f78c569c398e7fa16ab826ccf6b8c181fdfca99b","ce397d66dddb941afce34f6f054b1c7b6cbb41bb","af5ee3f0c83ca530251851ab2f04bb2aa8f4792e","b05b5eb8bcf034177b488c666d15f9d3398da48f","896b2225935be9dd619e08d8aaf20d8e2be1d203","661acfbdd685027ee703311a06f368b9d2536f63","c04b66a7ceb4c6328957581569632e114f0e3e7d","0060b3f98ce0666fa48f1b12fbfef7c324bc4a88","77d1e90a45dd6d5ade24d1b180af7849d93e37a5","8775c4dcbf616ce9e68c3eb38e690a6909b082bd","26579c26905b97e247bdeae074053fb6eed50832","dd9dc55b01858d9ac840e8f96e03aedd70d45815","ac9de333725ae602489b951f97c3199909070fa2","596bad32c7e0e62f2465139753511443366120f8","3d3a7e3e5d4c398616e514600ef7dedd24fa6e03","62232845f05580efb8255472ddf49354927e4021","b6f914ef2fa424399f8b7da8817dc0b2f32b94c4","6d83d8b7cd1685e149686dc7acb91ef1678a567b","24ac95f46e418f848692a6dd7f4fe88e06b9f3c8","0474c083458630f72f6fc1d81f9474c2a5fdc05d","30be6b3c338aa2570de84b0af4a0f7daff2872a2","989054a617662c4fd37b3252ee817fe9bb1a196f","9ce2baafe62fc35103bec3c56072ee8817abeca9","4ca39fc6aef9ac79e80f234207f9961990c5930d","82794f7942236fe82085a9a73820d7cfb5c02602","5bfc23ac123a616cc008c178e4a96a88dae44bf9","fd4f37393ed9058116ef8c9dc21db09e16fa0f7f","b38d96240f76414286d8e14885c956f232647694","013622587a11e7d6736285829710d4b0464c3329","1fc195995c782e3e7cf7c281f3ef84e7e735de12","4deb923159f27a4215fc16a949ce3ff8699b08bd","0351a960b312d6888a4b9c7aeb27fd2d34625859","0986ab8d107d11f9cb5c3f54d878dc58b924f4ee","112ee5d45b29745376cf2536437f013bbb702af3","18d86502ab356e94b5a98194b15e3bf24180801c","1adb36fd981cb345c6ae61fadcfc19a3a3e6e220","2362250ce992b152fc85c6c6c240d2d8ec4cfd66","23cfa0c85dc3e7bff0cfcda6f67839c8a7fa5723","28fa2c86d90b33aa151f5b188d25b269bb76cfe9","3274868604de6f0b34ecdefef993c2ba8961f099","4325998e0c323bc710e6cf0ecaa4c25b7532e0b8","4758ecb8e359a47ca101a31364f5f8b46506263a","568b41d7926f97d5a13af3d27f67368f52c8bd0b","5786b2ae2008ea9c060f660f93c0f28ee5cb52e5","643391be4c3b9fd36a4897ed7622138c7e0f8a61","6615e9648f11c732e81924ff379b97c8fafd6a3c","6af5616fca2f127ba6a6bc8157fc0b2497ade7cc","6af8117318e59ae46238f319ce47d83308741316","73f3baf42d098bc93f75301fbbec55eec9116e56","9dc49a1a09de04d3282993268c432f476be6ce92","9f369fb4f9d5f9beb795b4d265700a15a61022ef","a71c90fed79bd21e994d8c25c0b0af0fa7d9bedb","b8539cc51c1e24bd4cea21e887b7eb012f0ceffd","cc697e25b79b7328ee24b15edeca2e689e5043f0","ccdd52016d29b11d3a9a483b7d63be93d32b9910","cd2e571bd593ba77912cf949b61876eaa7fd59f2","f549be6be67d15c729027709b2bd5530925f07dd"]);
const PERMANENT = 'https://cdn.jsdelivr.net/gh/ParrrotVR/tbw-web@launch/index.svg';

const MOVED = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Harbor has moved</title>
<style>html,body{margin:0;height:100%;background:#0e2738;color:#f3eada;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
#harbor-app{min-height:100%;display:flex;align-items:center;justify-content:center;padding:28px;box-sizing:border-box}
.card{max-width:460px;text-align:center}svg{width:72px;height:72px}h1{font-size:30px;font-weight:600;margin:22px 0 10px}
p{color:#97aebb;line-height:1.6;font-size:16px;margin:0 0 22px}code{display:block;font:13px ui-monospace,Menlo,Consolas,monospace;color:#f3eada;background:#14344a;border:1px solid rgba(240,230,210,.13);border-radius:12px;padding:12px;word-break:break-all;margin:0 0 20px}
a.go{display:inline-block;background:#ff6b3d;color:#2a0f05;font-weight:600;text-decoration:none;padding:13px 24px;border-radius:999px;font-size:16px}
button{margin-left:8px;background:#14344a;color:#f3eada;border:1px solid rgba(240,230,210,.13);border-radius:999px;padding:12px 18px;font:inherit;font-size:15px;cursor:pointer}</style></head>
<body><div id="harbor-app"><div class="card">
<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#1b4058"/><path d="M33 19V79M33 54A19 19 0 0 1 71 54V79" fill="none" stroke="#f3eada" stroke-width="13" stroke-linecap="round"/><path d="M-4 66C6 62 14 62 24 66S42 70 52 66 70 62 80 66 98 70 108 66V104H-4Z" fill="#58c4bb" opacity=".85"/></svg>
<h1>Harbor has moved</h1>
<p>This is an old copy of Harbor and it won't get any more updates. Open the new link below, pin it or bookmark it, and stop using this one.</p>
<code>${PERMANENT}</code>
<a class="go" href="${PERMANENT}" target="_top">Open the new Harbor</a><button type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText('${PERMANENT}').then(()=>{this.textContent='Copied'})">Copy link</button>
</div></div></body></html>`;

export async function retireOldReleases() {
  if (!globalThis.caches || location.hostname !== 'cdn.jsdelivr.net') return 0;
  const here = /\/gh\/ParrrotVR\/tbw-web@([0-9a-f]{40})\//.exec(location.pathname)?.[1];
  let retired = 0;
  for (const name of await caches.keys()) {
    const match = /^tbw-split:(\/gh\/ParrrotVR\/tbw-web@([0-9a-f]{40})\/):/.exec(name);
    if (!match || !RETIRED.has(match[2]) || match[2] === here) continue;
    const cache = await caches.open(name);
    const base = location.origin + match[1];
    if (!(await cache.match(base + 'harbor/portal.mjs')) && !(await cache.match(base + 'harbor/browser.html'))) continue;
    await cache.put(base + 'harbor/browser.html', new Response(MOVED, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    retired++;
  }
  return retired;
}
