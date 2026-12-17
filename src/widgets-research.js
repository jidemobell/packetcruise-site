// Research section widgets: interdomain routing, RPKI, the edge queue, vantage points.
import { el } from "./dom.js";

const SVGNS = "http://www.w3.org/2000/svg";

function svg(w, h) {
  const s = document.createElementNS(SVGNS, "svg");
  s.setAttribute("viewBox", `0 0 ${w} ${h}`);
  s.setAttribute("width", "100%");
  s.style.display = "block";
  s.style.maxWidth = "100%";
  s.style.height = "auto";
  return s;
}

function mk(tag, attrs = {}) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function tx(x, y, s, opts = {}) {
  const t = mk("text", {
    x, y,
    fill: opts.fill || "#94a3b8",
    "font-size": opts.size || 10,
    "text-anchor": opts.anchor || "start",
    "letter-spacing": opts.ls || 0,
    "font-weight": opts.weight || 400,
  });
  t.textContent = s;
  return t;
}

/* ================================================================== */
/* 1. Peering — valley-free routing on a small AS graph                */
/* ================================================================== */

const AS_NODES = {
  Atlas:    { x: 235, y: 54,  sub: "Tier-1" },
  Borealis: { x: 485, y: 54,  sub: "Tier-1" },
  Content:  { x: 360, y: 118, sub: "content" },
  M1:       { x: 150, y: 180, sub: "ISP" },
  M2:       { x: 570, y: 180, sub: "ISP" },
  S1:       { x: 140, y: 272, sub: "customer" },
  S2:       { x: 580, y: 272, sub: "customer" },
};

// transit links: `customer` pays `the other end`; peer links are settlement-free.
const AS_LINKS = [
  { a: "S1", b: "M1", type: "transit", customer: "S1" },
  { a: "M1", b: "Atlas", type: "transit", customer: "M1" },
  { a: "Atlas", b: "Borealis", type: "peer" },
  { a: "M2", b: "Borealis", type: "transit", customer: "M2" },
  { a: "M2", b: "S2", type: "transit", customer: "S2" },
  { a: "Content", b: "Atlas", type: "transit", customer: "Content" },
  { a: "Content", b: "Borealis", type: "transit", customer: "Content" },
  { a: "M1", b: "M2", type: "peer" },
];

const ARROW = { up: "↑", peer: "↔", down: "↓" };

function relType(u, v) {
  for (const l of AS_LINKS) {
    if ((l.a === u && l.b === v) || (l.a === v && l.b === u)) {
      if (l.type === "peer") return "peer";
      return l.customer === u ? "up" : "down";
    }
  }
  return null;
}

function classifyPath(nodes) {
  const types = [];
  for (let i = 0; i < nodes.length - 1; i++) types.push(relType(nodes[i], nodes[i + 1]));
  let state = "up"; // up is allowed from the start; peer is allowed once at the top
  for (let i = 0; i < types.length; i++) {
    const t = types[i];
    if (t === "up") {
      if (state === "peer") {
        return {
          legal: false, types,
          reason: `${nodes[i]} would carry traffic it learned from a peer up to its own provider ${nodes[i + 1]} for free — a valley.`,
        };
      }
      if (state === "down") {
        return {
          legal: false, types,
          reason: `${nodes[i]} would send traffic back up to provider ${nodes[i + 1]} after it had already started going down — a valley.`,
        };
      }
      state = "up";
    } else if (t === "peer") {
      if (state === "down") {
        return {
          legal: false, types,
          reason: `${nodes[i]} would hand traffic from its provider sideways to peer ${nodes[i + 1]} for free — a valley.`,
        };
      }
      if (state === "peer") {
        return {
          legal: false, types,
          reason: `${nodes[i]} would chain a second peer hop to ${nodes[i + 1]} — that needs a paid transit link, not a peer.`,
        };
      }
      state = "peer";
    } else {
      state = "down";
    }
  }
  return { legal: true, types };
}

function allPaths(from, to) {
  const adj = {};
  for (const id of Object.keys(AS_NODES)) adj[id] = [];
  for (const l of AS_LINKS) { adj[l.a].push(l.b); adj[l.b].push(l.a); }
  const out = [];
  const walk = (cur, path, seen) => {
    if (cur === to) { out.push([...path]); return; }
    for (const nb of adj[cur]) {
      if (seen.has(nb)) continue;
      seen.add(nb);
      path.push(nb);
      walk(nb, path, seen);
      path.pop();
      seen.delete(nb);
    }
  };
  walk(from, [from], new Set([from]));
  return out;
}

export function peering() {
  const wrap = el("div");
  const svgEl = svg(720, 320);
  const info = el("div", { class: "seg-info" });
  info.style.marginTop = "12px";
  const list = el("div");
  list.style.cssText = "display:flex;flex-direction:column;gap:5px;margin-top:10px";

  let from = "S1", to = "Content";
  let previewIdx = -1;

  function candidates() {
    return allPaths(from, to)
      .map((nodes) => ({ nodes, hops: nodes.length - 1, ...classifyPath(nodes) }))
      .sort((a, b) => a.hops - b.hops || Number(b.legal) - Number(a.legal))
      .slice(0, 6);
  }

  function fmtPath(c) {
    return c.nodes.map((n, i) => (i === c.nodes.length - 1 ? n : `${n} ${ARROW[c.types[i]]}`)).join(" ");
  }

  function drawGraph(shown, colour) {
    svgEl.innerHTML = "";

    // legend
    svgEl.append(mk("line", { x1: 16, y1: 12, x2: 40, y2: 12, stroke: "#2a3a52", "stroke-width": 1.4 }));
    svgEl.append(tx(46, 15, "customer–provider (customer pays)", { size: 8.5, fill: "#5d6b80" }));
    svgEl.append(mk("line", { x1: 16, y1: 26, x2: 40, y2: 26, stroke: "#8a6a2c", "stroke-width": 1.6, "stroke-dasharray": "5 5" }));
    svgEl.append(tx(46, 29, "peer (settlement-free)", { size: 8.5, fill: "#5d6b80" }));

    for (const l of AS_LINKS) {
      const a = AS_NODES[l.a], b = AS_NODES[l.b];
      svgEl.append(mk("line", {
        x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        stroke: l.type === "peer" ? "#8a6a2c" : "#2a3a52",
        "stroke-width": l.type === "peer" ? 1.6 : 1.2,
        "stroke-dasharray": l.type === "peer" ? "5 5" : "none",
      }));
    }

    const shownSet = new Set();
    if (shown) {
      for (let i = 0; i < shown.nodes.length - 1; i++) {
        const a = AS_NODES[shown.nodes[i]], b = AS_NODES[shown.nodes[i + 1]];
        svgEl.append(mk("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: colour, "stroke-width": 3.4, "stroke-linecap": "round" }));
        shownSet.add(shown.nodes[i]);
        shownSet.add(shown.nodes[i + 1]);
      }
    }

    for (const [id, n] of Object.entries(AS_NODES)) {
      const g = mk("g");
      g.style.cursor = "pointer";
      const stroke = id === from ? "#6cc2ff" : id === to ? "#ffb648" : shownSet.has(id) ? colour : "#2a3a52";
      g.append(mk("rect", {
        x: n.x - 44, y: n.y - 15, width: 88, height: 30, rx: 8,
        fill: "#111725", stroke, "stroke-width": id === from || id === to ? 2 : 1.4,
      }));
      g.append(tx(n.x, n.y + 3.5, id, { size: 10.5, anchor: "middle", fill: "#e7eef7", weight: 500 }));
      g.append(tx(n.x, n.y + 27, n.sub, { size: 8, anchor: "middle", fill: "#5d6b80" }));
      g.addEventListener("click", () => {
        if (to === null) {
          if (id === from) return;
          to = id;
        } else {
          from = id;
          to = null;
        }
        previewIdx = -1;
        render();
      });
      svgEl.append(g);
    }
  }

  function render() {
    if (to === null) {
      drawGraph(null, "#3ce8a4");
      info.innerHTML = `Start selected: <b>${from}</b>. Now click a destination AS to see every simple path and which ones are valley-free.`;
      list.innerHTML = "";
      return;
    }
    const cands = candidates();
    const chosenIdx = cands.findIndex((c) => c.legal);
    const chosen = chosenIdx >= 0 ? cands[chosenIdx] : null;
    const shownIdx = previewIdx >= 0 && previewIdx < cands.length ? previewIdx : chosenIdx >= 0 ? chosenIdx : 0;
    const shown = cands[shownIdx];
    const colour = shown.legal ? (shownIdx === chosenIdx ? "#3ce8a4" : "#6cc2ff") : "#ff7a8a";

    drawGraph(shown, colour);

    if (!chosen) {
      info.innerHTML = `<b>No valley-free path</b> exists between ${from} and ${to} in this graph. A route would need a paid transit link that neither network buys.`;
    } else if (shownIdx === chosenIdx) {
      info.innerHTML =
        `<b style="color:var(--sig)">chosen by valley-free routing:</b> ` +
        `<span style="font-family:var(--mono)">${fmtPath(chosen)}</span> — ${chosen.hops} AS ${chosen.hops === 1 ? "hop" : "hops"}. ` +
        `Traffic climbs from customers to providers, crosses at most one peer link at the top, then goes down to customers.`;
    } else if (shown.legal) {
      info.innerHTML =
        `<b style="color:var(--sky)">also valley-free, but longer:</b> ` +
        `<span style="font-family:var(--mono)">${fmtPath(shown)}</span> — ${shown.hops} hops vs ${chosen.hops} for the chosen path. ` +
        `Legal does not mean preferred: local preference comes before AS-path length.`;
    } else {
      info.innerHTML =
        `<b style="color:var(--rose)">rejected — valley violation:</b> ` +
        `<span style="font-family:var(--mono)">${fmtPath(shown)}</span>. ${shown.reason}`;
    }

    list.innerHTML = "";
    cands.forEach((c, i) => {
      const r = el("div", { class: "peer-row" + (i === shownIdx ? " on" : "") });
      r.style.borderColor = i === shownIdx ? colour : "";
      r.innerHTML =
        `<span class="pr-path">${c.nodes.join(" → ")}<span style="color:var(--text-faint)"> · ${c.hops} ${c.hops === 1 ? "hop" : "hops"}</span></span>` +
        `<span class="pr-tag" style="color:${c.legal ? "var(--sig)" : "var(--rose)"}">${c.legal ? (i === chosenIdx ? "valley-free · chosen" : "valley-free") : "valley violation"}</span>`;
      r.addEventListener("click", () => {
        previewIdx = previewIdx === i ? -1 : i;
        render();
      });
      list.append(r);
    });
  }

  wrap.append(svgEl, info, list);
  render();
  return wrap;
}

/* ================================================================== */
/* 2. RPKI — route origin validation, three answers and what a router does */
/* ================================================================== */

export function rpkiCheck() {
  const wrap = el("div");
  const state = { origin: 64512, spec: 24, roa: true, rov: true };

  const GROUPS = [
    { label: "origin AS", key: "origin", options: [[64512, "64512 — the owner"], [64513, "64513 — someone else"]] },
    { label: "announcement", key: "spec", options: [[24, "198.51.100.0/24"], [25, "198.51.100.0/25"]] },
    { label: "ROA in RPKI", key: "roa", options: [[true, "published"], [false, "not published"]] },
    { label: "router check", key: "rov", options: [[true, "ROV enabled"], [false, "ROV off"]] },
  ];

  const controls = el("div");
  const btnRefs = [];
  for (const g of GROUPS) {
    const row = el("div", { class: "ctl-row" });
    row.style.marginBottom = "10px";
    row.append(el("span", { class: "ctl-lab" }, g.label));
    for (const [val, text] of g.options) {
      const b = el("button", { class: "ctl" }, text);
      b.addEventListener("click", () => { state[g.key] = val; update(); });
      row.append(b);
      btnRefs.push({ key: g.key, val, btn: b });
    }
    controls.append(row);
  }

  const cards = el("div", { class: "rpki-grid" });
  const verdict = el("div", { class: "verdict" });
  wrap.append(controls, cards, verdict);

  const card = (title, colour, rows) =>
    `<div class="rpki-card" style="border-color:${colour}44">` +
      `<div class="rpki-title" style="color:${colour}">${title}</div>` +
      rows.map(([k, v]) => `<div class="rpki-row"><span>${k}</span><b>${v}</b></div>`).join("") +
    `</div>`;

  function update() {
    for (const r of btnRefs) r.btn.classList.toggle("on", state[r.key] === r.val);

    const announced = state.spec === 25 ? "198.51.100.0/25" : "198.51.100.0/24";
    const badAsn = state.origin !== 64512;
    const badLen = state.spec === 25;

    let status, why;
    if (!state.roa) {
      status = "unknown";
      why = "no ROA covers this prefix";
    } else if (badAsn || badLen) {
      status = "invalid";
      why = [badAsn && "invalid_asn", badLen && "invalid_length"].filter(Boolean).join(" + ");
    } else {
      status = "valid";
      why = "origin and prefix length both match the ROA";
    }

    cards.innerHTML =
      card("BGP announcement", "#ffb648", [
        ["prefix", announced],
        ["origin AS", "AS " + state.origin],
      ]) +
      card("ROA · signed by the RIR", "#6cc2ff",
        state.roa
          ? [["prefix", "198.51.100.0/24"], ["maxLength", "24"], ["origin AS", "AS 64512"]]
          : [["—", "no ROA exists for this prefix"]]
      );

    if (status === "valid") {
      verdict.className = "verdict pass";
      verdict.innerHTML =
        `<b>VALID.</b> ${why[0].toUpperCase() + why.slice(1)}. ${state.rov ? "An ROV-enabled router forwards it." : "RPKI says valid — though this router is not checking."}`;
    } else if (status === "invalid" && state.rov) {
      verdict.className = "verdict fail";
      verdict.innerHTML =
        `<b>INVALID — DROPPED.</b> ROV rejects invalid routes. Validator status: <b>${why}</b>. ` +
        (badLen
          ? "The /25 is more specific than the ROA&rsquo;s maxLength 24 — the shape of a hijack. Without RPKI, longest-prefix match hands the traffic to the impostor."
          : "The origin AS does not match the ROA — someone else is claiming the prefix, and BGP by itself has no way to know.");
    } else if (status === "invalid") {
      verdict.className = "verdict warn";
      verdict.innerHTML =
        `<b>INVALID — BUT FORWARDED.</b> This router performs no RPKI check, so the route is installed anyway. Validator status: <b>${why}</b>. RPKI only helps on routers that enforce it.`;
    } else {
      verdict.className = "verdict warn";
      verdict.innerHTML =
        `<b>UNKNOWN — FORWARDED.</b> ${why[0].toUpperCase() + why.slice(1)}. ` +
        (state.rov
          ? `ROV drops only <b>invalid</b> routes; unknown is accepted by default. That is why coverage matters: the cheapest hijack target is a prefix nobody has signed.`
          : `With no ROA and no RPKI check on this router either, nothing in the routing system can tell whether this announcement is legitimate.`);
    }
  }

  update();
  return wrap;
}

/* ================================================================== */
/* 3. The edge queue — bufferbloat vs AQM                              */
/* ================================================================== */

export function edgeQueue() {
  const wrap = el("div");
  const LINK = 10;          // Mb/s
  const BASE = 20;          // ms, path with no queue
  const AQM_TARGET = 10;    // ms of standing queue
  const DT = 40;            // ms of simulated link time per tick
  const N = 120;
  const X0 = 60, X1 = 700, YTOP = 120, YBOT = 270, TRACK_X = 20, TRACK_W = 680;

  const bar = el("div", { class: "ctl-row" });
  const bTail = el("button", { class: "ctl on" }, "Drop-tail buffer");
  const bAqm = el("button", { class: "ctl" }, "AQM on (CoDel-like)");
  bar.append(bTail, bAqm);

  const rowLoad = el("div", { class: "slider-row" });
  rowLoad.style.gridTemplateColumns = "150px 1fr 120px";
  const rLoad = el("input", { type: "range", min: "2", max: "20", step: "0.5", value: "12" });
  const vLoad = el("span", { class: "sv" }, "12 Mb/s");
  rowLoad.append(el("label", {}, "offered load"), rLoad, vLoad);

  const rowBuf = el("div", { class: "slider-row" });
  const rBuf = el("input", { type: "range", min: "10", max: "1000", step: "10", value: "500" });
  const vBuf = el("span", { class: "sv" }, "500 ms");
  rowBuf.append(el("label", {}, "buffer size"), rBuf, vBuf);

  const kv = el("div", { class: "kv-grid" });
  kv.innerHTML =
    `<div class="kv"><div class="k">queueing delay</div><div class="v"><span class="js-delay">0</span><small> ms</small></div></div>` +
    `<div class="kv"><div class="k">RTT right now</div><div class="v"><span class="js-rtt">20</span><small> ms</small></div></div>` +
    `<div class="kv"><div class="k">dropped</div><div class="v"><span class="js-drop">0.0</span><small> %</small></div></div>`;
  const kDelay = kv.querySelector(".js-delay");
  const kRtt = kv.querySelector(".js-rtt");
  const kDrop = kv.querySelector(".js-drop");

  const verdict = el("div", { class: "verdict" });

  const s = svg(720, 300);
  s.append(mk("rect", { x: 0.5, y: 0.5, width: 719, height: 299, rx: 10, fill: "#0a0e15", stroke: "#1a2434" }));
  s.append(tx(20, 22, "bottleneck queue · 10 Mb/s link · base path 20 ms", { size: 10, fill: "#94a3b8" }));
  const bufLabel = tx(700, 22, "buffer = 500 ms", { size: 9.5, fill: "#5d6b80", anchor: "end" });
  s.append(bufLabel);
  s.append(mk("rect", { x: TRACK_X, y: 34, width: TRACK_W, height: 26, rx: 6, fill: "#111725", stroke: "#223047" }));
  const fill = mk("rect", { x: TRACK_X + 2, y: 36, width: 0, height: 22, rx: 5, fill: "#ffb648" });
  s.append(fill);
  const targetLine = mk("line", { x1: 0, y1: 30, x2: 0, y2: 64, stroke: "#3ce8a4", "stroke-width": 1.5, "stroke-dasharray": "3 3", visibility: "hidden" });
  const targetLabel = tx(0, 76, "AQM target 10 ms", { size: 8, fill: "#3ce8a4", anchor: "middle", visibility: "hidden" });
  s.append(targetLine, targetLabel);
  const delayText = tx(20, 94, "queueing delay 0 ms", { size: 11, fill: "#ffb648", weight: 500 });
  s.append(delayText);

  s.append(tx(X0, 112, "queuing delay over time", { size: 8.5, fill: "#5d6b80" }));
  s.append(mk("line", { x1: X0, y1: YBOT, x2: X1, y2: YBOT, stroke: "#223047", "stroke-width": 1 }));
  s.append(mk("line", { x1: X0, y1: YTOP, x2: X1, y2: YTOP, stroke: "#182233", "stroke-width": 1, "stroke-dasharray": "3 4" }));
  s.append(mk("line", { x1: X0, y1: YBOT, x2: X0, y2: YTOP, stroke: "#223047", "stroke-width": 1 }));
  const yMaxLabel = tx(X1, YTOP - 5, "", { size: 8, fill: "#5d6b80", anchor: "end" });
  s.append(yMaxLabel);
  s.append(tx(X0 - 4, YBOT + 3, "0 ms", { size: 8, fill: "#5d6b80", anchor: "end" }));
  const plot = mk("polyline", { points: "", fill: "none", stroke: "#ffb648", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" });
  s.append(plot);

  let aqm = false;
  let occ = 0, drops = 0, arrived = 0;
  const samples = [];
  let everConnected = false;

  function resetSim() {
    occ = 0; drops = 0; arrived = 0; samples.length = 0;
  }

  function verdictFor(rho, load) {
    if (rho <= 1 && occ < 5) {
      return { cls: "pass", html: `<b>NO STANDING QUEUE.</b> Offered load (${load} Mb/s) is at or below the 10 Mb/s bottleneck, so the queue drains and RTT stays at its ${BASE} ms floor.` };
    }
    if (occ > 100) {
      return { cls: "fail", html: `<b>BUFFERBLOAT.</b> A standing queue of ${occ.toFixed(0)} ms sits in front of every packet: the round trip is ${(BASE + occ).toFixed(0)} ms instead of ${BASE} ms. The buffer is not absorbing bursts — it is being kept full.` };
    }
    if (aqm && occ <= AQM_TARGET + 3) {
      return { cls: "pass", html: `<b>CAPPED.</b> Demand is above capacity, but AQM holds the standing queue near its ${AQM_TARGET} ms target: excess arrivals are dropped or ECN-marked early instead of waiting ${rBuf.value} ms. Loss is visible — latency stays usable.` };
    }
    if (occ > 20) {
      return { cls: "warn", html: `<b>FILLING.</b> The queue is at ${occ.toFixed(0)} ms and still climbing. Tail-drop will not signal senders until the buffer is completely full — that is the delay already committed.` };
    }
    return { cls: "pass", html: `<b>DRAINING.</b> Queue delay is ${occ.toFixed(0)} ms. Demand is at or near the bottleneck, so the buffer empties as fast as it fills.` };
  }

  function tick() {
    if (wrap.isConnected) everConnected = true;
    else if (everConnected) { clearInterval(timer); return; }

    const load = Number(rLoad.value);
    const B = Number(rBuf.value);
    const rho = load / LINK;
    const cap = aqm ? Math.min(B, AQM_TARGET) : B;

    // sub-step one simulated millisecond at a time so the 10 ms AQM target is resolved
    for (let k = 0; k < DT; k++) {
      arrived += rho;
      let total = occ + rho;
      if (total > cap) { drops += total - cap; total = cap; }
      occ = Math.max(0, total - 1);
    }

    samples.push(occ);
    if (samples.length > N) samples.shift();

    const frac = Math.min(1, occ / B);
    fill.setAttribute("width", (frac * (TRACK_W - 4)).toFixed(1));
    fill.setAttribute("fill", occ > 100 ? "#ff7a8a" : occ > 30 ? "#ffb648" : "#3ce8a4");
    bufLabel.textContent = `buffer = ${B} ms`;
    yMaxLabel.textContent = `${B} ms`;

    if (aqm) {
      const mx = TRACK_X + (Math.min(AQM_TARGET, B) / B) * TRACK_W;
      targetLine.setAttribute("x1", mx); targetLine.setAttribute("x2", mx);
      targetLine.setAttribute("visibility", "visible");
      targetLabel.setAttribute("x", Math.min(690, Math.max(60, mx)));
      targetLabel.setAttribute("visibility", "visible");
      targetLabel.textContent = `AQM target ${Math.min(AQM_TARGET, B)} ms`;
    } else {
      targetLine.setAttribute("visibility", "hidden");
      targetLabel.setAttribute("visibility", "hidden");
    }

    delayText.textContent = `queueing delay ${occ.toFixed(0)} ms  ·  RTT ${(BASE + occ).toFixed(0)} ms`;
    delayText.setAttribute("fill", occ > 100 ? "#ff7a8a" : occ > 30 ? "#ffb648" : "#3ce8a4");

    const pts = [];
    const offset = N - samples.length;
    for (let i = 0; i < samples.length; i++) {
      const x = X0 + ((offset + i) / (N - 1)) * (X1 - X0);
      const y = YBOT - Math.min(1, samples[i] / B) * (YBOT - YTOP);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    plot.setAttribute("points", pts.join(" "));
    plot.setAttribute("stroke", occ > 100 ? "#ff7a8a" : occ > 30 ? "#ffb648" : "#3ce8a4");

    kDelay.textContent = occ.toFixed(0);
    kRtt.textContent = (BASE + occ).toFixed(0);
    const dropPct = arrived > 0 ? (drops / arrived) * 100 : 0;
    kDrop.textContent = dropPct.toFixed(1);

    const v = verdictFor(rho, load);
    verdict.className = "verdict " + v.cls;
    verdict.innerHTML = v.html;
  }

  function syncLabels() {
    const load = Number(rLoad.value);
    vLoad.textContent = `${load} Mb/s · ${(load / LINK).toFixed(2)}×`;
    vBuf.textContent = `${rBuf.value} ms`;
  }

  bTail.addEventListener("click", () => {
    if (!aqm) return;
    aqm = false; bAqm.classList.remove("on"); bTail.classList.add("on"); resetSim();
  });
  bAqm.addEventListener("click", () => {
    if (aqm) return;
    aqm = true; bTail.classList.remove("on"); bAqm.classList.add("on"); resetSim();
  });
  rLoad.addEventListener("input", () => { syncLabels(); resetSim(); });
  rBuf.addEventListener("input", () => { syncLabels(); resetSim(); });

  wrap.append(bar, rowLoad, rowBuf, s, kv, verdict);
  syncLabels();
  const timer = setInterval(tick, 60);
  tick();
  return wrap;
}

/* ================================================================== */
/* 4. Vantage — one prefix, several collectors, different AS paths     */
/* ================================================================== */

const VANTAGES = [
  {
    id: "oregon", name: "Oregon", sub: "RouteViews", x: 104, y: 62, colour: "#6cc2ff",
    hops: ["AS 174"],
    note: "A short path through one transit provider.",
  },
  {
    id: "amsterdam", name: "Amsterdam", sub: "RIPE RIS RRC00", x: 104, y: 150, colour: "#ffb648",
    hops: ["AS 3356", "AS 1299"],
    note: "A longer path through two transit providers.",
  },
  {
    id: "tokyo", name: "Tokyo", sub: "RIPE RIS RRC06", x: 104, y: 238, colour: "#b39dff",
    hops: ["AS 2914"],
    note: "A different upstream entirely.",
  },
];

export function vantage() {
  const wrap = el("div");
  const svgEl = svg(720, 300);
  const info = el("div", { class: "seg-info" });
  info.style.marginTop = "12px";

  let sel = "amsterdam";

  function draw() {
    svgEl.innerHTML = "";
    const DX = 568, DY = 150;
    svgEl.append(tx(24, 18, "click a vantage point", { size: 8.5, fill: "#5d6b80", ls: 0.8 }));

    const geo = {};
    for (const v of VANTAGES) {
      const n = v.hops.length;
      const xs = n === 1 ? [330] : n === 2 ? [250, 385] : [230, 330, 430];
      geo[v.id] = xs.map((x) => ({ x, y: v.y }));
    }

    // base lines (all paths, dim)
    for (const v of VANTAGES) {
      const on = v.id === sel;
      const pts = [{ x: 184, y: v.y }, ...geo[v.id], { x: DX - 78, y: DY }];
      for (let i = 0; i < pts.length - 1; i++) {
        svgEl.append(mk("line", {
          x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y,
          stroke: on ? v.colour : "#223047", "stroke-width": on ? 3 : 1.4, "stroke-linejoin": "round",
        }));
      }
    }

    // destination box
    svgEl.append(mk("rect", { x: DX - 78, y: DY - 28, width: 156, height: 56, rx: 9, fill: "#111725", stroke: "#3a4c66", "stroke-width": 1.5 }));
    svgEl.append(tx(DX, DY - 4, "203.0.113.0/24", { size: 10.5, anchor: "middle", fill: "#e7eef7", weight: 500 }));
    svgEl.append(tx(DX, DY + 13, "origin AS 64500", { size: 8.5, anchor: "middle", fill: "#5d6b80" }));

    // intermediate AS pills + collectors
    for (const v of VANTAGES) {
      const on = v.id === sel;
      geo[v.id].forEach((p) => {
        const h = v.hops[geo[v.id].indexOf(p)];
        svgEl.append(mk("rect", {
          x: p.x - 40, y: p.y - 13, width: 80, height: 26, rx: 13,
          fill: on ? "#182031" : "#111725",
          stroke: on ? v.colour : "#2a3a52", "stroke-width": on ? 1.8 : 1.2,
        }));
        svgEl.append(tx(p.x, p.y + 3.5, h, { size: 10, anchor: "middle", fill: on ? "#e7eef7" : "#5d6b80" }));
      });

      const g = mk("g");
      g.style.cursor = "pointer";
      g.append(mk("rect", {
        x: v.x - 80, y: v.y - 23, width: 160, height: 46, rx: 9,
        fill: on ? "#182031" : "#111725", stroke: on ? v.colour : "#2a3a52", "stroke-width": on ? 2 : 1.4,
      }));
      g.append(tx(v.x - 68, v.y - 3, v.name, { size: 10.5, fill: on ? "#e7eef7" : "#94a3b8", weight: 500 }));
      g.append(tx(v.x - 68, v.y + 13, v.sub, { size: 8.5, fill: on ? v.colour : "#5d6b80" }));
      g.addEventListener("click", () => { sel = v.id; draw(); });
      svgEl.append(g);
    }
    updateInfo();
  }

  function updateInfo() {
    const v = VANTAGES.find((x) => x.id === sel);
    const path = [...v.hops, "AS 64500"].join(" → ");
    info.innerHTML =
      `<b style="color:${v.colour}">${v.name} · ${v.sub}</b> sees <span style="font-family:var(--mono)">${path}</span> ` +
      `(${v.hops.length + 1} AS hops). ${v.note} ` +
      `<span style="color:var(--text-faint)">Illustrative paths — the same prefix looks different from every vantage point. A real looking glass returns the actual ones.</span>`;
  }

  wrap.append(svgEl, info);
  draw();
  return wrap;
}
