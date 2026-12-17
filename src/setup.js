// The setup guide behind every LAB block.
export const SETUP_DOC = {
  crumb: "<span>LAB</span><span>·</span><b>Toolkit</b>",
  title: "What to install",
  subtitle:
    "Nothing in this course costs money. Start at tier 0 — it is already on your Mac, and several labs need nothing more.",
  blocks: [
    {
      t: "lead",
      html: "Each lesson that has a lab shows a <b>Before you start</b> box at the top. This page is the long version. Work down the tiers until the lab you want is covered; you never need to go further than that.",
    },
    {
      t: "lab",
      title: "Confirm what you already have",
      need: "10 seconds · nothing to install",
      setupTitle: "Paste this into Terminal",
      steps: [
        {
          cmd: 'for t in tcpdump dig whois traceroute arp netstat ifconfig route curl tshark dumpcap limactl; do printf "%-11s %s\n" "$t" "$(command -v $t || echo MISSING)"; done',
          note: "Prints the path of each tool, or <b>MISSING</b>. Anything with a path is ready to use.",
        },
        {
          cmd: 'command -v brew; /opt/homebrew/bin/brew --version 2>/dev/null | head -1',
          note: "Shows which Homebrew you are actually using, and whether a native arm64 one exists alongside it.",
        },
        {
          cmd: "route -n get default | awk '/interface/{print $2}'",
          note: "Your live interface — usually <code>en0</code>. Use it wherever a lab says en0.",
        },
      ],
      out: "tcpdump     /usr/sbin/tcpdump\ndig         /usr/bin/dig\nwhois       /usr/bin/whois\ntshark      MISSING\nlimactl     MISSING\n\n/usr/local/bin/brew\nHomebrew 7.0.18",
      warn: "A `MISSING` on <code>tshark</code> only costs you the optional field-output step. A `MISSING` on <code>limactl</code> costs you the queuing and VLAN labs — those need a Linux VM.",
    },
    {
      t: "table",
      head: ["Tool", "What it unlocks", "If missing"],
      rows: [
        ["<code>tcpdump</code> <code>dig</code> <code>whois</code> <code>traceroute</code> <code>arp</code> <code>netstat</code> <code>ifconfig</code> <code>route</code> <code>curl</code>", "<b>Most of the labs</b>", "Already on macOS"],
        ["<code>tshark</code>", "Field output in the CAM lab (optional)", "<code>brew install --cask wireshark</code>"],
        ["<code>limactl</code> (Lima)", "<b>Queuing, VLANs</b>, and the real CAM bridge", "<code>brew install lima</code>"],
      ],
    },
    {
      t: "table",
      head: ["Tier", "What it unlocks", "Install"],
      rows: [
        ["<b>0 — built in</b>", "MAC headers, ARP/forwarding tables, routing table, traceroute, DNS walk, duplex state", "<b>Nothing.</b> Ships with macOS."],
        ["<b>1 — one brew</b>", "Field extraction with <code>tshark</code>", "<code>brew install --cask wireshark</code>"],
        ["<b>2 — free VM</b>", "A real Linux bridge: CAM table, VLAN isolation, namespaces", "<code>brew install lima</code>"],
      ],
    },
    {
      t: "p",
      html: "First, find your interface. Almost every command in the labs takes one, and it is usually <code>en0</code> on Ethernet and Wi-Fi:",
    },
    { t: "code", text: "route -n get default | awk '/interface/{print $2}'   # → en0" },
    {
      t: "lab",
      title: "Install the optional tooling",
      need: "tier 1 and 2",
      setupTitle: "Run these in order",
      steps: [
        {
          cmd: "brew --version",
          note: "Confirms Homebrew. If missing, install it from <b>brew.sh</b> first — the installer prints two commands you must paste at the end.",
        },
        {
          cmd: "brew install --cask wireshark",
          note: "Installs <code>Wireshark.app</code>. It asks for your password, because it installs a system package.",
        },
        {
          cmd: "command -v tshark && tshark -v",
          note: "Checks whether the CLI landed on your PATH. If nothing prints, use the next command.",
        },
        {
          cmd: "sudo ln -sf /Applications/Wireshark.app/Contents/MacOS/tshark /usr/local/bin/tshark",
          note: "Links the bundled binary into your PATH. Use <code>/opt/homebrew/bin</code> instead of <code>/usr/local/bin</code> if <code>brew --prefix</code> reports that path.",
        },
        {
          cmd: "brew install --cask wireshark-chmodbpf",
          note: "Optional. Lets you capture <b>without sudo</b> by giving your user access to the BPF devices.",
        },
        {
          cmd: "brew install lima && limactl start default",
          note: "Tier 2. A free Linux VM — this is what gives you <code>ip netns</code>, <code>veth</code> and <code>bridge</code>. The first start downloads an image, so give it a few minutes.",
        },
        {
          cmd: "limactl shell default",
          note: "Drops you into the VM. Run the Linux lab commands here; leave with <code>exit</code>.",
        },
      ],
      out: "tshark 4.x\nlima 1.x",
      warn: "If a tool reports <code>MISSING</code> but you know it is installed, your PATH is missing its directory — usually <code>/opt/homebrew/bin</code>. Fix with <code>export PATH=\"/opt/homebrew/bin:$PATH\"</code>. And if <code>brew --prefix</code> says <code>/usr/local</code> on an Apple Silicon Mac, you are on the Intel build under Rosetta: it works, it is just slower.",
    },
    {
      t: "lead",
      html: "<b>Layer 3 and beyond.</b> Half the labs are layer 2 because that is where switches live. For multi-router topologies there are two free paths — and the good news is that the one you already have does routing.",
    },
    {
      t: "table",
      head: ["Option", "What it gives you", "Constraint"],
      rows: [
        ["<b>Network namespaces</b> (you already have this)", "A real router: two interfaces, <code>ip_forward</code>, static routes, NAT, traceroute hops", "Nothing to install — it is in the Lima VM"],
        ["<b>containerlab</b>", "Multi-node topologies from a YAML file, containerised router images, live topology graphs", "Free and open source, but <b>Linux-only</b> — runs inside your Lima VM, needs Docker"],
        ["<b>GNS3</b>", "Full emulation with vendor OS images", "Free software; the <b>images</b> are what cost money (IOS, IOS-XE)"],
      ],
    },
    {
      t: "lab",
      title: "Optional: containerlab inside the VM",
      need: "Lima + Docker",
      layer: "L3",
      setup: [
        { cmd: "limactl shell default", note: "containerlab is a Linux tool. On macOS it runs inside the VM you already have." },
      ],
      setupNote: "Skip this entirely if you only want the lesson labs — namespaces cover them. This is for multi-router topologies.",
      steps: [
        { cmd: "sudo apt update && sudo apt install -y docker.io", note: "Use <b>Ubuntu's</b> docker package, not Docker Inc's repo. Their repository has no build for very new releases like Ubuntu 26.10, which is exactly why the quick-setup script fails there." },
        { cmd: "sudo systemctl enable --now docker && sudo usermod -aG docker $USER", note: "Start the daemon and grant your user docker access." },
        { cmd: "id -nG", note: "Must list <code>docker</code>. Leaving the shell is often <b>not enough</b>: Lima multiplexes SSH, so a new session reuses the old one's cached groups and you still get <code>permission denied ... docker.sock</code>." },
        { cmd: "newgrp docker", note: "Picks up the group in this shell immediately. The alternative is to restart the VM once: <code>limactl stop default && limactl start default</code>." },
        { cmd: "limactl shell default -- docker run --rm hello-world", note: "Confirms Docker works before we add anything on top of it." },
        { cmd: 'bash -c "$(curl -sL https://get.containerlab.dev)"', note: "Run <b>inside the VM</b>. This installs containerlab alone via the official deb package — it does not try to reinstall Docker." },
        { cmd: "containerlab version", note: "Should print a version and a commit." },
        { cmd: "sudo docker pull frrouting/frr:latest", note: "<b>FRRouting is fully free</b> — no account, no registration. SR Linux and cEOS are also free but need a vendor login." },
      ],
      out: "version: 0.5x.x\ncommit: ...\nStatus: Up to date",
      warn: "If you would rather avoid the 26.10 packaging gap entirely, build a second VM on an LTS release: <code>limactl start --name=clab template://ubuntu-24.04</code>, then run the one-shot setup there. And only pull images you are licensed to use — IOS images generally cannot be redistributed at all.",
    },
    {
      t: "code",
      text: `# frr-lab.clab.yml — two routers, one link, BGP between them
name: frr-lab
topology:
  nodes:
    r1:
      kind: linux
      image: frrouting/frr:latest
    r2:
      kind: linux
      image: frrouting/frr:latest
  links:
    - endpoints: ["r1:eth1", "r2:eth1"]

# then:  containerlab deploy -t frr-lab.clab.yml
#        containerlab inspect -t frr-lab.clab.yml
#        containerlab destroy -t frr-lab.clab.yml`,
    },
    {
      t: "labindex",
    },
    {
      t: "key",
      label: "Why GNS3 is not on this list",
      html: "GNS3 itself is free and open source — what people pay for is <b>proprietary router and switch images</b> (IOS, IOS-XE). <b>containerlab</b> is the modern, container-based equivalent and is also free. Neither is needed for these labs: a Linux bridge demonstrates every layer-2 concept, and network namespaces demonstrate every layer-3 one. <code>bridge fdb show</code> <b>is</b> a CAM table; <code>ip_forward</code> <b>is</b> a router.",
    },
    {
      t: "note",
      label: "Permissions, and one warning",
      html: "<b>Try it without <code>sudo</code> first.</b> If the capture works, BPF access is already granted and you can drop <code>sudo</code> from every lab. If it refuses, you need root — hence <code>sudo</code>, or the chmodbpf helper above. And capture only on networks you own or administer: <code>tcpdump</code> on someone else's network is at best rude and at worst unlawful, whatever the technical capability.",
    },
  ],
};
