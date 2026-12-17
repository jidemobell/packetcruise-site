// PacketCruise Notes — tutorials and field notes from building the tools.
// The first post is rendered on the main site so packetcruise.com/notes owns the canonical copy.

export const BLOG_POSTS = [
  {
    id: "broadcast-storm",
    kind: "Tutorial",
    title: "A broadcast storm kills a gigabit link in 51 microseconds",
    subtitle:
      "Ethernet has no hop count. Cable two switches together twice, and the arithmetic does the rest.",
    date: "2026-12-17",
    dateLabel: "17 December 2026",
    readTime: "5 min read",
    tags: ["Ethernet", "Switching", "Performance"],
    excerpt:
      "One broadcast frame on a two-switch loop already owns a third of a gigabit. One lap later it owns two thirds. One and a half laps is all it takes.",
    related: ["addressing"],
    body: `
      <p>I have spent a long time looking after networks, and the failures that cost the most are never the complicated ones. They are the ones where the link is 100% busy and 0% useful, the monitoring says “up”, and nobody can log in to ask why.</p>
      <p>A broadcast storm is that failure in its purest form. It also has the property that almost nobody believes the numbers until they work them out.</p>

      <h2>Frames do not die of old age</h2>
      <p>Ethernet has no TTL. IP has one: every router decrements it and drops the packet at zero, which is why a routing loop eventually ends. A layer 2 frame has no such field. If two switches are cabled together twice, a broadcast that leaves a host is flooded out of every port, arrives at the other switch, is flooded again, comes back, and is flooded again. Nothing in the protocol will ever stop it.</p>
      <p>The remedy is a protocol or correct cabling, not a timer. No timer exists.</p>

      <h2>The part people get wrong: the seed</h2>
      <p>The intuition is that a storm takes time to build — one frame becomes two, four, eight, and eventually the link fills. True, but the starting point is not “almost nothing”.</p>
      <p>Take a two-switch loop carrying 1500-byte frames at 1 Gb/s. One lap is: transmit 12 µs, switch, transmit 12 µs, switch — 34 µs, with a realistic 5 µs of store-and-forward per hop. A single frame that returns every lap occupies 12 µs of every 34 µs.</p>
      <p>That is <strong>35% of the link. From one broadcast frame.</strong></p>

      <h2>1.5 laps, 51 microseconds</h2>
      <p>Each lap doubles the copies in flight, so each lap doubles the share the loop owns. Saturating means 0.35 × 2ⁿ = 1, so n = log₂(1/0.35) ≈ 1.5 laps.</p>
      <p>1.5 × 34 µs = <strong>51 µs</strong>, and it took about three frames to fill the link.</p>
      <p>That number is why storms get misdiagnosed. 51 µs is shorter than the polling interval of most monitoring, shorter than a human can react, and shorter than the ARP exchange during which the problem started. By the time anyone looks, the network has been saturated for hours. You are not watching a degradation; you are looking at the aftermath.</p>

      <h2>Bandwidth does not help</h2>
      <p>The obvious response is to throw line rate at it. Here is the same loop at four speeds:</p>
      <table class="dt">
        <thead>
          <tr><th>Line rate</th><th>Share one frame owns</th><th>Laps to saturate</th><th>Time to saturation</th></tr>
        </thead>
        <tbody>
          <tr><td>100 Mb/s</td><td>48%</td><td>1.06</td><td>265 µs</td></tr>
          <tr><td>1 Gb/s</td><td>35%</td><td>1.50</td><td>51 µs</td></tr>
          <tr><td>10 Gb/s</td><td>9.7%</td><td>3.37</td><td>42 µs</td></tr>
          <tr><td>100 Gb/s</td><td>1.2%</td><td>6.42</td><td>66 µs</td></tr>
        </tbody>
      </table>
      <p>Faster interfaces move the frame in less time, but they also shorten the lap — and they do not shorten the fixed per-hop latency. So the share one frame owns falls, and the loop needs <em>more</em> laps, not fewer. Past about 10 Gb/s the latency term dominates and it starts getting slower again.</p>
      <p>This is the bit that surprised me enough to write a test for it. Upgrading a link does not make a loop safer; it changes which term is in charge. Every row in that table is still inside a millisecond.</p>

      <h2>What actually fixes it</h2>
      <ul>
        <li><strong>Spanning tree.</strong> Elects one bridge to block a port, turning the physical loop into a logical tree. The redundant cable stays as a standby path. It costs a protocol on every bridge, and reconvergence is its own subject.</li>
        <li><strong>Link aggregation.</strong> Two cables between the same pair of switches are one logical link, not two. Often the loop was never a loop — it was a bundle nobody configured.</li>
        <li><strong>Storm control.</strong> Rate-limits broadcast and drops the excess. It caps the damage rather than preventing it, but it is the thing that stops the loop at 3 AM.</li>
      </ul>
      <p>Only the first two prevent it.</p>

      <h2>Try it</h2>
      <p>I built a browser bench where you can watch this happen, because the numbers are easier to believe when you move the slider yourself: open <a href="https://studio.packetcruise.com" target="_blank" rel="noopener">PacketCruise Studio</a> and run the storm experiment — the curve, the lap count and the clock are all there, no install and no licence required.</p>
      <p>And if what you actually need is to test automation <em>against</em> a device rather than look at one, <a href="https://www.npmjs.com/package/network-dialect" target="_blank" rel="noopener">network-dialect</a> is a deterministic OVS and FRR command interface that runs in-process — no container, no root, no kernel.</p>

      <h2>Assumptions, stated</h2>
      <p>Two bridges per lap, store-and-forward, 5 µs per hop, 1500-byte frames, one frame to start. Change the assumptions and the constants move; the shape does not. It is exponential in laps, which is why the answer is always “faster than you can react”.</p>
      <p class="post-source">Every number in this note is computed by PacketCruise Studio’s storm model and pinned by its tests.</p>
    `,
  },
];
