// Part IV — Scale. One switch cannot hold the estate, so we add layers above and boundaries inside.
export default [
  {
    id: "vlan",
    part: "scale",
    title: "VLANs: one switch pretending to be many",
    subtitle: "Because the broadcast domain, not the collision domain, is what actually grows.",
    blocks: [
      { t: "from", prev: "a broadcast still reaches every port", now: "splitting that domain without buying hardware" },
      { t: "lead", html: "The switch fixed collisions. It did not fix broadcasts &mdash; every port is still one broadcast domain. At 500 ports that is a lot of noise and a lot of blast radius." },
      { t: "p", html: "A <b>VLAN</b> splits one physical switch into several logical ones. A frame is tagged with a <b>12-bit VLAN ID</b> (802.1Q inserts a 4-byte tag between source MAC and EtherType) and is only ever flooded within its own VLAN. Two ports in different VLANs behave as if they were on different switches &mdash; they cannot reach each other without a router." },
            { t: "fig", kind: "vlanTag", caption: "Four bytes inserted between source MAC and EtherType &mdash; and suddenly one link can carry 4094 separate networks." },
{ t: "table", head: ["Port mode", "Behaviour", "Typical use"], rows: [
        ["Access", "One VLAN, untagged frames", "A PC or phone that knows nothing about VLANs"],
        ["Trunk", "Many VLANs, tagged with 802.1Q", "Switch-to-switch or switch-to-router links"],
      ] },
      { t: "key", label: "The trick", html: "VLANs let <b>one switch pretend to be many</b>, and a trunk lets <b>many switches pretend to be one</b>. Both are the same idea: decouple logical topology from physical wiring." },
                  { t: "fig", kind: "topo", caption: "Same two hosts, same bridge — but each port is assigned a <b>different VLAN</b>. The ping that worked in the CAM lab now fails, because the bridge stops forwarding between broadcast domains.", spec: {
        nodes: [
          { id: "a", label: "ns a", sub: "10.0.0.1", x: 100, y: 118, kind: "ns" },
          { id: "br", label: "br0", sub: "bridge + VLANs", x: 330, y: 118, kind: "sw" },
          { id: "b", label: "ns b", sub: "10.0.0.2", x: 560, y: 118, kind: "ns" },
        ],
        links: [["a", "br", "vid 10"], ["br", "b", "vid 20"]],
        observe: "bridge vlan show",
        legend: "two domains, one switch",
      } },
{ t: "lab", title: "Tag a frame, split a broadcast domain", need: "Linux VM",
        layer: "L2",
        setup: [
          { cmd: "brew install lima && limactl start default", note: "<b>Required.</b> macOS cannot create network namespaces — that is a Linux feature." },
          { cmd: "limactl shell default", note: "Run every command in this lab inside that shell; leave with <code>exit</code>." },
        ],
        setupNote: "Do the CAM lab first — this one reuses the bridge you built there.",
        steps: [
          { cmd: "sudo bridge vlan add dev veth-a vid 10 pvid untagged", note: "Put port A in VLAN 10." },
          { cmd: "sudo bridge vlan add dev veth-b vid 20 pvid untagged", note: "Put port B in VLAN 20." },
          { cmd: "bridge vlan show", note: "Two broadcast domains on one switch — the figure above, now real." },
          { cmd: "sudo ip netns exec a ping -c 2 10.0.0.2", note: "This now <b>fails</b>. Different VLANs cannot reach each other without a router, which is exactly the point." },
        ],
        out: "port    vlan-id\nveth-a  10 PVID Egress Untagged\nveth-b  20 PVID Egress Untagged",
        warn: "Capture on a trunk with <code>tcpdump -e -v</code> and the tag shows up literally as <code>vlan 10</code> in the header." },
{ t: "p", html: "You may have noticed what that command does <b>not</b> accept: a name. In Cisco IOS you would type <code>vlan 10</code>, then <code>name ENGINEERING</code>, and <code>show vlan brief</code> would print it back. Linux has no such field &mdash; and the omission is deliberate, not an oversight." },
      { t: "p", html: "The reason is that <b>Linux has no VLAN database</b>. On a Catalyst, VLAN 10 exists as an object in <code>vlan.dat</code> the moment you create it, whether or not any port uses it. On a Linux bridge, a VLAN is not an object at all &mdash; it is a <b>tag on a port</b>. The VID nobody configures simply does not exist, so there is nothing to attach a name to. The kernel's forwarding plane needs exactly 12 bits and nothing else." },
      { t: "p", html: "Names are a <i>management</i> concern, so in Linux they live in the layers that manage: the interface name, the device alias, or the config file that owns the tag. Here is the mapping." },
      { t: "table", head: ["Cisco IOS", "Linux equivalent"], rows: [
        ["<code>vlan 10</code> / <code>name ENGINEERING</code>", "No equivalent. The VID <i>is</i> the identity; document it in the config that assigns it"],
        ["<code>interface vlan 10</code> / <code>description …</code>", "<code>ip link add link br0 name br0.10 type vlan id 10</code> &mdash; the <b>interface name</b> carries it"],
        ["<code>interface Gi0/1</code> / <code>description uplink to core</code>", "<code>ip link set dev veth-a alias \"uplink to core\"</code>"],
        ["<code>show vlan brief</code> (name + ports)", "<code>bridge vlan show</code> (VID + flags) then <code>ip -d link show</code> (alias)"],
      ] },
      { t: "code", text: `# a "description" for a port — the direct equivalent of an IOS description
sudo ip link set dev veth-a alias "VLAN 10 - engineering lab"

ip -d link show dev veth-a
    ... alias VLAN 10 - engineering lab

# a "name" for a VLAN needs an interface to hang it on
sudo ip link add link br0 name br0.10 type vlan id 10
sudo ip link set dev br0.10 alias "engineering"` },
      { t: "note", label: "Two limits on alias", html: "It is capped at 256 characters, and <b>nothing ever forwards on it</b> &mdash; it is a string the kernel stores so <code>ip -d</code> can print it back. That is also exactly what an IOS <code>description</code> is: a comment with a command-line interface." },
      { t: "key", label: "Who owns the truth", html: "Cisco keeps a <b>local database of named objects</b>. Linux keeps <b>tags on ports</b> and pushes naming <i>up</i> into the config layer &mdash; the netplan YAML key, the systemd-networkd <code>.netdev</code> <code>Description=</code>, the containerlab node name. When you meet a Linux tool that does have VLAN names, look at what it is: a <b>controller</b>, not the kernel." },
{ t: "note", label: "Why 12 bits is not enough", html: "4094 usable VLANs is fine for a building and hopeless for a cloud. <b>VXLAN</b> answers with a 24-bit ID &mdash; about 16 million segments &mdash; carried inside UDP. Same idea, one more layer of wrapping, and a much larger estate." },
    ],
  },
  {
    id: "router",
    part: "scale",
    title: "The router: from MAC to IP",
    subtitle: "Same loop, different address, and one crucial new move — rewrite the frame at every hop.",
    blocks: [
      { t: "lead", html: "A switch moves a frame <b>within</b> a network. A router moves a packet <b>between</b> networks. It runs the same learn-and-forward loop, but on <b>prefixes</b> instead of individual addresses." },
      { t: "p", html: "When a packet arrives, the router looks up its destination IP in a routing table using <b>longest prefix match</b> &mdash; the most specific route wins. It then decrements the <b>TTL</b>, picks a next hop, and builds a <b>brand-new Layer 2 frame</b> addressed to that next hop's MAC (found with ARP). The IP packet itself is untouched, apart from the TTL." },
      { t: "code", text: `in:  Eth(dst=router-A) | IP(src=10.0.0.5 dst=8.8.8.8 TTL=64) | UDP
out: Eth(dst=next-hop-MAC) | IP(src=10.0.0.5 dst=8.8.8.8 TTL=63) | UDP` },
            { t: "fig", kind: "lpm", caption: "Several prefixes match. Only the <b>longest</b> is used &mdash; specificity, not table order." },
{ t: "key", label: "The router's real job", html: "It <b>changes the frame while preserving the packet</b>. Layer 2 is local and disposable; Layer 3 is end-to-end and survives every hop. That division is the entire reason the internet can span incompatible link types." },
      { t: "table", head: ["", "Switch", "Router"], rows: [
        ["Address", "MAC (&lt;code&gt;48-bit, flat&lt;/code&gt;)", "IP (<code>32/128-bit, hierarchical</code>)"],
        ["Table lookup", "Exact match", "Longest prefix match"],
        ["Domain", "One broadcast domain", "Between broadcast domains"],
        ["Header", "Reads L2, preserves it", "Rewrites L2, preserves L3"],
        ["Scale limit", "~4k VLANs, flat", "~1M routes, hierarchical"],
      ] },
            { t: "lab", title: "Watch TTL do its job", need: "built-in · macOS",
        layer: "L3",
        setup: [
          { cmd: "netstat -rn -f inet | head -3", note: "Built in. If this prints routes, you are ready." },
        ],
        setupNote: "Nothing to install.",
        steps: [
          { cmd: "netstat -rn -f inet | head -6", note: "The routing table. <code>default</code> is the 0.0.0.0/0 prefix — the least specific route." },
          { cmd: "route -n get 8.8.8.8", note: "Which interface and gateway <em>this</em> destination resolves to. That is longest-prefix match, answered." },
          { cmd: "traceroute -n -m 5 1.1.1.1", note: "Every line is one router decrementing TTL and replying. Lesson 15, happening in front of you." },
        ],
        out: "route to: 8.8.8.8\ndestination: default\n  gateway: 192.168.1.1\ninterface: en0", },
            { t: "fig", kind: "topo", caption: "Three namespaces, two subnets, one box in the middle. <b>ip_forward=1</b> on the middle box is the entire difference between a router and a host — and the reason traceroute reports two hops instead of one.", spec: {
        nodes: [
          { id: "l", label: "ns left", sub: "10.1.0.1", x: 96, y: 118, kind: "ns" },
          { id: "r", label: "ns rtr", sub: "10.1.0.254 · 10.2.0.254", x: 330, y: 118, kind: "router" },
          { id: "q", label: "ns right", sub: "10.2.0.1", x: 564, y: 118, kind: "ns" },
        ],
        links: [["l", "r", "10.1.0.0/24"], ["r", "q", "10.2.0.0/24"]],
        observe: "ip netns exec left traceroute -n 10.2.0.1",
        legend: "one box, two interfaces",
      } },
{ t: "lab", title: "Build a real router out of namespaces", need: "Linux VM", layer: "L3",
        setup: [
          { cmd: "limactl shell default", note: "Every command here runs inside the VM." },
        ],
        setupNote: "This one is layer 3 proper: two subnets, one box in the middle forwarding between them.",
        steps: [
          { cmd: `limactl shell default -- sudo sh -c '
ip netns add left; ip netns add rtr; ip netns add right
ip link add l0 type veth peer name r0 netns rtr; ip link set l0 netns left
ip link add r1 type veth peer name r2 netns right; ip link set r1 netns rtr
ip -n left addr add 10.1.0.1/24 dev l0; ip -n left link set l0 up
ip -n right addr add 10.2.0.1/24 dev r2; ip -n right link set r2 up
ip -n rtr addr add 10.1.0.254/24 dev r0; ip -n rtr link set r0 up
ip -n rtr addr add 10.2.0.254/24 dev r1; ip -n rtr link set r1 up
'`, note: "Two hosts on different subnets, with a middle box that has one foot in each." },
          { cmd: `limactl shell default -- sudo sh -c '
ip netns exec rtr sysctl -qw net.ipv4.ip_forward=1
ip -n left route add default via 10.1.0.254
ip -n right route add default via 10.2.0.254
ip netns exec rtr ip route
'`, note: "<code>ip_forward=1</code> is the whole difference between a router and a host. The two <code>route add</code> lines are the default routes a host needs." },
          { cmd: "limactl shell default -- sudo ip netns exec left traceroute -n 10.2.0.1", note: "Two hops: your router, then the far host. That is TTL decrementing, made concrete." },
          { cmd: "limactl shell default -- sudo sh -c 'ip netns del left; ip netns del rtr; ip netns del right'", note: "<b>Clean up.</b> Removes all three namespaces at once." },
        ],
        out: "traceroute to 10.2.0.1 (10.2.0.1), 30 hops max, 60 byte packets\n 1  10.1.0.254   0.045 ms\n 2  10.2.0.1     0.061 ms",
        warn: "Set <code>ip_forward=0</code> and the same traceroute stops after hop 1 — the middle box refuses to be a router. That single sysctl is the lesson." },

{ t: "note", label: "The line is blurry", html: "&ldquo;Layer 3 switches&rdquo; do routing in the same silicon as switching, at line rate. The distinction is about <b>which header you act on</b>, not which box it is in." },
    ],
  },
  {
    id: "routing",
    part: "scale",
    title: "How routers learn: RIP, OSPF, EIGRP, IS-IS",
    subtitle: "Static routes are hand-typed. Real networks let routers tell each other.",
    blocks: [
      { t: "from", prev: "a router looks up the longest matching prefix", now: "where those prefixes come from in the first place" },
      { t: "lead", html: "A router full of static routes is a router you must hand-configure every time anything changes. <b>Dynamic routing protocols</b> exist so routers can discover paths themselves — and repair them after a failure, without a human." },

      { t: "p", html: "There are exactly two families, and everything else is a variation on them." },
      { t: "p", html: "<b>Distance-vector</b> — a router tells its neighbours only what it <em>knows</em>: &ldquo;I can reach network X at cost 3&rdquo;. It never sees the topology. It trusts the rumour, and adds one hop. Simple, cheap, and prone to believing lies — which is what the diagram below is about." },
      { t: "p", html: "<b>Link-state</b> — every router floods information about <em>its own links only</em>. Each router collects those announcements into an identical map of the whole area, then runs <b>Dijkstra's shortest-path algorithm</b> on it. More memory, more CPU, and no rumour: everyone computes from facts." },

      { t: "table", head: ["Protocol", "Family", "Metric", "Where you meet it"], rows: [
        ["<b>RIP</b>", "distance-vector", "hop count, max 15", "Legacy and labs. 16 means “unreachable”."],
        ["<b>OSPF</b>", "link-state", "cost = reference bandwidth ÷ link bandwidth", "Enterprise networks. Areas keep the map small."],
        ["<b>EIGRP</b>", "advanced distance-vector", "composite of bandwidth and delay", "Cisco-heavy estates. Fast convergence, DUAL algorithm."],
        ["<b>IS-IS</b>", "link-state", "cost", "Service providers. Scales to very large domains."],
        ["<b>BGP</b>", "path-vector", "policy, measured in AS hops", "Between organisations — the internet itself."],
      ] },

      { t: "key", label: "The one-line distinction", html: "Distance-vector is <b>routing by rumour</b>. Link-state is <b>everyone gets the map</b>. If a protocol tells you a cost and nothing else, it is distance-vector; if it floods link details so each router can build the topology itself, it is link-state." },

      { t: "fig", kind: "countToInfinity", caption: "The classic distance-vector failure. Turn <b>split horizon</b> off and press <b>Next update</b>: two routers confidently point at each other until RIP hits its 16-hop ceiling." },

      { t: "p", html: "That 15-hop limit is not an arbitrary design choice — it is a <b>safety valve</b> for exactly the loop above. RIP caps the damage by declaring 16 == unreachable." },
      { t: "p", html: "When two protocols both know a route, the router picks by <b>administrative distance</b> — a trust ranking, lowest wins: connected <code>0</code>, static <code>1</code>, eBGP <code>20</code>, EIGRP <code>90</code>, OSPF <code>110</code>, RIP <code>120</code>. That is why a static route quietly overrides anything a protocol learned." },

      { t: "note", label: "IGP versus EGP", html: "RIP, OSPF, EIGRP and IS-IS are <b>interior</b> gateway protocols: they run inside one administrative domain, where a single authority controls metrics and policy. BGP is an <b>exterior</b> protocol — it runs <em>between</em> independently operated networks that share no metric and trust each other only contractually." },

      { t: "key", label: "Handing off", html: "Inside a domain, everyone agrees what &ldquo;best&rdquo; means, so protocols can compute it. Between domains, nobody agrees — so BGP does not compute a shortest path at all. It carries <b>paths and policies</b>, and lets each network choose. That is the next lesson." },
    ],
  },
  {
    id: "internet",
    part: "scale",
    title: "How the internet actually routes",
    subtitle: "No central map. Networks that agree to carry each other's packets, under policy.",
    blocks: [
      { t: "lead", html: "There is no computer that knows the internet's topology. There are roughly 75,000 <b>autonomous systems</b> &mdash; independently operated networks &mdash; each announcing which address ranges it can reach." },
      { t: "p", html: "<b>BGP</b> is the protocol that exchanges those announcements. It is a <em>path-vector</em> protocol: each route carries the list of ASes it passed through, which prevents loops and lets each network apply <b>policy</b> &mdash; not shortest path, but <em>cheapest, or most preferred, or contractually allowed</em>." },
      { t: "ul", items: [
        "<b>Peering</b> &mdash; two networks exchange traffic for free, typically because both benefit.",
        "<b>Transit</b> &mdash; a smaller network pays a larger one to reach the rest of the internet.",
        "<b>Prefix announcement</b> &mdash; &ldquo;these addresses are mine, reach me this way.&rdquo;",
        "<b>Convergence</b> &mdash; when a link dies, withdrawals propagate and routes re-converge, in seconds to minutes.",
      ] },
      { t: "key", label: "The mental model", html: "The internet is not <em>a</em> network. It is a <b>market of networks</b> that agree to forward each other's packets. Routing on the internet is economics expressed as protocol." },
                  { t: "fig", kind: "asPath", caption: "What the <code>traceroute</code> + <code>whois</code> loop reveals: hops grouped into autonomous systems." },

{ t: "lab", title: "Find out which network actually carries your packets", need: "built-in · macOS",
        layer: "L3",
        setup: [
          { cmd: "whois -h whois.cymru.com ' -v 8.8.8.8'", note: "Built in. If it answers, you are ready." },
        ],
        setupNote: "Nothing to install. Needs internet access.",
        steps: [
          { cmd: "whois -h whois.cymru.com ' -v 8.8.8.8'", note: "Prints the <b>AS number and AS name</b> that own that address. That is the unit BGP actually routes between." },
          { cmd: "traceroute -n -m 8 1.1.1.1", note: "Each hop is usually a different network — and often a different AS." },
          { cmd: "for ip in $(traceroute -n -m 5 -q 1 1.1.1.1 | awk '{print $2}' | grep -E '^[0-9]'); do whois -h whois.cymru.com \" -v $ip\" | tail -1; done", note: "Maps every hop to its owner. What you are looking at is a <b>BGP path</b>, reconstructed from the outside." },
        ],
        out: "AS      | IP               | AS Name\n15169   | 8.8.8.8          | GOOGLE, US",
        warn: "whois is rate-limited and slow. Do not loop it hard, and expect a few seconds per hop." },
            { t: "fig", kind: "topo", caption: "Two containerised routers and one link. <code>containerlab</code> creates both containers, wires <code>eth1</code> between them, and gives you a management network so you can exec in.", spec: {
        nodes: [
          { id: "r1", label: "clab-l3-r1", sub: "alpine", x: 190, y: 118, kind: "router" },
          { id: "r2", label: "clab-l3-r2", sub: "alpine", x: 470, y: 118, kind: "router" },
        ],
        links: [["r1", "r2", "10.0.12.0/24"]],
        observe: "containerlab inspect -t l3.clab.yml",
        legend: "loopbacks 10.0.0.1 / .2",
      } },
{ t: "lab", title: "Build a two-router topology with containerlab", need: "Lima + containerlab", layer: "L3",
        setup: [
          { cmd: "limactl shell default", note: "containerlab is Linux-only. Everything here runs inside the VM." },
          { cmd: "containerlab version | head -3", note: "Confirms it is installed. If it is not, see the setup guide." },
        ],
        setupNote: "Uses <code>alpine</code> — multi-arch, about 8 MB, no registration. Verified on arm64.",
        steps: [
          { cmd: `mkdir -p ~/clab && cd ~/clab && cat > l3.clab.yml <<YAML
name: l3
topology:
  nodes:
    r1:
      kind: linux
      image: alpine:latest
      cmd: sleep infinity
      exec:
        - ip addr add 10.0.12.1/24 dev eth1
        - ip link set eth1 up
        - ip addr add 10.0.0.1/32 dev lo
        - ip route add 10.0.0.2/32 via 10.0.12.2
    r2:
      kind: linux
      image: alpine:latest
      cmd: sleep infinity
      exec:
        - ip addr add 10.0.12.2/24 dev eth1
        - ip link set eth1 up
        - ip addr add 10.0.0.2/32 dev lo
        - ip route add 10.0.0.1/32 via 10.0.12.1
  links:
    - endpoints: ["r1:eth1", "r2:eth1"]
YAML`, note: "The whole topology is this file: two nodes, one link, and the commands each node runs at boot." },
          { cmd: "sudo containerlab deploy -t l3.clab.yml", note: "Creates both containers, wires eth1 between them, and attaches a management network so you can exec in." },
          { cmd: "sudo containerlab inspect -t l3.clab.yml", note: "The running topology: node names, image, state, management addresses." },
          { cmd: "sudo docker exec clab-l3-r1 ping -c 2 10.0.0.2", note: "A routed ping. <code>10.0.0.2</code> is r2's loopback, reached through the static route over <code>10.0.12.2</code>." },
          { cmd: "sudo docker exec clab-l3-r1 ip route", note: "The route that made the ping work — and the connected subnet underneath it." },
          { cmd: "sudo containerlab graph -t l3.clab.yml", note: "Optional. Generates a topology diagram you can open in a browser." },
          { cmd: "sudo containerlab destroy -t l3.clab.yml --cleanup", note: "<b>Clean up.</b> Removes the containers, the link and the management network." },
        ],
        out: "| clab-l3-r1 | linux / alpine:latest | running | 172.20.20.2 |\n| clab-l3-r2 | linux / alpine:latest | running | 172.20.20.3 |\n\n64 bytes from 10.0.0.2: seq=0 ttl=64 time=1.221 ms\n\n10.0.0.2 via 10.0.12.2 dev eth1\n10.0.12.0/24 dev eth1 scope link  src 10.0.12.1",
        warn: "If a node dies with <code>exec format error</code>, the image is the wrong CPU architecture — that is an amd64 image on an arm64 host. Alpine, busybox and netshoot are multi-arch. For a real routing protocol, swap in an FRR image and enable <code>ospfd</code> or <code>bgpd</code> in its daemons file.",
      },
{ t: "note", label: "And it is only as trustworthy as the announcements", html: "Because BGP historically trusted any announcement, a misconfigured or malicious AS can <b>hijack</b> someone else's prefixes. RPKI and route filtering exist to make announcements verifiable. It is a slow, partial fix for a protocol designed on trust." },
    ],
  },
  {
    id: "dns",
    part: "scale",
    title: "DNS: the directory in front of everything",
    subtitle: "Names to addresses, with caching as the actual performance mechanism.",
    blocks: [
      { t: "lead", html: "Humans use names; routers use numbers. DNS is the translation layer, and it is almost always the <b>first packet</b> of any connection." },
      { t: "p", html: "A <b>recursive resolver</b> does the walking on your behalf: ask a <b>root</b> server, get referred to the <b>TLD</b> (<code>.com</code>), get referred to the <b>authoritative</b> server, get the answer. Then it caches it for the record's <b>TTL</b>, so the next thousand users pay nothing." },
            { t: "fig", kind: "dnsTree", caption: "A cold lookup pays four round trips before TCP even starts. A cached one pays almost nothing." },
{ t: "key", label: "Why caching is the design", html: "Without caching, every connection would begin with a round trip to a root server. With caching, the common case is <b>zero network hops</b> &mdash; a local answer. DNS is fast because it is mostly not happening." },
      { t: "p", html: "Latency consequence: a cold lookup can add 20&ndash;100 ms before TCP even starts. That is why browsers pre-resolve, why <code>dns-prefetch</code> exists, and why DNS is the first place to look when &ldquo;the internet is slow.&rdquo;" },
            { t: "lab", title: "Walk the DNS tree yourself", need: "built-in · macOS",
        layer: "L7",
        setup: [
          { cmd: "dig -v", note: "Built in on macOS. If it is missing, <code>brew install bind</code>." },
        ],
        setupNote: "Needs internet access — the trace really does query the root servers.",
        steps: [
          { cmd: "dig +trace example.com", note: "A cold lookup: root, then the .com TLD, then the authoritative server. Count the round trips." },
          { cmd: "dig example.com +noall +answer", note: "Now the cached path — one question, one answer, no walking." },
          { cmd: "scutil --dns | head -12", note: "Which resolvers your machine is actually configured to use." },
        ],
        warn: "The trace takes a second or two. That delay is precisely what the cache removes." },
{ t: "note", label: "Privacy", html: "Classic DNS is plaintext UDP on port 53 &mdash; anyone on the path can watch what you ask for. <b>DoT</b> (853/TCP) and <b>DoH</b> (443, inside HTTPS) encrypt it. The trade is privacy against local control and cache visibility." },
    ],
  },
  {
    id: "nat",
    part: "scale",
    title: "NAT: inside and outside",
    subtitle: "How IPv4 survived, and what we gave up to make it survive.",
    blocks: [
      { t: "lead", html: "IPv4 has about 4.3 billion addresses. We ran out of allocations in 2011. <b>NAT</b> is why most of the world still works anyway." },
      { t: "p", html: "A NAT device sits at the boundary between <b>inside</b> (private) and <b>outside</b> (public). When an inside host sends out, NAT rewrites the source address and port to its own public address, and records the mapping. When a reply returns, it reverses the rewrite. <b>PAT</b> (port address translation) is the common form: thousands of private hosts share one public IP, distinguished by port." },
            { t: "fig", kind: "natRewrite", caption: "The same packet, seen from inside and outside. The translation table is the only thing connecting the two views." },
{ t: "table", head: ["Term", "Meaning"], rows: [
        ["Inside local", "The private address your host actually has, e.g. <code>192.168.1.10</code>"],
        ["Inside global", "The public address it appears to have outside"],
        ["Translation table", "The mapping that makes return traffic possible"],
      ] },
      { t: "key", label: "The cost", html: "NAT is not free. It breaks <b>end-to-end reachability</b>: an outside host cannot initiate a connection inward, because there is no mapping yet. Every peer-to-peer protocol invented since &mdash; VoIP, gaming, WebRTC &mdash; pays a tax in <b>hole punching</b> and relay servers to work around it." },
            { t: "lab", title: "Prove you are behind NAT", need: "built-in · macOS",
        layer: "L3",
        setup: [
          { cmd: "curl -s https://ifconfig.me; echo", note: "Built in. This already prints half the answer — the address the internet sees." },
        ],
        setupNote: "Nothing to install.",
        steps: [
          { cmd: "ifconfig | grep \"inet \" | head -3", note: "Your <b>inside</b> address — 192.168.x.x or 10.x.x.x." },
          { cmd: "curl -s https://ifconfig.me; echo", note: "The address the internet sees. It differs, because something upstream rewrites it." },
          { cmd: "netstat -rn -f inet | grep default", note: "The box doing the rewriting is your default gateway." },
        ],
        warn: "The translation table lives in your router, not on your Mac. That is why inbound connections need port forwarding — and why end-to-end reachability was traded away." },
            { t: "fig", kind: "topo", caption: "The NAT you are about to build. The inside host can reach out; nothing outside can reach in — because no translation exists until the inside host speaks first.", spec: {
        nodes: [
          { id: "i", label: "ns inside", sub: "10.99.0.2", x: 96, y: 118, kind: "ns" },
          { id: "g", label: "VM gateway", sub: "masquerade", x: 330, y: 118, kind: "router" },
          { id: "n", label: "internet", sub: "1.1.1.1", x: 570, y: 118, kind: "cloud" },
        ],
        links: [["i", "g", "10.99.0.0/24"], ["g", "n", "rewritten"]],
        observe: "nft list ruleset",
        legend: "one rule, both directions",
      } },
{ t: "lab", title: "Do real NAT with nftables", need: "Linux VM", layer: "L3",
        setup: [
          { cmd: "limactl shell default", note: "Run everything inside the VM." },
        ],
        setupNote: "The previous lab showed you are behind NAT. This one builds it.",
        steps: [
          { cmd: `limactl shell default -- sudo sh -c '
ip netns add inside
ip link add v-in type veth peer name v-out
ip link set v-in netns inside
ip -n inside addr add 10.99.0.2/24 dev v-in; ip -n inside link set v-in up
ip addr add 10.99.0.1/24 dev v-out; ip link set v-out up
ip -n inside route add default via 10.99.0.1
'`, note: "An <b>inside</b> network on 10.99.0.0/24, with the VM acting as its gateway." },
          { cmd: `limactl shell default -- sudo sh -c '
sysctl -qw net.ipv4.ip_forward=1
nft add table ip nat
nft add chain ip nat post { type nat hook postrouting priority 100 \\; }
nft add rule ip nat post ip saddr 10.99.0.0/24 masquerade
nft list ruleset
'`, note: "One rule rewrites the source of every packet leaving 10.99.0.0/24 to the VM's own address. That is NAT, and nothing more." },
          { cmd: "limactl shell default -- sudo ip netns exec inside ping -c 2 -W 2 1.1.1.1", note: "Works: replies return because the masquerade rule holds a translation." },
          { cmd: "limactl shell default -- sudo sh -c 'nft flush table ip nat; ip netns exec inside ping -c 2 -W 2 1.1.1.1'", note: "Delete the rule and the same ping fails — the replies have nowhere to go. <b>NAT is stateful, and the state is the translation table.</b>" },
          { cmd: "limactl shell default -- sudo sh -c 'nft delete table ip nat 2>/dev/null; ip link del v-out 2>/dev/null; ip netns del inside 2>/dev/null'", note: "<b>Clean up.</b> Rule, cable, namespace." },
        ],
        out: "64 bytes from 1.1.1.1: icmp_seq=1 ttl=117 time=9.4 ms\n...\n2 packets transmitted, 0 received, 100% packet loss",
        warn: "This is precisely what your home router does — and why inbound connections need port forwarding: with no mapping yet, there is nothing to translate against." },

{ t: "note", label: "IPv6's answer", html: "Give every device a globally routable address and the translation layer disappears. That is the actual point of IPv6 &mdash; not longer addresses for their own sake, but restoring the end-to-end principle NAT had to break." },
    ],
  },
  {
    id: "journey",
    part: "scale",
    title: "One request, two continents",
    subtitle: "Drag a packet from America to Europe and watch where every millisecond goes.",
    blocks: [
{ t: "from", prev: "a private address hiding behind NAT", now: "follow one request across the ocean, on a clock" },
{ t: "lead", html: "Everything above now happens at once. A laptop on the US east coast asks for a page hosted in Europe: DNS resolves a name, the router NATs the packet, BGP picks a path, a subsea cable carries light, TCP counts round trips. This is the whole of Part IV, followed <b>once, on a stopwatch</b>." },
{ t: "fig", kind: "journey", caption: "Drag the packet along the route, drag a city pin, or press <b>Send the request</b>. The clock shows real milliseconds; playback is slowed for the eye. Cable route ≈ 1.2 × the great-circle distance — a rule of thumb; real seabed routes vary." },
{ t: "p", html: "The picture is a cross-section, not a map. <b>Left</b> is your side of the Atlantic; <b>right</b> is the destination; the dark strip is the ocean floor. Drag the origin and destination pins to change the distance, and watch the ocean leg — the one segment with real time in it — do all the moving." },
{ t: "key", label: "The number to remember", html: "Light in glass travels at about <b>200 m per microsecond</b>. New York to London is ~5,600 km as the crow flies and ~6,700 km along the seabed, so the one-way trip cannot take less than <b>~33 ms</b>; a round trip is <b>~75 ms</b>. No routing protocol, CDN or codec beats that leg. They can only stop you paying for it more than once." },
{ t: "p", html: "Everything else in the budget is small change. The land legs — device, home router with its {{L:nat}} rewrite, ISP edge, landing stations — add about 4 ms one way. So for <b>voice</b>, which only cares about one-way delay, transatlantic fibre is comfortable: ~38 ms of network time plus a 20 ms jitter buffer still sits well inside the <b>150 ms</b> conversational budget (ITU-T G.114)." },
{ t: "p", html: "Data pays a different toll. A cold HTTPS request is not one crossing, it is <b>four round trips</b>: DNS, TCP SYN, TLS 1.3 handshake, then the request and its response. Four times ~75 ms is ~300 ms to first byte; a warm connection pays one. That difference is not bandwidth — it is the number of times you cross the ocean, and it is why keep-alive, caches, CDNs and HTTP/3&rsquo;s 0-RTT exist at all." },
{ t: "table", head: ["Where the milliseconds go (New York → London)", "One way"], rows: [
  ["you → home router", "0.3 ms"],
  ["home router → ISP edge · NAT rewrite", "1.0 ms"],
  ["ISP edge → US landing · BGP chose this path", "0.7 ms"],
  ["ocean · ~6,700 km of cable at 200 m/µs", "<b>33.4 ms</b>"],
  ["EU landing → EU ISP → server", "2.0 ms"],
  ["<b>one-way total</b>", "<b>37.4 ms</b>"],
  ["<b>round trip floor</b>", "<b>74.9 ms</b>"],
] },
{ t: "p", html: "Swap the seabed cable for a geostationary satellite and the same request tells a different story. The satellite sits <b>35,786 km</b> up, so up-and-down alone is 2 × 35,786 km at 300,000 km/s = <b>238.6 ms</b> one way, before any ground network. Voice breaks — the delay is already past the 150 ms budget. An HTTPS request&rsquo;s four round trips become nearly two seconds. LEO constellations such as Starlink exist precisely to move that orbit down; bandwidth was never the problem." },
{ t: "note", label: "The ocean is not congested, it is far", html: "Queueing and routing add jitter on top of the floor, never below it. When a transatlantic request feels slow, ask which of the two you are paying: <b>distance</b> (fixed, ~33 ms each way) or <b>round trips</b> (a design choice — yours and the protocol&rsquo;s)." },
{ t: "key", label: "The one-line thesis", html: "You cannot make the ocean shorter. You can only stop crossing it more times than you need to." },
{ t: "p", html: "The network that carries you between landing stations is the edge of this course&rsquo;s map — see {{L:internet}} for how those networks agree to carry each other, and {{L:frame}} for what a router rewrites at every hop." },
    ],
  },
];
