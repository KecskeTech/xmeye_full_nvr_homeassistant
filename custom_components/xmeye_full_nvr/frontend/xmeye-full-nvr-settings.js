// NVR settings: the NVR's own configuration, one page per camera and a few for
// the NVR, so the XMeye / VMS apps are not needed. Loaded by
// xmeye-full-nvr-panel.js when Settings opens.
// Switches and lists save as soon as they change; what can cut a connection is
// a form with an Apply button.
// Stored passwords arrive as "••••••••"; sending that back keeps them.

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LEVELS = ["Lowest", "Low", "Below normal", "Normal", "High", "Highest"];
const PAIRING_EVERY = 5000; // ms, while waiting for Apple Home
const ALL_DAY = "1 00:00:00-24:00:00";
const REGULAR = 1; // bits of a recording period's mask
const MOTION = 2;
const ALARM = 4;

const PAGES = [
  ["storage", "disk", "Storage"],
  ["network", "net", "Network"],
  ["system", "clock", "Time and system"],
  ["users", "users", "Users"],
  ["advanced", "code", "Advanced"],
];

// Top and height of each group of a page that was never open here, for its placeholder.
const FIRST = 72; // a group that starts here has no heading
const SHAPES = {
  camera: [[112, 324], [500, 364], [903, 312], [1279, 208], [1551, 428], [2043, 264], [2347, 500]],
  storage: [[72, 514], [625, 108], [773, 312], [1124, 104]],
  network: [[112, 616], [809, 112], [961, 108], [1133, 104], [1301, 108], [1448, 560]],
  system: [[112, 468], [619, 420], [1079, 156]],
  users: [[72, 156]],
  advanced: [[72, 512]],
};
const SHAPES_KEY = "xmeye.settingsShapes";

const DETECTIONS = [
  ["Detect.MotionDetect", "Motion", ""],
  ["Alarm.IPCAlarm", "Camera alarms", "What the camera detects itself, like people"],
  ["Detect.CarShapeDetection", "Vehicles", ""],
  ["Detect.FaceDetection", "Faces", ""],
  ["Detect.BlindDetect", "Camera covered", ""],
  ["Detect.LossDetect", "Lost video", "The camera stops sending video"],
];

// configs the Advanced page offers (per-channel ones get .[n])
const KNOWN = [
  "General.General", "General.Location", "General.AutoMaintain", "System.TimeZone",
  "NetWork.NetCommon", "NetWork.NetDHCP", "NetWork.NetDNS", "NetWork.NetNTP", "NetWork.Upnp", "NetWork.RTSP",
  "NetWork.Nat", "NetWork.PMS", "NetWork.NetEmail", "NetWork.NetFTP", "NetWork.NetDDNS", "NetWork.NetIPFilter",
  "NetWork.OnlineUpgrade", "NetWork.DigManagerShow", "NetWork.IPAdaptive", "NetWork.ChnStatus",
  "NetWork.RemoteDeviceV3.[n]", "AVEnc.VideoWidget.[n]", "Camera.Param.[n]", "Record.[n]", "ExtRecord.[n]",
  "Detect.MotionDetect.[n]", "Detect.FaceDetection.[n]", "Detect.CarShapeDetection.[n]", "Detect.BlindDetect.[n]",
  "Detect.LossDetect.[n]", "Alarm.IPCAlarm.[n]", "Storage.StorageNotExist", "Storage.StorageFailure",
  "Storage.StorageLowSpace", "fVideo.Volume.[n]", "fVideo.GUISet", "fVideo.Tour", "Snap",
];

export const CSS = `
.set { display:grid; grid-template-columns:264px minmax(0,1fr); height:100%; }
.side { overflow:auto; padding:0 8px 20px 16px; scrollbar-width:none; } .pane { overflow:auto; scrollbar-gutter:stable both-edges; padding:0 24px 40px; } .pane > div { max-width:640px; margin:0 auto; position:relative; }
/* room for the menu: the page is in the middle of the window, under the tabs; else in the middle of what is left */
@container app (min-width:1216px) { .pane { scrollbar-gutter:stable; } .pane > div { margin-left:calc(50cqw - 608px); } }
.side .grpx { display:grid; gap:4px; } .side details[open] .grpx { margin-top:4px; }
.side h3, .pane h3 { font-size:13px; font-weight:600; color:var(--dim); padding:16px 12px 6px; }
.side button, .side a, .side summary { display:flex; align-items:center; gap:10px; width:100%; min-height:44px; padding:4px 12px;
  border-radius:12px; text-align:left; font-size:15px; font-weight:400; color:inherit; text-decoration:none; cursor:pointer; }
.side button > span:first-of-type { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.side button[aria-current=true] { background:var(--fill); font-weight:600; } .side .empty { padding:12px; min-height:44px; font-size:13px; }
.shape { position:absolute; left:0; right:0; } .grp.shape { margin:0 !important;
  background:linear-gradient(#0000 20px, var(--fill) 20px 32px, #0000 32px) 16px 0/130px 52px repeat-y, var(--card); }
.side .i { color:var(--blue); } .side .chev { margin-left:auto; color:var(--dim); display:none; width:16px; height:16px; }
.side .warn { margin-left:auto; font-size:13px; font-weight:400; color:var(--person); flex:none; }
.side summary { font-size:13px; color:var(--dim); list-style:none; } .side summary::-webkit-details-marker { display:none; }
.pane h2 { font-size:26px; font-weight:700; letter-spacing:-.4px; padding:4px 0 2px; }
.pane .about { color:var(--dim); font-size:14px; margin-bottom:12px; }
.grp { background:var(--card); border-radius:16px; overflow:hidden; } .grp.pad { padding:18px 16px 10px; } .grp + .grp { margin-top:12px; }
.fr { display:flex; align-items:center; gap:12px; min-height:52px; padding:6px 16px; position:relative; width:100%; text-align:left; }
.fr::before { content:""; position:absolute; left:16px; right:0; top:0; height:.5px; background:var(--line); }
.grp > .fr:first-child::before, .grp > :first-child > .fr:first-child::before, .grp > form > :first-child > .fr:first-child::before { display:none; }
.grp details { position:relative; } .grp summary { list-style:none; cursor:pointer; }
.grp summary::-webkit-details-marker { display:none; } .grp details[open] > summary .chev { transform:rotate(90deg); }
.grp details .fr:not(summary) { padding-left:32px; } .grp details .fr:not(summary)::before { left:32px; }
.fr > span:first-child { flex:1; overflow-wrap:anywhere; } .fr small { display:block; font-size:13px; color:var(--dim); }
.fr .v { color:var(--dim); text-align:right; max-width:60%; overflow-wrap:anywhere; } .fr .v.err { color:var(--bad); }
.fr .chev { width:16px; height:16px; color:var(--dim); transition:transform .15s; }
.fr .sel { background-color:transparent; text-align:right; text-align-last:right; color:var(--dim); max-width:60%; font-size:15px;
  padding:0 18px 0 0; background-position:right center; }
.fr input:is([type=text], [type=password], [type=number]) { border:0; background:none; text-align:right; height:44px; width:52%; color:var(--dim); font-size:16px; }
.fr input[type=number] { width:80px; -moz-appearance:textfield; } .fr input[type=number]::-webkit-inner-spin-button { -webkit-appearance:none; }
.fr input:is([type=text], [type=password], [type=number]):focus { color:var(--ink); }
.fr .u { color:var(--dim); margin-left:-6px; font-size:15px; }
button.fr.act { color:var(--blue); } button.fr.act.red { color:var(--bad); }
input.sw { -webkit-appearance:none; appearance:none; width:52px; height:32px; margin:0; border-radius:16px; background:var(--swoff); position:relative;
  transition:background .2s; flex:none; cursor:pointer; }
input.sw::before { content:""; position:absolute; inset:-6px; }
input.sw::after { content:""; position:absolute; left:2px; top:2px; width:28px; height:28px; border-radius:50%; background:#fff; box-shadow:0 1px 4px #0004; transition:transform .2s var(--ease); }
input.sw:checked { background:var(--sw); } input.sw:checked::after { transform:translateX(20px); }
input[type=range] { accent-color:var(--blueb); height:32px; width:46%; margin:0; }
.apply { display:flex; justify-content:flex-end; align-items:center; gap:12px; padding:8px 16px 12px; }
.ft { font-size:13px; color:var(--dim); padding:7px 16px 0; }
.disk { display:flex; height:14px; border-radius:7px; overflow:hidden; gap:2px; margin:12px 0 6px; } .disk i { display:block; min-width:2px; }
.dot { width:10px; height:10px; border-radius:3px; flex:none; margin-right:-4px; } .grp.pad .fr { padding-left:0; padding-right:0; min-height:44px; }
.grp.pad .fr::before { left:0; } .grp.pad .fr > span.dot { flex:none; } .grp.pad .fr > span.dot + span { flex:1; }
.big { font-size:34px; font-weight:700; letter-spacing:-.6px; line-height:1.1; } .big + p { color:var(--dim); }
.code { font:600 22px ui-monospace, monospace; letter-spacing:2px; }
.json { display:block; width:100%; min-height:340px; border:0; outline-offset:-3px; background:none; padding:14px 16px; font:13px/1.5 ui-monospace, monospace; color:var(--ink); resize:vertical; }
.advname { width:60% !important; }
dialog { border:0; border-radius:22px; padding:22px; width:min(380px, calc(100% - 32px)); max-height:calc(100dvh - 32px); overflow:auto;
  background:var(--card); color:var(--ink); box-shadow:0 20px 70px #0008; } dialog.wide { width:min(600px, calc(100% - 24px)); }
dialog::backdrop { background:#0008; } dialog h2 { font-size:18px; margin:0 0 6px; } dialog p { color:var(--dim); font-size:14px; margin-bottom:14px; }
dialog .fld { display:block; font-size:13px; color:var(--dim); margin-bottom:12px; }
dialog .fld :is(input, select) { display:block; width:100%; height:44px; margin-top:4px; border:0; border-radius:12px; background:var(--fill); color:var(--ink); padding:0 12px; font-size:16px; }
dialog .err { color:var(--bad); margin:0 0 12px; } dialog .err:empty { display:none; }
.dlgb { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:6px; }
.rights { display:grid; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); gap:0 14px; margin-bottom:12px; }
.rights label { display:flex; gap:10px; align-items:center; min-height:36px; font-size:14px; overflow-wrap:anywhere; }
dialog input[type=checkbox]:not(.sw) { width:20px; height:20px; accent-color:var(--blueb); margin:0; flex:none; }
.presets { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:8px; }
.day { display:grid; grid-template-columns:44px 1fr; gap:8px; padding:6px 0; border-top:.5px solid var(--line); font-size:14px; } .day > b { line-height:44px; font-weight:600; }
.slot { display:flex; align-items:center; flex-wrap:wrap; gap:4px 12px; min-height:44px; } .slot label { display:flex; align-items:center; gap:6px; min-height:36px; }
.slot input[type=time] { border:0; border-radius:10px; background:var(--fill); height:36px; padding:0 8px; font-size:15px; }
@media (hover:hover) { .side :is(button, a, summary):hover, button.fr:hover, summary.fr:hover { background:var(--fill); } }
@container app (max-width:819px) {
  .set { display:block; height:auto; } .side { padding:0 12px; } .side .grpx { gap:0; background:var(--card); border-radius:16px; overflow:hidden; }
  .side button, .side a { border-radius:0; min-height:50px; } .side button[aria-current=true] { background:none; font-weight:400; }
  .side .chev { display:block; } .side .warn + .chev { margin-left:0; } .pane { padding:0 12px 20px; }
  .set.detail .side, .set:not(.detail) .pane { display:none; }
  .fr .seg button { padding:0 9px; font-size:13px; } .rec3 { flex-wrap:wrap; padding-bottom:12px; }
}
`;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clone = (v) => JSON.parse(JSON.stringify(v));
const ok = (v) => !!v && !v.error;

/** NVR addresses are little-endian hex: 0x6401A8C0 = 192.168.1.100 */
function hexToIp(hex) {
  const n = parseInt(hex, 16) >>> 0;
  return [0, 8, 16, 24].map((s) => (n >>> s) & 255).join(".");
}

function ipToHex(ip) {
  const p = String(ip).trim().split(".");
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || Number(x) > 255)) throw new Error(`"${ip}" is not an IPv4 address`);
  return toHex(Number(p[0]) | (Number(p[1]) << 8) | (Number(p[2]) << 16) | (Number(p[3]) << 24));
}

const hexNum = (v) => parseInt(v ?? "0", 16) || 0;
const toHex = (n) => `0x${(n >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;

const getPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

function setPath(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys.at(-1)] = value;
}

// --- rows --------------------------------------------------------------------
// {path, label, type, options, min, max, unit, hint}
// types: text, int, bool, select, password, ip (hex), hexbool, hexselect, list, level

const F = (path, label, type = "text", extra = {}) => ({ path, label, type, ...extra });

/** What the control of a field shows for the value `v`. */
function shown(type, v) {
  if (type === "hexbool") return hexNum(v) !== 0;
  if (type === "hexselect") return hexNum(v);
  if (type === "ip") return hexToIp(v);
  if (type === "list") return (v || []).filter((x) => x).join(", ");
  return v;
}

/** The value for the config from a control; `old` is what is there now. Throws on bad input. */
function read(el, old) {
  if (!el.checkValidity()) throw new Error(el.validationMessage);
  switch (el.dataset.type) {
    case "bool": return el.checked;
    case "hexbool": return el.checked ? "0x00000001" : "0x00000000";
    case "hexselect": return toHex(Number(el.value));
    case "select": return typeof old === "number" ? Number(el.value) : el.value;
    case "int":
    case "level": {
      const v = el.value.trim() === "" ? NaN : Number(el.value);
      if (!Number.isFinite(v)) throw new Error("Enter a number");
      return v;
    }
    case "ip": return ipToHex(el.value);
    case "list": {
      const items = el.value.split(",").map((s) => s.trim()).filter((s) => s);
      return Array.isArray(old) ? old.map((_, i) => items[i] ?? "") : items;
    }
    default: return el.value;
  }
}

function put(el, v) {
  const s = shown(el.dataset.type, v);
  if (el.type === "checkbox") el.checked = !!s;
  else el.value = s;
}

const label = (text, hint = "") => `<span>${esc(text)}${hint ? `<small>${esc(hint)}</small>` : ""}</span>`;
const sw = (text, on, attrs, hint = "") => `<label class="fr">${label(text, hint)}<input class="sw" type="checkbox" role="switch" ${attrs} ${on ? "checked" : ""}></label>`;
const pick = (text, options, value, attrs, hint = "") => {
  const list = options.some(([o]) => String(o) === String(value)) ? options : [[value, String(value)], ...options];
  return `<label class="fr">${label(text, hint)}<select class="sel" ${attrs}>${list
    .map(([o, l]) => `<option value="${esc(o)}" ${String(o) === String(value) ? "selected" : ""}>${esc(l)}</option>`)
    .join("")}</select></label>`;
};
const info = (text, value, hint = "") => `<div class="fr">${label(text, hint)}<span class="v num">${esc(value)}</span></div>`;
const action = (text, name, red = false) => `<button class="fr act ${red ? "red" : ""}" data-do="${name}"><span>${esc(text)}</span></button>`;

/** The row of one field; nothing when this NVR does not have it. */
function row(f, obj) {
  const v = getPath(obj, f.path);
  if (v === undefined) return "";
  const attrs = `data-path="${esc(f.path)}" data-type="${f.type}"`;
  const s = shown(f.type, v);
  const range = `${f.min != null ? `min="${f.min}"` : ""} ${f.max != null ? `max="${f.max}"` : ""}`;
  switch (f.type) {
    case "bool":
    case "hexbool": return sw(f.label, s, attrs, f.hint);
    case "select":
    case "hexselect": return pick(f.label, f.options, s, attrs, f.hint);
    case "level":
      return `<label class="fr"><span>${esc(f.label)}<small>${LEVELS[s - 1] ?? s}</small></span><input type="range" min="1" max="6" value="${esc(s)}" ${attrs}></label>`;
    case "int":
      return `<label class="fr">${label(f.label, f.hint)}<input type="number" inputmode="numeric" ${attrs} value="${esc(s)}" ${range}>${f.unit ? `<span class="u">${f.unit}</span>` : ""}</label>`;
    case "password":
      return `<label class="fr">${label(f.label, f.hint)}<input type="password" ${attrs} value="${esc(s)}" autocomplete="new-password"></label>`;
    default:
      return `<label class="fr">${label(f.label, f.hint)}<input type="text" ${attrs} value="${esc(s)}" ${f.type === "ip" ? 'inputmode="decimal"' : ""} autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  }
}

/** Rows of the config `name`; a change saves at once. */
const rows = (name, obj, fields) => {
  const html = ok(obj) ? fields.map((f) => row(f, obj)).join("") : "";
  return html && `<div data-cfg="${esc(name)}">${html}</div>`;
};
const more = (title, body, hint = "", chev = "") => (body ? `<details><summary class="fr">${label(title, hint)}${chev}</summary>${body}</details>` : "");
const group = (title, body, foot = "") => (body ? `${title ? `<h3>${esc(title)}</h3>` : ""}<div class="grp">${body}</div>${foot ? `<p class="ft">${foot}</p>` : ""}` : "");
/** Rows that are sent together, by an Apply button. */
const form = (name, title, body, foot = "") => group(title, `<form data-form="${name}">${body}<div class="apply"><button class="btn pri">Apply</button></div></form>`, foot);

/** Copies the values of the controls in `root` into a copy of `obj`. */
function collect(root, obj) {
  const out = clone(obj);
  root.querySelectorAll("[data-path]").forEach((el) => {
    try {
      setPath(out, el.dataset.path, read(el, getPath(out, el.dataset.path)));
    } catch (err) {
      throw new Error(`${el.closest("label").querySelector("span").firstChild.textContent}: ${err.message}`);
    }
  });
  return out;
}

// --- recording ---------------------------------------------------------------

/** The same mask all day, every day? Then that mask, else null: a real schedule. */
function allWeek(rec) {
  const mask = hexNum(rec.Mask?.[0]?.[0]);
  const same = (rec.TimeSection ?? []).every((day, d) =>
    day.every((sec, s) => (s ? sec.startsWith("0") : sec === ALL_DAY && hexNum(rec.Mask?.[d]?.[0]) === mask))
  );
  return same ? mask : null;
}

function recordMode(rec) {
  if (rec.RecordMode === "ClosedRecord") return "off";
  if (rec.RecordMode === "ManualRecord") return "always";
  const mask = allWeek(rec);
  if (mask == null) return "schedule";
  return mask & REGULAR ? "always" : mask ? "motion" : "off";
}

function withMode(rec, mode) {
  const out = clone(rec);
  out.RecordMode = mode === "off" ? "ClosedRecord" : "ConfigRecord";
  if (mode !== "always" && mode !== "motion") return out; // the schedule stays for later
  const mask = mode === "always" ? REGULAR | MOTION | ALARM : MOTION | ALARM;
  out.TimeSection = out.TimeSection.map((day) => day.map((_, s) => (s ? "0 00:00:00-24:00:00" : ALL_DAY)));
  out.Mask = out.Mask.map((day) => day.map((_, s) => toHex(s ? 0 : mask)));
  return out;
}

function schedHtml(rec) {
  return DAYS.map((name, day) => {
    const slots = (rec.TimeSection?.[day] || []).map((sec, s) => {
      const m = /^(\d) (\d\d:\d\d):\d\d-(\d\d:\d\d):\d\d$/.exec(sec) || [null, "0", "00:00", "24:00"];
      const on = m[1] === "1";
      const mask = hexNum(rec.Mask?.[day]?.[s]);
      const bit = (b, text) => `<label><input type="checkbox" data-bit="${b}" ${mask & b ? "checked" : ""}>${text}</label>`;
      return `<div class="slot" ${on || s === 0 ? "" : "hidden"} data-day="${day}" data-slot="${s}">
        <input type="checkbox" data-on aria-label="${WEEKDAYS[day]}, period ${s + 1}" ${on ? "checked" : ""}>
        <span><input type="time" data-from aria-label="From" value="${m[2]}"> – <input type="time" data-to aria-label="To" value="${m[3] === "24:00" ? "23:59" : m[3]}"></span>
        ${bit(REGULAR, "Always")}${bit(MOTION, "Motion")}${bit(ALARM, "Alarm")}</div>`;
    });
    return `<div class="day"><b>${name}</b><div>${slots.join("")}<button type="button" class="link" data-more="${day}">Add period</button></div></div>`;
  }).join("");
}

function collectSched(root, rec) {
  const out = clone(rec);
  root.querySelectorAll(".slot").forEach((el) => {
    const { day, slot } = el.dataset;
    const on = el.querySelector("[data-on]").checked;
    const from = el.querySelector("[data-from]").value || "00:00";
    let to = el.querySelector("[data-to]").value || "23:59";
    if (to === "23:59") to = "24:00";
    if (on && from >= to) throw new Error(`${WEEKDAYS[day]}: the period ends before it starts`);
    let mask = 0;
    el.querySelectorAll("[data-bit]").forEach((b) => b.checked && (mask |= Number(b.dataset.bit)));
    out.TimeSection[day][slot] = `${on ? 1 : 0} ${from}:00-${to}:00`;
    out.Mask[day][slot] = toHex(on ? mask : 0);
  });
  out.RecordMode = "ConfigRecord";
  return out;
}

// --- the settings ------------------------------------------------------------

export class NvrSettings {
  constructor(panel, { icon, appSettingsUrl }) {
    this.panel = panel;
    this.icon = icon;
    this.appSettingsUrl = appSettingsUrl;
    this.channels = {}; // NVR -> its channels
    this.page = null; // {entry, what}: what is a channel number or one of PAGES
    this.queue = Promise.resolve(); // one change at a time
    try {
      this.shapes = JSON.parse(localStorage.getItem(SHAPES_KEY)) || {}; // page -> how it looked last time
    } catch (err) {
      this.shapes = {};
    }
  }

  close() {
    clearTimeout(this.pairing);
    this.token = null;
    this.page = null;
  }

  get entries() {
    return [...new Set(this.panel.cameras.map((c) => c.entry_id))];
  }

  call(type, extra = {}) {
    return this.panel.call(type, { entry_id: this.page.entry, ...extra });
  }

  config(...names) {
    return this.call("config", { names });
  }

  // -------------------------------------------------------------- frame

  /** `key` is "<NVR>-<channel or page>", or a tab of the old settings. */
  open(key) {
    clearTimeout(this.pairing);
    const first = this.entries[0];
    const cut = String(key ?? "").lastIndexOf("-");
    let page = null;
    if (cut > 0) page = { entry: key.slice(0, cut), what: key.slice(cut + 1) };
    else if (PAGES.some(([p]) => p === key)) page = { entry: first, what: key };
    else if (!this.panel.isNarrow || key) page = { entry: first, what: String(this.panel.cameras[0]?.channel ?? "storage") };
    if (page && !this.entries.includes(page.entry)) page = key && first ? { entry: first, what: "storage" } : null;
    this.page = page;
    this.render();
    if (page) this.load();
    else this.token = null;
    this.loadChannels();
  }

  get key() { return this.page ? `${this.page.entry}-${this.page.what}` : ""; }

  // Placeholders have the places and heights the page had when it was last open.

  get shapeKey() { return `${this.panel.isNarrow ? "n" : "w"}-${this.key}`; }

  keepShape() {
    const top = this.pane.getBoundingClientRect().top;
    const parts = [...this.pane.querySelectorAll("h3, .grp")].filter((el) => !el.parentElement.closest(".grp"));
    this.keep(this.shapeKey, parts.map((el) => {
      const r = el.getBoundingClientRect();
      return [el.tagName === "H3" ? 0 : 1, Math.round(r.top - top), Math.round(r.height)];
    }));
  }

  keep(key, value) {
    if (JSON.stringify(this.shapes[key]) === JSON.stringify(value)) return;
    this.shapes[key] = value;
    try {
      localStorage.setItem(SHAPES_KEY, JSON.stringify(this.shapes));
    } catch (err) { /* private mode */ }
  }

  placeholder() {
    const { entry, what } = this.page;
    const camera = /^\d+$/.test(what);
    const at = this.panel.cameras.findIndex((c) => c.entry_id === entry && String(c.channel) === what);
    const title = camera ? this.panel.names[at] ?? (this.channels[entry]?.[what - 1]?.title || `Channel ${what}`) : PAGES.find(([p]) => p === what)[2];
    const shape = this.shapes[this.shapeKey] ?? SHAPES[camera ? "camera" : what].flatMap(([top, height]) =>
      [...(top > FIRST ? [[0, top - 40, 40]] : []), [1, top, height]]);
    const end = shape.at(-1);
    return `<h2>${esc(title)}</h2><p class="about"><span class="sk skel">Channel 1 · connected</span></p>
      <div class="skel" role="status" aria-label="Loading" style="height:${end ? end[1] + end[2] - 62 : 0}px">${shape.map(([grp, top, height]) =>
        `<${grp ? "div" : "h3"} class="shape ${grp ? "grp" : ""}" style="top:${top}px;height:${height}px">${grp || height < 30 ? "" : `<span class="sk">Settings</span>`}</${grp ? "div" : "h3"}>`).join("")}</div>`;
  }

  render() {
    const p = this.panel;
    const scroll = p.$(".side")?.scrollTop ?? 0;
    const inside = p.isNarrow && this.page;
    p.setView("settings", `${p.head({ title: "Settings", back: inside ? "settings" : "" })}<main ${p.isNarrow ? "" : 'style="overflow:hidden"'}>${
      this.entries.length ? `<div class="set ${this.page ? "detail" : ""}"><nav class="side" aria-label="Settings"></nav><section class="pane"><div>${this.page ? this.placeholder() : ""}</div></section></div>`
        : `<div class="none"><b>No NVR connected</b>${this.appSettingsUrl ? `<a href="${esc(this.appSettingsUrl)}">App settings</a>` : ""}</div>`}</main>`,
      `?view=settings${this.page ? `&tab=${encodeURIComponent(this.key)}` : ""}`);
    this.pane = p.$(".pane > div");
    this.renderSide();
    const side = p.$(".side");
    if (side) side.scrollTop = scroll;
    const main = p.$("main");
    main.addEventListener("click", (e) => this.onClick(e));
    main.addEventListener("change", (e) => this.onChange(e));
    main.addEventListener("input", (e) => e.target.type === "range" && (e.target.closest("label").querySelector("small").textContent = LEVELS[e.target.value - 1]));
    main.addEventListener("submit", (e) => {
      e.preventDefault();
      this.apply(e.target);
    });
  }

  renderSide() {
    const side = this.panel.$(".side");
    if (!side) return;
    const many = this.entries.length > 1;
    const item = (key, icon, text, warn = "") => `<button data-pane="${esc(key)}" ${key === this.key ? 'aria-current="true"' : ""}>${this.icon(icon)}<span>${esc(text)}</span>${
      warn ? `<span class="warn">${esc(warn)}</span>` : ""}${this.icon("next").replace('class="i"', 'class="i chev"')}</button>`;
    side.innerHTML = this.entries.map((entry, n) => {
      const nvr = many ? ` ${n + 1}` : "";
      const known = this.channels[entry];
      const names = new Map(this.panel.cameras.map((c, i) => [`${c.entry_id}-${c.channel}`, this.panel.names[i]]));
      const used = known ? known.filter((c) => c.status !== "NoConfig") : this.panel.cameras.filter((c) => c.entry_id === entry).map((c) => ({ channel: c.channel, status: "Connected" }));
      const empty = known ? known.filter((c) => c.status === "NoConfig") : [];
      const line = (c) => item(`${entry}-${c.channel}`, "live", names.get(`${entry}-${c.channel}`) ?? (c.title || `Channel ${c.channel}`), c.status === "Connected" || c.status === "NoConfig" ? "" : "No picture");
      return `<h3>${many ? `NVR${nvr} cameras` : "Cameras"}</h3><div class="grpx">${used.map(line).join("")}</div>
        ${empty.length ? `<details ${empty.some((c) => String(c.channel) === this.page?.what && entry === this.page.entry) ? "open" : ""}><summary>${empty.length} empty ${empty.length > 1 ? "channels" : "channel"}</summary><div class="grpx">${empty.map(line).join("")}</div></details>` : !known && this.shapes[`empty-${entry}`] !== 0 ? `<div class="empty"><span class="sk skel">7 empty channels</span></div>` : ""}
        <h3>NVR${nvr}</h3><div class="grpx">${PAGES.map(([p, icon, text]) => item(`${entry}-${p}`, icon, text)).join("")}
        ${this.appSettingsUrl && n === this.entries.length - 1 ? `<a href="${esc(this.appSettingsUrl)}">${this.icon("settings")}<span>App settings</span></a>` : ""}</div>`;
    }).join("");
  }

  async loadChannels(force = false) {
    await Promise.all(this.entries.map(async (entry) => {
      if (this.channels[entry] && !force) return;
      try {
        const [titles, cfg] = await Promise.all([
          this.panel.call("query", { entry_id: entry, msg: 1048, name: "ChannelTitle" }),
          this.panel.call("config", { entry_id: entry, names: ["NetWork.ChnStatus"] }),
        ]);
        const status = ok(cfg["NetWork.ChnStatus"]) ? cfg["NetWork.ChnStatus"] : [];
        this.channels[entry] = (titles.ChannelTitle || []).map((t, i) => ({
          channel: i + 1, title: String(t).trim(), status: status[i]?.Status ?? "Connected", res: status[i]?.CurRes ?? "",
        }));
        this.keep(`empty-${entry}`, this.channels[entry].filter((c) => c.status === "NoConfig").length);
      } catch (err) { /* the page itself says so */ }
    }));
    if (this.panel.view === "settings") this.renderSide();
  }

  async load() {
    clearTimeout(this.pairing);
    const token = (this.token = Symbol("load"));
    this.cfg = {};
    const { what } = this.page;
    try {
      const html = await (/^\d+$/.test(what) ? this.cameraPage(Number(what)) : this[`${what}Page`]());
      if (token !== this.token) return;
      this.pane.innerHTML = html;
      this.keepShape();
      if (what === "advanced") this.loadRaw();
    } catch (err) {
      if (token === this.token) this.pane.innerHTML = `<div class="none"><b>The NVR does not answer</b>${esc(err.message)}</div>`;
    }
  }

  // ------------------------------------------------------------- saving

  /** One change of a config, after those before it. `change` edits a copy. */
  save(name, change) {
    const { cfg } = this;
    const { entry } = this.page;
    const job = this.queue.then(async () => {
      const next = clone(cfg[name]);
      cfg[name] = await this.panel.call("config_set", { entry_id: entry, name, value: change(next) ?? next });
      return cfg[name];
    });
    this.queue = job.catch(() => {});
    return job;
  }

  /** Runs an action with its button busy; what went wrong is a toast. */
  async run(el, job, done = "Saved to the NVR") {
    el?.classList.add("busy");
    try {
      const text = await job();
      if (text !== false) this.panel.toast(typeof text === "string" ? text : done);
      return true;
    } catch (err) {
      this.panel.toast(`Not saved: ${err.message}`, true);
      return false;
    } finally {
      el?.classList.remove("busy");
    }
  }

  onChange(e) {
    const el = e.target;
    const d = el.dataset;
    if (d.hk) {
      this.homekitSet({ [d.hk]: el.type === "checkbox" ? el.checked : el.value });
      return;
    }
    const name = el.closest("[data-cfg]")?.dataset.cfg;
    if (!name || !d.path) return;
    const { cfg } = this;
    this.run(null, () => {
      const value = read(el, getPath(cfg[name], d.path));
      return this.save(name, (c) => {
        setPath(c, d.path, value);
        if (name.startsWith("fVideo.Volume")) c.RightVolume = value;
      });
    }).then((saved) => el.isConnected && !saved && put(el, getPath(cfg[name], d.path)));
  }

  onClick(e) {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.pane) this.open(d.pane);
    else if (d.rec) this.setRecord(b, d.rec);
    else if (d.do) this[`do_${d.do}`]?.(b, d);
  }

  /**
   * A dialog; `body` is form fields. With `job`, that runs before it closes and
   * its error shows in the dialog. Resolves to whether it was confirmed.
   */
  dialog({ title, text = "", body = "", confirm = "OK", red = false, wide = false, typed = null, job = null, ready = null }) {
    return new Promise((resolve) => {
      const el = document.createElement("dialog");
      el.className = wide ? "wide" : "";
      el.innerHTML = `<form><h2>${esc(title)}</h2>${text ? `<p>${text}</p>` : ""}${body}
        ${typed ? `<label class="fld">Type ${esc(typed)} to confirm<input name="typed" autocomplete="off" autocapitalize="characters"></label>` : ""}
        <p class="err" role="alert"></p><div class="dlgb"><button type="button" class="btn">Cancel</button><button class="btn ${red ? "des" : "pri"}">${esc(confirm)}</button></div></form>`;
      const formEl = el.firstElementChild;
      const [cancel, submit] = el.querySelectorAll(".dlgb button");
      let result = false;
      cancel.onclick = () => el.close();
      formEl.onsubmit = async (e) => {
        e.preventDefault();
        const error = el.querySelector(".err");
        error.textContent = "";
        submit.disabled = true;
        try {
          if (typed && formEl.typed.value !== typed) throw new Error(`Type ${typed} exactly.`);
          await job?.(formEl);
          result = true;
          el.close();
        } catch (err) {
          error.textContent = err.message;
          submit.disabled = false;
        }
      };
      el.onclose = () => {
        el.remove();
        resolve(result);
      };
      this.panel.$(".app").append(el);
      ready?.(formEl);
      el.showModal();
    });
  }

  // ------------------------------------------------------------- camera

  async cameraPage(channel) {
    const i = channel - 1;
    const names = [`Record.[${i}]`, ...DETECTIONS.map(([n]) => `${n}.[${i}]`), `NetWork.RemoteDeviceV3.[${i}]`, `AVEnc.VideoWidget.[${i}]`, `Camera.Param.[${i}]`, `fVideo.Volume.[${i}]`];
    const { entry } = this.page;
    const [cfg, work, homekit] = await Promise.all([
      this.config(...names),
      this.call("query", { msg: 1020, name: "WorkState" }).catch(() => ({})),
      this.panel.call("homekit").catch(() => null),
      this.loadChannels(),
    ]);
    this.cfg = cfg;
    this.homekit = homekit;
    const get = (n) => cfg[`${n}.[${i}]`];
    const ch = this.channels[entry]?.[i] ?? { title: "", status: "", res: "" };
    const rate = work.WorkState?.ChannelState?.[i]?.Bitrate;
    const at = this.panel.cameras.findIndex((c) => c.entry_id === entry && c.channel === channel);
    const state = { Connected: "connected", NoConfig: "empty" }[ch.status] ?? "no picture";
    const chev = this.icon("next").replace('class="i"', 'class="i chev"');

    const handler = (extra) => [
      ...extra,
      F("EventHandler.RecordEnable", "Record", "bool"),
      F("EventHandler.RecordLatch", "Keep recording for", "int", { min: 10, max: 300, unit: "s" }),
      F("EventHandler.MessageEnable", "Push to the XMeye app", "bool"),
      F("EventHandler.MailEnable", "E-mail", "bool"),
      F("EventHandler.SnapEnable", "Snapshot", "bool"),
      F("EventHandler.BeepEnable", "Beep on the NVR", "bool"),
      F("EventHandler.EventLatch", "Wait between alarms", "int", { min: 0, max: 600, unit: "s" }),
    ];
    const level = F("Level", "Sensitivity", "level");
    const detect = DETECTIONS.map(([n, text, hint]) => rows(`${n}.[${i}]`, get(n), [F("Enable", text, "bool", { hint }), ...(text === "Motion" ? [level] : [])]));
    const then = DETECTIONS.map(([n, text]) => ok(get(n)) ? more(text, rows(`${n}.[${i}]`, get(n), handler(text === "Motion" ? [] : [level])), "", chev) : "");

    const remote = get("NetWork.RemoteDeviceV3");
    const connection = `<label class="fr">${label("Name")}<input type="text" data-title value="${esc(ch.title)}" maxlength="31" autocomplete="off"></label>` + (ok(remote) ? [
      F("Decoder.0.IPAddress", "Address"),
      F("Decoder.0.Port", "Port", "int", { min: 1, max: 65535 }),
      F("Decoder.0.Protocol", "Protocol", "select", { options: [["ONVIF", "ONVIF"], ["RTSP", "RTSP"], ["NETIP", "NETIP (Xiongmai)"]] }),
      F("Decoder.0.UserName", "User"),
      F("Decoder.0.PassWord", "Password", "password"),
      F("Decoder.0.StreamType", "Stream", "select", { options: [["MAIN", "Main"], ["SUB", "Sub"]] }),
      F("Enable", "Channel on", "bool"),
    ].map((f) => row(f, remote)).join("") : "");

    return `<h2>${esc(at >= 0 ? this.panel.names[at] : ch.title || `Channel ${channel}`)}</h2>
      <p class="about num">Channel ${channel} · ${state}${ch.res ? ` · ${esc(ch.res)}` : ""}${rate ? ` · ${perDay(rate).toFixed(0)} GB a day` : ""}</p>
      <div class="recs">${this.recordRows(get("Record"))}</div>
      ${group("Detection", detect.join(""))}
      ${group("When something is detected", then.join(""), `Motion areas and hours: Advanced, Detect.MotionDetect.[${i}].`)}
      <div class="hks">${this.homekitRows()}</div>
      ${group("Picture", rows(`Camera.Param.[${i}]`, get("Camera.Param"), [
        F("DayNightColor", "Day and night", "hexselect", { options: [[1, "Automatic"], [0, "Colour"], [2, "Black and white"]] }),
        F("PictureFlip", "Flip", "hexbool"),
        F("PictureMirror", "Mirror", "hexbool"),
        F("BLCMode", "Backlight compensation", "hexbool"),
        F("RejectFlicker", "Reduce flicker", "hexbool"),
        F("Day_nfLevel", "Noise reduction by day", "int", { min: 0, max: 5 }),
        F("Night_nfLevel", "Noise reduction at night", "int", { min: 0, max: 5 }),
        F("AeSensitivity", "Exposure sensitivity", "int", { min: 0, max: 10 }),
      ]), "Not every camera accepts these from the NVR.")}
      ${group("Text and sound", rows(`AVEnc.VideoWidget.[${i}]`, get("AVEnc.VideoWidget"), [
        F("ChannelTitleAttribute.EncodeBlend", "Name in the recording", "bool"),
        F("TimeTitleAttribute.EncodeBlend", "Time in the recording", "bool"),
        F("ChannelTitleAttribute.PreviewBlend", "Name on the NVR screen", "bool"),
        F("TimeTitleAttribute.PreviewBlend", "Time on the NVR screen", "bool"),
      ]) + rows(`fVideo.Volume.[${i}]`, get("fVideo.Volume"), [F("LeftVolume", "Volume", "int", { min: 0, max: 100 })]))}
      ${form("connection", "Connection", connection, "The name shows everywhere: here, in Home Assistant, Apple Home and on the NVR's screen. A new address or login reconnects the camera.")}`;
  }

  get recordName() { return `Record.[${this.page.what - 1}]`; }

  recordRows(rec) {
    if (!ok(rec)) return "";
    const mode = recordMode(rec);
    const modes = [["always", "Always"], ["motion", "On motion"], ...(allWeek(rec) == null ? [["schedule", "Schedule"]] : []), ["off", "Off"]];
    return group("Recording", `<div class="fr rec3">${label("Record")}<div class="seg">${modes.map(([k, l]) => `<button data-rec="${k}" aria-pressed="${k === mode}">${l}</button>`).join("")}</div></div>
      ${rows(this.recordName, rec, [
        F("PreRecord", "Start before the event", "int", { min: 0, max: 30, unit: "s" }),
        F("PacketLength", "File length", "int", { min: 1, max: 120, unit: "min" }),
        F("Redundancy", "Second copy on another disk", "bool"),
      ])}${action("Weekly schedule…", "schedule")}${action("Use these for all cameras…", "copy")}`, {
      always: "Everything is kept until the disk is full.",
      motion: "Only movement is kept, so the disk lasts longer.",
      schedule: "What is kept depends on the day and the hour.",
      off: "Live video still works. Nothing is kept.",
    }[mode]);
  }

  redrawRecord() {
    const box = this.pane.querySelector(".recs");
    if (box) box.innerHTML = this.recordRows(this.cfg[this.recordName]);
  }

  async setRecord(b, mode) {
    await this.run(b, () => this.save(this.recordName, (rec) => withMode(rec, mode)));
    this.redrawRecord();
  }

  async do_schedule() {
    const rec = this.cfg[this.recordName];
    const saved = await this.dialog({
      title: "Weekly schedule", wide: true, confirm: "Save",
      text: "Always records the whole period. Motion and Alarm record only when something happens in it.",
      body: `<div class="presets">${[["Always", 7], ["Only on motion", 6], ["Nothing", 0]].map(([l, m]) => `<button type="button" class="btn" data-preset="${m}">${l}</button>`).join("")}</div>${schedHtml(rec)}`,
      ready: (root) => root.addEventListener("click", (e) => {
        const { more: day, preset } = e.target.dataset;
        if (day) {
          const next = root.querySelector(`.slot[hidden][data-day="${day}"]`);
          if (!next) return;
          next.hidden = false;
          next.querySelector("[data-on]").checked = true;
        } else if (preset) {
          root.querySelectorAll(".slot").forEach((el) => {
            const on = el.dataset.slot === "0" && preset !== "0";
            el.hidden = el.dataset.slot !== "0";
            el.querySelector("[data-on]").checked = on;
            el.querySelector("[data-from]").value = "00:00";
            el.querySelector("[data-to]").value = "23:59";
            el.querySelectorAll("[data-bit]").forEach((x) => (x.checked = on && !!(preset & x.dataset.bit)));
          });
        }
      }),
      job: async (root) => {
        const value = collectSched(root, rec);
        await this.save(this.recordName, (now) => ({ ...now, TimeSection: value.TimeSection, Mask: value.Mask, RecordMode: value.RecordMode }));
      },
    });
    if (!saved) return;
    this.panel.toast("Saved to the NVR");
    this.redrawRecord();
  }

  async do_copy(b) {
    const { entry, what } = this.page;
    const targets = (this.channels[entry] ?? []).filter((c) => c.status !== "NoConfig" && String(c.channel) !== what);
    const value = this.cfg[this.recordName];
    if (!targets.length || !(await this.dialog({
      title: "Use for all cameras?", confirm: "Replace",
      text: `The recording settings of the other ${targets.length} ${targets.length > 1 ? "cameras are" : "camera is"} replaced.`,
    }))) return;
    this.run(b, async () => {
      for (const c of targets) {
        const name = `Record.[${c.channel - 1}]`;
        const now = (await this.panel.call("config", { entry_id: entry, names: [name] }))[name];
        if (!ok(now)) throw new Error(`${c.title || `Channel ${c.channel}`}: ${now?.error ?? "no answer"}`);
        await this.panel.call("config_set", { entry_id: entry, name, value: { ...now, ...value } });
      }
      return `Copied to ${targets.length} ${targets.length > 1 ? "cameras" : "camera"}`;
    });
  }

  async apply_connection(root) {
    const i = this.page.what - 1;
    const { entry } = this.page;
    const name = `NetWork.RemoteDeviceV3.[${i}]`;
    const old = this.cfg[name];
    const title = root.querySelector("[data-title]").value.trim();
    const renamed = title !== (this.channels[entry]?.[i]?.title ?? "");
    const value = ok(old) ? collect(root, old) : null;
    const moved = value && JSON.stringify(value) !== JSON.stringify(old);
    if (!renamed && !moved) return "Nothing to change";
    if (moved && !(await this.dialog({ title: "Reconnect this camera?", text: "It uses the new connection details. The picture stops for a few seconds.", confirm: "Reconnect" }))) return false;
    if (moved) await this.save(name, () => value);
    if (renamed) await this.call("titles_set", { titles: { [i + 1]: title } });
    // the cameras reload on the server
    setTimeout(async () => {
      await this.panel.reloadCameras();
      this.loadChannels(true);
    }, 5000);
    return renamed ? "Saved. The new name shows in a few seconds." : "Saved to the NVR";
  }

  // --------------------------------------------------------- Apple Home

  get homekitCamera() {
    return this.homekit?.cameras.find((c) => c.entry_id === this.page.entry && String(c.channel) === this.page.what);
  }

  homekitRows() {
    clearTimeout(this.pairing);
    const hk = this.homekit;
    const cam = this.homekitCamera;
    if (!cam) return "";
    if (cam.enabled && !cam.paired) this.pairing = setTimeout(() => this.pollPairing(), PAIRING_EVERY);
    return group("Apple Home", sw("Show in Apple Home", cam.enabled, 'data-hk="enabled"') + (!cam.enabled ? "" : `
      ${cam.paired ? info("Pairing", "Paired") : `<div class="fr">${label("Pairing code", "Home app: Add Accessory, More options")}<span class="code">${esc(cam.pin)}</span></div>`}
      ${pick("Quality", [["main", "Full resolution"], ["sub", "Low bandwidth"]], cam.stream, 'data-hk="stream"')}
      ${sw("Open faster", cam.preload, 'data-hk="preload"', "Keeps the stream running; uses more CPU")}
      ${cam.paired ? action("Unpair…", "unpair", true) : ""}`),
      !hk.available ? "Not available on this computer." : hk.error ? esc(hk.error) : cam.enabled ? `Runs on port ${esc(hk.port)}. Full resolution of an H.265 camera is converted to 1080p H.264.` : "");
  }

  redrawHomekit() {
    const box = this.pane?.querySelector(".hks");
    if (box && this.page) box.innerHTML = this.homekitRows();
  }

  async homekitSet(change) {
    await this.run(null, async () => {
      this.homekit = await this.panel.call("homekit_set", { key: this.homekitCamera.key, ...change });
    }, "Saved");
    this.redrawHomekit();
  }

  async do_unpair() {
    if (await this.dialog({ title: "Unpair this camera?", text: "Apple Home loses it until you add it again with its code.", confirm: "Unpair", red: true })) this.homekitSet({ reset: true });
  }

  /** Waits for the Home app to pair. */
  async pollPairing() {
    const { token } = this;
    let next = null;
    try {
      next = document.hidden ? null : await this.panel.call("homekit");
    } catch (err) { /* next time */ }
    if (token !== this.token) return;
    if (next && JSON.stringify(next) !== JSON.stringify(this.homekit)) {
      this.homekit = next;
      this.redrawHomekit();
    } else this.pairing = setTimeout(() => this.pollPairing(), PAIRING_EVERY);
  }

  // ------------------------------------------------------------ storage

  async storagePage() {
    const [disks, work, cfg] = await Promise.all([
      this.call("query", { msg: 1020, name: "StorageInfo" }),
      this.call("query", { msg: 1020, name: "WorkState" }).catch(() => ({})),
      this.config("General.General", "General.AutoMaintain", "Storage.StorageLowSpace", "Storage.StorageNotExist", "Storage.StorageFailure", "Record"),
      this.loadChannels(),
    ]);
    this.cfg = cfg;
    const { entry } = this.page;
    const parts = (disks.StorageInfo || []).flatMap((d, disk) => (d.Partition || []).map((p, part) => ({
      disk, part, alone: d.Partition.length === 1, good: p.Status === 0, status: p.Status,
      total: hexNum(p.TotalSpace) / 1024, free: hexNum(p.RemainSpace) / 1024, oldest: p.OldStartTime, newest: p.NewEndTime,
    }))).filter((p) => p.total);
    const total = parts.reduce((a, p) => a + p.total, 0);
    const free = parts.reduce((a, p) => a + p.free, 0);
    const oldest = parts.map((p) => p.oldest).filter((t) => t && !t.startsWith("0000")).sort()[0];
    const days = oldest ? (Date.now() - new Date(oldest.replace(" ", "T"))) / 864e5 : null;
    const cams = this.panel.cameras.map((c, i) => ({ ...c, short: this.panel.names[i] })).filter((c) => c.entry_id === entry)
      .map((c) => ({ name: c.short, rate: perDay(work.WorkState?.ChannelState?.[c.channel - 1]?.Bitrate || 0), always: ok(cfg.Record) && cfg.Record[c.channel - 1] && recordMode(cfg.Record[c.channel - 1]) === "always" }))
      .sort((a, b) => b.rate - a.rate);
    const all = cams.reduce((a, c) => a + c.rate, 0);
    const colour = (n) => `hsl(212 ${Math.max(20, 78 - n * 8)}% ${Math.min(72, 46 + n * 4)}%)`;
    const top = cams.slice(0, 2);
    const share = all ? top.reduce((a, c) => a + c.rate, 0) / all : 0;
    const advice = cams.length > 3 && share > 0.4 && top.every((c) => c.always)
      ? `${esc(top[0].name)} and ${esc(top[1].name)} make ${Math.round(share * 100)}% of the video. Recording them on motion only would keep more days.` : "";
    const chev = this.icon("next").replace('class="i"', 'class="i chev"');
    const alarms = [
      ["Storage.StorageLowSpace", "Disk almost full", [F("LowerLimit", "Below", "int", { min: 1, max: 99, unit: "% free" })]],
      ["Storage.StorageFailure", "Disk error", []],
      ["Storage.StorageNotExist", "No disk", []],
    ].filter(([n]) => ok(cfg[n]));
    return `<h2>Storage</h2><p class="about">${!parts.length ? "No disk" : parts.every((p) => p.good) ? "Healthy" : "A disk reports a problem"}</p>
      ${parts.length ? `<div class="grp pad"><div class="big num">${days == null ? "Empty" : `${days < 10 ? days.toFixed(1) : days.toFixed(0)} days`}</div>
        <p class="num">of recordings on ${total.toFixed(0)} GB${free >= 1 ? `, ${free.toFixed(0)} GB free` : ""}.${oldest ? ` The oldest is from ${esc(oldest.slice(0, 16))}.` : ""}</p>
        ${all ? `<div class="disk" aria-hidden="true">${cams.map((c, n) => `<i style="flex:${c.rate};background:${colour(n)}"></i>`).join("")}</div>
          ${cams.map((c, n) => `<div class="fr"><span class="dot" style="background:${colour(n)}"></span><span>${esc(c.name)}</span><span class="v num">${c.rate.toFixed(1)} GB a day</span></div>`).join("")}` : ""}</div>
        ${advice ? `<p class="ft">${advice}</p>` : ""}` : ""}
      ${group("When the disk is full", rows("General.General", cfg["General.General"], [F("OverWrite", "Then", "select", { options: [["OverWrite", "Replace the oldest"], ["StopRecord", "Stop recording"]] })])
        + rows("General.AutoMaintain", cfg["General.AutoMaintain"], [F("AutoDeleteFilesDays", "Delete recordings after", "int", { min: 0, max: 365, unit: "days", hint: "0 keeps them until the disk is full" })]))}
      ${group("Warnings", alarms.map(([n, text]) => rows(n, cfg[n], [F("Enable", text, "bool")])).join("")
        + alarms.map(([n, text, extra]) => more(`${text}: what to do`, rows(n, cfg[n], [...extra, F("EventHandler.MessageEnable", "Push to the XMeye app", "bool"), F("EventHandler.MailEnable", "E-mail", "bool"), F("EventHandler.BeepEnable", "Beep on the NVR", "bool")]), "", chev)).join(""))}
      ${group("Disks", parts.map((p) => {
        const name = `Disk ${p.disk + 1}${p.alone ? "" : `, part ${p.part + 1}`}`;
        return `<div class="fr">${label(name, `${p.oldest} to ${p.newest}`)}<span class="v num ${p.good ? "" : "err"}">${p.total.toFixed(0)} GB${p.good ? "" : `, status ${esc(p.status)}`}</span></div>
          <button class="fr act red" data-do="format" data-disk="${p.disk}" data-part="${p.part}"><span>Erase ${esc(name.toLowerCase())}…</span></button>`;
      }).join(""))}`;
  }

  async do_format(b, d) {
    const done = await this.dialog({
      title: `Erase disk ${Number(d.disk) + 1}?`, text: "Every recording on it is deleted. This can't be undone.", confirm: "Erase", red: true, typed: "FORMAT",
      job: () => this.call("disk_format", { disk: Number(d.disk), partition: Number(d.part) }),
    });
    if (!done) return;
    this.panel.toast("The disk is erased");
    this.load();
  }

  // ------------------------------------------------------------ network

  async networkPage() {
    const cfg = (this.cfg = await this.config(
      "NetWork.NetCommon", "NetWork.NetDHCP", "NetWork.NetDNS", "NetWork.RTSP", "NetWork.Upnp", "NetWork.Nat", "NetWork.PMS", "NetWork.NetEmail"
    ));
    const common = cfg["NetWork.NetCommon"];
    const dhcp = this.dhcp;
    const port = { min: 1, max: 65535 };
    const mail = cfg["NetWork.NetEmail"];
    return `<h2>Network</h2><p class="about">The NVR's own connection</p>
      ${ok(common) ? form("address", "Address", (dhcp ? sw("Automatic (DHCP)", dhcp.Enable, "data-dhcp") : "") + [
        F("HostIP", "IP address", "ip"),
        F("Submask", "Subnet mask", "ip"),
        F("GateWay", "Router", "ip"),
        F("TCPPort", "Media port", "int", { ...port, hint: "XMeye and this app" }),
        F("HttpPort", "Web port", "int", port),
        F("UDPPort", "UDP port", "int", port),
        F("TCPMaxConn", "Most connections", "int", { min: 1, max: 32 }),
        F("TransferPlan", "When the network is slow", "select", { options: [["Quality", "Keep quality"], ["Fluency", "Keep it smooth"], ["AutoAdapt", "Automatic"]] }),
        F("HostName", "Host name"),
      ].map((f) => row(f, common)).join(""), "A wrong address makes the NVR reachable only from its own screen. With DHCP, reserve the address on your router so it stays the same.") : ""}
      ${group("DNS", rows("NetWork.NetDNS", cfg["NetWork.NetDNS"], [F("Address", "First server", "ip"), F("SpareAddress", "Second server", "ip")]))}
      ${group("Live video", rows("NetWork.RTSP", cfg["NetWork.RTSP"], [F("IsServer", "RTSP server", "bool"), F("Server.Port", "RTSP port", "int", port)]), "Needed for live video here and in Home Assistant. They follow when you change the port.")}
      ${group("Outside access", rows("NetWork.Nat", cfg["NetWork.Nat"], [F("NatEnable", "XMeye cloud", "bool", { hint: "Needed by the XMeye phone app" })])
        + rows("NetWork.Upnp", cfg["NetWork.Upnp"], [F("Enable", "Open router ports (UPnP)", "bool")]), "Off is safer.")}
      ${group("Notifications", rows("NetWork.PMS", cfg["NetWork.PMS"], [F("Enable", "Alarms to the XMeye app", "bool"), F("PushInterval", "At most every", "int", { min: 0, unit: "s" })]))}
      ${ok(mail) ? form("email", "E-mail", [
        F("Enable", "Send alarm e-mails", "bool"),
        F("MailServer.Name", "Mail server"),
        F("Port", "Port", "int", port),
        F("UseSSL", "SSL", "bool"),
        F("MailServer.UserName", "User"),
        F("MailServer.Password", "Password", "password"),
        F("SendAddr", "From"),
        F("Recievers", "To", "list", { hint: "Commas between addresses" }),
        F("Title", "Subject"),
      ].map((f) => row(f, mail)).join("")) : ""}`;
  }

  get dhcp() {
    const list = this.cfg["NetWork.NetDHCP"];
    return Array.isArray(list) ? list.find((x) => x.Interface === "eth0") : null;
  }

  async apply_address(root) {
    const value = collect(root, this.cfg["NetWork.NetCommon"]);
    const auto = root.querySelector("[data-dhcp]")?.checked;
    if (!(await this.dialog({
      title: "Change the NVR's address?", confirm: "Change", red: true,
      text: `The NVR ${auto ? "gets its address by DHCP" : `moves to ${esc(hexToIp(value.HostIP))}`}, media port ${esc(value.TCPPort)}. This app and Home Assistant follow. If the address is wrong for your network, only the NVR's own screen can reach it.`,
    }))) return false;
    const res = await this.call("network_set", { value, ...(this.dhcp ? { dhcp: !!auto } : {}) });
    this.cfg["NetWork.NetCommon"] = value;
    if (this.dhcp) this.dhcp.Enable = !!auto;
    return res.moved ? `Changed. Connecting to ${res.host}…` : "Saved to the NVR";
  }

  async apply_email(root) {
    const value = collect(root, this.cfg["NetWork.NetEmail"]);
    await this.save("NetWork.NetEmail", () => value);
    return "Saved to the NVR";
  }

  apply(root) {
    this.run(root.querySelector(".apply .btn"), () => this[`apply_${root.dataset.form}`](root));
  }

  // ------------------------------------------------------------- system

  async systemPage() {
    const [sys, time, langs, cfg] = await Promise.all([
      this.call("query", { msg: 1020, name: "SystemInfo" }),
      this.call("time"),
      this.call("query", { msg: 1360, name: "MultiLanguage" }).catch(() => ({})),
      this.config("General.General", "General.Location", "General.AutoMaintain", "System.TimeZone", "NetWork.NetNTP", "NetWork.OnlineUpgrade"),
    ]);
    this.cfg = cfg;
    const si = sys.SystemInfo || {};
    const loc = cfg["General.Location"];
    const gen = cfg["General.General"];
    const zones = [];
    for (let h = -12; h <= 14; h++) zones.push([-h * 60, `UTC${h >= 0 ? "+" : "−"}${Math.abs(h)}`]);
    const hours = Array.from({ length: 24 }, (_, h) => [h, `${String(h).padStart(2, "0")}:00`]);
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((m, i) => [i + 1, m]);
    const dst = (p, text) => [
      F(`${p}.Month`, `${text}: month`, "select", { options: months }),
      F(`${p}.Day`, "Day", "int", { min: 1, max: 31 }),
      F(`${p}.Hour`, "Hour", "int", { min: 0, max: 23 }),
    ];
    const chev = this.icon("next").replace('class="i"', 'class="i chev"');
    return `<h2>Time and system</h2><p class="about">${esc(si.HardWare ?? "NVR")}</p>
      ${group("Time", `<div class="fr">${label("NVR clock", `This computer: ${time.here}`)}<span class="v num" data-clock>${esc(time.nvr)}</span></div>
        ${action("Match this computer's clock", "clock")}
        ${rows("System.TimeZone", cfg["System.TimeZone"], [F("timeMin", "Time zone", "select", { options: zones })])}
        ${rows("General.Location", loc, [
          F("DSTRule", "Summer time", "select", { options: [["On", "On"], ["Off", "Off"]] }),
          F("DateFormat", "Date", "select", { options: [["YYMMDD", "Year-month-day"], ["MMDDYY", "Month-day-year"], ["DDMMYY", "Day-month-year"]] }),
          F("TimeFormat", "Clock", "select", { options: [["24", "24 hours"], ["12", "12 hours"]] }),
        ])}
        ${ok(loc) && loc.DSTStart ? more("Summer time dates", rows("General.Location", loc, [...dst("DSTStart", "Starts"), ...dst("DSTEnd", "Ends")]), "", chev) : ""}
        ${rows("NetWork.NetNTP", cfg["NetWork.NetNTP"], [F("Enable", "Set from the internet (NTP)", "bool")])}
        ${ok(cfg["NetWork.NetNTP"]) ? more("Time server", rows("NetWork.NetNTP", cfg["NetWork.NetNTP"], [
          F("Server.Name", "Server", "text", { hint: "Such as pool.ntp.org" }),
          F("Server.Port", "Port", "int", { min: 1, max: 65535 }),
          F("UpdatePeriod", "Every", "int", { min: 1, max: 65535, unit: "min" }),
        ]), "", chev) : ""}`)}
      ${group("NVR", rows("General.General", gen, [F("MachineName", "Name")])
        + rows("General.AutoMaintain", cfg["General.AutoMaintain"], [
          F("AutoRebootDay", "Restart automatically", "select", { options: [["Never", "Never"], ["Everyday", "Every day"], ...WEEKDAYS.map((d) => [d, `Every ${d}`])] }),
          F("AutoRebootHour", "At", "select", { options: hours }),
        ])
        + info("Firmware", si.SoftWareVersion ?? "?") + info("Built", si.BuildTime ?? "?") + info("Channels", `${si.DigChannel ?? "?"} IP`)
        + rows("NetWork.OnlineUpgrade", cfg["NetWork.OnlineUpgrade"], [F("Enable", "Online updates", "bool"), F("AutoCheck", "Check for updates", "bool")]))}
      ${group("NVR screen", rows("General.Location", loc, [
          F("Language", "Language", "select", { options: (langs.MultiLanguage || []).map((l) => [l, l]) }),
          F("VideoFormat", "Video standard", "select", { options: [["PAL", "PAL (Europe)"], ["NTSC", "NTSC"]] }),
        ]) + rows("General.General", gen, [F("VideoOutPut", "Output", "select", { options: [["Auto", "Automatic"]] })]))}
      <h3></h3>${group("", action("Restart NVR…", "reboot", true))}`;
  }

  do_clock(b) {
    this.run(b, async () => {
      const t = await this.call("time_set");
      const el = this.pane.querySelector("[data-clock]");
      if (el) el.textContent = t.nvr;
    }, "NVR clock set");
  }

  async do_reboot() {
    if (await this.dialog({
      title: "Restart the NVR?", text: "Recording and live video stop for about a minute.", confirm: "Restart", red: true, job: () => this.call("reboot"),
    })) this.panel.toast("The NVR is restarting");
  }

  // -------------------------------------------------------------- users

  async usersPage() {
    const u = (this.users = await this.call("users"));
    const chev = this.icon("next").replace('class="i"', 'class="i chev"');
    const act = (user, what, text, red = false) => `<button class="fr act ${red ? "red" : ""}" data-do="${what}" data-user="${esc(user.Name)}"><span>${text}</span></button>`;
    return `<h2>Users</h2><p class="about">Who can log in to the NVR</p>
      ${group("", u.users.map((x) => more(x.Name, act(x, "password", "Change password…") + act(x, "rights", "Rights…")
        + (x.Name === u.me || x.Reserved ? "" : act(x, "remove", "Delete…", true)), [x.Group, x.Memo, x.Name === u.me ? "used by this app" : ""].filter(Boolean).join(", "), chev)).join("")
        + action("Add user…", "adduser"), "A new password for the user this app logs in with is used by the app and Home Assistant too.")}`;
  }

  async do_password(b, { user }) {
    const field = (name, text, auto) => `<label class="fld">${text}<input type="password" name="${name}" autocomplete="${auto}"></label>`;
    if (await this.dialog({
      title: `Password of ${user}`, confirm: "Change",
      body: field("old", "Current password", "current-password") + field("next", "New password", "new-password") + field("again", "New password again", "new-password"),
      job: async (f) => {
        if (f.next.value !== f.again.value) throw new Error("The new passwords differ.");
        await this.call("user_password", { user, old: f.old.value, new: f.next.value });
      },
    })) this.panel.toast(user === this.users.me ? "Password changed. The app reconnects with it." : "Password changed");
  }

  async do_rights(b, d) {
    const user = this.users.users.find((x) => x.Name === d.user);
    const have = new Set(user.AuthorityList || []);
    const saved = await this.dialog({
      title: `Rights of ${user.Name}`, wide: true, confirm: "Save",
      body: `<div class="rights">${this.users.rights.map((r) => `<label><input type="checkbox" value="${esc(r)}" ${have.has(r) ? "checked" : ""}>${esc(r)}</label>`).join("")}</div>`,
      job: (f) => this.call("user_modify", { user: user.Name, rights: [...f.querySelectorAll("input:checked")].map((x) => x.value) }),
    });
    if (!saved) return;
    this.panel.toast("Saved to the NVR");
    this.load();
  }

  async do_remove(b, { user }) {
    if (!(await this.dialog({
      title: `Delete ${user}?`, text: "Apps that log in as this user stop working.", confirm: "Delete", red: true, job: () => this.call("user_delete", { user }),
    }))) return;
    this.panel.toast(`${user} is deleted`);
    this.load();
  }

  async do_adduser() {
    if (!(await this.dialog({
      title: "Add user", confirm: "Add",
      body: `<label class="fld">Name<input name="user" maxlength="31" autocomplete="off" autocapitalize="off"></label>
        <label class="fld">Password<input type="password" name="pass" autocomplete="new-password"></label>
        <label class="fld">Password again<input type="password" name="again" autocomplete="new-password"></label>
        <label class="fld">Group<select name="group">${this.users.groups.map((g) => `<option>${esc(g.Name)}</option>`).join("")}</select></label>
        <label class="fld">Note<input name="memo" autocomplete="off"></label>`,
      job: async (f) => {
        const name = f.user.value.trim();
        if (!name) throw new Error("Enter a name.");
        if (f.pass.value !== f.again.value) throw new Error("The passwords differ.");
        await this.call("user_add", { name, password: f.pass.value, group: f.group.value, memo: f.memo.value });
      },
    }))) return;
    this.panel.toast("User added");
    this.load();
  }

  // ----------------------------------------------------------- advanced

  async advancedPage() {
    await this.loadChannels();
    const channels = this.channels[this.page.entry] ?? [];
    this.raw ??= "General.General";
    return `<h2>Advanced</h2><p class="about">Every raw setting the NVR has</p>
      ${form("raw", "", `<label class="fr">${label("Setting")}<input type="text" class="advname" list="xm-known" value="${esc(this.raw)}" autocomplete="off" autocapitalize="off" spellcheck="false" data-raw></label>
        <datalist id="xm-known">${KNOWN.flatMap((n) => (n.endsWith(".[n]") ? channels.map((c) => n.replace("[n]", `[${c.channel - 1}]`)) : [n])).map((o) => `<option value="${esc(o)}">`).join("")}</datalist>
        ${action("Load", "raw").replace("<button", '<button type="button"')}
        <textarea class="json" spellcheck="false" aria-label="Value, as JSON"></textarea>`,
        "The configuration as the NVR keeps it. Stored passwords show as •••• and stay when left so. Not every setting can be changed.")}`;
  }

  async loadRaw() {
    const area = this.pane.querySelector(".json");
    this.raw = this.pane.querySelector("[data-raw]").value.trim();
    try {
      area.value = JSON.stringify((await this.config(this.raw))[this.raw], null, 2);
    } catch (err) {
      area.value = "";
      this.panel.toast(err.message, true);
    }
  }

  do_raw() { this.loadRaw(); }

  async apply_raw(root) {
    const area = root.querySelector(".json");
    const name = root.querySelector("[data-raw]").value.trim();
    if (name !== this.raw) {
      // Enter in the name field: show it first
      await this.loadRaw();
      return false;
    }
    if (name === "NetWork.NetCommon") throw new Error("Use Network for this one.");
    let value;
    try {
      value = JSON.parse(area.value);
    } catch (err) {
      throw new Error(`this is not valid JSON (${err.message})`);
    }
    area.value = JSON.stringify(await this.call("config_set", { name, value }), null, 2);
    return "Saved to the NVR";
  }
}

/** kbit/s -> GB a day */
function perDay(kbps) {
  return (kbps * 1000 * 86400) / 8 / 1e9;
}
