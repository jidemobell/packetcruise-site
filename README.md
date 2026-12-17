# Packet Cruise

**From a hub to a terabit fabric — 37 lessons, each one the reason the next exists.**

An interactive study path for network engineering that starts with the voltage on a wire, ends
at a bufferless scheduled 1.6 Tb/s optical fabric, and finishes on a bench where you test
whether the idea survives the arithmetic. No framework, no dependencies, no build step.

---

## The PacketCruise hub

This site is the front door for the PacketCruise ecosystem:

| Route | What it is |
|---|---|
| `#/` | **Learn** — the 37-lesson visual path, with labs and interactive figures |
| `#/tools` | **Tools hub** — compares Learn, Studio and Bench and how they fit together |
| `#/blog` | **Notes** — tutorials and build notes; the first is [A broadcast storm kills a gigabit link in 51 microseconds](#/blog/broadcast-storm) |
| `#/setup` | Lab setup guide (Tier 0–2 tooling) |

External destinations (configured in `src/hub.js`):

- **Studio** — [studio.packetcruise.com](https://studio.packetcruise.com), the browser app for quick experiments.
- **Bench** — [github.com/jidemobell/packetcruise-bench](https://github.com/jidemobell/packetcruise-bench), the native macOS GNS3 companion. **Early preview, source only** — no installer yet; requires your own GNS3.app and licensed images.

The topbar links to Tools, Notes, Studio and Bench; the same links live in the sidebar for narrow screens.
The blog is part of this site on purpose: notes are self-contained pages under `#/blog/<id>` so the
main domain owns the canonical copy instead of scattering content across subdomains.

---

## Run it

```bash
npm run dev          # or: node server.mjs
# → http://localhost:5173
```

Requires Node 18+. There is nothing to install.

> **Port warning:** use a port the browser will actually load. Chrome and Firefox block a list
> of "unsafe" ports — including **514** (rsh), 6000, 6665–6669 and others — with
> `ERR_UNSAFE_PORT`, and the page will appear to be broken when it is not. 5173 is safe.
> Override with `PORT=8080 node server.mjs` if you need to.

## Deploy it

Any static host works, because the app is plain HTML + ES modules.

```bash
vercel            # from this folder; no build command needed
```

`vercel.json` is already set up with `cleanUrls`. Routing is hash-based, so no rewrites are
required.

### Domains

| Host | Serves |
|---|---|
| `www.packetcruise.com` | This repository — Learn, Tools hub and Notes |
| `packetcruise.com` | `301` redirect to `https://www.packetcruise.com` |
| `studio.packetcruise.com` | PacketCruise Studio (browser app) |
| `github.com/jidemobell/packetcruise-bench` | PacketCruise Bench source (early preview, no installer yet) |

Studio currently occupies the apex, so cut over in this order:

1. Add **`studio.packetcruise.com`** as a custom domain on Studio's existing Cloudflare Pages
   project and wait for TLS to become active.
2. Deploy this repository on Vercel (root = repo root, no build command, output = `.`) or as a new
   Cloudflare Pages project, then attach `www.packetcruise.com` and `packetcruise.com`.
3. Remove the apex/`www` domains from the Studio project and enable the apex → `www` redirect on
   the main site.
4. Make `packetcruise-bench` public and keep its README marked “source only”.

The Studio destination is configured in one place: `STUDIO_URL` in `src/hub.js`.

---

## The path

| Part | Lessons | What it establishes |
|---|---|---|
| **I — The Wire** | 1–5 | Signals, the hub and its collision point, connectors and media, line coding and FEC, the Ethernet frame |
| **II — The Switch** | 6–8 | Learn / forward / flood / filter, the CAM table, why the OSI model exists |
| **II½ — Inside the box** | 9–10 | The crossbar and head-of-line blocking, queueing theory |
| **III — Intent** | 11–13 | Unicast / multicast / broadcast, what payloads need, encapsulation |
| **IV — Scale** | 14–20 | VLANs, routers, routing protocols (RIP/OSPF/EIGRP/IS-IS), internet routing, DNS, NAT, one request across the Atlantic |
| **V — The Edge** | 21–26 | The three walls, the widening estate, the bufferless fabric, the preamble, open problems, how to explore |
| **VI — The Bench** | 27–30 | Close the budget, run a scheduler, kill tests, the scoreboard |
| **VII — Prior Art** | 31–33 | The graveyard, today's competitors, where your novelty actually is |
| **VIII — The Commons** | 34–37 | Between networks: peering economics, routing trust (RPKI), the edge queue (bufferbloat/AQM), public internet measurement |

The connective tissue is causal. Each part carries a `because` clause, and the switch lesson
contains a `problem → device` chain where every device's *leaves* line is the specification for
the next one.

Part II½ exists because the course originally *hand-waved how a switch moves a packet internally*
— and without that mechanism, the "20 GB buffer" number in Part V looks arbitrary instead of
derived. Part VI exists because a claim you cannot compute is not a claim.

---

## Structure

```
project/
├── index.html            app shell
├── server.mjs            zero-dependency static server (dev)
├── vercel.json           static deploy config
└── src/
    ├── styles.css        design system + widget styles
    ├── main.js           hash router, sidebar, progress, block renderer
    ├── dom.js            shared 12-line element helper
    ├── hub.js            ecosystem links + tools data (Learn, Studio, Bench)
    ├── blog.js           Notes posts (first: broadcast-storm tutorial)
    ├── widgets.js        interactive diagrams (registry + physics/switch widgets)
    ├── widgets-vis.js    Part I–IV visuals (waveform, duplex, CAM, VLAN, LPM, DNS, NAT)
    ├── widgets-journey.js  transatlantic journey (drag the packet, city pins, fibre vs GEO)
    ├── widgets-research.js interdomain widgets (peering, RPKI, edge queue, vantage points)
    ├── widgets-labs.js   visuals for the labs (counters, hex layers, netem, AS path)
    ├── widgets-bench.js  bench widgets (fabric, FEC, queueing, budget, scheduler, kill tests, prior art)
    └── lessons/
        ├── index.js      parts + lesson registry (ordering lives here)
        ├── wire.js       Part I
        ├── switch.js     Part II
        ├── box.js        Part II½
        ├── intent.js     Part III
        ├── scale.js      Part IV
        ├── edge.js       Part V
        ├── bench.js      Part VI
        ├── prior.js      Part VII
        └── commons.js    Part VIII
```

Progress is stored in `localStorage` under `packetcruise.progress.v1`. Checklist state is
separate, under `pc-checklist-v1`. Nothing leaves the browser.

---

## Adding a lesson

Append an object to the relevant file in `src/lessons/`. Order in the file is order in the course.

```js
{
  id: "my-lesson",          // unique, used in the URL (#/l/my-lesson)
  part: "bench",            // wire | switch | box | intent | scale | edge | bench
  title: "…",
  subtitle: "…",
  blocks: [ /* see below */ ],
}
```

### Block types

| `t` | Fields | Renders |
|---|---|---|
| `lead` | `html` | Large intro paragraph |
| `p` | `html` | Paragraph |
| `key` | `html`, `label?` | Highlighted key-idea box |
| `note` | `html`, `label?` | Dashed aside / misconception |
| `ul` / `ol` | `items: string[]` | List |
| `table` | `head: string[]`, `rows: string[][]` | Data table |
| `code` | `text` | Monospace block |
| `from` | `prev`, `now` | Hand-off bar showing what the previous lesson established and what this one does |
| `fig` | `kind`, `caption`, `spec?` | Interactive widget (`spec` drives `topo` diagrams) |
| `lab` | `title`, `need`, `setup[]`, `setupTitle?`, `setupNote?`, `steps[]`, `out?`, `warn?` | Terminal lab: prerequisites, copy-able commands, expected output, caveat |

### Widgets

Registered in `WIDGETS` (`src/widgets.js` merges `BENCH_WIDGETS` from `src/widgets-bench.js`):

`hubSwitch` · `waveform` · `duplex` · `media` · `lightpath` · `frame` · `vlanTag` · `camTable` · `camLookup` ·
`osi` · `problemChain` · `addressModes` · `encaps` · `lpm` · `dnsTree` · `natRewrite` · `preambleScale` · `qos` · `radix` · `domains` · `collisionCounters` · `hexLayers` · `netemDelay` · `asPath` · `captureFrame` · `readCapture` · `topo` · `phyChain` · `crossbar` · `igmpJoin` · `loopStorm` · `countToInfinity` ·
`walls` · `slots` · `checklist` · `journey` · `peering` · `rpkiCheck` · `edgeQueue` · `vantage` · `fabric` · `fec` · `queuing` · `budget` · `scheduler` ·
`killtests` · `prior`

To add one, export a function that returns an `HTMLElement` and register it.

### Cross-references

Never hardcode a lesson number. Use the token form, which resolves at render time:

```js
"…as we saw in {{L:frame}}…"   →   "…as we saw in lesson 4…"
```

---

## Labs

Seventeen lessons ship a **terminal lab**: a **Before you start** box listing what to install,
real commands with copy buttons, expected output, and a caveat. The full toolkit guide lives at
`#/setup` (also linked from the sidebar and from every lab header).

Labs are tiered so you can start with nothing installed, and the setup page ends with a
generated index of every lab and what it needs.

| Lab | Lesson | Needs |
|---|---|---|
| Port speed and duplex | 1 | nothing |
| Collisions on your link | 3 | nothing |
| Watch a real frame | 4 | sudo |
| Grow a forwarding table | 5 | nothing |
| **See a CAM table for real** | 6 | nothing → optional VM |
| Build a queue, watch latency appear | 10 | Linux VM |
| See the layers in hex | 13 | sudo |
| Tag a frame, split a domain | 14 | Linux VM |
| Watch TTL do its job | 15 | nothing |
| Which network carries your packets | 16 | nothing |
| Walk the DNS tree | 17 | nothing |
| Prove you are behind NAT | 18 | nothing |
| Read real AS paths from a public looking glass | 34 | nothing |
| Check a route's RPKI status yourself | 35 | nothing |
| Measure bufferbloat on your own connection | 36 | nothing |
| Measure a prefix's visibility from public data | 37 | nothing |

| Tier | Tooling | What it shows |
|---|---|---|
| **0 — built in** | `arp`, `tcpdump -e`, `netstat -rn`, `route -n get`, `traceroute`, `dig +trace`, `ifconfig` | MAC headers on the wire, the forwarding/routing tables, TTL decrement, the DNS delegation walk, real duplex state |
| **1 — one brew install** | `tshark` | Field extraction: `tshark -e eth.src -e eth.dst -T fields` is the CAM input as CSV |
| **2 — free Linux VM** | `lima` + `ip netns` / `veth` / `bridge` | A real switch: `bridge fdb show` **is** a CAM table, `bridge vlan show` **is** VLAN isolation |

The macOS caveat: network namespaces are a Linux kernel feature, so tier 2 needs a VM. GNS3 is
free — what costs money is the proprietary IOS images, and you do not need them to demonstrate
any concept in this course.

---

## Design notes

- **Zero dependencies.** No build, no `node_modules`, no framework.
- **One live visual per lesson** — 52 of them, spread across all eight parts. Static diagrams where a diagram is enough;
  interaction where a concept only lands by moving it.
- **Every number is stated and computable.** 2.38 Gpps, 9.5 %, 152 Gb/s, 200 m of fibre per
  microsecond, ρ²/2(1−ρ). The bench exists so a reader can reproduce the arithmetic instead of
  trusting it.
