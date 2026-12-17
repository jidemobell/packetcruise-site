// Zero-dependency interactive diagrams. Each returns an HTMLElement.
import { el } from "./dom.js";
import { BENCH_WIDGETS } from "./widgets-bench.js";
import { VIS_WIDGETS } from "./widgets-vis.js";
import { LAB_WIDGETS } from "./widgets-labs.js";
import { L2_WIDGETS } from "./widgets-l2.js";
import { journey } from "./widgets-journey.js";
import { peering, rpkiCheck, edgeQueue, vantage } from "./widgets-research.js";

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

function tween(node, from, to, ms) {
  node.setAttribute("transform", `translate(${from[0]},${from[1]})`);
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ms);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const x = from[0] + (to[0] - from[0]) * e;
      const y = from[1] + (to[1] - from[1]) * e;
      node.setAttribute("transform", `translate(${x},${y})`);
      if (p < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/* 1. Hub vs switch                                                    */
/* ------------------------------------------------------------------ */
export function hubSwitch() {
  const wrap = el("div");
  const bar = el("div", { class: "ctl-row" });
  const sendBtn = el("button", { class: "ctl" }, "Send A → B");
  const busyBtn = el("button", { class: "ctl" }, "C → D at the same time");
  bar.append(sendBtn, busyBtn);
  wrap.append(bar);

  const grid = el("div");
  grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start";
  if (window.innerWidth < 720) grid.style.gridTemplateColumns = "1fr";

  const ST = { A: [34, 32], B: [286, 32], C: [34, 168], D: [286, 168] };
  const DEV = { x: 104, y: 82, w: 112, h: 36 };

  function panel(title, subtitle, colour) {
    const holder = el("div");
    const cap = el("div");
    cap.style.cssText = "font-family:var(--mono);font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:" + colour + ";margin-bottom:6px";
    cap.textContent = title;
    const sub = el("div");
    sub.style.cssText = "font-size:11.5px;color:var(--text-faint);margin-bottom:8px;min-height:32px;line-height:1.4";
    sub.textContent = subtitle;

    const s = svg(320, 200);
    s.append(
      mk("rect", { x: 0, y: 0, width: 320, height: 200, rx: 10, fill: "#0a0e15", stroke: "#1a2434" }),
      mk("rect", { x: DEV.x, y: DEV.y, width: DEV.w, height: DEV.h, rx: 7, fill: "#131b29", stroke: colour, "stroke-width": 1.2 })
    );

    const label = mk("text", {
      x: DEV.x + DEV.w / 2, y: DEV.y + DEV.h / 2 + 4, "text-anchor": "middle",
      fill: colour, "font-size": "10", "letter-spacing": "1.4",
    });
    label.textContent = title.split(" ")[0];
    s.append(label);

    for (const [name, [x, y]] of Object.entries(ST)) {
      const cx = x < 160 ? DEV.x : DEV.x + DEV.w;
      const cy = y < 100 ? DEV.y : DEV.y + DEV.h;
      s.append(mk("line", { x1: x, y1: y, x2: cx, y2: cy, stroke: "#243044", "stroke-width": 1.2 }));
      s.append(mk("circle", { cx: x, cy: y, r: 13, fill: "#182234", stroke: "#2b3a52" }));
      const t = mk("text", { x, y: y + 4, "text-anchor": "middle", fill: "#9fb0c6", "font-size": "11" });
      t.textContent = name;
      s.append(t);
    }

    holder.append(cap, sub, s);
    return { holder, s, sub };
  }

  const hub = panel("HUB · one collision domain", "Every station hears every frame. Only one may talk at a time.", "#ff7a8a");
  const sw = panel("SWITCH · four domains", "Each port is its own domain. Two conversations run at once.", "#3ce8a4");
  grid.append(hub.holder, sw.holder);
  wrap.append(grid);

  function packet(s, colour) {
    const c = mk("circle", { cx: 0, cy: 0, r: 5, fill: colour });
    s.append(c);
    return c;
  }

  const DEV_C = [DEV.x + DEV.w / 2, DEV.y + DEV.h / 2];
  let running = false;

  async function run() {
    if (running) return;
    running = true;
    sendBtn.disabled = busyBtn.disabled = true;

    // Hub: A -> hub -> everyone
    hub.sub.textContent = "A transmits. B, C and D all receive the same signal.";
    const p1 = packet(hub.s, "#ff7a8a");
    await tween(p1, ST.A, DEV_C, 520);
    p1.remove();
    const outs = ["B", "C", "D"].map((n) => {
      const p = packet(hub.s, "#ff7a8a");
      p.setAttribute("transform", `translate(${DEV_C[0]},${DEV_C[1]})`);
      tween(p, DEV_C, ST[n], 520).then(() => p.remove());
      return p;
    });
    await wait(560);
    hub.sub.textContent = "All three were forced to receive. Nobody else could have transmitted meanwhile.";
    void outs;

    // Switch: A->B and C->D simultaneously
    sw.sub.textContent = "A→B and C→D traverse the same switch at the same instant.";
    const a = packet(sw.s, "#3ce8a4");
    await tween(a, ST.A, DEV_C, 420);
    const c = packet(sw.s, "#6cc2ff");
    c.setAttribute("transform", `translate(${DEV_C[0]},${DEV_C[1]})`);
    tween(c, DEV_C, ST.D, 420).then(() => c.remove());
    tween(a, DEV_C, ST.B, 420).then(() => a.remove());
    await wait(500);
    sw.sub.textContent = "Two full-rate conversations, no interference, no waiting.";

    running = false;
    sendBtn.disabled = busyBtn.disabled = false;
  }

  async function both() {
    if (running) return;
    running = true;
    sendBtn.disabled = busyBtn.disabled = true;

    hub.sub.textContent = "A and C transmit together — the signals superimpose. Collision.";
    const pa = packet(hub.s, "#ff7a8a");
    const pc = packet(hub.s, "#ff7a8a");
    tween(pa, ST.A, DEV_C, 500);
    tween(pc, ST.C, DEV_C, 500);
    await wait(520);
    pa.remove(); pc.remove();
    const flash = mk("rect", { x: 0, y: 0, width: 320, height: 200, rx: 10, fill: "#ff7a8a", opacity: 0.18 });
    hub.s.append(flash);
    await wait(180);
    flash.remove();
    hub.sub.textContent = "Both frames destroyed. CSMA/CD forces a back-off and a retry.";

    sw.sub.textContent = "A→B and C→D, same instant.";
    const a = packet(sw.s, "#3ce8a4");
    const c = packet(sw.s, "#6cc2ff");
    tween(a, ST.A, DEV_C, 420).then(() => tween(a, DEV_C, ST.B, 420).then(() => a.remove()));
    tween(c, ST.C, DEV_C, 420).then(() => tween(c, DEV_C, ST.D, 420).then(() => c.remove()));
    await wait(900);
    sw.sub.textContent = "Both delivered intact. The switch decided twice in the same instant.";

    running = false;
    sendBtn.disabled = busyBtn.disabled = false;
  }

  sendBtn.addEventListener("click", run);
  busyBtn.addEventListener("click", both);
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 2. Ethernet frame inspector                                         */
/* ------------------------------------------------------------------ */
const FRAME_FIELDS = [
  { k: "Preamble", b: "7 B", c: "#ff7a8a", d: "<b>Seven octets of <code>0xAA</code></b> — a constant alternating pattern. Its only job is to give the receiver a long run of transitions so its clock recovery circuit can lock onto the sender's timing. It carries <em>zero information</em> by design." },
  { k: "SFD", b: "1 B", c: "#ff9d7a", d: "<b>Start Frame Delimiter, <code>0xAB</code></b> — the one pattern that breaks the rhythm: <code>10101011</code>. That final <code>11</code> tells the receiver &ldquo;the frame starts next.&rdquo; Alignment, not data." },
  { k: "Dst MAC", b: "6 B", c: "#6cc2ff", d: "<b>Destination MAC.</b> The first thing a switch looks at. Unicast = one port, multicast = subscribed ports, broadcast <code>FF:FF:FF:FF:FF:FF</code> = every port." },
  { k: "Src MAC", b: "6 B", c: "#3ce8a4", d: "<b>Source MAC.</b> The thing a switch <em>learns</em> from. &ldquo;This address is behind this port&rdquo; — written into CAM with an age timer." },
  { k: "Type", b: "2 B", c: "#b39dff", d: "<b>EtherType.</b> What is inside: <code>0x0800</code> IPv4, <code>0x86DD</code> IPv6, <code>0x8100</code> a VLAN tag follows, <code>0x0806</code> ARP." },
  { k: "Payload", b: "46–1500 B", c: "#94a3b8", d: "<b>The encapsulated upper layer.</b> A switch never looks here. Minimum 46 bytes exists so that collisions were detectable on old shared wires; padding fills the gap." },
  { k: "FCS", b: "4 B", c: "#ffb648", d: "<b>CRC-32.</b> A checksum over the frame. If it fails the frame is <em>dropped</em>, not corrected. The wire is allowed to be wrong; recovery is the upper layer's problem." },
  { k: "IFG", b: "12 B", c: "#5d6b80", d: "<b>Inter-frame gap.</b> Silence on the wire: 12 byte-times for the receiver to reset between frames. Not part of the frame, but it is part of the wire budget." },
];

export function frame() {
  const wrap = el("div");
  const segs = el("div", { class: "seg-wrap" });
  const info = el("div", { class: "seg-info" });

  FRAME_FIELDS.forEach((f, i) => {
    const b = el("button", { class: "seg" });
    b.innerHTML = `${f.k}<span class="seg-b">${f.b}</span>`;
    b.style.borderColor = f.c + "55";
    b.addEventListener("click", () => {
      segs.querySelectorAll(".seg").forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      info.innerHTML = f.d;
    });
    segs.append(b);
    if (i === 0) {
      b.classList.add("on");
      info.innerHTML = f.d;
    }
  });

  wrap.append(segs, info);
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 3. CAM table                                                        */
/* ------------------------------------------------------------------ */
export function camTable() {
  const wrap = el("div");
  const bar = el("div", { class: "ctl-row" });
  const log = el("div", { class: "log" });
  const tblWrap = el("div");
  tblWrap.style.cssText = "margin-top:12px";

  const MACS = {
    A: "AA:AA:AA:00:00:01",
    B: "BB:BB:BB:00:00:02",
    C: "CC:CC:CC:00:00:03",
    D: "DD:DD:DD:00:00:04",
  };
  const PORTS = { A: 1, B: 2, C: 3, D: 4 };
  let table = {};

  function say(txt, kind) {
    const line = el("div", { class: "l-" + kind });
    line.textContent = txt;
    log.append(line);
    log.scrollTop = log.scrollHeight;
  }

  function draw() {
    const rows = Object.entries(table);
    if (!rows.length) {
      tblWrap.innerHTML =
        '<div style="font-family:var(--mono);font-size:11.5px;color:var(--text-faint);padding:10px 0">table empty</div>';
      return;
    }
    const head = "<tr><th>MAC address</th><th>Port</th><th>Age</th></tr>";
    const body = rows
      .map(([mac, p]) => `<tr><td>${mac}</td><td>${p}</td><td>0 s</td></tr>`)
      .join("");
    tblWrap.innerHTML = `<table class="dt">${head}${body}</table>`;
  }

  function act(from, to) {
    const src = MACS[from];
    const dst = MACS[to];
    table[src] = PORTS[from];
    say(`RX on port ${PORTS[from]}  src=${src}  dst=${dst}`, "learn");
    say(`learn: ${src} → port ${PORTS[from]}`, "learn");

    if (PORTS[from] === PORTS[to]) {
      say(`dst is on the ingress port → filter (drop)`, "drop");
    } else if (table[dst] != null) {
      say(`cam hit → forward out port ${table[dst]} only`, "fwd");
    } else {
      say(`cam miss → flood to all ports except ${PORTS[from]}`, "flood");
      say(`(the reply will teach the switch where ${to} lives)`, "flood");
    }
    draw();
  }

  [["A", "B"], ["B", "A"], ["C", "A"], ["D", "C"]].forEach(([f, t]) => {
    bar.append(
      el("button", { class: "ctl", onclick: () => act(f, t) }, `${f} → ${t}`)
    );
  });
  bar.append(
    el(
      "button",
      {
        class: "ctl",
        onclick: () => {
          table = {};
          log.innerHTML = "";
          say("table cleared", "drop");
          draw();
        },
      },
      "Clear"
    )
  );

  const hint = el("div");
  hint.style.cssText = "font-size:12px;color:var(--text-faint);margin-bottom:10px";
  hint.textContent =
    "Try A→B (unknown: floods), then B→A (both known: forwards). Then D→C and watch it flood again.";

  wrap.append(hint, bar, log, tblWrap);
  log.innerHTML = '<div style="color:var(--text-faint)">activity log — send a frame to begin</div>';
  draw();
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 4. OSI stack                                                        */
/* ------------------------------------------------------------------ */
const OSI = [
  { n: 7, name: "Application", dev: "you", d: "<b>HTTP, DNS, SMTP, RTP.</b> The meaning. What the user or program actually wants to happen. Solves: representing intent in bytes both ends understand." },
  { n: 6, name: "Presentation", dev: "library", d: "<b>Encoding, compression, encryption.</b> Character sets, TLS record formatting, serialisation. Solves: two systems that represent the same value differently." },
  { n: 5, name: "Session", dev: "library / service", d: "<b>Dialogue management.</b> Who speaks when, resumption, checkpoints. Solves: long conversations that must survive interruption." },
  { n: 4, name: "Transport", dev: "host stack", d: "<b>TCP / UDP / QUIC.</b> Ports, ordering, retransmission, flow and congestion control. Solves: the network loses and reorders things, and the application should not have to care." },
  { n: 3, name: "Network", dev: "router", d: "<b>IP.</b> Logical addressing, routing between networks, TTL, fragmentation. Solves: a flat Layer 2 world cannot scale or cross media. <em>Devices here rewrite L2 and preserve L3.</em>" },
  { n: 2, name: "Data link", dev: "switch", d: "<b>Ethernet, VLAN, MAC.</b> Framing, addressing on one link, error detection. Solves: a hub cannot decide who a frame is for. <em>Devices here read the frame header and nothing above it.</em>" },
  { n: 1, name: "Physical", dev: "hub, cable, optics", d: "<b>Symbols on a medium.</b> Voltage, wavelength, PAM4 levels, clock recovery, the preamble. Solves: turning bits into something that survives a wire." },
];

export function osi() {
  const wrap = el("div");
  const stack = el("div", { class: "osi" });
  const detail = el("div", { class: "osi-detail" });

  OSI.forEach((L, i) => {
    const row = el("div", { class: "osi-row" });
    row.append(
      el("div", { class: "osi-n" }, String(L.n)),
      el("div", { class: "osi-name" }, L.name),
      el("div", { class: "osi-dev" }, L.dev)
    );
    row.addEventListener("click", () => {
      stack.querySelectorAll(".osi-row").forEach((r) => r.classList.remove("on"));
      row.classList.add("on");
      detail.innerHTML = `<b>Layer ${L.n} — ${L.name}.</b> ${L.d}`;
    });
    if (i === 1) {
      row.classList.add("on");
      detail.innerHTML = `<b>Layer ${L.n} — ${L.name}.</b> ${L.d}`;
    }
    stack.append(row);
  });

  wrap.append(stack, detail);
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 5. Addressing modes (static cards)                                  */
/* ------------------------------------------------------------------ */
export function addressModes() {
  return el("div", {
    class: "mode-grid",
    html: `
      <div class="mode-card uni">
        <h4>UNICAST</h4>
        <div class="mc-mac">dst = a specific MAC<br>e.g. AA:BB:CC:00:11:22</div>
        <p><b>One receiver.</b> Forwarded out exactly one port, because the CAM table knows where that address lives. The default and the overwhelming majority of traffic.</p>
      </div>
      <div class="mode-card multi">
        <h4>MULTICAST</h4>
        <div class="mc-mac">dst = a group<br>e.g. 01:00:5E:00:00:FB</div>
        <p><b>Whoever joined.</b> One copy on the wire, many receivers. Needs a subscription mechanism (IGMP snooping) so uninterested ports are pruned.</p>
      </div>
      <div class="mode-card bcast">
        <h4>BROADCAST</h4>
        <div class="mc-mac">dst = FF:FF:FF:FF:FF:FF</div>
        <p><b>Everyone, always.</b> Flooded to every port in the broadcast domain. Used by ARP and DHCP. Cannot be learned, cannot be pruned &mdash; this is why storms exist.</p>
      </div>`,
  });
}

/* ------------------------------------------------------------------ */
/* 6. Encapsulation                                                    */
/* ------------------------------------------------------------------ */
const ENCAP = [
  { layer: "APP", hdr: "", body: "GET /  (your intent, as bytes)" },
  { layer: "L4 TCP", hdr: "sport=52344 dport=80 seq ack flags", body: "GET /" },
  { layer: "L3 IP", hdr: "src=192.168.1.10 dst=203.0.113.10 ttl=64", body: "TCP[ ... ]" },
  { layer: "L2 ETH", hdr: "dmac=router  smac=you  type=0x0800", body: "IP[ ... ]" },
  { layer: "L1 PHY", hdr: "preamble 0xAA x7 · SFD 0xAB", body: "symbols on the wire" },
];

export function encaps() {
  const wrap = el("div");
  const bar = el("div", { class: "ctl-row" });
  const rows = el("div", { class: "stack-rows" });
  const note = el("div");
  note.style.cssText = "font-size:12.5px;color:var(--text-faint);min-height:38px";
  let depth = 1;

  const next = el("button", { class: "ctl on" }, "Wrap next layer →");
  const reset = el("button", { class: "ctl" }, "Reset");
  bar.append(next, reset);

  function draw() {
    rows.innerHTML = "";
    for (let i = depth - 1; i >= 0; i--) {
      const d = ENCAP[i];
      const r = el("div", { class: "stk" });
      r.innerHTML = `<span class="stk-layer">${d.layer}</span><span class="stk-hdr">${d.hdr || "&mdash;"}</span><span class="stk-body">${d.body}</span>`;
      rows.append(r);
    }
    note.textContent =
      depth === 1
        ? "Just the application's intent. Nothing on the wire yet."
        : depth === 5
        ? "Now it is a frame, and it can be transmitted. A switch will read only the L2 line. A router reads only L3 and rebuilds L2."
        : `Layer ${ENCAP[depth - 1].layer} header added, addressed to the peer at that same layer.`;
    next.textContent = depth < ENCAP.length ? "Wrap next layer →" : "Fully encapsulated";
    next.classList.toggle("on", depth < ENCAP.length);
    next.style.opacity = depth < ENCAP.length ? "1" : "0.5";
  }

  next.addEventListener("click", () => {
    if (depth < ENCAP.length) depth++;
    draw();
  });
  reset.addEventListener("click", () => {
    depth = 1;
    draw();
  });

  wrap.append(bar, rows, note);
  draw();
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 7. Three walls                                                      */
/* ------------------------------------------------------------------ */
const WALLS = [
  {
    name: "The wire wall",
    val: "10–20 pJ/bit",
    fill: 100,
    tick: 18,
    cmp: "1.6 Tb/s × 10 pJ = 16 W per port · target ~3 W",
    colour: "#ff7a8a",
  },
  {
    name: "The packet wall",
    val: "2.38 Gpps / port",
    fill: 100,
    tick: 9,
    cmp: "min-size frames at 1.6 Tb/s · a core pipeline does ~0.2 Gpps",
    colour: "#ffb648",
  },
  {
    name: "The memory wall",
    val: "20 GB / port",
    fill: 100,
    tick: 2,
    cmp: "1.6 Tb/s × 100 ms RTT · on-chip memory is ~0.4 GB",
    colour: "#6cc2ff",
  },
];

export function walls() {
  const wrap = el("div", { class: "bars" });
  WALLS.forEach((w) => {
    const row = el("div", { class: "bar-row" });
    row.append(
      el(
        "div",
        { class: "bar-top" },
        el("span", { class: "bar-name" }, w.name),
        el("span", { class: "bar-val" }, w.val)
      )
    );
    const track = el("div", { class: "bar-track" });
    const fill = el("div", { class: "bar-fill" });
    fill.style.background = `linear-gradient(90deg, ${w.colour}55, ${w.colour})`;
    const tick = el("div");
    tick.style.cssText = `position:absolute;top:-2px;bottom:-2px;left:${w.tick}%;width:2px;background:#e7eef7;opacity:.85`;
    track.append(fill, tick);
    row.append(track, el("div", { class: "bar-cmp" }, w.cmp));
    wrap.append(row);
    setTimeout(() => (fill.style.width = w.fill + "%"), 120);
  });

  const legend = el("div");
  legend.style.cssText =
    "font-family:var(--mono);font-size:10.5px;color:var(--text-faint);margin-top:14px";
  legend.textContent = "bar = demand at 1.6 Tb/s · white tick = what today's design provides";
  wrap.append(legend);
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 8. Scheduled vs statistical slots                                   */
/* ------------------------------------------------------------------ */
export function slots() {
  const wrap = el("div", { class: "slots" });
  const bar = el("div", { class: "ctl-row" });
  const btn = el("button", { class: "ctl on" }, "Inject load");
  bar.append(btn);

  const N = 16;

  const headA = el("div", { class: "slots-head" });
  headA.innerHTML = '<b>STATISTICAL</b> — arrival timing is random, the queue absorbs it';
  const trackA = el("div", { class: "slot-track" });

  const headB = el("div", { class: "slots-head" });
  headB.innerHTML = '<b>SCHEDULED</b> — departure slots assigned, nothing waits';
  const trackB = el("div", { class: "slot-track" });

  const readA = el("div");
  readA.style.cssText = "font-family:var(--mono);font-size:11px;color:var(--rose);margin-bottom:16px";
  const readB = el("div");
  readB.style.cssText = "font-family:var(--mono);font-size:11px;color:var(--sig);margin-bottom:16px";

  const cellsA = [];
  const cellsB = [];
  for (let i = 0; i < N; i++) {
    const a = el("div", { class: "slot-cell" });
    const fa = el("div", { class: "fill" });
    fa.style.background = "linear-gradient(180deg,#ff7a8a,#8d3d47)";
    a.append(fa);
    trackA.append(a);
    cellsA.push(fa);

    const b = el("div", { class: "slot-cell" });
    const fb = el("div", { class: "fill" });
    fb.style.background = "linear-gradient(180deg,#3ce8a4,#1d7a58)";
    b.append(fb);
    trackB.append(b);
    cellsB.push(fb);
  }

  let jitter = 0;
  function inject() {
    let sum = 0;
    let max = -Infinity;
    let min = Infinity;
    cellsA.forEach((f) => {
      const h = 18 + Math.random() * 82;
      f.style.height = h + "%";
      sum += h;
      max = Math.max(max, h);
      min = Math.min(min, h);
    });
    jitter = Math.round(max - min);
    readA.textContent = `output jitter ≈ ${jitter}% of slot · depth absorbed = full queue`;
    readB.textContent = "output jitter = 0 · every burst leaves in its assigned slot";
  }

  // scheduled side is deterministic
  const pattern = [55, 62, 58, 66, 55, 60, 70, 58, 62, 55, 66, 60, 58, 64, 56, 62];
  pattern.forEach((p, i) => {
    setTimeout(() => (cellsB[i].style.height = p + "%"), 200 + i * 22);
  });

  btn.addEventListener("click", inject);
  wrap.append(bar, headA, trackA, readA, headB, trackB, readB);
  inject();
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 9. Research checklist                                               */
/* ------------------------------------------------------------------ */
const CHECK_ITEMS = [
  ["Measure burst-mode settling at 200 G/lane", "Cold power/phase state to usable BER. This single number sets the slot size and the whole budget."],
  ["Test phase continuity through a delay line and a gate", "If coherence breaks per slot, you pay re-acquisition on every burst."],
  ["Build a slot decoder that touches no packet memory", "Decode control information at 2.38 Gpps without a table walk, or you have rebuilt the memory wall."],
  ["Quantify slot alignment precision", "Any guard band you must keep is a tax on the 9.5% of wire you reclaimed."],
  ["Write the one-page falsification test", "One port, four delay stages, one controller. State the pass/fail number before you build it."],
];

export function checklist() {
  const wrap = el("div", { class: "checklist" });
  const KEY = "pc-checklist-v1";
  let state = {};
  try {
    state = JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    state = {};
  }

  CHECK_ITEMS.forEach(([title, desc], i) => {
    const row = el("div", { class: "chk" });
    row.innerHTML = `<div class="box">✓</div><div><div class="chk-t">${title}</div><div class="chk-d">${desc}</div></div>`;
    if (state[i]) row.classList.add("done");
    row.addEventListener("click", () => {
      const on = row.classList.toggle("done");
      state[i] = on;
      localStorage.setItem(KEY, JSON.stringify(state));
    });
    wrap.append(row);
  });
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 10. Problem → device chain                                          */
/* ------------------------------------------------------------------ */
const CHAIN = [
  { n: "01", dev: "HUB", colour: "#ff7a8a", solves: "Nothing — it only repeats.", leaves: "Collision: one shared electrical path, one talker at a time." },
  { n: "02", dev: "SWITCH", colour: "#ffb648", solves: "Collision — a private link per port, full duplex.", leaves: "Broadcast: unknowns flood, the table is flat, one domain." },
  { n: "03", dev: "ROUTER", colour: "#6cc2ff", solves: "Broadcast domains and flat L2 scale.", leaves: "Per-packet cost, buffer depth, address exhaustion." },
  { n: "04", dev: "SCHEDULED FABRIC", colour: "#3ce8a4", solves: "The memory wall and jitter.", leaves: "Scheduling complexity, propagation-aware grants, brittleness." },
];

export function problemChain() {
  const wrap = el("div", { class: "chain" });
  CHAIN.forEach((s) => {
    const c = el("div", { class: "chain-step" });
    c.innerHTML = `
      <div class="chain-n">${s.n}</div>
      <h5 style="color:${s.colour}">${s.dev}</h5>
      <div class="chain-row"><span class="chain-k">resolves</span><span class="chain-solves">${s.solves}</span></div>
      <div class="chain-row"><span class="chain-k">leaves</span><span class="chain-leaves">${s.leaves}</span></div>`;
    c.addEventListener("click", () => {
      wrap.querySelectorAll(".chain-step").forEach((x) => x.classList.remove("on"));
      c.classList.add("on");
    });
    wrap.append(c);
  });
  if (window.innerWidth < 780) wrap.style.gridTemplateColumns = "1fr 1fr";
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 11. Connectors and media                                            */
/* ------------------------------------------------------------------ */
const PIN_COLOURS = ["#f2a25c", "#e07b39", "#8fd18f", "#6cc2ff", "#a8d8ff", "#3f9e5f", "#c98a5a", "#8a5a3a"];
const PIN_NAMES = ["w/org", "orange", "w/grn", "blue", "w/blu", "green", "w/brn", "brown"];

export function media() {
  const wrap = el("div");
  const bar = el("div", { class: "ctl-row" });
  const bCopper = el("button", { class: "ctl on" }, "RJ45 · copper");
  const bFibre = el("button", { class: "ctl" }, "SFP · fibre");
  const panel = el("div", { class: "media-panel" });
  bar.append(bCopper, bFibre);

  function copper() {
    bCopper.classList.add("on");
    bFibre.classList.remove("on");
    const pins = PIN_COLOURS.map(
      (c, i) =>
        `<div class="pin" style="background:${c}"><span>${i + 1}</span></div>`
    ).join("");
    const names = PIN_NAMES.map((n) => `<div class="pin-name">${n}</div>`).join("");
    panel.innerHTML = `
      <div class="media-title">8P8C &ldquo;RJ45&rdquo; · four twisted pairs · ~100 m</div>
      <div class="pins">${pins}</div>
      <div class="pin-names">${names}</div>
      <div class="pin-brackets">
        <div class="brk" style="border-color:#6cc2ff;color:#6cc2ff">pairs 1–2 · TX (10/100)</div>
        <div class="brk" style="border-color:#3ce8a4;color:#3ce8a4">pairs 3–6 · RX (10/100)</div>
        <div class="brk" style="border-color:#ffb648;color:#ffb648">pairs 4,5,7,8 · unused at 10/100</div>
      </div>
      <p class="media-note">Separate TX and RX pairs are <b>why full duplex is possible</b> — a switch gives each station its own pair in each direction. A hub ties every port onto one shared path, so both directions contend and a collision point exists. At 1000BASE-T all four pairs run both ways, separated by echo cancellation rather than separate wires.</p>`;
  }

  function fibre() {
    bFibre.classList.add("on");
    bCopper.classList.remove("on");
    panel.innerHTML = `
      <div class="media-title">SFP cage + hot-swappable module</div>
      <div class="cage-row">
        <div class="cage"><div class="cage-module">SFP28<span>25G</span></div></div>
        <div class="cage-legend">
          <div><b style="color:var(--sig)">→ TX</b> laser (fibre) or PHY (copper)</div>
          <div><b style="color:var(--sky)">← RX</b> photodiode or PHY</div>
          <div style="color:var(--text-faint);margin-top:8px">the switch ASIC only ever sees<br>an electrical SerDes lane</div>
        </div>
      </div>
      <p class="media-note">The cage is a standard electrical interface; the module is where <b>media and reach</b> are decided. Same port, different worlds: DAC copper for 1–3 m, SR optics for ~100 m, LR for 10 km. <b>This is layering made physical</b> — and it is where the wire wall lives, at 10–20 pJ per bit.</p>
      <table class="dt" style="margin-bottom:0">
        <thead><tr><th>Module</th><th>Lanes</th><th>Rate</th></tr></thead>
        <tbody>
          <tr><td>QSFP28</td><td>4</td><td>100 Gb/s</td></tr>
          <tr><td>QSFP-DD</td><td>8</td><td>400 Gb/s</td></tr>
          <tr><td>OSFP</td><td>8</td><td>800 Gb/s</td></tr>
          <tr><td>OSFP-XD</td><td>16</td><td>1.6 Tb/s</td></tr>
        </tbody>
      </table>`;
  }

  bCopper.addEventListener("click", copper);
  bFibre.addEventListener("click", fibre);
  wrap.append(bar, panel);
  copper();
  return wrap;
}

export const WIDGETS = {
  hubSwitch,
  media,
  frame,
  camTable,
  osi,
  problemChain,
  addressModes,
  encaps,
  walls,
  slots,
  checklist,
  journey,
  peering,
  rpkiCheck,
  edgeQueue,
  vantage,
  ...BENCH_WIDGETS,
  ...VIS_WIDGETS,
  ...LAB_WIDGETS,
  ...L2_WIDGETS,
};
