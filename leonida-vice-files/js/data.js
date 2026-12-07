/*
 * Leonida Vice Files: built-in starter content.
 *
 * This file holds only content that can ship with the app:
 *   - character and place dossiers written in our own words from publicly
 *     released pre-launch material (setup and background only, no spoilers);
 *   - original roleplay challenges, guide text and toolkit tips.
 *
 * Collectible lists (cards, stunts, robberies, weapons, atlas locations) are
 * NOT included: they come from a data pack you import (see DATA-PACK.md).
 * Collections are declared here with empty item lists so the app knows how to
 * show them; a data pack fills them by id.
 */
window.LVF_DATA = {
  meta: {
    name: "Built-in starter pack",
    version: 1,
    chapters: 8,
    chapterLabel: "Chapter"
  },

  collections: [
    {
      id: "cards", name: "Card album", group: "collections", icon: "🃏", thumb: "card",
      setLabel: "Album", eyebrow: "Your collection",
      blurb: "Choose a collection, then select a target for details, pictures and notes.",
      guideNotes: "Each album is a set of collectible cards. Use the Collection filter to work one album at a time, star the cards you want on your next trip, and tick them off as you pick them up. Cards with map positions show up on the Offline map.",
      items: []
    },
    {
      id: "stunts", name: "Stunts & sports", group: "collections", icon: "🏁",
      eyebrow: "Your collection",
      blurb: "Jumps, races, sports and skill events, ticked as you clear them.",
      guideNotes: "Sort by area to sweep one region at a time. Add a note when an event needs a particular vehicle or time of day.",
      items: []
    },
    {
      id: "robberies", name: "Robberies & tools", group: "collections", icon: "🧰",
      eyebrow: "Your collection",
      blurb: "Scores, stick-ups and the gear that makes them work.",
      guideNotes: "Use your own notes for the plan: approach, crew, getaway route. Star anything you want to try in tonight's session.",
      items: []
    },
    {
      id: "weapons", name: "Weapons", group: "collections", icon: "🎯",
      eyebrow: "Your collection",
      blurb: "Every weapon and variant, with where you found it.",
      guideNotes: "Tick a weapon once it is in your inventory. The Sort menu can group them by area or by name.",
      items: []
    },
    {
      id: "locations", name: "Location atlas", group: "collections", icon: "📍",
      eyebrow: "Your collection",
      blurb: "Landmarks, businesses, hideouts and points of interest across the state.",
      guideNotes: "The atlas is the biggest list. Search by place or area, or open the Offline map and filter to the atlas.",
      items: []
    }
  ],

  /* Sections shown in the "Characters & lore" reference picker. */
  loreSections: [
    { id: "characters", name: "Character dossiers", kind: "characters" },
    { id: "places", name: "Regions & places" },
    { id: "business", name: "Businesses & crews" }
  ],

  characters: [
    {
      id: "lucia", name: "Lucia Caminos", role: "Lead · fresh out on probation", hue: 330,
      region: "Vice City",
      bio: "Taught to fight by her father almost as soon as she could walk, Lucia has spent her life swinging back. Standing up for her family put her inside the Leonida Penitentiary; getting out took luck as much as anything. Now she wants a life that is actually hers.",
      facts: ["Raised partly abroad; her mother moved the family to Leonida chasing a better life", "Served time in the Leonida Penitentiary", "Partner in crime and in life with Jason"],
      connections: ["jason"],
      contacts: []
    },
    {
      id: "jason", name: "Jason Duval", role: "Lead · Keys drifter", hue: 200,
      region: "Leonida Keys",
      bio: "Jason wants an easy life and keeps ending up with a hard one. He grew up around grifters, tried the Army to shake off a rough youth, and drifted down to the Keys doing what he knows best: working for local drug runners.",
      facts: ["Ex-Army", "Lives in the Keys in a place owned by Brian", "Lucia's partner"],
      connections: ["lucia", "brian", "cal"],
      contacts: []
    },
    {
      id: "cal", name: "Cal Hampton", role: "Jason's friend · armchair investigator", hue: 140,
      region: "Leonida Keys",
      bio: "Jason's friend and another of Brian's associates. Cal is happiest at home with a few beers, eavesdropping on Coast Guard radio and going deep down whatever rabbit hole the internet hands him.",
      facts: ["Works for Brian alongside Jason", "Listens in on Coast Guard comms", "Trusts nobody, especially the government"],
      connections: ["jason", "brian"],
      contacts: []
    },
    {
      id: "brian", name: "Brian Heder", role: "Old-school drug runner", hue: 30,
      region: "Leonida Keys",
      bio: "A veteran of the Keys smuggling trade who has been at it since the old days. Brian lets Jason live in one of his properties rent-free, as long as Jason helps out with the business.",
      facts: ["Runs his operation out of the Keys", "Jason's landlord and boss", "Married to Lori"],
      connections: ["jason", "cal"],
      contacts: []
    },
    {
      id: "boobie", name: "Boobie Ike", role: "Vice City legend · businessman", hue: 50,
      region: "Vice City",
      bio: "One of the few who turned Vice City street life into a legitimate empire. Boobie owns real estate, a strip club and a recording studio, and he never forgets that every business is a hustle.",
      facts: ["Owns the Jack of Hearts strip club", "Co-owns the Only Raw Records label and studio", "Property investor"],
      connections: ["drequan", "dimez"],
      contacts: []
    },
    {
      id: "drequan", name: "Dre'Quan Priest", role: "Aspiring music mogul", hue: 270,
      region: "Vice City",
      bio: "Always more of a hustler than a gangster, Dre'Quan is betting everything on music. He runs Only Raw Records with Boobie and is always looking for the next act to break.",
      facts: ["Runs Only Raw Records with Boobie", "Signed the duo Real Dimez"],
      connections: ["boobie", "dimez"],
      contacts: []
    },
    {
      id: "dimez", name: "Real Dimez", role: "Rap duo · Bae-Luxe & Roxy", hue: 310,
      region: "Vice City",
      bio: "Bae-Luxe and Roxy have been best friends since school. Their run started with a viral hit; now they are signed to Only Raw and trying to turn a moment into a career.",
      facts: ["Duo: Bae-Luxe and Roxy", "Signed to Only Raw Records"],
      connections: ["drequan", "boobie"],
      contacts: []
    },
    {
      id: "raul", name: "Raul Bautista", role: "Veteran bank robber", hue: 0,
      region: "Leonida",
      bio: "A seasoned professional with the confidence that only comes from years of getting away with it. Raul is always looking for fresh talent willing to take the risks his jobs require.",
      facts: ["Plans high-stakes robberies", "Recruits new crews for bigger scores"],
      connections: [],
      contacts: []
    }
  ],

  lore: [
    { id: "vice-city", section: "places", name: "Vice City", tag: "Region · the big city",
      text: "The sun-bleached, neon-soaked heart of Leonida: beaches, nightlife, money and the people chasing it. Everything is for sale here, including a second chance." },
    { id: "keys", section: "places", name: "Leonida Keys", tag: "Region · island chain",
      text: "A long string of islands joined by bridges and boats. Laid-back on the surface, with plenty moving across the water after dark. Jason and Brian's turf." },
    { id: "grassrivers", section: "places", name: "Grassrivers", tag: "Region · wetlands",
      text: "Wide swamp and sawgrass country, best crossed by airboat. Wildlife, isolation, and the kind of quiet that makes it a good place to hide things." },
    { id: "port-gellhorn", section: "places", name: "Port Gellhorn", tag: "Region · faded port town",
      text: "A once-busy port that the good times left behind: shuttered resorts, industry and a hard-luck crowd that makes its own entertainment." },
    { id: "ambrosia", section: "places", name: "Ambrosia", tag: "Region · farm country",
      text: "Agricultural heartland built around its sugar industry. Small towns, long roads, and biker crews who treat the highways as their own." },
    { id: "kalaga", section: "places", name: "Mount Kalaga National Park", tag: "Region · wilderness",
      text: "Forests, trails and back roads in the north of the state. Hunting, off-roading and getting properly lost." },
    { id: "only-raw", section: "business", name: "Only Raw Records", tag: "Label & studio · Vice City",
      text: "Boobie Ike and Dre'Quan Priest's record label and studio. Home of Real Dimez." },
    { id: "jack-of-hearts", section: "business", name: "Jack of Hearts", tag: "Club · Vice City",
      text: "Boobie Ike's strip club, one of the businesses that keeps his empire looking legitimate." },
    { id: "penitentiary", section: "business", name: "Leonida Penitentiary", tag: "Institution",
      text: "The state prison where Lucia served her time." }
  ],

  /* Criminal Profiles: filled by a data pack and by your own entries. */
  profiles: [],

  campaigns: [
    {
      id: "wheelman", name: "Wheelman Week", blurb: "Prove you can drive like it pays the rent.",
      challenges: [
        { id: "wm1", title: "Clean Getaway", minutes: 20, difficulty: 2,
          brief: "Steal a car in Vice City and get it to the Keys without a single scratch you can see.",
          steps: ["Pick a car parked on a busy street", "Drive it off without drawing heat", "Cross into the Keys", "Park it somewhere quiet and check the bodywork"] },
        { id: "wm2", title: "Colour Coded", minutes: 30, difficulty: 2,
          brief: "Build a three-car convoy in one colour, all collected in a single session.",
          steps: ["Choose a colour", "Find the first car", "Find the second car", "Find the third and photograph all three together"] },
        { id: "wm3", title: "Rush Hour Courier", minutes: 15, difficulty: 3,
          brief: "Cross the city at peak traffic in under five real minutes, obeying every red light.",
          steps: ["Set a start and finish point", "Start a timer", "Stop at every red light", "Arrive in under five minutes"] },
        { id: "wm4", title: "Garage Pride", minutes: 25, difficulty: 1,
          brief: "Restore a beater: steal the worst car you can find and make it your best.",
          steps: ["Find a battered car", "Repair it", "Customise it however you can", "Add it to My garage with notes"] }
      ]
    },
    {
      id: "citizen", name: "Honest Citizen", blurb: "One whole session without breaking the law.",
      challenges: [
        { id: "hc1", title: "Nine to Five", minutes: 40, difficulty: 2,
          brief: "Play a full in-game day as a law-abiding local. No crimes, no wanted level.",
          steps: ["Start at home at dawn", "Do three ordinary errands", "Eat somewhere local", "Be home by midnight with a clean record"] },
        { id: "hc2", title: "Speed Limit Saint", minutes: 20, difficulty: 3,
          brief: "Drive the length of the state without speeding or crashing.",
          steps: ["Start in the south", "Use your indicators (in spirit)", "No collisions", "Arrive in the north"] },
        { id: "hc3", title: "Tourist Budget", minutes: 30, difficulty: 2,
          brief: "Spend a day out using only cash you earned legally this session.",
          steps: ["Note your starting balance", "Earn money legally", "Spend it on a day out", "Log what you bought in the journal"] },
        { id: "hc4", title: "Good Samaritan", minutes: 20, difficulty: 1,
          brief: "Help out wherever the world gives you a chance, and keep your hands clean.",
          steps: ["Respond to a random event", "Give someone a ride (or the closest thing)", "Leave the scene better than you found it"] }
      ]
    },
    {
      id: "tourist", name: "Postcards from Leonida", blurb: "Sightseeing with a camera and no agenda.",
      challenges: [
        { id: "pt1", title: "Golden Hour", minutes: 20, difficulty: 1,
          brief: "Photograph a sunset from the highest point you can reach in Vice City.",
          steps: ["Find a rooftop or high point", "Wait for sunset", "Take the photo", "Note the spot in the journal"] },
        { id: "pt2", title: "Six Regions, Six Shots", minutes: 60, difficulty: 2,
          brief: "One photo in each major region, all in a single session.",
          steps: ["Vice City", "Leonida Keys", "Grassrivers", "Port Gellhorn", "Ambrosia", "Mount Kalaga"] },
        { id: "pt3", title: "Local Flavour", minutes: 20, difficulty: 1,
          brief: "Find three businesses you have never visited and spend a little in each.",
          steps: ["First new business", "Second new business", "Third new business"] },
        { id: "pt4", title: "Night Lights", minutes: 25, difficulty: 2,
          brief: "Shoot the city skyline at night from the water.",
          steps: ["Borrow (or take) a boat", "Head offshore after dark", "Frame the skyline", "Get back to dry land"] }
      ]
    },
    {
      id: "swamp", name: "Swamp Life", blurb: "Out in the Grassrivers with the airboats and the wildlife.",
      challenges: [
        { id: "sw1", title: "Airboat Ranger", minutes: 25, difficulty: 2,
          brief: "Cross the wetlands from one edge to the other by airboat only.",
          steps: ["Get an airboat", "Pick a far shore", "Cross without leaving the boat"] },
        { id: "sw2", title: "Wildlife Spotter", minutes: 30, difficulty: 2,
          brief: "Spot and photograph five different animals without harming any.",
          steps: ["Animal one", "Animal two", "Animal three", "Animal four", "Animal five"] },
        { id: "sw3", title: "Off the Grid", minutes: 40, difficulty: 3,
          brief: "Spend a full in-game day in the Grassrivers without touching a paved road.",
          steps: ["Start at dawn in the wetlands", "Stay off pavement", "Make camp before dark"] },
        { id: "sw4", title: "Hidden Stash", minutes: 20, difficulty: 2,
          brief: "Pick a remote spot, mark it on the offline map and come back to it later from memory.",
          steps: ["Choose a remote spot", "Add a user pin on the offline map", "Leave the area", "Return without the map"] }
      ]
    },
    {
      id: "keys", name: "Island Hopper", blurb: "Bridges, boats and long empty water.",
      challenges: [
        { id: "ih1", title: "Bridge to Nowhere", minutes: 20, difficulty: 1,
          brief: "Drive the full chain of islands end to end without stopping.",
          steps: ["Start at the mainland end", "No stops", "Reach the last island"] },
        { id: "ih2", title: "Night Run", minutes: 25, difficulty: 3,
          brief: "Move a 'package' by boat from the Keys to Vice City after midnight with no lights on.",
          steps: ["Pick a boat", "Wait until after midnight", "Cross without being stopped", "Dock in Vice City"] },
        { id: "ih3", title: "Beach Bum", minutes: 30, difficulty: 1,
          brief: "Visit every beach you can find in one session.",
          steps: ["List the beaches as you go", "Spend a minute on each", "Log the best one"] },
        { id: "ih4", title: "Fisherman's Tale", minutes: 20, difficulty: 2,
          brief: "Head out on the water and come back with a story worth writing down.",
          steps: ["Get a boat", "Go somewhere new", "Write the story in the journal"] }
      ]
    },
    {
      id: "neon", name: "Neon Nights", blurb: "Vice City after dark, dressed for it.",
      challenges: [
        { id: "nn1", title: "Dress Code", minutes: 15, difficulty: 1,
          brief: "Put together an outfit for a big night out and show it off.",
          steps: ["Shop for an outfit", "Pick a car to match", "Arrive at a club in style"] },
        { id: "nn2", title: "Club Crawl", minutes: 30, difficulty: 2,
          brief: "Three venues, one night, home before sunrise.",
          steps: ["First venue", "Second venue", "Third venue", "Home before dawn"] },
        { id: "nn3", title: "Strip Cruise", minutes: 20, difficulty: 1,
          brief: "Cruise the busiest nightlife street with the top down and the radio up.",
          steps: ["Find a convertible", "Pick a station", "Cruise the strip end to end"] },
        { id: "nn4", title: "Afterparty", minutes: 25, difficulty: 2,
          brief: "Watch the sunrise from the beach after a night out.",
          steps: ["Stay out all night", "Drive to the beach", "Watch the sun come up"] }
      ]
    },
    {
      id: "smalltown", name: "Small Town Hustle", blurb: "Ambrosia, Port Gellhorn and everywhere between.",
      challenges: [
        { id: "st1", title: "Back Roads", minutes: 30, difficulty: 2,
          brief: "Drive from Ambrosia to Port Gellhorn without using a major highway.",
          steps: ["Start in Ambrosia", "Plan a back-road route", "Arrive in Port Gellhorn"] },
        { id: "st2", title: "Biker Weekend", minutes: 25, difficulty: 2,
          brief: "Take a motorcycle on a long ride through farm country.",
          steps: ["Get a motorcycle", "Ride through Ambrosia", "Stop at a roadside spot"] },
        { id: "st3", title: "Last Resort", minutes: 20, difficulty: 1,
          brief: "Explore the faded side of Port Gellhorn and photograph what's left of its glory days.",
          steps: ["Explore the waterfront", "Find the oldest-looking building", "Take the photo"] },
        { id: "st4", title: "Truck Stop Philosopher", minutes: 15, difficulty: 1,
          brief: "Pull over somewhere on the road and write a journal entry from your character's point of view.",
          steps: ["Find a quiet roadside stop", "Write the entry"] }
      ]
    },
    {
      id: "lonewolf", name: "Lone Wolf Rules", blurb: "Self-imposed restrictions for a harder run.",
      challenges: [
        { id: "lw1", title: "One Gun", minutes: 45, difficulty: 3,
          brief: "Play a whole session carrying only a single sidearm.",
          steps: ["Pick your sidearm", "Drop or ignore everything else", "Finish the session"] },
        { id: "lw2", title: "No Fast Travel", minutes: 60, difficulty: 2,
          brief: "Get everywhere this session by driving, riding, sailing or walking.",
          steps: ["Plan the session's stops", "Travel to each manually", "Log the longest trip"] },
        { id: "lw3", title: "Cash Only", minutes: 40, difficulty: 2,
          brief: "Only spend money you are carrying on you, never banked funds.",
          steps: ["Note your cash on hand", "Spend only that", "Log the result"] },
        { id: "lw4", title: "Hardcore Hour", minutes: 60, difficulty: 3,
          brief: "One real hour, no wanted level above two stars, no deaths.",
          steps: ["Start a one-hour timer", "Keep heat low", "Survive the hour"] }
      ]
    }
  ],

  guide: [
    {
      id: "start", title: "Getting started",
      body: [
        "Everything you change is saved on this device as you go. 'Save now' just forces an immediate write.",
        "Use 'My playthrough' at the top to keep separate progress for different saves, characters or friends on a shared device.",
        "Set 'Story reached' on the Characters & lore page to the chapter you are on. Contact notes and collectibles from later chapters stay hidden unless you ask for them."
      ]
    },
    {
      id: "data", title: "Collectible lists (data packs)",
      body: [
        "Collectible lists are loaded from a data pack: a JSON file you import from Display & backups. It is stored on this device and works offline.",
        "The README and DATA-PACK.md next to this app describe the format and how to produce one.",
        "Your progress is keyed by each item's id, so you can import an updated pack later without losing ticks."
      ]
    },
    {
      id: "session", title: "Planning a session",
      body: [
        "Star targets while you browse. They gather in 'Next trip & starred', sorted by area so you can sweep one region at a time.",
        "The Session planner turns starred targets and challenges into a checklist with a time budget.",
        "Write a short debrief in the Playthrough journal afterwards so you remember where you left off."
      ]
    },
    {
      id: "offline", title: "Offline & installing",
      body: [
        "Opened from a web server, the app installs a small service worker and can be added to your home screen. After the first visit it works with no connection at all.",
        "Opened straight from a file (the single-file build), it still works fully offline; it just cannot be 'installed'.",
        "Export a backup now and then. Browsers can clear site storage if your device runs low on space."
      ]
    },
    {
      id: "tips", title: "Collector's habits",
      body: [
        "Work one region per session, not one collection: you'll waste less time travelling.",
        "Add a personal note the moment something is awkward to reach. Future you will thank you.",
        "Use the Random target tool below when you can't decide what to do next."
      ]
    }
  ],

  /* Completion dashboard starter rows. Values come from your in-game Progress menu. */
  dashboard: []
};
