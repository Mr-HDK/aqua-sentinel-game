import type {
  ActionDefinition,
  EndingDefinition,
  GraphicsProfile,
  MissionDefinition,
  NpcDefinition
} from "../types";

export const missions: MissionDefinition[] = [
  {
    chapter: 1,
    title: "The Warning",
    summary: "The watershed is sending signals. Listen before you prescribe solutions.",
    objective: "Speak with 3 residents and complete 2 urgent field actions.",
    requiredTalks: 3,
    requiredActions: 2
  },
  {
    chapter: 2,
    title: "Shared Decisions",
    summary: "Every intervention shifts pressure somewhere else. Build a plan people can carry together.",
    objective: "Speak with 6 residents and complete 8 connected actions.",
    requiredTalks: 6,
    requiredActions: 8
  },
  {
    chapter: 3,
    title: "The Storm Test",
    summary: "The forecast has changed. Finish the resilience network, then face the storm review.",
    objective: "Complete the remaining actions and review the watershed at the town pavilion.",
    requiredTalks: 8,
    requiredActions: 12
  }
];

export const npcs: NpcDefinition[] = [
  {
    id: "mara",
    name: "Mara Silva",
    role: "Resident and care worker",
    zone: "Residential Terrace",
    position: [-25, 0, 13],
    color: 0xf1a65a,
    dialogue: {
      id: "mara-intro",
      text: "My kitchen wall is wet again. We are told to conserve, but this pipe loses water even when every tap is closed.",
      choices: [
        { id: "listen", text: "Map the leak with her and check the bills.", reply: "Mara hands you the records. Being believed is the first repair.", effects: { trust: 8, preparedness: 4, waterHealth: 3 }, lead: "home-leak" },
        { id: "blame", text: "Ask the family to shorten their showers first.", reply: "She folds the bill away. Personal care cannot compensate for broken infrastructure.", effects: { trust: -7, waterHealth: -2 } },
        { id: "patch", text: "Offer a temporary patch and schedule a full repair.", reply: "It buys time without pretending the problem is solved.", effects: { trust: 3, preparedness: 3 }, lead: "home-leak" }
      ]
    },
    afterAction: "The meter finally stops spinning. Now conservation feels fair instead of punitive."
  },
  {
    id: "tomas",
    name: "Tomas Reed",
    role: "Community grower",
    zone: "Farm Commons",
    position: [-28, 0, -17],
    color: 0xa4d66d,
    dialogue: {
      id: "tomas-intro",
      text: "The soil cracks earlier each summer. More pumping saves this crop but empties the future.",
      choices: [
        { id: "soil", text: "Test mulch, shade and drought-smart crops.", reply: "Tomas shows you where shaded soil held moisture for two extra days.", effects: { waterHealth: 5, heatRisk: -4, preparedness: 6, trust: 3 }, lead: "drought-farm" },
        { id: "pump", text: "Pump more groundwater while it is available.", reply: "The rows recover for a week. The aquifer does not.", effects: { waterHealth: -7, preparedness: -5 } },
        { id: "map", text: "Map the thirstiest beds before changing anything.", reply: "Observation turns a crisis into a targeted plan.", effects: { preparedness: 6, trust: 4 }, lead: "drought-farm" }
      ]
    },
    afterAction: "The soil is cooler under the new cover. That is water saved before a tap is opened."
  },
  {
    id: "chen",
    name: "Dr. Lin Chen",
    role: "Watershed scientist",
    zone: "River Corridor",
    position: [13, 0, -10],
    color: 0x70c9ff,
    dialogue: {
      id: "chen-intro",
      text: "The river is not the source of the problem. It is the report card for every street upstream.",
      choices: [
        { id: "sample", text: "Build a sampling route before cleaning.", reply: "She gives you three vials and a map of likely runoff points.", effects: { preparedness: 8, pollution: -3, trust: 3 }, lead: "river-sample" },
        { id: "cleanup", text: "Organize one big cleanup day.", reply: "Useful, she says, but litter will return until the route into the river is interrupted.", effects: { pollution: -3, preparedness: -2 }, lead: "river-sample" },
        { id: "publish", text: "Publish the data and invite residents to interpret it.", reply: "Evidence becomes shared power when people can question it.", effects: { trust: 6, preparedness: 5 }, lead: "river-sample" }
      ]
    },
    afterAction: "The latest sample is better, but the real victory is knowing why."
  },
  {
    id: "leah",
    name: "Leah Okafor",
    role: "Student climate mapper",
    zone: "Town Center",
    position: [-7, 0, 3],
    color: 0xff83b8,
    dialogue: {
      id: "leah-intro",
      text: "The walk home is ten degrees hotter on the treeless block. My brother cannot wait thirty years for shade.",
      choices: [
        { id: "route", text: "Let students map the hottest route.", reply: "Leah already has the measurements. She needed adults to take them seriously.", effects: { heatRisk: -5, trust: 8, preparedness: 4 }, lead: "shade-route" },
        { id: "indoors", text: "Recommend staying indoors on hot days.", reply: "Safety advice without a safer neighborhood is only another restriction.", effects: { trust: -6, preparedness: -2 } },
        { id: "shelter", text: "Pair shade planting with a public cooling room.", reply: "Immediate protection and long-term adaptation can happen together.", effects: { heatRisk: -4, trust: 5, preparedness: 5 }, lead: "shade-route" }
      ]
    },
    afterAction: "For the first time, our climate map looks like a route forward."
  },
  {
    id: "amina",
    name: "Amina Yusuf",
    role: "Town coordinator",
    zone: "Reuse Works",
    position: [28, 0, 17],
    color: 0xcaa6ff,
    dialogue: {
      id: "amina-intro",
      text: "I can fund a visible fountain, a hidden pipe survey or a wetland crew. The budget cannot pretend these systems are separate.",
      choices: [
        { id: "survey", text: "Fund the pipe survey and explain the avoided costs.", reply: "Invisible prevention becomes easier to defend when the trade-off is honest.", effects: { waterHealth: 5, preparedness: 8, trust: 3 }, lead: "reuse-plan" },
        { id: "fountain", text: "Choose the fountain because people will notice it.", reply: "The square looks better while losses continue underground.", effects: { trust: 2, preparedness: -6, waterHealth: -3 } },
        { id: "assembly", text: "Let a community assembly rank connected projects.", reply: "Amina agrees to share the constraints instead of presenting a finished answer.", effects: { trust: 9, preparedness: 5 }, lead: "reuse-plan" }
      ]
    },
    afterAction: "The reuse tanks are visible now. Maintenance can be civic pride too."
  },
  {
    id: "noor",
    name: "Noor Haddad",
    role: "Wetland ranger",
    zone: "Lower Wetland",
    position: [30, 0, -23],
    color: 0x51d9ae,
    dialogue: {
      id: "noor-intro",
      text: "People call this empty land. During the last storm it held enough water to keep two streets dry.",
      choices: [
        { id: "restore", text: "Restore native reeds and reconnect the floodplain.", reply: "Noor marks the channels where water used to slow, spread and sink.", effects: { waterHealth: 5, pollution: -4, preparedness: 7 }, lead: "wetland-restore" },
        { id: "develop", text: "Use part of it for new housing.", reply: "A wall can move floodwater, not erase it. Someone downstream pays.", effects: { preparedness: -8, pollution: 4, trust: -3 } },
        { id: "monitor", text: "Invite residents to monitor birds and water levels.", reply: "Care becomes durable when people can see the wetland working.", effects: { trust: 6, preparedness: 5 }, lead: "wetland-restore" }
      ]
    },
    afterAction: "Listen. Frogs returned before the ribbon-cutting."
  },
  {
    id: "eli",
    name: "Eli Brooks",
    role: "Public works technician",
    zone: "Town Center",
    position: [4, 0, 6],
    color: 0xffcc67,
    dialogue: {
      id: "eli-intro",
      text: "Half the storm drains are hidden under leaves and plastic. In heavy rain, one blocked grate can flood a whole corner.",
      choices: [
        { id: "inspect", text: "Inspect drains and trace where they discharge.", reply: "Eli hands you the maintenance key and a route map.", effects: { pollution: -4, preparedness: 7 }, lead: "storm-drains" },
        { id: "flush", text: "Flush everything into the river before the storm.", reply: "The street clears by transferring the damage downstream.", effects: { pollution: 8, preparedness: 2, waterHealth: -4 } },
        { id: "team", text: "Pair crews with neighborhood volunteers.", reply: "Local eyes catch blockages between official inspections.", effects: { trust: 6, preparedness: 5 }, lead: "storm-drains" }
      ]
    },
    afterAction: "The drains are clear, and now we know exactly where their water goes."
  },
  {
    id: "sana",
    name: "Sana Mensah",
    role: "Emergency nurse",
    zone: "Town Center",
    position: [-1, 0, -2],
    color: 0xff786f,
    dialogue: {
      id: "sana-intro",
      text: "Heat and floods do not affect everyone equally. Medication, mobility and safe drinking water change who can recover.",
      choices: [
        { id: "network", text: "Build a neighbor check-in and cooling network.", reply: "Sana maps people who need transport, refrigeration or a daily call.", effects: { trust: 8, preparedness: 8, heatRisk: -3 }, lead: "care-network" },
        { id: "alert", text: "Rely on phone alerts during the emergency.", reply: "An alert is not transport, clean water or someone at the door.", effects: { preparedness: -4, trust: -3 } },
        { id: "supplies", text: "Pre-position water and medical supplies.", reply: "Preparedness becomes tangible before the roads close.", effects: { preparedness: 7, trust: 4 }, lead: "care-network" }
      ]
    },
    afterAction: "The plan now has names, not just numbers. That is what makes it work."
  }
];

export const actions: ActionDefinition[] = [
  { id: "fix-leak", name: "Repair the service-line leak", shortLabel: "LEAK", zone: "Residential Terrace", position: [-29, 0, 9], color: 0x51d7ff, requirement: { leads: ["home-leak"] }, lockedText: "Mara can show you where the loss begins.", description: "Replace the failed coupling and verify the meter stops moving.", result: "Treated water no longer disappears underground, and conservation feels fairer.", effects: { waterHealth: 10, trust: 4, preparedness: 4, pollution: -2 }, mutation: "leak-repaired" },
  { id: "plant-shade", name: "Plant the hottest walking route", shortLabel: "SHADE", zone: "Town Center", position: [-9, 0, 1], color: 0x5ad66f, requirement: { leads: ["shade-route"] }, lockedText: "Leah knows which route needs shade first.", description: "Plant drought-tolerant canopy trees and protect young roots with captured water.", result: "The route begins cooling now, with deeper benefits growing each year.", effects: { heatRisk: -13, trust: 5, preparedness: 4 }, mutation: "shade-planted" },
  { id: "sample-river", name: "Sample and clean the riverbank", shortLabel: "SAMPLE", zone: "River Corridor", position: [14, 0, -8], color: 0x55dfff, requirement: { leads: ["river-sample"] }, lockedText: "Dr. Chen can help you measure before you intervene.", description: "Collect upstream and downstream samples, then remove the trapped litter.", result: "The river is visibly cleaner and the team can identify what keeps returning.", effects: { pollution: -12, waterHealth: 8, preparedness: 5 }, mutation: "river-sampled" },
  { id: "runoff-garden", name: "Build a runoff rain garden", shortLabel: "RUNOFF", zone: "Residential Terrace", position: [-20, 0, 18], color: 0x57d7a2, requirement: { chapter: 2, actions: ["sample-river"] }, lockedText: "Trace the pollution route before choosing an interception point.", description: "Cut the curb and plant a basin that filters the first flush of rain.", result: "Stormwater now slows and filters before reaching the river.", effects: { pollution: -9, waterHealth: 6, heatRisk: -2 }, mutation: "rain-garden" },
  { id: "drought-farm", name: "Convert the farm demonstration beds", shortLabel: "SOIL", zone: "Farm Commons", position: [-29, 0, -21], color: 0xa6d86b, requirement: { leads: ["drought-farm"] }, lockedText: "Tomas can identify the beds where adaptation matters most.", description: "Add compost, mulch, drip lines and a drought-tolerant crop mix.", result: "The beds retain moisture longer while producing a resilient harvest.", effects: { waterHealth: 8, heatRisk: -5, preparedness: 6, trust: 3 }, mutation: "farm-adapted" },
  { id: "rain-capture", name: "Install neighborhood rain capture", shortLabel: "CAPTURE", zone: "Residential Terrace", position: [-20, 0, 10], color: 0x77c8ff, requirement: { chapter: 2, meter: { key: "trust", minimum: 28 } }, lockedText: "The shared system needs Community Trust 28%.", description: "Connect roof runoff to overflow-safe cisterns for gardens and cleaning.", result: "Rain becomes a local reserve instead of a fast route to the drain.", effects: { waterHealth: 7, preparedness: 7, trust: 3 }, mutation: "rain-capture" },
  { id: "restore-wetland", name: "Reconnect and restore the wetland", shortLabel: "WETLAND", zone: "Lower Wetland", position: [30, 0, -25], color: 0x4fd9a8, requirement: { leads: ["wetland-restore"], meter: { key: "preparedness", minimum: 28 } }, lockedText: "Noor needs a restoration lead and Preparedness 28%.", description: "Open blocked channels and replant the native filtration edge.", result: "Water has room to slow, settle and become habitat again.", effects: { pollution: -10, waterHealth: 10, heatRisk: -3, preparedness: 5 }, mutation: "wetland-restored" },
  { id: "reuse-upgrade", name: "Commission the reuse loop", shortLabel: "REUSE", zone: "Reuse Works", position: [27, 0, 20], color: 0xd8b4ff, requirement: { leads: ["reuse-plan"], chapter: 2 }, lockedText: "Amina must secure a public mandate for the upgrade.", description: "Route treated greywater to non-potable town uses and publish quality checks.", result: "The town now treats used water as a managed resource.", effects: { waterHealth: 9, preparedness: 9, trust: 4, pollution: -4 }, mutation: "reuse-online" },
  { id: "clear-drains", name: "Clear and map the storm drains", shortLabel: "DRAINS", zone: "Town Center", position: [5, 0, 9], color: 0xffbd59, requirement: { leads: ["storm-drains"] }, lockedText: "Eli has the drain route and maintenance access.", description: "Remove blockages, install catch baskets and mark each discharge point.", result: "The next downpour has a safer path, without dumping trash downstream.", effects: { pollution: -8, preparedness: 8, trust: 3 }, mutation: "drains-cleared" },
  { id: "cooling-shelter", name: "Open a resilient cooling shelter", shortLabel: "COOL", zone: "Town Center", position: [-2, 0, -5], color: 0xff8f85, requirement: { leads: ["care-network"], actions: ["plant-shade"] }, lockedText: "Sana needs a care network and the shade route must be underway.", description: "Equip the pavilion with backup power, filtered water and accessible transport.", result: "The town gains immediate protection while long-term cooling grows outside.", effects: { heatRisk: -10, preparedness: 10, trust: 6 }, mutation: "cooling-shelter" },
  { id: "community-meeting", name: "Hold the watershed assembly", shortLabel: "ASSEMBLY", zone: "Town Center", position: [-3, 0, 5], color: 0xf2d173, requirement: { chapter: 2, meter: { key: "trust", minimum: 38 } }, lockedText: "People will gather after Community Trust reaches 38%.", description: "Put resident testimony, measurements and budget choices on the same table.", result: "Separate concerns become a public sequence of shared commitments.", effects: { trust: 11, preparedness: 10, pollution: -3 }, mutation: "assembly-held" },
  { id: "emergency-plan", name: "Activate the storm readiness network", shortLabel: "READY", zone: "Reuse Works", position: [22, 0, 14], color: 0xff765f, requirement: { chapter: 3, meter: { key: "preparedness", minimum: 52 }, actions: ["clear-drains", "cooling-shelter", "community-meeting"] }, lockedText: "Reach Chapter 3, Preparedness 52%, and complete drains, shelter and assembly.", description: "Test communications, backup water, transport and response roles before the storm.", result: "The watershed enters the storm with practiced connections, not a paper plan.", effects: { preparedness: 13, trust: 6, waterHealth: 4, pollution: -4 }, mutation: "storm-ready" }
];

export const endings: EndingDefinition[] = [
  { id: "crisis-normalized", title: "Crisis Normalized", strapline: "Warnings became background noise.", summary: "Too few people were heard and too little changed. The next shock will arrive in a system already under strain.", color: "#ff6f66" },
  { id: "quick-fix", title: "Quick Fix Town", strapline: "Visible symptoms improved; hidden risks remained.", summary: "Urgent repairs helped, but trust, prevention and connected infrastructure were left too fragile.", color: "#ffb05f" },
  { id: "divided-recovery", title: "Divided Recovery", strapline: "The numbers improved faster than the relationships.", summary: "Technical progress was real, but uneven participation means the plan may not survive its first difficult trade-off.", color: "#f3d066" },
  { id: "community-transition", title: "Community in Transition", strapline: "The watershed is changing direction.", summary: "Residents, science and infrastructure now reinforce one another. A few unfinished links still leave the town exposed.", color: "#79d8b1" },
  { id: "resilient-watershed", title: "Resilient Watershed", strapline: "Awareness became coordinated protection.", summary: "Repair, shade, soil, wetlands, reuse and care now operate as one living system before the storm arrives.", color: "#64e5d0" }
];

export const graphicsProfiles: Record<"low" | "medium" | "high", GraphicsProfile> = {
  low: { pixelRatio: 1, shadows: false, shadowSize: 512, vegetation: 0.45, particles: 0.35, waterSegments: 24 },
  medium: { pixelRatio: 1.5, shadows: true, shadowSize: 1024, vegetation: 0.72, particles: 0.65, waterSegments: 48 },
  high: { pixelRatio: 2, shadows: true, shadowSize: 2048, vegetation: 1, particles: 1, waterSegments: 72 }
};

export const zoneNames = ["Town Center", "Residential Terrace", "Farm Commons", "River Corridor", "Lower Wetland", "Reuse Works"];
