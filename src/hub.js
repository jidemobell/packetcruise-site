// PacketCruise ecosystem — shared destinations for the hub, topbar and posts.
export const STUDIO_URL = "https://studio.packetcruise.com";
export const BENCH_URL = "https://github.com/jidemobell/packetcruise-bench";

export const TOOLS = [
  {
    id: "learn",
    kicker: "Learn · this site",
    name: "PacketCruise Learn",
    tagline: "Networks, explained by the failure that caused each invention.",
    body: "Thirty-seven visual lessons from the voltage on a wire to a bufferless optical fabric — with interactive figures and labs you can run yourself. Each section exists because the one before it failed at something.",
    chips: ["37 lessons", "8 parts", "Free · no signup"],
    href: "#/l/signals",
    cta: "Start the path",
    external: false,
    status: "Open",
  },
  {
    id: "studio",
    kicker: "Studio · browser app",
    name: "PacketCruise Studio",
    tagline: "Try network ideas in a browser tab — no install, no licence.",
    body: "A fast bench for network engineering ideas: run experiments, inspect packets, question simulated devices and watch a curve respond as you move a knob. Start with the broadcast-storm experiment.",
    chips: ["Runs in browser", "No setup", "studio.packetcruise.com"],
    href: STUDIO_URL,
    cta: "Open Studio",
    external: true,
    status: "Live",
  },
  {
    id: "bench",
    kicker: "Bench · macOS app",
    name: "PacketCruise Bench",
    tagline: "A native, modern home for GNS3 labs on your Mac.",
    body: "Starts the GNS3 server from your installed GNS3.app, opens the bundled Web UI in a native window with a dark theme, a working Web console and an Image Library that scans local images and registers Dynamips templates.",
    chips: ["macOS · Apple Silicon", "Requires GNS3.app", "GPL-3.0 · source on GitHub"],
    href: BENCH_URL,
    cta: "View source on GitHub",
    external: true,
    status: "Early preview · source only",
  },
];
