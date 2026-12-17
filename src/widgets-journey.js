// The transatlantic journey: drag the packet and watch where the milliseconds go.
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

const tx = (x, y, s, opts = {}) => {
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
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fmtKm = (n) => Math.round(n).toLocaleString("en-US");

let uid = 0;

const W = 720, H = 298;
const NODE_Y = 176;

const CABLE_FACTOR = 1.2;          // seabed route ≈ 1.2 × great circle
const FIBRE_KM_PER_MS = 200;       // 200 m/µs = 200 km/ms
const GEO_KM = 35786;
const SPACE_KM_PER_MS = 300;       // light in vacuum: 300 km/ms
const GEO_MS = (2 * GEO_KM) / SPACE_KM_PER_MS; // up + down: 238.6 ms
const VOICE_BUDGET_MS = 150;       // ITU-T G.114 one-way conversational ceiling
const JITTER_BUFFER_MS = 20;

const US = [
  { name: "Los Angeles", lat: 34.05, lon: -118.24, x: 52 },
  { name: "Chicago",     lat: 41.88, lon: -87.63,  x: 122 },
  { name: "Ashburn",     lat: 39.04, lon: -77.49,  x: 192 },
  { name: "New York",    lat: 40.71, lon: -74.01,  x: 262 },
];

const EU = [
  { name: "Dublin",    lat: 53.35, lon: -6.26, x: 470 },
  { name: "London",    lat: 51.51, lon: -0.13, x: 522 },
  { name: "Paris",     lat: 48.86, lon: 2.35,  x: 574 },
  { name: "Amsterdam", lat: 52.37, lon: 4.90,  x: 626 },
  { name: "Frankfurt", lat: 50.11, lon: 8.68,  x: 678 },
];

function gcKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function buildModel(mode, usIdx, euIdx) {
  const us = US[usIdx], eu = EU[euIdx];
  const gc = gcKm(us, eu);
  const cable = gc * CABLE_FACTOR;
  const ocean = cable / FIBRE_KM_PER_MS;

  let hops, legs;

  if (mode === "fibre") {
    hops = [
      { x: 52,  y: NODE_Y, label: "you",        sub: "device" },
      { x: 122, y: NODE_Y, label: "router",     sub: "NAT" },
      { x: 194, y: NODE_Y, label: "ISP edge",   sub: "AS boundary" },
      { x: 268, y: NODE_Y, label: "US landing", sub: "IXP → cable" },
      { x: 454, y: NODE_Y, label: "EU landing", sub: "cable → IXP" },
      { x: 528, y: NODE_Y, label: "EU ISP",     sub: "last mile" },
      { x: 668, y: NODE_Y, label: "server",     sub: ":443" },
    ];
    legs = [
      {
        ms: 0.3,
        title: "you → home router",
        note: "First hop: your device hands the frame to its default gateway. 0.3 ms — the only leg of the trip you control.",
        rtitle: "home router → you",
        rnote: "The reply lands on your device. Everything before this instant was the network's tax on one round trip.",
      },
      {
        ms: 1.0,
        title: "home router → ISP edge",
        note: "NAT rewrites your private source address and port to the router's public one, and remembers the mapping so replies can find their way back.",
        rtitle: "ISP edge → home router",
        rnote: "NAT looks up the port mapping and rewrites the destination back to your private host. With no mapping, the reply is dropped — that is the cost of NAT.",
      },
      {
        ms: 0.7,
        title: "ISP edge → US landing",
        note: "Your ISP hands the packet to the network that carries it across the ocean — a choice made by BGP policy, not by distance. 0.7 ms of metro fibre.",
        rtitle: "US landing → ISP edge",
        rnote: "Back inside your ISP's domain. The IP header has survived untouched except for a decremented TTL; the L2 header was rebuilt at every hop.",
      },
      {
        ms: ocean, flow: true,
        title: "US landing → EU landing",
        note: `The ocean. ${fmtKm(cable)} km of seabed cable at 200 m/µs = <b>${ocean.toFixed(1)} ms</b>. Light in glass runs at two-thirds of c — no router, cache or codec shortens this leg.`,
        rtitle: "EU landing → US landing",
        rnote: `The same water, the same glass: <b>${ocean.toFixed(1)} ms</b> again. Out and back across the ocean alone is ${(2 * ocean).toFixed(1)} ms of every round trip.`,
      },
      {
        ms: 1.0,
        title: "EU landing → EU ISP",
        note: "The far-side landing station hands the packet to the destination network. Each hop rewrites the L2 header; the IP addresses never change.",
        rtitle: "EU ISP → EU landing",
        rnote: "One more hand-off back toward the coast: 1.0 ms in the metro.",
      },
      {
        ms: 1.0,
        title: "EU ISP → server",
        note: "Last mile into the data centre. The packet arrives — now the server has to process it, and the reply is a brand-new trip.",
        rtitle: "server → EU ISP",
        rnote: "The reply leaves the server and starts its own journey back. Same road, same physics, in reverse.",
      },
    ];
  } else {
    const half = GEO_MS / 2;
    hops = [
      { x: 52,  y: NODE_Y, label: "you",           sub: "device" },
      { x: 126, y: NODE_Y, label: "router",        sub: "sat modem" },
      { x: 230, y: NODE_Y, label: "earth station", sub: "uplink", lift: 10 },
      { x: 360, y: 84,     label: "GEO satellite", sub: "35,786 km up", sat: true, side: "right" },
      { x: 490, y: NODE_Y, label: "earth station", sub: "downlink", lift: 10 },
      { x: 668, y: NODE_Y, label: "server",        sub: ":443" },
    ];
    legs = [
      {
        ms: 0.3,
        title: "you → router",
        note: "First hop to the satellite modem. 0.3 ms — the last cheap leg for a while.",
        rtitle: "router → you",
        rnote: "The reply reaches your device.",
      },
      {
        ms: 1.0,
        title: "router → earth station",
        note: "The dish hands the packet to the uplink. 1 ms — then geometry takes over.",
        rtitle: "earth station → router",
        rnote: "Back on the ground at your end: 1 ms.",
      },
      {
        ms: half, flow: true,
        title: "earth station → satellite ↑",
        note: `Up 35,786 km. Even at 300,000 km/s that takes <b>${half.toFixed(1)} ms</b>.`,
        rtitle: "satellite → earth station ↓",
        rnote: `The reply comes down 35,786 km to the near earth station: <b>${half.toFixed(1)} ms</b>.`,
      },
      {
        ms: half, flow: true,
        title: "satellite → earth station ↓",
        note: `Down 35,786 km to the far earth station: <b>${half.toFixed(1)} ms</b>. Up and down together: ${GEO_MS.toFixed(1)} ms.`,
        rtitle: "earth station → satellite ↑",
        rnote: `The reply climbs 35,786 km back into orbit: <b>${half.toFixed(1)} ms</b> up.`,
      },
      {
        ms: 1.0,
        title: "earth station → server",
        note: "Ground segment to the data centre: ~1 ms. The ocean was never crossed — the sky was.",
        rtitle: "server → earth station",
        rnote: "The reply leaves the server for the uplink: ~1 ms.",
      },
    ];
  }

  let acc = 0;
  const cum = legs.map((l) => {
    const c = acc;
    acc += l.ms;
    return c;
  });
  const oneWay = acc;
  const rtt = oneWay * 2;

  const stats = mode === "fibre"
    ? [
        ["great circle", fmtKm(gc), " km"],
        ["seabed route", fmtKm(cable), " km × 1.2"],
        ["light, one way", ocean.toFixed(1), " ms"],
        ["land legs", "4.0", " ms one way"],
        ["one-way total", oneWay.toFixed(1), " ms"],
        ["round trip floor", rtt.toFixed(1), " ms"],
      ]
    : [
        ["great circle", fmtKm(gc), " km"],
        ["up + down", GEO_MS.toFixed(1), " ms"],
        ["speed in space", "300,000", " km/s"],
        ["land legs", (oneWay - GEO_MS).toFixed(1), " ms one way"],
        ["one-way total", oneWay.toFixed(1), " ms"],
        ["round trip floor", rtt.toFixed(1), " ms"],
      ];

  return { mode, us, eu, gc, cable, ocean, hops, legs, cum, oneWay, rtt, stats };
}

function lanePoints(m) {
  if (m.mode === "fibre") {
    return {
      out: m.hops.map((h) => ({ x: h.x, y: NODE_Y - 13 })),
      ret: m.hops.map((h) => ({ x: h.x, y: NODE_Y + 13 })),
    };
  }
  return {
    out: m.hops.map((h) => ({ x: h.x, y: h.y - (h.sat ? 10 : 9) })),
    ret: m.hops.map((h) => ({ x: h.x, y: h.y + (h.sat ? 10 : 9) })),
  };
}

function verdictFor(m, cargo) {
  const ow = m.oneWay, rtt = m.rtt;
  if (cargo === "voice") {
    const total = ow + JITTER_BUFFER_MS;
    if (total <= VOICE_BUDGET_MS) {
      return {
        cls: "pass",
        html: `<b>FITS.</b> One-way ${ow.toFixed(1)} ms + a 20 ms jitter buffer = ${total.toFixed(0)} ms, inside the <b>150 ms</b> conversational budget (ITU-T G.114). The ocean is not the problem — physics leaves you ${Math.round(VOICE_BUDGET_MS - total)} ms of slack.`,
      };
    }
    return {
      cls: "fail",
      html: `<b>FAILS.</b> One-way ${ow.toFixed(1)} ms is ${(ow - VOICE_BUDGET_MS).toFixed(0)} ms over the <b>150 ms</b> conversational budget before any jitter buffer or codec. That delay is the round trip to a 35,786 km orbit — geometry, not congestion.`,
    };
  }
  const cold = 4 * rtt;
  if (m.mode === "fibre") {
    return {
      cls: "warn",
      html: `<b>WORKS — but a cold request pays four times.</b> DNS (1 RTT) + TCP (1 RTT) + TLS 1.3 (1 RTT) + request/response (1 RTT) ≈ 4 × ${rtt.toFixed(0)} ms = <b>${Math.round(cold)} ms</b> to first byte. A warm connection pays one RTT: ${rtt.toFixed(0)} ms. That multiplier — not the fibre — is why keep-alive, caches and CDNs exist.`,
    };
  }
  return {
    cls: "fail",
    html: `<b>PAINFUL.</b> Four round trips × ${rtt.toFixed(0)} ms = <b>${Math.round(cold)} ms</b> before the first byte of a cold HTTPS request. GEO links survive on pre-warmed connections, caches and 0-RTT tricks — and it is why LEO constellations moved the orbit down.`,
  };
}

export function journey() {
  const wrap = el("div");

  const bar = el("div", { class: "ctl-row" });
  const bReq = el("button", { class: "ctl on" }, "HTTPS request");
  const bVoice = el("button", { class: "ctl" }, "Voice packet");
  const sep = el("span");
  sep.style.cssText = "width:1px;align-self:center;height:18px;background:var(--line);margin:0 4px";
  const bFibre = el("button", { class: "ctl on" }, "Subsea fibre");
  const bGeo = el("button", { class: "ctl" }, "GEO satellite");
  bar.append(bReq, bVoice, sep, bFibre, bGeo);

  const host = el("div");
  const svgEl = svg(W, H);
  svgEl.style.touchAction = "none";
  svgEl.style.userSelect = "none";
  host.append(svgEl);

  const playRow = el("div");
  playRow.style.cssText = "margin:12px 0 2px";
  const playBtn = el("button", { class: "ctl" }, "▸ Send the request");
  playRow.append(playBtn);

  const scrubRow = el("div", { class: "slider-row jr-slider" });
  const scrubLabel = el("label", {}, "drag the packet");
  const scrub = el("input", { type: "range", min: "0", max: "100", step: "0.1", value: "0" });
  const clock = el("span", { class: "sv" }, "0.0 ms");
  scrubRow.append(scrubLabel, scrub, clock);

  const phase = el("div", { class: "seg-info" });
  phase.style.marginTop = "6px";
  const kvEl = el("div", { class: "kv-grid" });
  const verdictEl = el("div", { class: "verdict" });

  wrap.append(bar, host, playRow, scrubRow, phase, kvEl, verdictEl);

  let mode = "fibre";
  let cargo = "https";
  let usIdx = 3, euIdx = 1; // New York → London
  let model = null, lanes = null;
  let curT = 0, drag = null, raf = 0, playing = false;
  let refs = {};

  /* ---------------- geometry helpers ---------------- */

  function posAt(t) {
    const n = model.hops.length;
    if (t < model.oneWay) {
      let leg = model.legs.length - 1;
      for (let i = 0; i < model.legs.length; i++) {
        if (t < model.cum[i] + model.legs[i].ms) { leg = i; break; }
      }
      const f = clamp((t - model.cum[leg]) / model.legs[leg].ms, 0, 1);
      const a = lanes.out[leg], b = lanes.out[leg + 1];
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, outbound: true, leg, frac: f };
    }
    const lt = t - model.oneWay;
    let acc = 0, legIdx = 0, local = 0;
    for (let k = 0; k < model.legs.length; k++) {
      const li = model.legs.length - 1 - k;
      if (lt < acc + model.legs[li].ms || k === model.legs.length - 1) {
        legIdx = li;
        local = clamp((lt - acc) / model.legs[li].ms, 0, 1);
        break;
      }
      acc += model.legs[li].ms;
    }
    const a = lanes.ret[legIdx + 1], b = lanes.ret[legIdx];
    return { x: a.x + (b.x - a.x) * local, y: a.y + (b.y - a.y) * local, outbound: false, leg: legIdx, frac: local };
  }

  function tFromX(x, dir) {
    if (dir === "out") {
      for (let i = 0; i < model.legs.length; i++) {
        const a = lanes.out[i], b = lanes.out[i + 1];
        if (x <= b.x || i === model.legs.length - 1) {
          const f = clamp((x - a.x) / (b.x - a.x), 0, 1);
          return model.cum[i] + f * model.legs[i].ms;
        }
      }
    }
    let acc = 0;
    for (let k = 0; k < model.legs.length; k++) {
      const li = model.legs.length - 1 - k;
      const a = lanes.ret[li + 1], b = lanes.ret[li];
      if (x >= b.x || k === model.legs.length - 1) {
        const f = clamp((a.x - x) / (a.x - b.x), 0, 1);
        return model.oneWay + acc + f * model.legs[li].ms;
      }
      acc += model.legs[li].ms;
    }
    return model.rtt;
  }

  function baseYAtX(x) {
    const h = model.hops;
    for (let i = 0; i < h.length - 1; i++) {
      if (x <= h[i + 1].x || i === h.length - 2) {
        const f = clamp((x - h[i].x) / (h[i + 1].x - h[i].x), 0, 1);
        return h[i].y + (h[i + 1].y - h[i].y) * f;
      }
    }
    return NODE_Y;
  }

  /* ---------------- drawing ---------------- */

  function draw() {
    svgEl.innerHTML = "";
    const clipId = "jr-clip-" + (++uid);
    const defs = mk("defs");
    const cp = mk("clipPath", { id: clipId });
    cp.append(mk("rect", { x: 1, y: 1, width: W - 2, height: H - 2, rx: 9 }));
    defs.append(cp);
    svgEl.append(defs);

    const bg = mk("g", { "clip-path": `url(#${clipId})` });
    bg.append(mk("rect", { x: 0, y: 0, width: W, height: H, fill: "#0a0e15" }));
    bg.append(mk("rect", { x: 0, y: 206, width: W, height: H - 206, fill: "#07121d" }));
    bg.append(mk("path", { d: "M0 206 L64 194 L132 202 L196 192 L262 206 L262 298 L0 298 Z", fill: "#0c1626", stroke: "#17263a", "stroke-width": 1 }));
    bg.append(mk("path", { d: `M${W} 206 L656 194 L588 202 L524 192 L458 206 L458 298 L${W} 298 Z`, fill: "#0c1626", stroke: "#17263a", "stroke-width": 1 }));
    for (const [wx, wy, ww] of [[296, 226, 18], [330, 238, 26], [386, 222, 22], [412, 246, 14], [360, 258, 20]]) {
      bg.append(mk("line", { x1: wx, y1: wy, x2: wx + ww, y2: wy, stroke: "#12324a", "stroke-width": 1, "stroke-linecap": "round" }));
    }
    svgEl.append(bg);

    svgEl.append(tx(52, 20, "origin", { size: 9, fill: "#5d6b80", ls: 1.4 }));
    svgEl.append(tx(678, 20, "destination", { size: 9, fill: "#5d6b80", ls: 1.4, anchor: "end" }));
    svgEl.append(mk("line", { x1: 48, y1: 38, x2: 268, y2: 38, stroke: "#1f2a3d", "stroke-width": 1 }));
    svgEl.append(mk("line", { x1: 464, y1: 38, x2: 684, y2: 38, stroke: "#1f2a3d", "stroke-width": 1 }));

    const rail = (arr, idx, colour) => {
      arr.forEach((c, i) => {
        const on = i === idx;
        svgEl.append(mk("line", { x1: c.x, y1: 33, x2: c.x, y2: 45, stroke: on ? colour : "#33465e", "stroke-width": on ? 2 : 1 }));
        svgEl.append(tx(c.x, 58, c.name, { size: 8.5, anchor: "middle", fill: on ? colour : "#5d6b80", weight: on ? 600 : 400 }));
        if (on) {
          const k = mk("g");
          k.style.cursor = "ew-resize";
          k.append(mk("circle", { cx: c.x, cy: 38, r: 13, fill: "transparent" }));
          k.append(mk("circle", { cx: c.x, cy: 38, r: 6.5, fill: colour, stroke: "#05070b", "stroke-width": 2 }));
          svgEl.append(k);
        }
      });
    };
    rail(US, usIdx, "#6cc2ff");
    rail(EU, euIdx, "#b39dff");

    if (mode === "fibre") {
      svgEl.append(tx(360, 36, `${fmtKm(model.gc)} km great circle`, { size: 11, fill: "#ffb648", anchor: "middle" }));
      svgEl.append(tx(360, 51, `× 1.2 seabed route = ${fmtKm(model.cable)} km`, { size: 8.5, fill: "#5d6b80", anchor: "middle" }));
    } else {
      svgEl.append(tx(360, 36, "via orbit · 35,786 km up", { size: 11, fill: "#ffb648", anchor: "middle" }));
      svgEl.append(tx(360, 51, "ground distance stops mattering", { size: 8.5, fill: "#5d6b80", anchor: "middle" }));
    }

    const outLines = [], retLines = [];
    for (let i = 0; i < model.legs.length; i++) {
      const leg = model.legs[i];
      const ol = mk("line", {
        x1: lanes.out[i].x, y1: lanes.out[i].y,
        x2: lanes.out[i + 1].x, y2: lanes.out[i + 1].y,
        "stroke-linecap": "round",
      });
      const rl = mk("line", {
        x1: lanes.ret[i + 1].x, y1: lanes.ret[i + 1].y,
        x2: lanes.ret[i].x, y2: lanes.ret[i].y,
        "stroke-linecap": "round",
      });
      if (leg.flow) { ol.classList.add("jr-flow"); rl.classList.add("jr-flow"); }
      svgEl.append(ol, rl);
      outLines.push(ol);
      retLines.push(rl);
    }

    for (const h of model.hops) {
      if (h.side === "right") {
        svgEl.append(tx(h.x + 18, h.y - 4, h.label, { size: 9.5, anchor: "start", fill: "#94a3b8", weight: 500 }));
        svgEl.append(tx(h.x + 18, h.y - 15, h.sub, { size: 8, anchor: "start", fill: "#5d6b80" }));
      } else {
        const lift = h.lift || 0;
        svgEl.append(tx(h.x, h.y - 34 - lift, h.label, { size: 9.5, anchor: "middle", fill: "#94a3b8", weight: 500 }));
        svgEl.append(tx(h.x, h.y - 23 - lift, h.sub, { size: 8, anchor: "middle", fill: "#5d6b80" }));
      }
    }

    const nodes = model.hops.map((h) => {
      const c = mk("circle", { cx: h.x, cy: h.y, r: 4.5, fill: "#0a0e15", stroke: "#3a4c66", "stroke-width": 1.5 });
      svgEl.append(c);
      return c;
    });

    if (mode === "fibre") {
      svgEl.append(tx(360, 230, `subsea cable · ${fmtKm(model.cable)} km`, { size: 9.5, anchor: "middle", fill: "#6cc2ff", weight: 500 }));
      svgEl.append(tx(360, 243, `light in glass: 200 m/µs → ${model.ocean.toFixed(1)} ms`, { size: 8.5, anchor: "middle", fill: "#5d6b80" }));
    }

    const packet = mk("g");
    packet.style.cursor = "grab";
    const glow = mk("circle", { r: 16, fill: "#ffb648", opacity: 0.16 });
    const body = mk("circle", { r: 7.5, fill: "#ffb648", stroke: "#05070b", "stroke-width": 1.5 });
    const dot = mk("circle", { r: 2.2, fill: "#05070b", opacity: 0.55 });
    const hit = mk("circle", { r: 22, fill: "transparent" });
    packet.append(glow, body, dot, hit);
    svgEl.append(packet);

    svgEl.append(mk("rect", { x: 0.75, y: 0.75, width: W - 1.5, height: H - 1.5, rx: 10, fill: "none", stroke: "#1a2434", "stroke-width": 1.5 }));

    refs = { outLines, retLines, nodes, packet, glow, body };
  }

  function update(t) {
    curT = clamp(t, 0, model.rtt);
    scrub.max = String(model.rtt);
    scrub.value = String(curT);
    clock.textContent = curT.toFixed(1) + " ms";
    if (!refs.packet) return;

    const pos = posAt(curT);
    refs.packet.setAttribute("transform", `translate(${pos.x.toFixed(2)},${pos.y.toFixed(2)})`);
    const col = pos.outbound ? "#ffb648" : "#6cc2ff";
    refs.glow.setAttribute("fill", col);
    refs.body.setAttribute("fill", col);

    const paint = (ln, i, on) => {
      ln.setAttribute("stroke", on ? col : model.legs[i].flow ? "#2b5a8a" : "#223047");
      ln.setAttribute("stroke-width", on ? 3.2 : 1.5);
      ln.setAttribute("opacity", on ? 1 : 0.9);
    };
    refs.outLines.forEach((ln, i) => paint(ln, i, pos.outbound && i === pos.leg));
    refs.retLines.forEach((ln, i) => paint(ln, i, !pos.outbound && i === pos.leg));

    refs.nodes.forEach((c, i) => {
      const on = i === pos.leg || i === pos.leg + 1;
      c.setAttribute("stroke", on ? col : "#3a4c66");
      c.setAttribute("stroke-width", on ? 2 : 1.5);
      c.setAttribute("r", on ? 5 : 4.5);
    });

    const leg = model.legs[pos.leg];
    const title = pos.outbound ? leg.title : leg.rtitle;
    const note = pos.outbound ? leg.note : leg.rnote;
    phase.innerHTML =
      `<div class="jr-phase-head">` +
        `<span class="jr-dir" style="color:${pos.outbound ? "var(--amber)" : "var(--sky)"}">${pos.outbound ? "outbound" : "return"}</span>` +
        `<span class="jr-legname">${title}</span>` +
        `<span class="jr-t">t = ${curT.toFixed(1)} ms</span>` +
      `</div><p class="jr-note">${note}</p>`;
  }

  function refreshStatic() {
    kvEl.innerHTML = model.stats
      .map(([k, v, small]) => `<div class="kv"><div class="k">${k}</div><div class="v">${v}${small ? `<small>${small}</small>` : ""}</div></div>`)
      .join("");
    const v = verdictFor(model, cargo);
    verdictEl.className = "verdict " + v.cls;
    verdictEl.innerHTML = v.html;
  }

  function cancelPlay() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    playing = false;
  }

  function rebuild(frac = 0) {
    cancelPlay();
    model = buildModel(mode, usIdx, euIdx);
    lanes = lanePoints(model);
    draw();
    refreshStatic();
    update(frac * model.rtt);
  }

  function play() {
    cancelPlay();
    playing = true;
    const D = 4600;
    const t0 = performance.now();
    const step = (now) => {
      const f = Math.min(1, (now - t0) / D);
      update(f * model.rtt);
      if (f < 1 && playing) raf = requestAnimationFrame(step);
      else { playing = false; raf = 0; }
    };
    raf = requestAnimationFrame(step);
  }

  function nearestCity(side, x) {
    const arr = side === "us" ? US : EU;
    let best = 0;
    for (let i = 1; i < arr.length; i++) {
      if (Math.abs(arr[i].x - x) < Math.abs(arr[best].x - x)) best = i;
    }
    return best;
  }

  function pickCity(side, idx) {
    if (side === "us" ? idx === usIdx : idx === euIdx) return;
    const frac = model.rtt ? curT / model.rtt : 0;
    if (side === "us") usIdx = idx; else euIdx = idx;
    rebuild(frac);
  }

  function svgXY(e) {
    const r = svgEl.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function onDown(e) {
    const p = svgXY(e);
    if (p.y < 70) {
      if (p.x < 290 || p.x > 440) {
        const side = p.x < 300 ? "us" : "eu";
        pickCity(side, nearestCity(side, p.x));
        drag = { type: "city", side };
        try { svgEl.setPointerCapture(e.pointerId); } catch {}
        e.preventDefault();
      }
      return;
    }
    if (p.y <= 206) {
      cancelPlay();
      const cur = posAt(curT);
      const near = Math.hypot(p.x - cur.x, p.y - cur.y) < 26;
      const dir = near ? (cur.outbound ? "out" : "ret") : p.y < baseYAtX(p.x) ? "out" : "ret";
      drag = { type: "time", dir };
      try { svgEl.setPointerCapture(e.pointerId); } catch {}
      update(tFromX(p.x, dir));
      e.preventDefault();
    }
  }

  function onMove(e) {
    if (!drag) return;
    const p = svgXY(e);
    if (drag.type === "city") pickCity(drag.side, nearestCity(drag.side, p.x));
    else update(tFromX(p.x, drag.dir));
    e.preventDefault();
  }

  function endDrag(e) {
    if (!drag) return;
    drag = null;
    try { svgEl.releasePointerCapture(e.pointerId); } catch {}
  }

  svgEl.addEventListener("pointerdown", onDown);
  svgEl.addEventListener("pointermove", onMove);
  svgEl.addEventListener("pointerup", endDrag);
  svgEl.addEventListener("pointercancel", endDrag);

  scrub.addEventListener("input", () => {
    cancelPlay();
    update(Number(scrub.value));
  });
  playBtn.addEventListener("click", play);

  bReq.addEventListener("click", () => {
    if (cargo === "https") return;
    cargo = "https";
    bReq.classList.add("on");
    bVoice.classList.remove("on");
    refreshStatic();
  });
  bVoice.addEventListener("click", () => {
    if (cargo === "voice") return;
    cargo = "voice";
    bVoice.classList.add("on");
    bReq.classList.remove("on");
    refreshStatic();
  });
  bFibre.addEventListener("click", () => {
    if (mode === "fibre") return;
    mode = "fibre";
    bFibre.classList.add("on");
    bGeo.classList.remove("on");
    rebuild(0);
  });
  bGeo.addEventListener("click", () => {
    if (mode === "geo") return;
    mode = "geo";
    bGeo.classList.add("on");
    bFibre.classList.remove("on");
    rebuild(0);
  });

  rebuild(0);
  return wrap;
}
