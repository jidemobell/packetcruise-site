import wire from "./wire.js";
import sw from "./switch.js";
import box from "./box.js";
import intent from "./intent.js";
import scale from "./scale.js";
import edge from "./edge.js";
import bench from "./bench.js";
import prior from "./prior.js";
import commons from "./commons.js";

// `because` is the reason the NEXT part exists — it is printed between cards.
export const parts = [
  { id: "wire",   num: "I",    title: "The Wire",        blurb: "Signal, hub, media, coding, frame",
    because: "a signal needs a shape before it can carry a meaning" },
  { id: "switch", num: "II",   title: "The Switch",      blurb: "Decision, table, layers",
    because: "a frame needs a decision before it can be delivered" },
  { id: "box",    num: "II½",  title: "Inside the box",  blurb: "Fabric and queueing",
    because: "a decision needs somewhere to happen before it can be made fast" },
  { id: "intent", num: "III",  title: "Intent",          blurb: "Who listens, what we carry",
    because: "a decision needs an intent before it can be prioritised" },
  { id: "scale",  num: "IV",   title: "Scale",           blurb: "VLAN, router, routing, internet, NAT, journey",
    because: "one domain cannot hold the estate before it needs boundaries" },
  { id: "edge",   num: "V",    title: "The Edge",        blurb: "The walls, and what comes next",
    because: "the estate cannot keep widening before the physics says no" },
  { id: "bench",  num: "VI",   title: "The Bench",       blurb: "Budget, scheduler, kill tests",
    because: "a claim needs a number before it can be defended" },
  { id: "prior",  num: "VII",  title: "Prior Art",       blurb: "The graveyard, the competition, your delta",
    because: "a number means nothing until you know who already published it" },
  { id: "commons", num: "VIII", title: "The Commons",     blurb: "Peering, trust, edge queues, measurement",
    because: "a result needs a live problem before it can change anything" },
];

const all = [...wire, ...sw, ...box, ...intent, ...scale, ...edge, ...bench, ...prior, ...commons];

export const lessons = all.map((l, i) => ({
  ...l,
  index: i,
  n: i + 1,
  total: all.length,
  partMeta: parts.find((p) => p.id === l.part),
}));

export const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));

export const firstOfPart = Object.fromEntries(
  parts.map((p) => [p.id, lessons.find((l) => l.part === p.id)?.id])
);
