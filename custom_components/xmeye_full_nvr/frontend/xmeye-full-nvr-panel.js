// XMeye Full NVR panel: live cameras, events, one camera with its recordings, settings.
// Plain web component, no build step. Live video uses HA's camera WebRTC
// (go2rtc); recordings are HLS sessions from the integration, played with hls.js.

const DAY = 86400;
const SPEEDS = [1, 2, 4, 8, 16];
const SERVER_SPEED = 4; // from here on the server sends key frames only
const NARROW = 820; // px; below it everything is one column with the tabs at the bottom
const MIN_SPAN = 300; // s the timeline shows at least
const NARROW_SPAN = 5400; // s on a phone, where the timeline moves under the playhead
const CLIP_SPAN = 180; // s of timeline while a clip is cut
const EVENT_LEAD = 3; // s of footage before and after an event
const GROUP_GAP = 120; // s between events of a camera shown as one card
const EVENTS_EVERY = 60000;
const ACTIVE_EVERY = 5000;
const FROZEN = 12000; // ms without a new picture: say so
const RECONNECT_EVERY = 30000;
const LAYOUTS = [
  ["fit", "grid", "All cameras on screen"],
  ["1", "one", "One column"],
  ["2", "two", "Two columns"],
];
// what the NVR detects: name of one, of the filter, in "No …"; the first an event has is shown
const KINDS = {
  person: ["Person", "People", "people"],
  vehicle: ["Vehicle", "Vehicles", "vehicles"],
  face: ["Face", "Faces", "faces"],
  covered: ["Covered", "Covered", "covered cameras"],
  motion: ["Motion", "Motion", "motion"],
};
const ALWAYS_SHOWN = ["person", "vehicle", "motion"]; // filters; the others only when there are such events

const LIGHT = `color-scheme:light; --bg:#f2f2f7; --card:#fff; --fill:#7878801f; --fill2:#fff; --ink:#000; --dim:#5c5c61;
  --line:#3c3c4329; --blue:#0066d6; --good:#1f7a37; --sw:#34c759; --swoff:#d1d1d6; --bad:#c5221a;
  --glass:#f9f9fbd9; --edge:#ffffffb0; --person:#b25000; --vehicle:#8a3ab9; --motion:#6b7280; --rec:#c3c7d0; --sel:#0066d61c;`;
const DARK = `color-scheme:dark; --bg:#000; --card:#1c1c1e; --fill:#7878803d; --fill2:#636366; --ink:#fff; --dim:#a1a1a8;
  --line:#54545899; --blue:#4aa3ff; --good:#32d15a; --sw:#30d158; --swoff:#48484a; --bad:#ff6961;
  --glass:#2a2a2dd1; --edge:#ffffff24; --person:#ffa23e; --vehicle:#cf8bff; --motion:#9aa3b2; --rec:#4b4e57; --sel:#4aa3ff33;`;

const css = `
:host { ${DARK} display:block; height:100%; background:var(--bg); color:var(--ink);
  --blueb:#0a6fe0; --red:#e5342b; --now:#ffa23e; --trim:#ffd60a; --ease:cubic-bezier(.3,.7,.2,1);
  font:15px/1.35 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, Roboto, sans-serif; -webkit-font-smoothing:antialiased; }
:host([data-theme=light]) { ${LIGHT} }
* { box-sizing:border-box; min-width:0; -webkit-tap-highlight-color:transparent; }
[hidden] { display:none !important; }
button, select, input, textarea { font:inherit; color:inherit; }
button { background:none; border:0; padding:0; cursor:pointer; }
button:disabled { opacity:.35; cursor:default; }
:focus-visible { outline:3px solid var(--blue); outline-offset:2px; }
h1, h2, h3, p { margin:0; }
a { color:var(--blue); }
.num { font-variant-numeric:tabular-nums; }
.i { width:22px; height:22px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; flex:none; display:block; }
.app { position:relative; display:flex; flex-direction:column; height:100vh; height:100dvh; overflow:hidden; container:app / inline-size; }
.view { flex:1; min-height:0; display:flex; flex-direction:column; }
main { flex:1; min-height:0; overflow:auto; overscroll-behavior:contain; }

.top { display:grid; grid-template-columns:1fr auto 1fr; align-items:center; gap:12px; padding:0 16px; flex:none; height:64px; position:relative; z-index:5; }
.top .l { display:flex; align-items:center; gap:8px; } .top .r { display:flex; justify-content:flex-end; gap:8px; }
.top .ttl { display:flex; align-items:baseline; gap:10px; }
.top h1 { font-size:22px; font-weight:700; letter-spacing:-.3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.top .st { font-size:13px; color:var(--dim); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.glass { background:var(--glass); box-shadow:inset 0 0 0 .5px var(--edge), 0 4px 18px #0002;
  -webkit-backdrop-filter:blur(24px) saturate(1.7); backdrop-filter:blur(24px) saturate(1.7); }
.tabs { display:flex; border-radius:24px; padding:4px; gap:4px; }
.tabs button { display:flex; align-items:center; gap:7px; height:36px; padding:0 16px; border-radius:18px; font-weight:600; font-size:14px; }
.tabs .i { width:19px; height:19px; }
.tabs button[aria-current=page], .bot button[aria-current=page] { background:var(--fill); color:var(--blue); }
.bot { display:none; }
.ib { width:44px; height:44px; border-radius:22px; display:grid; place-items:center; flex:none; }
.btn { min-height:44px; padding:0 16px; border-radius:22px; background:var(--fill); font-weight:600; font-size:14px;
  display:inline-flex; align-items:center; justify-content:center; gap:7px; white-space:nowrap; text-decoration:none; }
.btn.pri { background:var(--blueb); color:#fff; } .btn.des { color:var(--bad); }
.seg { display:flex; background:var(--fill); border-radius:12px; padding:2px; flex:none; }
.seg button { height:40px; min-width:44px; padding:0 12px; border-radius:10px; font-size:14px; font-weight:500;
  display:flex; align-items:center; justify-content:center; gap:6px; }
.seg button[aria-pressed=true] { background:var(--fill2); box-shadow:0 1px 4px #0003; }
.link { color:var(--blue); font-weight:600; font-size:14px; min-height:32px; padding:0 4px; }
.none { padding:70px 20px; text-align:center; color:var(--dim); } .none b { display:block; color:var(--ink); font-size:18px; margin-bottom:4px; }
.pic { background:var(--fill); aspect-ratio:16/9; position:relative; overflow:hidden; }
.pic img { width:100%; height:100%; object-fit:cover; display:block; } .pic img:not([src]) { visibility:hidden; }

/* text and pictures that are still loading */
.skel { pointer-events:none; animation:wait .9s infinite alternate ease-in-out; } @keyframes wait { to { opacity:.5; } }
.sk { color:transparent !important; background:var(--fill); border-radius:5px; }

/* all cameras */
.live { display:flex; flex-direction:column; height:100%; padding:0 16px 12px; gap:12px; }
.live.flow { height:auto; }
.wrap { flex:1; min-height:0; display:grid; place-items:center; }
.grid { display:grid; gap:8px; }
.tile { position:relative; display:block; aspect-ratio:16/9; border-radius:14px; overflow:hidden; background:#111; width:100%;
  text-align:left; color:#fff; transition:transform .2s var(--ease); }
.tile:active { transform:scale(.985); }
.tile video, .tile canvas, .tile img, .film video, .film canvas { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.nm { position:absolute; left:0; right:0; bottom:0; padding:26px 12px 9px; font-weight:600; background:linear-gradient(#0000,#000b);
  display:flex; align-items:center; gap:8px; }
.nm > span:first-child { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.mo { margin-left:auto; flex:none; display:flex; align-items:center; gap:5px; font-size:12px; background:var(--now); color:#241200;
  border-radius:9px; padding:2px 8px 2px 5px; } .mo .i { width:15px; height:15px; }
.tile.act::after { content:""; position:absolute; inset:0; border-radius:14px; box-shadow:inset 0 0 0 3px var(--now); pointer-events:none; }
.tile.off video, .tile.off canvas, .tile.off img { filter:grayscale(1) brightness(.4); }
.why { position:absolute; inset:0; display:grid; place-content:center; justify-items:center; text-align:center; gap:3px; padding:0 12px 16px; font-size:13px; }
.why b { font-size:14px; }
.rec { flex:none; } .rec header { display:flex; align-items:center; justify-content:space-between; height:32px; }
.rec h2 { font-size:16px; font-weight:700; }
.strip { display:flex; gap:8px; overflow-x:auto; scrollbar-width:none; margin:0 -16px; padding:2px 16px; scroll-padding:16px; }
.strip::-webkit-scrollbar, .film::-webkit-scrollbar, .chips::-webkit-scrollbar { display:none; }
.ev { position:relative; display:block; text-align:left; border-radius:12px; overflow:hidden; background:var(--card); flex:none; }
.cap { padding:7px 10px 8px; } .cap b { display:block; font-size:14px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.cap span { font-size:13px; color:var(--dim); }
.strip .ev { width:154px; }
.strip .cap { position:absolute; left:0; right:0; bottom:0; padding:18px 9px 6px; color:#fff; background:linear-gradient(#0000,#000c);
  display:flex; justify-content:space-between; gap:6px; align-items:baseline; }
.strip .cap b { font-size:13px; } .strip .cap span { color:#fff; flex:none; } .strip .len, .strip .n { display:none; }
.kd { vertical-align:bottom; display:inline-flex; align-items:center; gap:4px; font-size:12px; font-weight:600; color:var(--motion); }
.kd .i { width:15px; height:15px; }
.kd.person, .kd.face { color:var(--person); } .kd.vehicle { color:var(--vehicle); } .kd.covered { color:var(--bad); }
.pic .kd { position:absolute; left:6px; top:6px; background:#000a; border-radius:8px; padding:2px 7px 2px 5px; color:#e2e6ee; }
.pic .kd.person, .pic .kd.face { color:#ffb566; } .pic .kd.vehicle { color:#dcaaff; } .pic .kd.covered { color:#ff9d97; }
.pic .n { position:absolute; right:6px; bottom:6px; background:#000a; color:#fff; border-radius:7px; font-size:12px; font-weight:600; padding:1px 6px; }

/* events */
.gut { scrollbar-gutter:stable both-edges; } .page { max-width:1240px; margin:0 auto; padding:0 16px 24px; }
.filters { display:flex; gap:10px; align-items:center; padding:2px 0 12px; position:sticky; top:0; background:var(--bg); z-index:3; flex-wrap:wrap; }
.chips { display:flex; gap:6px; overflow-x:auto; scrollbar-width:none; }
.chip { height:40px; padding:0 14px 0 11px; border-radius:20px; background:var(--fill); font-size:14px; font-weight:500; display:flex;
  align-items:center; gap:6px; white-space:nowrap; flex:none; } .chip .i { width:18px; height:18px; }
.chip[aria-pressed=true] { background:var(--ink); color:var(--bg); }
.sel { height:40px; border:0; border-radius:20px; background-color:var(--fill); padding:0 34px 0 14px; font-size:14px; font-weight:500;
  -webkit-appearance:none; appearance:none; text-overflow:ellipsis; background-repeat:no-repeat; background-position:right 12px center;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='none' stroke='%23888' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M2 4l4 4 4-4'/%3E%3C/svg%3E"); }
.pday { width:150px; } .pcam { width:190px; }
.sel option { color:#000; background:#fff; }
.hour { content-visibility:auto; }
.gh { padding:16px 0 8px; display:flex; gap:8px; align-items:baseline; font-size:16px; font-weight:700; }
.gh span { font-size:13px; color:var(--dim); font-weight:400; }
.evs { display:grid; grid-template-columns:repeat(auto-fill, minmax(210px, 1fr)); gap:12px; }

/* one camera */
.cam { display:grid; grid-template-columns:minmax(0,1fr) 304px; gap:16px; height:100%; padding:0 16px 12px; }
.lft { display:flex; flex-direction:column; gap:10px; align-items:center; min-height:0; overflow:auto; scrollbar-width:none; }
.stage { position:relative; aspect-ratio:16/9; width:min(100%, (100dvh - 330px) * 16 / 9); min-width:min(100%, 420px); border-radius:18px;
  overflow:hidden; background:#000; color:#fff; flex:none; }
.stage:fullscreen { width:100%; border-radius:0; }
.stage video, .hold > * { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; }
/* some sub streams are squeezed (704x576): the main stream's shape */
.stage .preview, .hold canvas { object-fit:fill; }
.stage:fullscreen .preview, .stage:fullscreen .hold canvas { inset:0; margin:auto; width:min(100%, 100vh * 16 / 9); height:auto; aspect-ratio:16/9; }
.hold:empty { display:none; }
.stt { position:absolute; left:12px; top:12px; }
.pill { height:32px; border-radius:16px; padding:0 13px 0 11px; display:flex; align-items:center; gap:7px; font-size:14px; font-weight:600; background:#000a; }
.pill i { width:9px; height:9px; border-radius:50%; background:#ff453a; } .pill .i { width:18px; height:18px; }
.golive { position:absolute; right:12px; top:8px; height:44px; border-radius:22px; background:#fff; color:#000; padding:0 16px;
  font-weight:600; font-size:14px; box-shadow:0 2px 12px #0006; }
.msg { position:absolute; inset:0; display:grid; place-items:center; font-size:14px; pointer-events:none; }
.msg span { max-width:440px; padding:8px 14px; margin:0 16px; text-align:center; background:#000a; border-radius:12px; } .msg span:empty { display:none; }
.load { position:absolute; inset:0; display:grid; place-items:center; pointer-events:none; }
.load::after { content:""; width:34px; height:34px; border-radius:50%; border:3px solid #fff5; border-top-color:#fff; animation:sp .8s linear infinite; }
@keyframes sp { to { transform:rotate(1turn); } }
.ctl { position:absolute; left:12px; right:12px; bottom:12px; height:56px; border-radius:28px; background:#1c1c1ecc;
  -webkit-backdrop-filter:blur(20px) saturate(1.6); backdrop-filter:blur(20px) saturate(1.6); box-shadow:inset 0 0 0 .5px #fff3;
  display:grid; grid-template-columns:1fr auto 1fr; align-items:center; padding:0 6px; }
.ctl > div { display:flex; align-items:center; } .ctl > div:last-child { justify-content:flex-end; }
@container app (max-width: 1000px) {
  .ctl { grid-template-columns:1fr auto 1fr; grid-template-areas:". trn ." "spd spd right"; height:auto; padding:4px 6px; row-gap:4px; }
  .ctl > :first-child { grid-area:spd; } .ctl > :nth-child(2) { grid-area:trn; justify-self:center; }
  .ctl > :last-child { grid-area:right; justify-self:end; }
}
.play .i { width:28px; height:28px; fill:currentColor; stroke:none; }
.txt { font-size:15px; font-weight:600; width:52px; }
.spd { display:flex; align-items:center; gap:2px; padding:2px; border-radius:18px; background:#ffffff1f; }
.ctl > .spd { justify-self:start; width:max-content; }
.spdb { height:32px; min-width:32px; padding:0 7px; border-radius:16px; font-size:13px; font-weight:600; color:var(--ink); }
.ctl .spdb { color:#fff; }
.ctl .spdb[aria-pressed=true] { background:#fff; color:#000; box-shadow:0 1px 4px #0006; }
.ctl2 .spd { background:var(--fill); }
.ctl2 .spdb[aria-pressed=true] { background:var(--fill2); color:var(--ink); box-shadow:0 1px 4px #0003; }
.ctl2 { display:none; }
.tl { width:100%; background:var(--card); border-radius:18px; padding:6px 12px 8px; flex:none; user-select:none; -webkit-user-select:none; }
.tlh { display:grid; grid-template-columns:1fr auto 1fr; align-items:center; height:46px; }
.tlh > div { display:flex; align-items:center; } .zm { justify-content:flex-end; gap:2px; }
.dsel { border:0; background:none; font-weight:600; font-size:14px; height:44px; text-align:center; text-align-last:center; -webkit-appearance:none; appearance:none; width:104px; cursor:pointer; }
.dsel option { color:#000; background:#fff; }
.clock { font-size:20px; font-weight:600; letter-spacing:-.2px; }
.tw { position:relative; }
.trk { position:relative; height:52px; border-radius:10px; background:var(--fill); overflow:hidden; touch-action:none; cursor:pointer; }
.trk .rg { position:absolute; top:21px; height:10px; background:var(--rec); min-width:1px; }
.trk .e { position:absolute; border-radius:3px; min-width:3px; top:17px; height:18px; background:var(--motion); }
.trk .e.vehicle { top:12px; height:28px; background:var(--vehicle); } .trk .e.covered { background:var(--bad); }
.trk .e.person, .trk .e.face { top:7px; height:38px; background:var(--person); }
.ph { position:absolute; top:0; bottom:0; width:3px; margin-left:-1.5px; border-radius:2px; background:var(--ink); box-shadow:0 0 0 2px var(--card); pointer-events:none; }
.ph.now { background:var(--red); }
.tip { position:absolute; bottom:calc(100% + 6px); transform:translateX(-50%); width:150px; border-radius:10px; overflow:hidden; background:#000;
  color:#fff; font-size:12px; font-weight:600; text-align:center; pointer-events:none; z-index:5; box-shadow:0 6px 24px #0007; }
.tip.bare { width:64px; } .tip.bare .pic { display:none; } .tip span { display:block; padding:4px; }
.tk { position:relative; height:18px; font-size:12px; color:var(--dim); } .tk span { position:absolute; top:3px; transform:translateX(-50%); }
.trim { position:absolute; top:0; height:44px; border:4px solid var(--trim); border-left-width:14px; border-right-width:14px; border-radius:9px;
  margin:0 -14px; box-sizing:content-box; cursor:default; }
.trim b { position:absolute; top:0; bottom:0; width:30px; cursor:ew-resize; touch-action:none; }
.trim b::after { content:""; position:absolute; top:13px; bottom:13px; width:3px; border-radius:2px; background:#5c4a00; }
.trim .a { left:-22px; } .trim .a::after { left:14px; } .trim .b { right:-22px; } .trim .b::after { right:14px; }
.film { display:flex; gap:8px; overflow-x:auto; width:100%; flex:none; scrollbar-width:none; padding:3px; }
.film button { position:relative; width:112px; aspect-ratio:16/9; border-radius:10px; overflow:hidden; flex:none; color:#fff; background:#2a2a2d; }
.film span { position:absolute; left:0; right:0; bottom:0; padding:12px 7px 4px; font-size:12px; font-weight:600; text-align:left;
  background:linear-gradient(#0000,#000c); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.film button[aria-current=true] { box-shadow:0 0 0 3px var(--blue); }
aside { display:flex; flex-direction:column; min-height:0; background:var(--card); border-radius:18px; overflow:hidden; }
aside header { padding:12px 12px 8px; display:flex; flex-direction:column; gap:10px; }
aside h2 { font-size:17px; font-weight:700; display:flex; justify-content:space-between; align-items:baseline; }
aside h2 small { font-weight:400; font-size:13px; color:var(--dim); }
aside .seg { overflow-x:auto; scrollbar-width:none; } aside .seg button { flex:1 0 auto; padding:0 6px; font-size:13px; }
.list { overflow:auto; scrollbar-gutter:stable; padding:0 8px 12px; flex:1; }
.row { display:grid; grid-template-columns:96px 1fr 44px; gap:8px; white-space:nowrap; align-items:center; border-radius:12px; padding:6px; position:relative;
  content-visibility:auto; contain-intrinsic-size:auto 66px; }
.row + .row { margin-top:4px; } .row.on { background:var(--sel); }
.pick { position:absolute; inset:0; border-radius:12px; } .row .pic { border-radius:8px; } .row b { font-weight:600; font-size:15px; display:block; }
.row .ib { position:relative; color:var(--blue); } .row small { font-size:13px; color:var(--dim); }
.busy { pointer-events:none; animation:pulse 1s infinite alternate; } @keyframes pulse { to { opacity:.35; } }
.toast { position:absolute; left:50%; bottom:28px; transform:translateX(-50%); padding:12px 18px; border-radius:22px; font-weight:600; font-size:14px;
  z-index:30; display:flex; gap:10px; align-items:center; max-width:calc(100% - 32px); width:max-content; }
.toast .i { color:var(--good); } .toast.err .i { color:var(--bad); }
@media (hover:hover) {
  .ib:hover:not(:disabled) { background:var(--fill); } .ctl .ib:hover:not(:disabled) { background:#fff2; }
  .tabs button:hover:not([aria-current]), .row:hover:not(.on) { background:var(--fill); }
}

@container app (max-width: ${NARROW - 1}px) {
  .top { grid-template-columns:1fr auto; padding:0 8px 0 16px; height:68px; } .top .ttl { display:block; } .top .tabs { display:none; }
  .top h1 { font-size:28px; line-height:34px; } .top .st { height:18px; } .top.sub { padding-left:4px; } .top.sub h1 { font-size:18px; } .top.sub .st { display:none; }
  .bot { display:flex; position:absolute; left:50%; transform:translateX(-50%); bottom:max(14px, env(safe-area-inset-bottom)); z-index:20; border-radius:32px; padding:4px; }
  .bot button { width:88px; height:54px; border-radius:28px; display:grid; justify-items:center; align-content:center; gap:2px; font-size:12px; font-weight:600; }
  .bot .i { width:24px; height:24px; }
  main { padding-bottom:calc(78px + max(14px, env(safe-area-inset-bottom))); scrollbar-width:none; } .toast { bottom:92px; }
  .live { height:auto; padding:0 12px; gap:16px; } .wrap { display:block; place-items:normal; }
  .grid { gap:6px; grid-template-columns:1fr 1fr !important; } .grid.c1 { grid-template-columns:1fr !important; }
  .grid.fit .tile:first-child:nth-last-child(odd) { grid-column:1/-1; }
  .nm { font-size:14px; padding:20px 10px 7px; } .grid:not(.c1) .tile:not(:first-child) .mo { font-size:0; padding:3px; gap:0; }
  .grid:not(.c1) .tile .why span { display:none; } .strip { margin:0 -12px; padding:2px 12px; }
  .page { padding:0 12px; } .filters { gap:8px; } .filters .chips { order:3; width:calc(100% + 24px); margin:0 -12px; padding:0 12px; }
  .filters .sel { flex:1; } .evs { grid-template-columns:1fr 1fr; gap:8px; }
  .cam { display:block; padding:0; height:auto; } .lft { display:contents; }
  .stage { width:100%; min-width:0; border-radius:0; position:sticky; top:0; z-index:4; } .ctl { display:none; }
  .ctl2 { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:4px; padding:4px 8px; } .ctl2 .ib { width:40px; }
  .ctl2 .spd { order:3; flex:1 1 100%; justify-content:center; }
  .ctl2 .play { background:var(--fill); width:52px; height:52px; border-radius:26px; }
  .tl { margin:0 12px; width:auto; padding:0 10px 8px; } .tlh { grid-template-columns:auto 1fr auto; } .tlh .ib { width:36px; }
  .clock { justify-content:center; font-size:17px; } .tl.cut .days { display:none; } .tl.cut .tlh { grid-template-columns:1fr auto; } .tl.cut .clock { justify-content:flex-start; }
  .trk { cursor:grab; } .film { padding:12px; } .film button { width:104px; }
  aside { margin:0 12px; overflow:visible; } .list { overflow:visible; }
}
@media (prefers-reduced-motion:reduce) { * { animation-duration:.01ms !important; transition:none !important; } }
@media (prefers-reduced-transparency:reduce) { .glass { background:var(--card); -webkit-backdrop-filter:none; backdrop-filter:none; } .ctl { background:#1c1c1e; -webkit-backdrop-filter:none; backdrop-filter:none; } }
@media (prefers-contrast:more) { :host { --dim:var(--ink) !important; --line:var(--ink) !important; } }
`;

const ICONS = {
  live: '<rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 10.5l6-3v9l-6-3"/>',
  events: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
  back: '<path d="M15 4l-8 8 8 8"/>',
  next: '<path d="M9 4l8 8-8 8"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  one: '<rect x="3.5" y="4" width="17" height="7" rx="1.5"/><rect x="3.5" y="13" width="17" height="7" rx="1.5"/>',
  two: '<rect x="3.5" y="5" width="7.5" height="14" rx="1.5"/><rect x="13" y="5" width="7.5" height="14" rx="1.5"/>',
  play: '<path d="M7 4.5v15a1 1 0 001.5.8l12-7.5a1 1 0 000-1.6l-12-7.5A1 1 0 007 4.5z"/>',
  pause: '<rect x="6" y="4" width="4.5" height="16" rx="1.3"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.3"/>',
  b10: '<path d="M4 12a8 8 0 108-8H8M11 1L8 4l3 3"/><text x="12" y="15.5" font-size="8" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none">10</text>',
  f10: '<path d="M20 12a8 8 0 11-8-8h4M13 1l3 3-3 3"/><text x="12" y="15.5" font-size="8" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none">10</text>',
  pe: '<path d="M18 5l-9 7 9 7zM6 5v14"/>',
  ne: '<path d="M6 5l9 7-9 7zM18 5v14"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>',
  clip: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.7 8.4L20 17M8.7 15.6L20 7"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  save: '<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>',
  person: '<circle cx="12" cy="7" r="3.5"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>',
  vehicle: '<path d="M3 16v-4l2.5-1L8 7h8l2.5 4 2.5 1v4z"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>',
  motion: '<path d="M3 9c3-3 5 3 9 0s6 3 9 0M3 15c3-3 5 3 9 0s6 3 9 0"/>',
  all: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  zin: '<path d="M12 5v14M5 12h14"/>',
  zout: '<path d="M5 12h14"/>',
  disk: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 14h18M17 16.5h.01"/>',
  net: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 5.2a3.2 3.2 0 010 5.6M18 14c2 .8 3 2.6 3 5"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  ok: '<path d="M4 12.5l5 5L20 6.5"/>',
  face: '<path d="M4 9V6a2 2 0 012-2h3M15 4h3a2 2 0 012 2v3M20 15v3a2 2 0 01-2 2h-3M9 20H6a2 2 0 01-2-2v-3M9 9.5v1M15 9.5v1M9 14.5c1.8 1.6 4.2 1.6 6 0"/>',
  covered: '<path d="M3 3l18 18M10 6h3.5a2 2 0 012 2v2.5l6-3v9l-3-1.5M15.5 16a2 2 0 01-2 2h-9a2 2 0 01-2-2V8a2 2 0 012-2"/>',
  warn: '<path d="M12 4L2.5 20h19zM12 10v4.5M12 17.2h.01"/>',
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

/** Text for innerHTML: names and errors come from the NVR, which others can write to. */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pad = (n) => String(n).padStart(2, "0");
const secOfDay = (s) => {
  const [h, m, x] = s.slice(11, 19).split(":").map(Number);
  return h * 3600 + m * 60 + x;
};
const toStamp = (date, sec) => {
  sec = Math.max(0, Math.min(DAY - 1, Math.floor(sec)));
  return `${date} ${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
};
const addSeconds = (stamp, s) => {
  const d = new Date(stamp.replace(" ", "T"));
  d.setSeconds(d.getSeconds() + s);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dayLabel = (iso) => {
  if (iso === today()) return "Today";
  const d = new Date(iso + "T12:00:00");
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};
const secondsBetween = (a, b) => Math.max(0, (new Date(b.replace(" ", "T")) - new Date(a.replace(" ", "T"))) / 1000);
/** 75 -> "1:15", 4000 -> "1:06:40" */
const length = (s) => {
  s = Math.round(s);
  const h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
};
const hms = (sec) => toStamp("", sec).trim();
const hm = (sec) => hms(sec).slice(0, 5);

// ICE servers are the same for all cameras; TURN logins can expire.
const CLIENT_CONFIG_TTL = 300000;
let clientConfig = null;
function rtcConfig(hass, entityId) {
  if (!clientConfig || Date.now() - clientConfig.time > CLIENT_CONFIG_TTL) {
    const promise = hass.connection.sendMessagePromise({
      type: "camera/webrtc/get_client_config",
      entity_id: entityId,
    });
    clientConfig = { time: Date.now(), promise };
    promise.catch(() => (clientConfig = null));
  }
  return clientConfig.promise;
}

/** At home the streams of cameras that are not on screen may stay connected. */
const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[f[cd]|.*\.(local|lan|home|internal)$|[^.]+$)/i.test(location.hostname);

const WEBRTC_TIMEOUT = 8000;
const POSTER_DELAY = 1500;
// ms without a picture: ask whether the NVR's RTSP server answers; then say so in any case
const NO_PICTURE_CHECK = 8000;
const NO_PICTURE = 20000;
// ms after connecting (and between) to ask for a key frame when there is no picture
const KEYFRAME_WAITS = [40, 1000, 2000];
const WARM_DELAY = 500;

/** Live view of a camera: HA's camera WebRTC, else HLS. Shown in one <video> at a time. */
class LiveStream {
  constructor(hass, cam, sub) {
    this.hass = hass;
    this.cam = cam;
    this.sub = sub;
    this.entityId = sub ? cam.sub_entity_id : cam.entity_id;
    this.video = null;
    this.closed = false;
    this.media = new MediaStream();
    this.connect();
  }

  /** Show it in this <video> (null: nowhere, but stay connected). */
  attach(video) {
    if (this.video === video) return;
    if (this.video?.srcObject === this.media) this.video.srcObject = null;
    this.hls?.destroy();
    this.hls = null;
    this.video = video;
    if (!video) return;
    if (this.hlsUrl) this.playHls();
    else if (this.media.getTracks().length) this.show();
    if (this.connected) this.wantPicture(this.pc);
  }

  show() {
    if (!this.video) return;
    if (this.video.srcObject !== this.media) this.video.srcObject = this.media;
    this.video.play().catch(() => {});
  }

  async connect() {
    try {
      await this.start();
    } catch (err) {
      this.failed();
    }
  }

  async start() {
    const conn = this.hass.connection;
    const cfg = await rtcConfig(this.hass, this.entityId);
    if (this.closed) return;
    const pc = (this.pc = new RTCPeerConnection(cfg.configuration));
    pc.addTransceiver("video", { direction: "recvonly" });
    if (!this.sub) pc.addTransceiver("audio", { direction: "recvonly" });
    this.media.getTracks().forEach((t) => this.media.removeTrack(t));
    pc.ontrack = (ev) => {
      this.media.addTrack(ev.track);
      this.show();
    };
    let sessionId = null;
    const pending = [];
    const sendCandidate = (c) =>
      conn.sendMessagePromise({
        type: "camera/webrtc/candidate",
        entity_id: this.entityId,
        session_id: sessionId,
        candidate: c,
      }).catch(() => {});
    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      const c = ev.candidate.toJSON();
      sessionId ? sendCandidate(c) : pending.push(c);
    };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === "connected") {
        this.connected = true;
        clearTimeout(this.timer);
        this.wantPicture(pc);
      } else if (pc.connectionState === "failed") {
        this.connected ? this.restart() : this.failed();
      }
    };
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.pc === pc && this.failed(), WEBRTC_TIMEOUT);
    // candidates from go2rtc must not overtake its answer
    let answered;
    const answer = new Promise((resolve) => (answered = resolve));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const unsub = await conn.subscribeMessage(
      async (msg) => {
        if (this.pc !== pc) return;
        if (msg.type === "session") {
          sessionId = msg.session_id;
          pending.splice(0).forEach(sendCandidate);
        } else if (msg.type === "answer") {
          try {
            await pc.setRemoteDescription({ type: "answer", sdp: msg.answer });
          } catch (err) {
            this.failed();
            return;
          }
          answered();
          // the browser cannot decode the camera's video
          const direction = pc.getTransceivers()[0]?.currentDirection;
          if (this.pc === pc && (direction === "inactive" || direction === "stopped")) this.failed();
        } else if (msg.type === "candidate") {
          await answer;
          await pc.addIceCandidate(msg.candidate).catch(() => {});
        } else if (msg.type === "error") {
          this.failed();
        }
      },
      { type: "camera/webrtc/offer", entity_id: this.entityId, offer: offer.sdp },
      { resubscribe: false }
    );
    if (this.pc === pc) this.unsub = unsub;
    else Promise.resolve(unsub()).catch(() => {});
  }

  /** Connected without a picture: ask for a key frame instead of waiting for the next one. */
  async wantPicture(pc) {
    for (const wait of KEYFRAME_WAITS) {
      await new Promise((resolve) => setTimeout(resolve, wait));
      if (this.pc !== pc || !this.video) return;
      const stats = await pc.getStats();
      if ([...stats.values()].some((s) => s.type === "inbound-rtp" && s.kind === "video" && s.framesDecoded)) return;
      if (this.pc !== pc) return;
      this.hass.connection
        .sendMessagePromise({ type: "xmeye_full_nvr/keyframe", entry_id: this.cam.entry_id, channel: this.cam.channel, sub: this.sub })
        .catch(() => {});
    }
  }

  /** No WebRTC (network, codec): HLS. */
  failed() {
    if (this.closed || this.hlsUrl || this.startingHls) return;
    this.stop();
    this.startingHls = true;
    this.startHls()
      .catch((err) => this.onError?.(err))
      .finally(() => (this.startingHls = false));
  }

  /** HA's own HLS stream, for cameras without WebRTC. */
  async startHls() {
    const res = await this.hass.connection.sendMessagePromise({
      type: "camera/stream",
      entity_id: this.entityId,
    });
    if (this.closed) return;
    this.hlsUrl = res.url;
    if (this.video) await this.playHls();
  }

  async playHls() {
    const video = this.video;
    video.srcObject = null;
    const hls = await attachHls(video, this.hlsUrl, { liveSyncDurationCount: 2 });
    if (this.closed || this.video !== video) hls?.destroy();
    else this.hls = hls;
  }

  /** The connection was lost. */
  restart() {
    this.stop();
    clearTimeout(this.retry);
    this.retry = setTimeout(() => !this.closed && this.connect(), 1000);
  }

  stop() {
    clearTimeout(this.timer);
    const unsub = this.unsub;
    this.unsub = null;
    Promise.resolve()
      .then(() => unsub?.())
      .catch(() => {});
    this.pc?.close();
    this.pc = null;
    this.connected = false;
    this.hls?.destroy();
    this.hls = null;
  }

  close() {
    this.closed = true;
    clearTimeout(this.retry);
    this.stop();
    if (this.video) this.video.srcObject = null;
    this.video = null;
  }
}

let hlsLoader = null;
function loadHls(url) {
  if (window.Hls) return Promise.resolve(window.Hls);
  hlsLoader ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = url;
    s.onload = () => resolve(window.Hls);
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return hlsLoader;
}

let hlsUrl = "/xmeye_full_nvr_static/hls.light.min.js";

/** H.265 in fMP4 (MSE) or native HLS: then recordings are not transcoded. */
function canPlayHevc() {
  const type = 'video/mp4; codecs="hvc1.1.6.L153.B0"';
  try {
    if (window.MediaSource?.isTypeSupported(type)) return true;
  } catch (err) { /* old browser */ }
  return document.createElement("video").canPlayType(type) === "probably";
}
// standalone app: link to its own settings page, and its text for an empty grid
let appSettingsUrl = null;
let emptyText = "No cameras. Add the XMeye Full NVR integration first.";

/** Play an HLS URL in a <video>; returns the hls.js instance (or null). */
async function attachHls(video, url, options = {}) {
  if (video.canPlayType("application/vnd.apple.mpegurl") && !window.MediaSource) {
    video.src = url;
    video.play().catch(() => {});
    return null;
  }
  const Hls = await loadHls(hlsUrl);
  if (!Hls.isSupported()) {
    video.src = url;
    video.play().catch(() => {});
    return null;
  }
  const hls = new Hls(options);
  hls.loadSource(url);
  hls.attachMedia(video);
  video.play().catch(() => {});
  return hls;
}

/** "GARAGE - TAPO C320WS" -> "Garage", unless two cameras would then share a name. */
function shortNames(cameras) {
  const short = cameras.map(({ name }) => {
    const s = String(name).split(/\s+[-–|]\s+/)[0].trim() || String(name);
    return s.length > 3 && s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s;
  });
  return cameras.map((c, i) => (short.filter((s) => s.toLowerCase() === short[i].toLowerCase()).length > 1 ? c.name : short[i]));
}

/** What to call an event: the most telling thing the NVR detected in it. */
const kindOf = (ev) => Object.keys(KINDS).find((k) => ev.kinds?.includes(k)) ?? "motion";
const kindTag = (kind) => `<span class="kd ${kind}">${icon(kind)}${KINDS[kind][0]}</span>`;
const keyOf = (cam) => `${cam.entry_id}-${cam.channel}`;
const nowSec = () => {
  const d = new Date();
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
};
/** Placeholders for `n` event cards, as large as the real ones. */
const cardShapes = (n) => `<div class="ev"><div class="pic"></div><div class="cap"><b><span class="sk">Camera name</span></b><span class="sk">00:00 · 0:00</span></div></div>`.repeat(n);
const store = (key, value) => {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (err) { /* private mode */ }
  return null;
};

class XMeyePanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.cameras = [];
    this.view = null; // live, events, cam, settings
    this.current = 0; // index into cameras
    this.layout = store("xmeye.gridLayout") || "fit";
    if (!LAYOUTS.some(([k]) => k === this.layout)) this.layout = "fit";
    this.recent = null; // events of the last 24 hours, all cameras; null: not known yet
    this.found = new Set(); // kinds of events seen so far
    this.active = new Map(); // camera key -> what the NVR detects there now
    this.page = { date: today(), kind: "all", cam: -1, events: null, days: [] }; // the Events view
    this.day = null; // the camera's {date, days, recordings, events}
    this.date = today();
    this.kind = "all"; // event filter next to the player
    this.win = [0, DAY]; // what the timeline shows: start, span
    this.target = null; // stamp being loaded
    this.playing = null; // {begin, end, url, speed}
    this.paused = false;
    this.muted = true;
    this.speed = 1;
    this.scrub = null; // second of the day under the finger
    this.clip = null; // [begin, end] seconds of the day
    this.main = null; // the single camera's LiveStream
    this.subs = new Map(); // sub stream entity -> LiveStream (tiles, film, preview)
    this.stills = new Map(); // camera key -> canvas with its last picture
    this.liveChecks = new Map(); // NVR -> {time, promise}
    this.thumbs = new Map(); // url -> objectURL
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this.applyTheme();
    if (first && this.isConnected) this.init();
  }
  get hass() { return this._hass; }
  set narrow(v) { this._narrow = v; this.shadowRoot.querySelectorAll(".menu").forEach((b) => (b.hidden = !v)); }
  set panel(p) {
    this._panel = p;
    if (p?.config?.hls) hlsUrl = p.config.hls;
    if (p?.config?.app_settings) appSettingsUrl = p.config.app_settings;
    if (p?.config?.empty) emptyText = p.config.empty;
  }

  $(s) { return this.shadowRoot.querySelector(s); }
  $$(s) { return [...this.shadowRoot.querySelectorAll(s)]; }
  call(type, extra = {}) { return this.hass.connection.sendMessagePromise({ type: `xmeye_full_nvr/${type}`, ...extra }); }
  get isNarrow() { return this.clientWidth < NARROW; }

  /** Home Assistant's theme, else (standalone app) the system's. */
  applyTheme() {
    const dark = this._hass?.themes?.darkMode ?? matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = dark ? "dark" : "light";
    if (this.dataset.theme !== theme) this.dataset.theme = theme;
  }

  async init() {
    if (this.started) return;
    this.started = true;
    this.shadowRoot.innerHTML = `<style>${css}</style><div class="app"><div class="view"></div><nav class="bot glass" aria-label="Sections"></nav></div>`;
    const app = this.$(".app");
    app.addEventListener("click", (e) => this.onClick(e));
    app.addEventListener("change", (e) => this.onChange(e));
    this.bindTrack(app);
    const params = new URLSearchParams(location.search);
    const view = params.get("view") === "settings" && !this.hass.user?.is_admin ? "live" : params.get("view");
    this.$(".view").innerHTML = this.head({ title: params.get("camera") ? "" : { events: "Events", settings: "Settings" }[view] ?? "Live" });
    this.drawTabs(["events", "settings"].includes(view) ? view : "live");
    try {
      this.cameras = (await this.call("cameras")).cameras;
    } catch (err) {
      this.cameras = [];
    }
    if (!this.started) return; // left meanwhile
    this.names = shortNames(this.cameras);
    const cam = this.cameras.findIndex((c) => keyOf(c) === params.get("camera"));
    if (cam >= 0) this.openCamera(cam);
    else if (view === "settings") this.openSettings(params.get("tab"));
    else this.go(view === "events" ? "events" : "live");
    this.refreshRecent();
    this.eventsTimer = setInterval(() => !document.hidden && this.refreshEvents(), EVENTS_EVERY);
    this.activeTimer = setInterval(() => this.refreshActive(), ACTIVE_EVERY);
  }

  connectedCallback() {
    this.tick = setInterval(() => this.onTick(), 250);
    this.onVisibility = () => this.updateLiveForVisibility();
    this.onKeyDown = (e) => this.onKey(e);
    this.onResize = new ResizeObserver(() => this.resized());
    this.scheme = matchMedia("(prefers-color-scheme: dark)");
    this.onScheme = () => this.applyTheme();
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("keydown", this.onKeyDown, true);
    this.scheme.addEventListener("change", this.onScheme);
    this.onResize.observe(this);
    if (this._hass) this.init();
  }

  disconnectedCallback() {
    for (const t of [this.tick, this.eventsTimer, this.activeTimer]) clearInterval(t);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("keydown", this.onKeyDown, true);
    this.scheme.removeEventListener("change", this.onScheme);
    this.onResize.disconnect();
    this.observer?.disconnect();
    this.settings?.close();
    this.closeLive();
    this.stopPlayback();
    this.view = null;
    this.started = false;
    this.shadowRoot.innerHTML = "";
  }

  updateLiveForVisibility() {
    if (document.hidden) {
      this.keepStills();
      this.closeLive();
    } else if (this.view === "live") this.go("live");
    else if (this.view === "cam" && !this.playing && !this.target) this.startMainLive();
  }

  resized() {
    const narrow = this.isNarrow;
    if (this.wasNarrow !== undefined && this.wasNarrow !== narrow) {
      if (this.view === "cam") {
        this.fitWindow(true);
        this.paint();
      } else if (this.view === "settings") this.settings?.open(this.settings.key);
    }
    this.wasNarrow = narrow;
    this.fitGrid();
  }

  // -------------------------------------------------------------- frame

  drawTabs(view) {
    const current = view === "cam" ? "live" : view;
    const html = [["live", "Live"], ["events", "Events"], ...(this.hass.user?.is_admin ? [["settings", "Settings"]] : [])]
      .map(([k, label]) => `<button data-go="${k}" ${current === k ? 'aria-current="page"' : ""}>${icon(k)}<span>${label}</span></button>`)
      .join("");
    this.$$(".tabs, .bot").forEach((nav) => (nav.innerHTML = html));
  }

  head({ title, sub = "", right = "", back = "" }) {
    return `<header class="top ${back ? "sub" : ""}"><div class="l">
      ${back ? `<button class="ib" data-go="${back}" aria-label="Back">${icon("back")}</button>` : `<button class="ib menu" data-act="menu" aria-label="Menu" ${this._narrow ? "" : "hidden"}>${icon("menu")}</button>`}
      <div class="ttl"><h1>${esc(title)}</h1><div class="st num">${esc(sub)}</div></div></div>
      <nav class="tabs glass" aria-label="Sections"></nav><div class="r">${right}</div></header>`;
  }

  button(act, label, name = act, cls = "ib") {
    return `<button class="${cls}" data-act="${act}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
  }

  setView(view, html, query = "") {
    this.view = view;
    this.$(".view").innerHTML = html;
    this.drawTabs(view);
    history.replaceState(history.state, "", location.pathname + query);
  }

  /** Leave what is on screen: streams stay connected, their last pictures stay too. */
  leave() {
    this.keepStills();
    this.stopPlayback();
    this.closeMain();
    this.clip = this.scrub = null;
    for (const s of this.subs.values()) s.attach(null);
    if (this.view === "settings") this.settings?.close();
  }

  go(view) {
    if (view === "settings") return this.openSettings();
    this.leave();
    if (view === "events") this.showEvents();
    else this.showLive();
  }

  toast(text, error = false) {
    this.$(".toast")?.remove();
    const el = document.createElement("div");
    el.className = `toast glass ${error ? "err" : ""}`;
    el.setAttribute("role", "status");
    el.innerHTML = `${icon(error ? "warn" : "ok")}<span>${esc(text)}</span>`;
    this.$(".app")?.append(el);
    setTimeout(() => el.remove(), error ? 8000 : 4000);
  }

  onClick(e) {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.go) this.go(d.go);
    else if (d.cam) this.openCamera(Number(d.cam));
    else if (d.ev) this.openEvent(b);
    else if (d.save) this.saveEvent(b);
    else if (d.layout) {
      this.layout = d.layout;
      store("xmeye.gridLayout", this.layout);
      this.go("live");
    } else if (d.kind) this.setKind(d.kind);
    else if (d.act) this.act(d.act, b);
  }

  onChange(e) {
    const el = e.target;
    if (el.matches(".pday")) {
      this.page.date = el.value;
      this.page.events = null;
      this.$("main").scrollTop = 0;
      this.renderEvents();
      this.loadEvents();
    } else if (el.matches(".pcam")) {
      this.page.cam = Number(el.value);
      this.$("main").scrollTop = 0;
      this.renderEvents();
    } else if (el.matches(".dsel")) this.openDay(el.value);
  }

  setKind(kind) {
    if (this.view === "events") {
      this.page.kind = kind;
      this.$("main").scrollTop = 0;
      this.renderEvents();
    } else {
      this.kind = kind;
      this.renderList();
      this.renderTrack();
    }
  }

  // ------------------------------------------------------------ streams

  closeMain() {
    clearTimeout(this.warmTimer);
    this.main?.close();
    this.main = null;
  }

  closeSubs(except) {
    for (const [entity, s] of this.subs) {
      if (entity === except) continue;
      s.close();
      this.subs.delete(entity);
    }
  }

  closeLive() {
    this.closeMain();
    this.closeSubs();
  }

  /** A camera's sub stream, connected once and moved between tile, film and player. */
  subStream(cam) {
    const entity = cam.sub_entity_id || cam.entity_id;
    if (!entity) return null;
    if (!this.subs.has(entity)) this.subs.set(entity, new LiveStream(this.hass, cam, !!cam.sub_entity_id));
    return this.subs.get(entity);
  }

  /** The last picture of every camera on screen, shown until it is live again. */
  keepStills() {
    const main = this.main && this.$(".stage .main");
    for (const video of this.$$("video[data-pic]")) this.keepStill(Number(video.dataset.pic), video);
    if (main) this.keepStill(this.current, main);
  }

  keepStill(i, video) {
    const cam = this.cameras[i];
    if (!cam || video.readyState < 2 || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    try {
      canvas.getContext("2d").drawImage(video, 0, 0, 640, 360);
      this.stills.set(keyOf(cam), canvas);
    } catch (err) { /* not drawable */ }
  }

  /** Puts a copy of the camera's last picture before `el`. */
  putStill(i, el) {
    const from = this.stills.get(keyOf(this.cameras[i]));
    if (!from || !el) return false;
    const canvas = document.createElement("canvas");
    canvas.width = from.width;
    canvas.height = from.height;
    canvas.getContext("2d").drawImage(from, 0, 0);
    el.before(canvas);
    return true;
  }

  /** The film shows the last pictures until its streams run (again). */
  filmStills() {
    this.$$(".film button").forEach((b, i) => {
      if (!b.querySelector("canvas")) this.putStill(i, b.querySelector("video"));
    });
  }

  // --------------------------------------------------------- all cameras

  showLive() {
    const fit = this.layout === "fit";
    this.setView("live", `${this.head({
      title: "Live",
      right: `<div class="seg" role="group" aria-label="Layout">${LAYOUTS.map(([k, i, l]) => `<button data-layout="${k}" aria-pressed="${this.layout === k}" aria-label="${l}" title="${l}">${icon(i)}</button>`).join("")}</div>`,
    })}<main><div class="live ${fit ? "" : "flow"}">
      ${this.cameras.length ? "" : `<div class="none"><b>No cameras</b>${emptyText}</div>`}
      <div class="wrap"><div class="grid ${fit ? "fit" : `c${this.layout}`}">${this.names
        .map((name, i) => `<button class="tile" data-cam="${i}" aria-label="${esc(name)}"><video data-pic="${i}" muted autoplay playsinline></video>
          <div class="why"></div><div class="nm"><span>${esc(name)}</span></div></button>`)
        .join("")}</div></div>
      <section class="rec" ${this.cameras.length ? "" : "hidden"}><header><h2></h2><button class="link" data-go="events">All events</button></header><div class="strip"></div></section>
    </div></main>`);
    this.tiles = this.$$(".tile").map((el, i) => ({ el, i, frames: 0, seen: 0, tried: Date.now() }));
    for (const t of this.tiles) this.startTile(t);
    this.fitGrid();
    this.renderRecent();
    this.renderActive();
    this.refreshActive();
    this.countLive();
  }

  startTile(t) {
    const cam = this.cameras[t.i];
    const video = t.el.querySelector("video");
    if (!this.putStill(t.i, video)) {
      // a snapshot costs the server more than the live picture: only when that is late
      const pic = this.hass.states[cam.sub_entity_id || cam.entity_id]?.attributes.entity_picture;
      if (pic) {
        setTimeout(() => {
          if (!video.isConnected || video.readyState >= 2) return;
          const img = new Image();
          img.alt = "";
          img.onload = () => video.isConnected && video.readyState < 2 && video.before(img);
          img.src = pic;
        }, POSTER_DELAY);
      }
    }
    if (document.hidden) return;
    this.subStream(cam)?.attach(video);
    this.explainNoPicture(cam, [video], (text) => !t.seen && this.tileMessage(t, "No picture", text));
  }

  tileMessage(t, title = "", text = "") {
    t.el.classList.toggle("off", !!title);
    const why = t.el.querySelector(".why");
    why.innerHTML = title ? `<b>${esc(title)}</b><span>${esc(text)}</span>` : "";
    why.title = text;
    this.countLive();
  }

  /** Which tiles get new pictures; the others say since when not, and are connected again. */
  watchTiles() {
    const now = Date.now();
    for (const t of this.tiles) {
      const video = t.el.querySelector("video");
      const q = video.getVideoPlaybackQuality?.();
      const frames = q ? q.totalVideoFrames : video.currentTime;
      if (video.readyState >= 2 && frames !== t.frames) {
        t.frames = frames;
        if (!t.seen) t.el.querySelectorAll("canvas, img").forEach((e) => e.remove());
        t.seen = now;
        if (t.el.classList.contains("off")) this.tileMessage(t);
      } else if (t.seen && now - t.seen > FROZEN) {
        if (!t.el.classList.contains("off")) {
          const d = new Date(t.seen);
          this.tileMessage(t, "Reconnecting…", `No picture since ${pad(d.getHours())}:${pad(d.getMinutes())}`);
        }
        if (now - t.tried > RECONNECT_EVERY && !document.hidden) {
          t.tried = now;
          const cam = this.cameras[t.i];
          const entity = cam.sub_entity_id || cam.entity_id;
          this.subs.get(entity)?.close();
          this.subs.delete(entity);
          this.subStream(cam)?.attach(video);
        }
      }
    }
  }

  countLive() {
    const el = this.$(".top .st");
    if (this.view !== "live" || !el) return;
    const n = this.cameras.length;
    const off = this.$$(".tile.off").length;
    el.textContent = n ? `${n} ${n === 1 ? "camera" : "cameras"}${off ? `, ${off} without a picture` : ""}` : "";
  }

  /** Largest 16:9 tiles that fit all cameras into the space without scrolling. */
  fitGrid() {
    const wrap = this.$(".wrap");
    if (this.view !== "live" || !wrap) return;
    const grid = wrap.firstElementChild;
    grid.style.cssText = "";
    if (this.isNarrow) return;
    if (this.layout !== "fit") {
      grid.style.cssText = `grid-template-columns:repeat(${this.layout}, minmax(0, 1fr)); width:100%`;
      return;
    }
    const [W, H, n] = [wrap.clientWidth, wrap.clientHeight, this.cameras.length || 1];
    let best = [0, 1];
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const w = Math.min((W - 8 * (cols - 1)) / cols, ((H - 8 * (rows - 1)) / rows) * (16 / 9));
      if (w > best[0]) best = [w, cols];
    }
    grid.style.cssText = `grid-template-columns:repeat(${best[1]}, ${Math.max(120, Math.floor(best[0]))}px)`;
  }

  async refreshActive() {
    if (this.view !== "live" || document.hidden) return;
    try {
      const res = await this.call("active");
      this.active = new Map(res.active.map((a) => [keyOf(a), a.kinds]));
    } catch (err) {
      return;
    }
    this.renderActive();
  }

  renderActive() {
    if (this.view !== "live") return;
    for (const { el, i } of this.tiles) {
      const kinds = this.active.get(keyOf(this.cameras[i])) ?? [];
      const kind = ["person", "vehicle", "face"].find((k) => kinds.includes(k));
      el.classList.toggle("act", !!kind);
      const old = el.querySelector(".mo");
      if (old?.dataset.k === kind) continue;
      old?.remove();
      if (kind) el.querySelector(".nm").insertAdjacentHTML("beforeend", `<span class="mo" data-k="${kind}">${icon(kind)}${KINDS[kind][0]}</span>`);
    }
  }

  async refreshRecent() {
    try {
      this.recent = (await this.call("events", { hours: 24, limit: 500 })).events;
    } catch (err) {
      if (this.recent) return;
      this.recent = [];
    }
    this.renderRecent();
  }

  renderRecent() {
    const strip = this.view === "live" && this.$(".strip");
    if (!strip) return;
    if (!this.recent) {
      this.$(".rec h2").innerHTML = `<span class="sk">Recent events</span>`;
      strip.innerHTML = `<div class="ev skel"><div class="pic"></div></div>`.repeat(12);
      this.fitGrid();
      return;
    }
    const known = this.recent.filter((ev) => this.camIndex(ev) >= 0);
    const people = known.filter((ev) => ["person", "vehicle", "face"].includes(kindOf(ev)));
    const events = this.group(people.length ? people : known).slice(0, 24);
    this.$(".rec").hidden = !events.length;
    this.$(".rec h2").textContent = people.length ? "Recent people and vehicles" : "Recent events";
    strip.innerHTML = events.map((ev) => this.card(ev)).join("");
    this.lazyThumbs(strip);
    this.fitGrid();
  }

  // ------------------------------------------------------------- events

  refreshEvents() {
    this.refreshRecent();
    if (this.view === "events" && this.page.date === today()) this.loadEvents();
    if (this.view === "cam" && this.date === today() && !this.clip) this.loadDay(this.date, true);
  }

  camIndex(ev) {
    return this.cameras.findIndex((c) => c.entry_id === ev.entry_id && c.channel === ev.channel);
  }

  /** Events of a camera that follow each other closely are one card. Newest first, in and out. */
  group(events) {
    const out = [];
    const last = new Map();
    for (const ev of events) {
      const key = keyOf(ev);
      const g = last.get(key);
      if (g && secondsBetween(ev.end, g.begin) <= GROUP_GAP && ev.begin.slice(0, 13) === g.begin.slice(0, 13)) {
        g.begin = ev.begin;
        g.kinds = [...new Set([...g.kinds, ...ev.kinds])];
        g.n++;
      } else {
        const card = { ...ev, n: 1 };
        last.set(key, card);
        out.push(card);
      }
    }
    return out;
  }

  card(ev) {
    const i = this.camIndex(ev);
    const kind = kindOf(ev);
    return `<button class="ev" data-ev="${esc(ev.begin)}" data-of="${i}"><div class="pic"><img alt="" data-thumb="${esc(this.thumbUrl(ev, ev.begin))}">${kindTag(kind)}
      ${ev.n > 1 ? `<span class="n">${ev.n} events</span>` : ""}</div>
      <div class="cap"><b>${esc(this.names[i])}</b><span class="num">${esc(ev.begin.slice(11, 16))}<i class="len" style="font-style:normal"> · ${length(secondsBetween(ev.begin, ev.end))}</i></span></div></button>`;
  }

  /** Filter buttons: faces and covered cameras only when the NVR found any. */
  filters(events, current) {
    for (const ev of events) for (const k of ev.kinds ?? []) this.found.add(k);
    const others = Object.keys(KINDS).filter((k) => !ALWAYS_SHOWN.includes(k) && (this.found.has(k) || k === current));
    // the others come last: the first ones stay where they are
    return [["all", "All", "all"], ...[...ALWAYS_SHOWN, ...others].map((k) => [k, KINDS[k][1], k])];
  }

  ofKind(events, kind) {
    return kind === "all" ? events : events.filter((ev) => ev.kinds?.includes(kind));
  }

  showEvents() {
    if (this.view !== "events") this.page.date = today();
    this.page.events = null;
    this.setView("events", `${this.head({ title: "Events" })}<main class="gut"><div class="page"></div></main>`, "?view=events");
    this.renderEvents();
    this.loadEvents();
  }

  async loadEvents() {
    const p = this.page;
    const date = p.date;
    let res;
    try {
      res = await this.call("events", { date, limit: 2000 });
    } catch (err) {
      if (this.view === "events" && !p.events) this.$(".evl").innerHTML = `<div class="none"><b>The NVR does not answer</b>${esc(err.message)}</div>`;
      return;
    }
    if (p.date !== date || this.view !== "events") return;
    const same = p.events && JSON.stringify(p.events) === JSON.stringify(res.events);
    p.events = res.events;
    p.days = res.days;
    if (!same) this.renderEvents();
  }

  renderEvents() {
    const p = this.page;
    const root = this.$(".page");
    if (!root) return;
    const mine = (p.events ?? []).filter((ev) => (p.cam < 0 ? this.camIndex(ev) >= 0 : this.camIndex(ev) === p.cam));
    const events = this.group(this.ofKind(mine, p.kind));
    const hours = new Map();
    for (const ev of events) {
      const h = ev.begin.slice(11, 13);
      if (!hours.has(h)) hours.set(h, []);
      hours.get(h).push(ev);
    }
    const days = [...new Set([p.date, today(), ...p.days])].sort().reverse();
    const what = p.kind === "all" ? "events" : KINDS[p.kind][2];
    // the height of the hours that are not on screen
    const [min, gap] = this.isNarrow ? [0, 8] : [210, 12];
    const width = root.clientWidth - (this.isNarrow ? 24 : 32);
    const cols = min ? Math.floor((width + gap) / (min + gap)) || 1 : 2;
    const cardHeight = (((width + gap) / cols - gap) * 9) / 16 + 54;
    const height = (n) => Math.round(46 + Math.ceil(n / cols) * (cardHeight + gap) - gap);
    const chips = this.$(".chips")?.scrollLeft ?? 0;
    root.innerHTML = `<div class="filters">
      <select class="sel pday" aria-label="Day">${days.map((d) => `<option value="${esc(d)}" ${d === p.date ? "selected" : ""}>${esc(dayLabel(d))}</option>`).join("")}</select>
      <select class="sel pcam" aria-label="Camera"><option value="-1">All cameras</option>${this.names.map((n, i) => `<option value="${i}" ${i === p.cam ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
      <div class="chips">${this.filters(p.events ?? [], p.kind).map(([k, l, i]) => `<button class="chip" data-kind="${k}" aria-pressed="${p.kind === k}">${icon(i)}${l}</button>`).join("")}</div></div>
      <div class="evl">${!p.events ? `<div class="skel" role="status" aria-label="Loading"><h2 class="gh num"><b class="sk">00:00</b><span class="sk">0 recordings</span></h2><div class="evs">${cardShapes(20)}</div></div>` : [...hours].map(([h, list]) => `<section class="hour" style="contain-intrinsic-size:auto ${height(list.length)}px"><h2 class="gh num">${h}:00<span>${list.length} ${list.length > 1 ? "recordings" : "recording"}</span></h2>
        <div class="evs">${list.map((ev) => this.card(ev)).join("")}</div></section>`).join("") || `<div class="none"><b>Nothing here</b>No ${what} ${p.cam < 0 ? "" : `from ${esc(this.names[p.cam])} `}on this day.</div>`}</div>`;
    this.$(".chips").scrollLeft = chips;
    this.lazyThumbs(root);
  }

  thumbUrl(cam, begin) {
    return `/api/xmeye_full_nvr/thumb/${cam.entry_id}/${cam.channel}/${begin.replace(/\D/g, "")}.jpg`;
  }

  lazyThumbs(root) {
    this.observer?.disconnect();
    this.observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          this.observer.unobserve(e.target);
          this.loadThumb(e.target);
        }),
      { rootMargin: "200px" }
    );
    root.querySelectorAll("img[data-thumb]").forEach((img) => {
      const made = this.thumbs.get(img.dataset.thumb);
      if (made) img.src = made;
      else this.observer.observe(img);
    });
  }

  async loadThumb(img) {
    const url = img.dataset.thumb;
    if (!this.thumbs.has(url)) {
      try {
        const resp = await this.hass.fetchWithAuth(url);
        if (!resp.ok) return;
        this.thumbs.set(url, URL.createObjectURL(await resp.blob()));
      } catch (err) {
        return; // no thumbnail
      }
    }
    img.src = this.thumbs.get(url);
  }

  openEvent(button) {
    const stamp = button.dataset.ev;
    const i = Number(button.dataset.of);
    const at = addSeconds(stamp, -EVENT_LEAD);
    const poster = button.querySelector("img")?.src || button.parentElement.querySelector("img")?.src;
    if (this.view === "cam" && i === this.current) this.play(at, { poster });
    else this.openCamera(i, at, poster);
  }

  saveEvent(button) {
    this.download(addSeconds(button.dataset.save, -EVENT_LEAD), addSeconds(button.dataset.end, EVENT_LEAD), button);
  }

  // ----------------------------------------------------------- settings

  async openSettings(pane) {
    this.leave();
    this.closeLive();
    this.view = "settings";
    this.drawTabs("settings");
    // same cache-busting query as this file
    const mod = await import(new URL(`./xmeye-full-nvr-settings.js${new URL(import.meta.url).search}`, import.meta.url));
    if (this.view !== "settings") return;
    if (!this.$("style[data-settings]")) {
      const style = document.createElement("style");
      style.dataset.settings = "";
      style.textContent = mod.CSS;
      this.shadowRoot.append(style);
    }
    this.settings ??= new mod.NvrSettings(this, { icon, appSettingsUrl });
    this.settings.open(pane);
  }

  /** After a change of the cameras' names or connections. */
  async reloadCameras() {
    try {
      const { cameras } = await this.call("cameras");
      if (!cameras.length) return; // reloading
      this.cameras = cameras;
      this.names = shortNames(cameras);
    } catch (err) { /* keep the old ones */ }
  }

  // --------------------------------------------------------- one camera

  async openCamera(index, at = null, poster = null) {
    if (!this.cameras[index]) return;
    const cam = this.cameras[index];
    this.leave();
    this.current = index;
    this.day = null;
    this.date = at ? at.slice(0, 10) : today();
    this.kind = "all";
    this.showCamera();
    // the NVR's recordings list can take seconds: live does not wait for it
    if (at) this.play(at, { poster });
    else this.startMainLive();
    await this.loadDay(this.date);
    if (this.view === "cam" && this.cameras[this.current] === cam) this.renderList();
  }

  showCamera() {
    const cam = this.cameras[this.current];
    const admin = this.hass.user?.is_admin;
    this.setView("cam", `${this.head({
      title: this.names[this.current], back: "live", right: admin ? this.button("camset", "Settings for this camera", "settings") : "",
    })}<main><div class="cam"><div class="lft">
      <div class="stage"><div class="hold"></div><video class="preview" playsinline autoplay muted></video><video class="main" playsinline autoplay muted></video>
        <div class="load" hidden></div><div class="msg"><span></span></div><div class="stt"></div>
        <button class="golive" data-act="live" hidden>Go to live</button>
        <div class="ctl"><div class="spd"></div><div class="trn"></div><div>${this.button("clip", "Save a clip")}${this.button("mute", "Sound", this.muted ? "mute" : "sound")}${this.button("full", "Full screen")}</div></div>
      </div>
      <div class="ctl2"><div class="spd"></div><div class="trn" style="display:contents"></div>${this.button("mute", "Sound", this.muted ? "mute" : "sound")}${this.button("full", "Full screen")}</div>
      <div class="tl"><div class="tlh"><div class="days">${this.button("dprev", "Previous day", "back")}<select class="dsel" aria-label="Day"></select>${this.button("dnext", "Next day", "next")}</div>
        <div class="clock num"></div><div class="zm"></div></div>
        <div class="tw"><div class="trk" role="slider" tabindex="0" aria-label="Timeline" aria-valuemin="0" aria-valuemax="${DAY}"></div></div><div class="tk num"></div></div>
      <div class="film" aria-label="Cameras">${this.names.map((n, i) => `<button data-cam="${i}" ${i === this.current ? 'aria-current="true"' : ""}><video data-pic="${i}" muted autoplay playsinline></video><span>${esc(n)}</span></button>`).join("")}</div>
      </div><aside><header><h2><span>Events</span><small></small></h2><div class="seg evk"></div></header><div class="list"></div></aside></div></main>`,
      `?camera=${encodeURIComponent(keyOf(cam))}`);
    this.video = this.$(".stage .main");
    this.video.addEventListener("ended", () => this.playNext());
    this.filmStills();
    this.putStill(this.current, this.$(".hold").appendChild(document.createElement("i")));
    this.$(".hold i")?.remove();
    const film = this.$(".film");
    const now = film.querySelector("[aria-current]");
    film.scrollLeft = now.offsetLeft - film.clientWidth / 2 + now.clientWidth / 2;
    this.fitWindow(true);
    this.paint();
  }

  paint() {
    this.renderControls();
    this.renderTrack();
    this.renderList();
  }

  get isLive() { return !this.playing && !this.target; }

  setMessage(text) {
    const el = this.$(".msg span");
    if (el) el.textContent = text || "";
  }

  setLoading(on) {
    const el = this.$(".load");
    if (el) el.hidden = !on;
  }

  /** Does the NVR's RTSP server answer and take the login? One question for all of its cameras. */
  checkLive(entryId) {
    const last = this.liveChecks.get(entryId);
    if (last && Date.now() - last.time < NO_PICTURE_CHECK) return last.promise;
    const promise = this.call("live_check", { entry_id: entryId }).catch(() => null);
    this.liveChecks.set(entryId, { time: Date.now(), promise });
    return promise;
  }

  /** Say why when none of these <video>s gets a picture. */
  async explainNoPicture(cam, videos, show) {
    const waiting = () => !document.hidden && videos.every((v) => v.isConnected && v.readyState < 2);
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    await wait(NO_PICTURE_CHECK);
    if (!waiting()) return;
    const res = await this.checkLive(cam.entry_id);
    if (!waiting()) return;
    if (res?.rtsp === "auth") {
      show("No live video: the NVR's RTSP server refuses the login. It cannot read & # ? % ' \" or spaces in the password or user name.");
      return;
    }
    if (res?.rtsp === "unreachable") {
      show(`No live video: the NVR's RTSP server does not answer on port ${res.port}. Check that it is on (Settings → Network), the port and any firewall.`);
      return;
    }
    await wait(NO_PICTURE - NO_PICTURE_CHECK);
    if (waiting()) show("No picture from this camera. It may be offline, or this browser cannot play its video.");
  }

  startMainLive() {
    const cam = this.cameras[this.current];
    if (!cam?.entity_id || !this.video || document.hidden) return;
    this.closeMain();
    this.paused = false;
    this.renderControls();
    this.setMessage("");
    this.setLoading(true);
    const video = this.video;
    const preview = this.$(".preview");
    const sub = cam.sub_entity_id ? this.subStream(cam) : null;
    // away from home only what is on screen
    if (!LOCAL) this.closeSubs(cam.sub_entity_id);
    const shown = () => {
      if (this.main !== live) return;
      this.setLoading(false);
      this.setMessage("");
      this.$(".hold")?.replaceChildren();
    };
    preview.addEventListener("playing", shown, { once: true });
    sub?.attach(preview);
    const live = (this.main = new LiveStream(this.hass, cam, false));
    live.onError = (err) => this.main === live && this.setMessage(`Live view failed: ${err.message}`);
    live.attach(video);
    this.explainNoPicture(cam, [video, preview], (text) => {
      if (this.main !== live) return;
      this.setLoading(false);
      this.setMessage(text);
    });
    video.addEventListener(
      "playing",
      () => {
        shown();
        if (this.main !== live) return;
        const film = this.$$(".film video");
        sub?.attach(film[this.current] ?? null);
        if (LOCAL) {
          // the other cameras too: the film is live and switching to them is instant
          this.warmTimer = setTimeout(() => this.cameras.forEach((c, i) => c.sub_entity_id && this.subStream(c).attach(film[i] ?? null)), WARM_DELAY);
        } else {
          this.closeSubs();
        }
      },
      { once: true }
    );
  }

  goLive() {
    this.stopPlayback();
    this.clip = null;
    this.speed = 1;
    if (this.date !== today()) this.day = null;
    this.date = today();
    this.fitWindow(true);
    this.startMainLive();
    this.paint();
    this.loadDay(this.date);
  }

  async loadDay(date, quiet = false) {
    const cam = this.cameras[this.current];
    this.date = date;
    let day;
    try {
      day = await this.call("day", { entry_id: cam.entry_id, channel: cam.channel, date });
    } catch (err) {
      if (quiet) return;
      day = { date, days: [], recordings: [], events: [] };
      if (this.view === "cam") this.toast(`The NVR does not answer: ${err.message}`, true);
    }
    if (this.cameras[this.current] !== cam || this.date !== date) return;
    const same = quiet && JSON.stringify(day) === JSON.stringify(this.day);
    this.day = day;
    if (this.view !== "cam" || same) return;
    this.renderControls();
    this.renderTrack();
    this.renderList();
  }

  get days() {
    return [...new Set([this.date, today(), ...(this.day?.days ?? [])])].sort().reverse();
  }

  /** Another day: starts at its newest event, else at its newest recording. */
  async openDay(date) {
    if (!date) return;
    if (date === today()) return this.goLive();
    this.keepStills();
    this.closeLive();
    this.filmStills();
    this.stopPlayback();
    this.clip = null;
    this.date = date;
    this.day = null;
    this.target = `${date} 00:00:00`;
    this.fitWindow(true);
    this.paint();
    this.setLoading(true);
    await this.loadDay(date);
    if (this.view !== "cam" || this.date !== date || this.playing || !this.day) return;
    const ev = this.day.events[0];
    const rec = this.day.recordings.at(-1);
    if (ev) this.play(addSeconds(ev.begin, -EVENT_LEAD));
    else if (rec) this.play(rec.begin);
    else {
      this.setLoading(false);
      this.setMessage("No recordings on this day.");
    }
  }

  renderControls() {
    if (this.view !== "cam") return;
    const live = this.isLive;
    const set = (sel, html) => this.$$(sel).forEach((el) => el.innerHTML !== html && (el.innerHTML = html));
    set(".stt", live ? `<span class="pill"><i></i>Live</span>` : `<span class="pill num">${icon("events")}<span class="at"></span></span>`);
    this.$(".golive").hidden = live;
    const off = live ? "disabled" : "";
    const play = this.paused ? "play" : "pause";
    set(".trn", `${this.button("pe", "Previous event")}${this.button("b10", "Back 10 seconds")}
      <button class="ib play" data-act="play" aria-label="${this.paused ? "Play" : "Pause"}" title="${this.paused ? "Play" : "Pause"} (Space)">${icon(play)}</button>
      ${this.button("f10", "Forward 10 seconds").replace("<button", `<button ${off}`)}${this.button("ne", "Next event").replace("<button", `<button ${off}`)}`);
    set(".spd", SPEEDS.map((s) => `<button class="spdb num" data-act="speed" data-speed="${s}" aria-pressed="${this.speed === s}" ${off} aria-label="${s} times speed" title="${s}× speed">${s}×</button>`).join(""));
    this.$$("[data-act=mute]").forEach((b) => (b.innerHTML = icon(this.muted ? "mute" : "sound")));
    const n = this.clip ? this.clip[1] - this.clip[0] : 0;
    set(".zm", this.clip
      ? `<button class="btn" data-act="cancel">Cancel</button><button class="btn pri num" data-act="save">Save ${length(n)}</button>`
      : this.isNarrow ? this.button("clip", "Save a clip") : this.button("zout", "Show more time") + this.button("zin", "Show less time"));
    this.$(".tl").classList.toggle("cut", !!this.clip);
    const days = this.days;
    set(".dsel", days.map((d) => `<option value="${esc(d)}" ${d === this.date ? "selected" : ""}>${esc(dayLabel(d))}</option>`).join(""));
    this.$(".dsel").value = this.date;
    this.$("[data-act=dprev]").disabled = days.indexOf(this.date) >= days.length - 1;
    this.$("[data-act=dnext]").disabled = days.indexOf(this.date) <= 0;
    this.showTime();
  }

  dayEvents() {
    return this.ofKind(this.day?.events ?? [], this.kind);
  }

  renderList() {
    const list = this.$(".list");
    if (!list) return;
    const cam = this.cameras[this.current];
    const all = this.day?.events ?? [];
    const events = this.dayEvents();
    const day = dayLabel(this.date);
    this.$("aside small").textContent = this.day ? `${events.length} ${day === "Today" ? "today" : day}` : "";
    this.$(".evk").innerHTML = this.filters(all, this.kind).map(([k, l]) => `<button data-kind="${k}" aria-pressed="${this.kind === k}">${l}</button>`).join("");
    list.innerHTML = !this.day ? `<div class="skel" role="status" aria-label="Loading">${`<div class="row"><div class="pic"></div><div><b><span class="sk">00:00</span></b><span class="kd sk">Motion 0:00</span></div></div>`.repeat(10)}</div>` : events
      .map((ev) => `<div class="row" data-begin="${esc(ev.begin)}" data-end="${esc(ev.end)}"><div class="pic"><img alt="" data-thumb="${esc(this.thumbUrl(cam, ev.begin))}"></div>
        <button class="pick" data-ev="${esc(ev.begin)}" data-of="${this.current}" aria-label="Play ${KINDS[kindOf(ev)][0]} at ${esc(ev.begin.slice(11, 16))}"></button>
        <div><b class="num">${esc(ev.begin.slice(11, 16))}</b>${kindTag(kindOf(ev))} <small class="num">${length(secondsBetween(ev.begin, ev.end))}</small></div>
        <button class="ib" data-save="${esc(ev.begin)}" data-end="${esc(ev.end)}" aria-label="Save this event" title="Save this event">${icon("save")}</button></div>`)
      .join("") || `<div class="none"><b>Nothing here</b>No ${this.kind === "all" ? "events" : KINDS[this.kind][2]} ${day === "Today" ? "today" : "on this day"}.</div>`;
    this.lazyThumbs(list);
    this.markEvent();
  }

  markEvent() {
    const now = this.isLive ? null : this.stampNow();
    for (const row of this.$$(".row[data-begin]")) {
      const on = !!now && addSeconds(row.dataset.begin, -EVENT_LEAD) <= now && now <= row.dataset.end;
      if (on && !row.classList.contains("on") && !this.isNarrow) row.scrollIntoView({ block: "nearest" });
      row.classList.toggle("on", on);
    }
  }

  // ----------------------------------------------------------- timeline

  /** The second of the day on screen. */
  position() {
    if (this.scrub != null) return this.scrub;
    if (this.isLive) return nowSec();
    const now = this.stampNow();
    return now.slice(0, 10) === this.date ? secOfDay(now) : 0;
  }

  stampNow() {
    if (this.playing && this.video) {
      // with server-side speed-up the media time line is compressed
      return addSeconds(this.playing.begin, Math.floor((this.video.currentTime || 0) * (this.playing.speed || 1)));
    }
    return this.target ?? toStamp(today(), nowSec());
  }

  /** What the timeline shows: on a phone the playhead stays in the middle. */
  fitWindow(reset = false) {
    const at = this.position();
    if (reset) this.win = this.isNarrow ? [0, NARROW_SPAN] : [0, DAY];
    if (this.clip) return;
    const [start, span] = this.win;
    if (this.isNarrow) this.win = [at - span / 2, span];
    else if (at < start || at > start + span) this.win = [Math.max(0, Math.min(DAY - span, at - span / 2)), span];
  }

  zoom(factor, center = this.position()) {
    const [start, span] = this.win;
    const wide = Math.max(MIN_SPAN, Math.min(DAY, span * factor));
    this.win = this.isNarrow
      ? [this.position() - wide / 2, wide]
      : [Math.max(0, Math.min(DAY - wide, center - ((center - start) / span) * wide)), wide];
    this.renderTrack();
  }

  renderTrack() {
    const track = this.$(".trk");
    if (!track) return;
    const [start, span] = this.win;
    const x = (s) => ((s - start) / span) * 100;
    const endSec = (it) => (it.end.slice(0, 10) === this.date ? secOfDay(it.end) : DAY);
    const seen = (a, b) => b >= start && a <= start + span;
    // merge touching files so a busy day stays a few hundred divs
    const files = [];
    for (const r of this.day?.recordings ?? []) {
      const [a, b] = [secOfDay(r.begin), endSec(r)];
      const last = files[files.length - 1];
      if (last && a - last[1] <= 2) last[1] = Math.max(last[1], b);
      else files.push([a, b]);
    }
    const box = (cls, a, b) => `<div class="${cls}" style="left:${x(a)}%;width:${x(b) - x(a)}%"></div>`;
    const events = this.dayEvents().map((ev) => [kindOf(ev), secOfDay(ev.begin), endSec(ev)]).filter(([, a, b]) => seen(a, b));
    // people on top of vehicles on top of motion
    events.sort((a, b) => Object.keys(KINDS).indexOf(b[0]) - Object.keys(KINDS).indexOf(a[0]));
    track.innerHTML = files.filter(([a, b]) => seen(a, b)).map(([a, b]) => box("rg", a, b)).join("") + events.map(([k, a, b]) => box(`e ${k}`, a, b)).join("") +
      (this.clip ? `<div class="trim" style="left:${x(this.clip[0])}%;width:${x(this.clip[1]) - x(this.clip[0])}%"><b class="a" role="slider" tabindex="0" aria-label="Clip start" aria-valuetext="${hms(this.clip[0])}"></b><b class="b" role="slider" tabindex="0" aria-label="Clip end" aria-valuetext="${hms(this.clip[1])}"></b></div>` : "") +
      `<div class="ph"></div>`;
    const step = [60, 300, 900, 1800, 3600, 10800].find((s) => span / s <= (this.isNarrow ? 5 : 9)) ?? 10800;
    let ticks = "";
    for (let t = Math.ceil(start / step) * step; t <= start + span; t += step) {
      if (t >= 0 && t <= DAY && x(t) > 3 && x(t) < 97) ticks += `<span style="left:${x(t)}%">${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}</span>`;
    }
    this.$(".tk").innerHTML = ticks;
    this.showTime();
  }

  /** The clock, the playhead and the pill. */
  showTime() {
    const track = this.$(".trk");
    if (!track) return;
    const at = this.position();
    const head = track.querySelector(".ph");
    if (head) {
      head.style.left = `${((at - this.win[0]) / this.win[1]) * 100}%`;
      head.classList.toggle("now", this.isLive && this.scrub == null);
    }
    this.$(".clock").textContent = hms(at);
    track.setAttribute("aria-valuenow", Math.floor(at));
    track.setAttribute("aria-valuetext", hms(at));
    const pill = this.$(".stt .at");
    if (pill) pill.textContent = `${this.date === today() ? "" : `${dayLabel(this.date)}, `}${hms(at)}`;
  }

  bindTrack(app) {
    const secAt = (x) => {
      const r = this.$(".trk").getBoundingClientRect();
      return this.win[0] + ((x - r.left) / r.width) * this.win[1];
    };
    const last = () => (this.date === today() ? nowSec() : DAY - 1);
    const fingers = new Map();
    let drag = null;
    let pinch = null;
    app.addEventListener("pointerdown", (e) => {
      const track = e.target.closest(".trk");
      if (!track || e.button) return;
      this.hideTip();
      fingers.set(e.pointerId, e.clientX);
      track.setPointerCapture(e.pointerId);
      if (fingers.size === 2 && !this.clip) {
        const [a, b] = [...fingers.values()];
        pinch = { gap: Math.max(20, Math.abs(a - b)), span: this.win[1] };
        drag = this.scrub = null;
        return;
      }
      const handle = e.target.closest(".trim b");
      if (!handle && this.clip) return;
      drag = { x: e.clientX, at: this.position(), handle: handle ? Number(handle.classList.contains("b")) : null, moved: false };
    });
    app.addEventListener("pointermove", (e) => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e.clientX);
      if (pinch) {
        if (fingers.size < 2) return;
        const [a, b] = [...fingers.values()];
        this.zoom((pinch.span * pinch.gap) / Math.max(20, Math.abs(a - b)) / this.win[1]);
        return;
      }
      if (!drag) {
        this.showTip(e, secAt, last);
        return;
      }
      if (Math.abs(e.clientX - drag.x) > 3) drag.moved = true;
      if (drag.handle != null) {
        const s = Math.round(secAt(e.clientX));
        this.clip[drag.handle] = drag.handle
          ? Math.max(this.clip[0] + 2, Math.min(last(), s))
          : Math.max(0, Math.min(this.clip[1] - 2, s));
        this.scrub = this.clip[drag.handle];
      } else {
        if (!drag.moved) return;
        const s = this.isNarrow ? drag.at - ((e.clientX - drag.x) / this.$(".trk").clientWidth) * this.win[1] : secAt(e.clientX);
        this.scrub = Math.max(0, Math.min(last(), s));
        this.fitWindow();
      }
      this.renderTrack();
      this.renderControls();
    });
    const up = (e) => {
      if (!fingers.delete(e.pointerId)) return;
      if (pinch) {
        if (!fingers.size) pinch = null;
        return;
      }
      const d = drag;
      drag = null;
      if (!d) return;
      const s = this.scrub ?? secAt(e.clientX);
      this.scrub = null;
      if (d.handle != null) this.fitClip();
      if (e.type === "pointercancel" || (d.handle != null && !d.moved)) return this.renderTrack();
      this.seek(s, this.clip ? { paused: true } : {});
    };
    app.addEventListener("pointerup", up);
    app.addEventListener("pointercancel", up);
    app.addEventListener("pointerleave", () => this.hideTip());
    app.addEventListener(
      "wheel",
      (e) => {
        if (!e.target.closest(".trk") || this.clip) return;
        e.preventDefault();
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !this.isNarrow) {
          const [start, span] = this.win;
          this.win = [Math.max(0, Math.min(DAY - span, start + (e.deltaX / 800) * span)), span];
          this.renderTrack();
        } else if (e.deltaY) this.zoom(e.deltaY > 0 ? 1.25 : 0.8, secAt(e.clientX));
      },
      { passive: false }
    );
  }

  /** Time under the mouse, with the picture of the event there. */
  showTip(e, secAt, last) {
    const track = e.target.closest?.(".trk");
    if (!track || e.pointerType !== "mouse" || this.clip || this.isNarrow) return this.hideTip();
    const s = secAt(e.clientX);
    if (s > last()) return this.hideTip();
    const box = track.getBoundingClientRect();
    const reach = (this.win[1] / box.width) * 5;
    let near = null;
    let best = reach;
    for (const ev of this.dayEvents()) {
      const off = Math.max(0, secOfDay(ev.begin) - s, s - secOfDay(ev.end));
      if (off < best) [near, best] = [ev, off];
    }
    let tip = this.$(".tip");
    if (!tip) {
      this.$(".tw").insertAdjacentHTML("beforeend", `<div class="tip num"><div class="pic"><img alt=""></div><span></span></div>`);
      tip = this.$(".tip");
    }
    tip.classList.toggle("bare", !near);
    tip.querySelector("span").textContent = near ? `${KINDS[kindOf(near)][0]} ${near.begin.slice(11, 16)}` : hm(s);
    const url = near ? this.thumbUrl(this.cameras[this.current], near.begin) : "";
    const img = tip.querySelector("img");
    if (url && img.dataset.thumb !== url) {
      img.removeAttribute("src");
      img.dataset.thumb = url;
      this.loadThumb(img);
    }
    const half = near ? 75 : 32;
    tip.style.left = `${Math.max(half, Math.min(box.width - half, e.clientX - box.left))}px`;
  }

  hideTip() { this.$(".tip")?.remove(); }

  onTick() {
    if (this.view === "live") {
      if (Date.now() - (this.watched ?? 0) > 1000) {
        this.watched = Date.now();
        this.watchTiles();
      }
      return;
    }
    if (this.view !== "cam" || this.scrub != null) return;
    if (this.isNarrow && !this.clip && !this.paused) {
      const before = Math.floor(this.win[0]);
      this.fitWindow();
      if (Math.floor(this.win[0]) !== before) this.renderTrack();
    }
    this.showTime();
    this.markEvent();
  }

  // ------------------------------------------------------------ actions

  act(name, button) {
    const events = () => this.dayEvents();
    const at = this.position();
    switch (name) {
      case "menu": return this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
      case "camset": return this.openSettings(keyOf(this.cameras[this.current]));
      case "live": return this.goLive();
      case "play": return this.togglePlay();
      case "b10": return this.seek(at - 10);
      case "f10": return this.isLive ? null : this.seek(at + 10);
      case "pe": {
        const ev = events().find((x) => secOfDay(x.begin) < at - 6);
        return ev && this.play(addSeconds(ev.begin, -EVENT_LEAD));
      }
      case "ne": {
        if (this.isLive) return null;
        const ev = events().filter((x) => secOfDay(x.begin) > at + EVENT_LEAD + 1).pop();
        if (ev) return this.play(addSeconds(ev.begin, -EVENT_LEAD));
        return this.date === today() ? this.goLive() : null;
      }
      case "speed": return this.setSpeed(Number(button?.dataset.speed || 1));
      case "mute":
        this.muted = !this.muted;
        this.video.muted = this.muted;
        return this.renderControls();
      case "full": return this.fullscreen();
      case "zin": return this.zoom(0.5);
      case "zout": return this.zoom(2);
      case "dprev":
      case "dnext": return this.openDay(this.days[this.days.indexOf(this.date) + (name === "dprev" ? 1 : -1)]);
      case "clip": return this.startClip();
      case "cancel": return this.endClip();
      case "save": return this.saveClip(button);
    }
    return null;
  }

  fullscreen() {
    const stage = this.$(".stage");
    if (document.fullscreenElement) document.exitFullscreen();
    else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
    else this.video.webkitEnterFullscreen?.(); // iPhone
  }

  onKey(e) {
    const from = e.composedPath()[0];
    if (this.view !== "cam" || e.metaKey || e.ctrlKey || e.altKey || !(from === document.body || e.composedPath().includes(this))) return;
    if (from.matches?.("input, select, textarea") || this.$("dialog[open]")) return;
    const handle = from.closest?.(".trim b");
    if (handle && this.clip && /^Arrow(Left|Right)$/.test(e.key)) {
      const i = Number(handle.classList.contains("b"));
      const s = this.clip[i] + (e.key === "ArrowLeft" ? -1 : 1);
      const last = this.date === today() ? nowSec() : DAY - 1;
      this.clip[i] = i ? Math.max(this.clip[0] + 2, Math.min(last, s)) : Math.max(0, Math.min(this.clip[1] - 2, s));
      this.renderTrack();
      this.renderControls();
      this.$(`.trim .${"ab"[i]}`).focus();
    } else {
      const act = { " ": "play", ArrowLeft: "b10", ArrowRight: "f10", l: "live", m: "mute", f: "full", c: "clip", Escape: this.clip ? "cancel" : "" }[e.key];
      if (!act || (e.key === " " && from.closest?.("button"))) return;
      if (this.clip && !["cancel", "play", "mute"].includes(act)) return;
      this.act(act);
    }
    // Home Assistant has shortcuts of its own on some of these
    e.preventDefault();
    e.stopPropagation();
  }

  // ----------------------------------------------------------- playback

  togglePlay() {
    this.paused = !this.paused;
    if (this.isLive) {
      this.paused ? this.video.pause() : this.startMainLive();
    } else if (this.video) {
      this.paused ? this.video.pause() : this.video.play().catch(() => {});
    }
    this.renderControls();
  }

  /** To a second of the day on screen: inside what is loaded, else a new download. */
  seek(sec, { paused = this.clip ? true : this.paused && !this.isLive } = {}) {
    sec = Math.max(0, Math.min(DAY - 1, sec));
    if (this.date === today() && sec >= nowSec() - 2) return this.goLive();
    const p = this.playing;
    const video = this.video;
    if (p && !this.target && p.begin.slice(0, 10) === this.date && video.seekable.length) {
      const t = (sec - secOfDay(p.begin)) / (p.speed || 1);
      if (t >= 0 && t < video.seekable.end(video.seekable.length - 1) - 1) {
        video.currentTime = t;
        this.paused = paused;
        paused ? video.pause() : video.play().catch(() => {});
        this.fitWindow();
        this.renderControls();
        this.renderTrack();
        return;
      }
    }
    this.play(toStamp(this.date, sec), { paused });
  }

  async play(stamp, { poster = null, paused = false } = {}) {
    const cam = this.cameras[this.current];
    const wasLive = this.isLive;
    this.hold(poster);
    this.keepStills();
    this.closeLive();
    this.filmStills();
    this.stopPlayback();
    this.target = stamp;
    this.paused = paused;
    this.setMessage("");
    this.setLoading(true);
    this.fitWindow();
    this.renderControls();
    this.renderTrack();
    this.markEvent();
    const token = (this.playToken = Symbol("play"));
    let res;
    try {
      res = await this.call("play", {
        entry_id: cam.entry_id,
        channel: cam.channel,
        time: stamp,
        speed: this.speed >= SERVER_SPEED ? SERVER_SPEED : 1,
        hevc: canPlayHevc(),
      });
    } catch (err) {
      if (token === this.playToken) this.playFailed(`The NVR does not answer: ${err.message}`);
      return;
    }
    if (token !== this.playToken) return;
    if (!res) {
      // the last seconds are not in a file yet
      const fresh = secondsBetween(stamp, toStamp(today(), nowSec())) < 600;
      if (wasLive && fresh) {
        this.toast("The NVR has not saved this moment yet. Try again in a minute.", true);
        this.goLive();
      } else this.playFailed("No recording at this time.");
      return;
    }
    this.playing = res;
    if (res.begin.slice(0, 10) !== this.date) this.loadDay(res.begin.slice(0, 10));
    const video = this.video;
    video.srcObject = null;
    video.muted = this.muted;
    video.addEventListener(
      "playing",
      () => {
        if (token !== this.playToken) return;
        this.target = null;
        this.setLoading(false);
        this.setMessage("");
        this.$(".hold")?.replaceChildren();
        this.applyRate();
        if (this.paused) video.pause();
        this.fitWindow();
        this.renderControls();
        this.renderTrack();
      },
      { once: true }
    );
    const hls = await attachHls(video, res.url, { startPosition: 0, manifestLoadingTimeOut: 30000 });
    if (token !== this.playToken) {
      hls?.destroy();
      return;
    }
    this.hls = hls;
    hls?.on(window.Hls.Events.ERROR, (_e, data) => {
      if (data.fatal && token === this.playToken) this.playFailed("This recording cannot be played.");
    });
  }

  playFailed(text) {
    this.setLoading(false);
    this.setMessage(text);
  }

  /** Something to look at while a recording loads: the event's picture, else the last one. */
  hold(poster) {
    const box = this.$(".hold");
    if (!box) return;
    if (poster) {
      const img = new Image();
      img.alt = "";
      img.src = poster;
      box.replaceChildren(img);
      return;
    }
    const video = [this.video, this.$(".preview")].find((v) => v?.readyState >= 2 && v.videoWidth);
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    try {
      canvas.getContext("2d").drawImage(video, 0, 0, 960, 540);
      box.replaceChildren(canvas);
    } catch (err) { /* not drawable */ }
  }

  /** Browser rate for what the server does not speed up itself. */
  applyRate() {
    if (this.video && this.playing) this.video.playbackRate = this.speed / (this.playing.speed || 1);
  }

  setSpeed(speed) {
    if (this.isLive) return;
    this.speed = speed;
    this.renderControls();
    // All fast speeds share one 4x server session. Only crossing the
    // 1-2x / 4x+ boundary needs a new HLS session.
    const wanted = speed >= SERVER_SPEED ? SERVER_SPEED : 1;
    if (!this.playing || (this.playing.speed || 1) !== wanted) this.play(this.stampNow(), { paused: this.paused });
    else this.applyRate();
  }

  playNext() {
    if (!this.playing || this.clip) return;
    const next = addSeconds(this.playing.end, 1);
    if (next.slice(0, 10) !== this.playing.end.slice(0, 10)) return;
    if (next >= toStamp(today(), nowSec())) this.goLive();
    else this.play(next);
  }

  stopPlayback() {
    this.playToken = null;
    this.hls?.destroy();
    this.hls = null;
    if (this.video && (this.playing || this.target)) {
      this.video.removeAttribute("src");
      this.video.load();
    }
    this.playing = this.target = null;
    this.paused = false;
  }

  // --------------------------------------------------------------- clips

  /** 30 seconds around the playhead, to be trimmed on the timeline. */
  startClip() {
    if (this.clip) return;
    const last = this.date === today() ? nowSec() : DAY - 1;
    const at = Math.round(this.position());
    const begin = Math.max(0, at - 20);
    const end = Math.min(last, at + 10);
    if (end - begin < 2) return;
    this.uncut = this.win;
    this.clip = [begin, end];
    this.fitClip();
    if (this.isLive) this.togglePlay();
    else if (!this.paused) this.togglePlay();
    this.renderControls();
    this.renderTrack();
  }

  /** Room on both sides, so the clip can grow. */
  fitClip() {
    const [begin, end] = this.clip;
    const span = Math.max(CLIP_SPAN, (end - begin) * 1.8);
    this.win = [(begin + end - span) / 2, span];
  }

  endClip() {
    this.clip = null;
    this.win = this.uncut ?? [0, DAY];
    this.fitWindow();
    if (this.paused) this.togglePlay();
    this.renderControls();
    this.renderTrack();
  }

  async saveClip(button) {
    const [a, b] = this.clip;
    if (await this.download(toStamp(this.date, a), toStamp(this.date, b), button)) this.endClip();
  }

  /** Footage from begin to end as an MP4 file; the browser downloads it. */
  async download(begin, end, button) {
    const cam = this.cameras[this.current];
    button?.classList.add("busy");
    let res;
    try {
      res = await this.call("download", { entry_id: cam.entry_id, channel: cam.channel, begin, end });
    } catch (err) {
      this.toast(`Not saved: ${err.message}`, true);
      return false;
    } finally {
      button?.classList.remove("busy");
    }
    if (!res) {
      this.toast("No recording in this period.", true);
      return false;
    }
    const a = document.createElement("a");
    a.href = res.url;
    a.download = res.name;
    this.shadowRoot.append(a);
    a.click();
    a.remove();
    this.toast(`Saving ${length(secondsBetween(res.begin, res.end))} from ${this.names[this.current]} to your downloads`);
    return true;
  }
}

if (!customElements.get("xmeye-full-nvr-panel")) customElements.define("xmeye-full-nvr-panel", XMeyePanel);
