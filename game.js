'use strict';
/*
 * 11 Friends Ocean — Increment 1 playable prototype.
 * Original code/art/sound, generated at runtime. No external assets.
 * Canvas 2D ocean world larger than the viewport, sailing physics.
 * World content is data-driven: islands[] and friends[] below, each friend
 * carrying its own portrait colours, dialogue lines and quest state machine
 * (notMet -> active -> ready -> done), so more friends/isles are data-only.
 */

(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var minimap = document.getElementById('minimap');
  var mctx = minimap.getContext('2d');
  var compass = document.getElementById('compass');
  var cctx = compass.getContext('2d');
  var ribbon = document.getElementById('ribbon');
  var rctx = ribbon && typeof ribbon.getContext === 'function' ? ribbon.getContext('2d') : null;

  var WORLD_W = 2600;
  var WORLD_H = 1900;
  var viewW = 0;
  var viewH = 0;
  var time = 0;

  /* ---------------- World data ---------------- */
  // dockDir: direction from the isle centre to its dock end.
  // landmark: 'cottage' | 'lighthouse' | 'rocks' | 'ruins' (drawIsland switches on this).
  // ids are stable save keys (Stage 5) — never rename.
  var islands = [
    { id: 'mira-isle', name: "Mira's Isle", x: 700, y: 700, rx: 215, ry: 150, dockDir: { x: 1, y: 0.55 }, landmark: 'cottage', palms: [[-90, -40], [40, -70], [110, 30], [-30, 70]] },
    { id: 'palm-rest', name: 'Palm Rest', x: 1950, y: 500, rx: 245, ry: 165, dockDir: { x: -0.8, y: 0.6 }, landmark: 'rocks', palms: [[-120, 20], [20, -80], [130, -10], [-40, 90]] },
    { id: 'rocky-cay', name: 'Rocky Cay', x: 2120, y: 1420, rx: 205, ry: 175, dockDir: { x: -0.6, y: -0.8 }, landmark: 'lighthouse', palms: [[-60, -60], [90, 50]] },
    { id: 'coral-atoll', name: 'Coral Atoll', x: 420, y: 1250, rx: 205, ry: 150, dockDir: { x: 0.9, y: -0.4 }, landmark: 'rocks', palms: [[-90, 20], [70, -40], [-10, 60]] },
    { id: 'turtle-bay', name: 'Turtle Bay', x: 1150, y: 350, rx: 205, ry: 150, dockDir: { x: 0.2, y: 1 }, landmark: 'cottage', palms: [[-70, -30], [50, 40], [90, -10]] },
    { id: 'windsong', name: 'Windsong Isle', x: 1550, y: 1050, rx: 220, ry: 160, dockDir: { x: -1, y: 0.25 }, landmark: 'lighthouse', palms: [[-100, 30], [30, -60], [110, 50]] },
    { id: 'smugglers-rest', name: "Smuggler's Rest", x: 600, y: 1650, rx: 205, ry: 150, dockDir: { x: 0.85, y: -0.5 }, landmark: 'rocks', palms: [[-80, -20], [60, 30]] },
    { id: 'lagoon', name: 'Lagoon Isle', x: 1350, y: 1650, rx: 230, ry: 150, dockDir: { x: -0.35, y: -1 }, landmark: 'cottage', palms: [[-110, 10], [0, -50], [100, 40], [-40, 60]] },
    { id: 'seagull-rock', name: 'Seagull Rock', x: 2300, y: 920, rx: 205, ry: 150, dockDir: { x: -1, y: 0.3 }, landmark: 'rocks', palms: [[-50, -30], [60, 20]] },
    { id: 'orchid', name: 'Orchid Isle', x: 1050, y: 1230, rx: 205, ry: 150, dockDir: { x: 0.7, y: 0.75 }, landmark: 'ruins', palms: [[-70, 20], [40, -40], [80, 30]] },
    { id: 'northlight', name: 'Northlight Cay', x: 320, y: 320, rx: 205, ry: 150, dockDir: { x: 0.85, y: 0.55 }, landmark: 'lighthouse', palms: [[-60, -20], [50, 30]] }
  ];

  // Runtime charting state: an isle is 'visited' once the boat sails near
  // its shore (see update()); unvisited isles render muted on the minimap.
  for (var iv = 0; iv < islands.length; iv++) islands[iv].visited = false;

  function islandById(id) {
    for (var i = 0; i < islands.length; i++) {
      if (islands[i].id === id) return islands[i];
    }
    return null;
  }

  // One entry per friend. ids are stable save keys (Stage 5) — never rename.
  // Dialogue lines are templates: {name}, {itemName},
  // {itemSingular}, {got}, {total}, {totalWord}, {rewardPearls}, {rewardHearts}
  // are filled from the friend's own data at runtime (see fillText).
  // Mira stands at the end of her dock, just offshore of island 1.
  var friends = [
    {
      id: 'mira',
      name: 'Mira',
      islandId: 'mira-isle',
      dockOffset: { dx: 235, dy: 118 }, // x/y derived from home isle below
      x: 0,
      y: 0,
      portrait: { skin: '#f2c79b', hair: '#7a4a21', shirt: '#14919b' },
      state: 'notMet', // notMet -> active -> ready -> done
      hearts: 0,
      armed: true, // auto-open re-arms only after leaving this friend's dock radius
      quest: {
        type: 'fetch',
        itemName: 'Moon Pearls',
        itemSingular: 'Moon Pearl',
        totalWord: 'three',
        rewardPearls: 10,
        rewardHearts: 1,
        items: [
          { x: 375, y: 535, taken: false, phase: 0 },
          { x: 1005, y: 520, taken: false, phase: 2 },
          { x: 1010, y: 1010, taken: false, phase: 4 }
        ]
      },
      lines: {
        greeting: "Ahoy, Captain! I'm {name} — I keep the dock on this isle. The warm current scattered my {totalWord} {itemName} around the bay. Sail to the violet markers, gather them, and bring the glow back home. Deal?",
        accepted: "Wonderful! Follow the violet markers — they're bobbing near this isle. Collect all {totalWord} {itemName} and loop back to my dock.",
        active: "Still hunting? You've found {got} of {total} {itemName}. Check your minimap — violet dots mark the rest.",
        ready: "All {totalWord} {itemName}! Feel that glow? Captain, you sail like you were born to this archipelago.",
        finished: "There — pearls for your hold and a heart from mine. The other isles will hear of you, Captain. Come back and tell me of your travels!",
        farewell: "{name} waves from her dock. 'Fair winds, Captain! Ten more friends wait out there beyond this prototype…' — well, soon enough."
      }
    },
    {
      id: 'pell',
      name: 'Pell',
      islandId: 'palm-rest',
      personality: 'a patient retired fisher who measures the day in tides',
      dockOffset: { dx: -248, dy: 134 },
      x: 0,
      y: 0,
      portrait: { skin: '#c68642', hair: '#3b2f2f', shirt: '#e07a1f', hairStyle: 'short', accessory: 'cap', accessoryColor: '#0b5e7a' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'fetch',
        itemName: 'Sun Shells',
        itemSingular: 'Sun Shell',
        totalWord: 'two',
        rewardPearls: 8,
        rewardHearts: 1,
        items: [
          { x: 2379, y: 500, taken: false, phase: 0 },
          { x: 1605, y: 713, taken: false, phase: 2 }
        ]
      },
      lines: {
        greeting: "Ahoy, Captain! Pell here — Palm Rest fisher, retired. The tide buried my {totalWord} lucky {itemName} in the shallows and my knees aren't what they were. Sail the violet markers, gather them, and I'll make it worth your while. Deal?",
        accepted: "Fine sailing, Captain! They bob near this isle — east and south-west in the glitter. Bring both {itemName} back to my dock.",
        active: "Any shells yet? You've found {got} of {total} {itemName}. Check the minimap — violet dots, Captain.",
        ready: "Both {totalWord} {itemName}! Feel that? Tide's turning kind today. Come and claim your reward.",
        finished: "There you are — {rewardPearls} pearls for honest work, and Pell's thanks besides. Fair winds, Captain!",
        farewell: "{name} waves from the dock. 'Mind the tide, Captain — it minds you.'",
        locked: "{name} is mending nets round the point — finish the last quest on the chain and Pell will have time for you, Captain."
      }
    },
    {
      id: 'lumen',
      name: 'Lumen',
      islandId: 'rocky-cay',
      personality: 'a cheerful lighthouse keeper who talks to the light so it will not get lonely',
      dockOffset: { dx: -158, dy: -189 },
      x: 0,
      y: 0,
      portrait: { skin: '#f1c27d', hair: '#d9d9d9', shirt: '#33424a', hairStyle: 'bun', accessory: 'scarf', accessoryColor: '#d6495b' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'deliver',
        itemName: 'Lamp Oil',
        itemSingular: 'Lamp Oil',
        cargoName: 'Lamp Oil',
        totalWord: 'one',
        rewardPearls: 12,
        rewardHearts: 1,
        destIslandId: 'lagoon',
        destName: 'Lagoon Isle',
        destRadius: 90,
        items: []
      },
      lines: {
        greeting: "Oh! A visitor — Lumen, keeper of this light. Marisol at Lagoon Isle needs fresh lamp oil, and my arms are full of tower. Carry this {itemName} to her dock — sail to the gold marker at Lagoon Isle. Deal?",
        accepted: "Splendid! One crate of {itemName}, straight to Marisol's dock at Lagoon Isle. Mind Rocky Cay's teeth on the way out.",
        active: "Lamp oil aboard, Captain — {got} of {total} deliveries made. Lagoon Isle, gold marker. The light thanks you.",
        ready: "Lamp oil delivered — Marisol sends her thanks by gull. Come and finish, keeper's honour, Captain!",
        finished: "Brilliant — {rewardPearls} pearls, and a heart from the keeper. The light will remember you, Captain.",
        farewell: "{name} waves from the lighthouse door. 'Keep a light on for friends!'",
        locked: "{name}'s light is lit, but the keeper is busy — finish the previous quest and Lumen will see you."
      }
    },
    {
      id: 'coralie',
      name: 'Coralie',
      islandId: 'coral-atoll',
      personality: 'a coral gardener who talks to the polyps like neighbours',
      dockOffset: { dx: 241, dy: -84 },
      x: 0,
      y: 0,
      portrait: { skin: '#8d5524', hair: '#1c1c1c', shirt: '#ff8fab', hairStyle: 'curly', accessory: 'scarf', accessoryColor: '#ff5d8f' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'fetch',
        itemName: 'Coral Cuttings',
        itemSingular: 'Coral Cutting',
        totalWord: 'three',
        rewardPearls: 10,
        rewardHearts: 1,
        items: [
          { x: 779, y: 1250, taken: false, phase: 0 },
          { x: 131, y: 1444, taken: false, phase: 2 },
          { x: 457, y: 941, taken: false, phase: 4 }
        ]
      },
      lines: {
        greeting: "Welcome to Coral Atoll, Captain — Coralie, gardener of this reef. My prize {itemName} broke loose in the current, {totalWord} of them. Gather them at the violet markers before the parrotfish nibble, please. Deal?",
        accepted: "Oh, thank you! North, west and east they drifted. Be gentle in the shallows, Captain.",
        active: "How is the reef treating you? {got} of {total} {itemName} home. Violet markers, Captain — soft fins.",
        ready: "All {totalWord} {itemName}! Look at them glow. Come to my dock, Captain, and claim your reward.",
        finished: "Perfect cuttings, every one — {rewardPearls} pearls and the reef's thanks, Captain.",
        farewell: "{name} waves from the reef edge. 'Grow gently, Captain!'",
        locked: "{name} is pruning the reef — one visit at a time, Captain. Finish the last quest first."
      }
    },
    {
      id: 'tamsin',
      name: 'Tamsin',
      islandId: 'turtle-bay',
      personality: 'a turtle-bay baker and enthusiastic amateur turtle-midwife',
      dockOffset: { dx: 52, dy: 202 },
      x: 0,
      y: 0,
      portrait: { skin: '#ffdbac', hair: '#b5522a', shirt: '#7bc96f', hairStyle: 'bun', accessory: 'cap', accessoryColor: '#ffe08a' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'deliver',
        itemName: 'Sea Biscuits',
        itemSingular: 'Sea Biscuit',
        cargoName: 'Sea Biscuits',
        totalWord: 'one',
        rewardPearls: 9,
        rewardHearts: 1,
        destIslandId: 'windsong',
        destName: 'Windsong Isle',
        destRadius: 90,
        items: []
      },
      lines: {
        greeting: "Hello, Captain! Tamsin — baker of Turtle Bay. Wren at Windsong Isle has the sniffles and a rehearsal tonight: take these {itemName} to Wren's dock, gold marker, and mind you don't nibble the cargo. Deal?",
        accepted: "Lovely! One crate, straight east to Windsong Isle. The turtles wave you off, Captain.",
        active: "Biscuits aboard: {got} of {total} deliveries made. Windsong Isle, gold marker — no nibbling.",
        ready: "Delivered and delicious, Wren says by chorus. Come and finish, Captain!",
        finished: "Crumb-perfect work — {rewardPearls} pearls and a baker's heart, Captain. Mind the turtles on your way out.",
        farewell: "{name} waves with a flour-dusted hand. 'Fair winds and full sails, Captain!'",
        locked: "{name} is up to her elbows in dough — finish the previous quest and Tamsin will look up."
      }
    },
    {
      id: 'wren',
      name: 'Wren',
      islandId: 'windsong',
      personality: 'a wind musician who tunes chimes to the trade winds',
      dockOffset: { dx: -273, dy: 53 },
      x: 0,
      y: 0,
      portrait: { skin: '#f2c79b', hair: '#e8c547', shirt: '#5b8e7d', hairStyle: 'ponytail', accessory: 'earring' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'race',
        itemName: 'Ring Trial',
        itemSingular: 'Ring',
        totalWord: 'four',
        rewardPearls: 11,
        rewardHearts: 1,
        rings: [
          { x: 1865, y: 1060 },
          { x: 1410, y: 1305 },
          { x: 1059, y: 956 },
          { x: 1870, y: 735 }
        ],
        ringRadius: 46,
        timeLimit: 90,
        items: []
      },
      lines: {
        greeting: "Captain! Wren, of Windsong — raceday! My chimes need a proper wind-trial: sail the violet rings in order around the isle, beat the clock, and bring the music back. Deal?",
        accepted: "Brilliant! Follow the violet rings in order — the beacon marks the next one. Ninety seconds on my clock, Captain.",
        active: "Rings: {got} of {total}. Next ring glows violet — chase it, Captain!",
        ready: "All {totalWord} rings flown and the clock beaten! The isle hums your name. Finish at my dock, Captain!",
        finished: "Music restored, Captain — {rewardPearls} pearls and a tune in your honour. Sail on the wind!",
        farewell: "{name} waves from the tower. 'May the wind always know your name!'",
        locked: "{name} is tuning chimes somewhere windy — finish the last quest and follow the sound."
      }
    },
    {
      id: 'rook',
      name: 'Rook',
      islandId: 'smugglers-rest',
      personality: 'a jovial ex-smuggler turned tea trader',
      dockOffset: { dx: 227, dy: -104 },
      x: 0,
      y: 0,
      portrait: { skin: '#c68642', hair: '#111111', shirt: '#6f1d46', hairStyle: 'short', accessory: 'glasses' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'deliver',
        itemName: 'Jade Teacup',
        itemSingular: 'Jade Teacup',
        cargoName: 'Jade Teacup',
        totalWord: 'one',
        rewardPearls: 12,
        rewardHearts: 1,
        destIslandId: 'northlight',
        destName: 'Northlight Cay',
        destRadius: 90,
        items: []
      },
      lines: {
        greeting: "Captain! Rook — tea trader. Elio at Northlight Cay commissioned a {itemName} for his aurora tea ceremony, very legal, very fragile. Carry it to his dock, gold marker. Deal?",
        accepted: "Wonderful. Straight north-ish to Northlight Cay. No questions at either dock, and none asked.",
        active: "Teacup aboard: {got} of {total} deliveries made. Northlight Cay, gold marker. Careful with the swell.",
        ready: "Delivered intact — Elio sends a poem by gull. Dock and let's settle, Captain.",
        finished: "A pleasure doing honest business — {rewardPearls} pearls and a smuggler's handshake, Captain.",
        farewell: "{name} waves from the crate stack. 'Fair winds, Captain. Remember: tea, not trouble.'",
        locked: "{name} shakes his head with a grin — no trade until the last job is done, Captain."
      }
    },
    {
      id: 'marisol',
      name: 'Marisol',
      islandId: 'lagoon',
      personality: 'a dreamy lagoon ferrymaid who hums while rowing',
      dockOffset: { dx: -97, dy: -194 },
      x: 0,
      y: 0,
      portrait: { skin: '#f1c27d', hair: '#5b3427', shirt: '#2ec4b6', hairStyle: 'ponytail', accessory: 'scarf', accessoryColor: '#ffd6ff' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'explore',
        itemName: 'Charting',
        itemSingular: 'Waypoint',
        totalWord: 'three',
        rewardPearls: 10,
        rewardHearts: 1,
        waypoints: [
          { x: 888, y: 1757, taken: false },
          { x: 1501, y: 1318, taken: false },
          { x: 815, y: 1350, taken: false }
        ],
        visitRadius: 70,
        items: []
      },
      lines: {
        greeting: "Oh, hello Captain — Marisol. The lagoon charts are missing three lovely spots I sing about. Sail to the violet markers, chart all three, and my ferry songs are yours. Deal?",
        accepted: "Thank you, Captain. Any order you like — the lagoon keeps its treasures in threes. Violet markers, Captain.",
        active: "Charted so far: {got} of {total} spots. The rest bob at violet markers.",
        ready: "All three spots charted and sung! Come and finish, Captain.",
        finished: "You smell of rain and good deeds — {rewardPearls} pearls and a song is yours, Captain.",
        farewell: "{name} waves from the ferry. 'Calm crossing, Captain!'",
        locked: "{name} hums past in her ferry — catch her after the previous quest, Captain."
      }
    },
    {
      id: 'sedge',
      name: 'Sedge',
      islandId: 'seagull-rock',
      personality: 'a gull-obsessed feather collector with terrible jokes',
      dockOffset: { dx: -253, dy: 59 },
      x: 0,
      y: 0,
      portrait: { skin: '#ffdbac', hair: '#8a8d93', shirt: '#457b9d', hairStyle: 'bald', accessory: 'glasses' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'escort',
        itemName: 'Escort',
        itemSingular: 'Escort',
        npcName: "Sedge's skiff",
        totalWord: 'one',
        rewardPearls: 8,
        rewardHearts: 1,
        destIslandId: 'lagoon',
        destName: 'Lagoon Isle',
        targetRadius: 70,
        npcSpeed: 300,
        trailSpacing: 14,
        items: []
      },
      lines: {
        greeting: "Captain! Sedge, of Seagull Rock. My skiff needs escorting home to Lagoon Isle — gulls everywhere, wind like gossip. Lead the way and my little boat will follow your trail. Deal?",
        accepted: "Splendid! Sail steady to Lagoon Isle's dock — my skiff {npcName} will trail behind you like a duckling. Gold marker, Captain!",
        active: "Escorting: {npcName} follows your wake to Lagoon Isle. Stay close, Captain — {got} of {total} journey made.",
        ready: "Home safe and sound, skiff and Sedge! Dock and finish, Captain — I've a fan to award you.",
        farewell: "{name} waves. 'Mine! Mine! — I mean, fair winds, Captain!'",
        locked: "{name} is counting gulls — finish the last quest and Sedge will count you in.",
        finished: "Fine fanning weather ahead — {rewardPearls} pearls and Sedge's finest regards, Captain."
      }
    },
    {
      id: 'vera',
      name: 'Vera',
      islandId: 'orchid',
      personality: 'a ruins botanist who reads orchids like old letters',
      dockOffset: { dx: 180, dy: 151 },
      x: 0,
      y: 0,
      portrait: { skin: '#8d5524', hair: '#2b2b2b', shirt: '#9b5de5', hairStyle: 'long', accessory: 'scarf', accessoryColor: '#ff70a6' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'explore',
        itemName: 'Charting',
        itemSingular: 'Waypoint',
        totalWord: 'three',
        rewardPearls: 12,
        rewardHearts: 1,
        waypoints: [
          { x: 700, y: 1350, taken: false },
          { x: 825, y: 980, taken: false },
          { x: 1441, y: 1426, taken: false }
        ],
        visitRadius: 70,
        items: []
      },
      lines: {
        greeting: "Captain. Vera. The ruins' southern chart hides three marked spots my orchids point to. Sail to the violet markers, chart all three, and the archive gains a page. Deal?",
        accepted: "Precisely. Any order — west, north-east, east. Each marker is a small green sentence.",
        active: "Catalogued: {got} of {total} spots. The remaining markers glow violet.",
        ready: "All three spots charted. The stones approve, Captain. Dock, please.",
        finished: "Exquisite work — {rewardPearls} pearls and the archive's gratitude, Captain.",
        farewell: "{name} waves from the columns. 'Read the wind well, Captain.'",
        locked: "{name} is reading stones — the archive opens after the previous quest, Captain."
      }
    },
    {
      id: 'elio',
      name: 'Elio',
      islandId: 'northlight',
      personality: 'an aurora watcher who charts lights and writes poems about them',
      dockOffset: { dx: 221, dy: 112 },
      x: 0,
      y: 0,
      portrait: { skin: '#f2c79b', hair: '#f4f1de', shirt: '#3a506b', hairStyle: 'curly', accessory: 'cap', accessoryColor: '#e0aaff' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'race',
        itemName: 'Ring Trial',
        itemSingular: 'Ring',
        totalWord: 'three',
        rewardPearls: 12,
        rewardHearts: 1,
        rings: [
          { x: 702, y: 406 },
          { x: 416, y: 632 },
          { x: 739, y: 159 }
        ],
        ringRadius: 46,
        timeLimit: 90,
        items: []
      },
      lines: {
        greeting: "Captain! Elio — aurora-watching provides the course: sail my violet rings in order round Northlight Cay, fast as the lights, and beat my clock. Deal?",
        accepted: "Marvellous! The beacon marks the next ring. Ninety seconds, Captain — mind the chill.",
        active: "Rings: {got} of {total}. The sky-marked ring glows violet — chase it!",
        ready: "All {totalWord} rings flown before the lights faded! Dock and finish, Captain.",
        finished: "Written in the stars: {rewardPearls} pearls, and my heart among them, Captain.",
        farewell: "{name} waves under the aurora. 'Clear skies, Captain!'",
        locked: "{name} is watching the sky — finish the last quest and Elio will look up, Captain."
      }
    }
  ];

  // Derive each friend's dock position from their home isle + dock offset.
  for (var di = 0; di < friends.length; di++) {
    var homeIsle = islandById(friends[di].islandId);
    if (homeIsle && friends[di].dockOffset) {
      friends[di].x = homeIsle.x + friends[di].dockOffset.dx;
      friends[di].y = homeIsle.y + friends[di].dockOffset.dy;
    }
  }

  var boat = {
    x: 300, y: 760,
    vx: 0, vy: 0,
    angle: 0, // 0 = east
    radius: 20,
    heading: 0, // refreshed every frame for window.__ocean (R9)
    speed: 0
  };

  // Global wind: dir = angle the wind blows TOWARD (rad, 0 = east, y-down),
  // speed in knots. Both vary slowly over time; refreshed every frame.
  var wind = { dir: -0.7, speed: 10 };

  var DIFF = 1.03; // shore collision ellipse factor
  var pearls = []; // regular collectible pearls (currency)

  function seeded(i) {
    var v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  }

  (function scatterPearls() {
    var placed = 0;
    var guard = 0;
    // Seed candidates by attempt index, not by placed count: a rejected
    // candidate must advance to the next point (seeding by placed would
    // retry the same rejected point forever and stall below 18 pearls).
    while (placed < 18 && guard < 600) {
      var attempt = guard;
      guard++;
      var x = 120 + seeded(attempt * 3 + 1) * (WORLD_W - 240);
      var y = 120 + seeded(attempt * 3 + 2) * (WORLD_H - 240);
      var ok = true;
      for (var i = 0; i < islands.length; i++) {
        var isl = islands[i];
        var dx = (x - isl.x) / (isl.rx * 1.25);
        var dy = (y - isl.y) / (isl.ry * 1.25);
        if (dx * dx + dy * dy < 1) { ok = false; break; }
      }
      if (!ok) continue;
      pearls.push({ x: x, y: y, taken: false, phase: seeded(placed * 7) * 6.28 });
      placed++;
    }
  })();

  /* ---------------- State / HUD ---------------- */
  var pearlCount = 0;
  var paused = false;
  var dialogueOpen = false;
  var dialogueFriend = null; // friend the open dialogue belongs to
  var focusedFriend = null; // most recently talked-to friend (HUD hearts row)
  var particles = [];
  var floaters = [];

  var el = {
    pearls: document.getElementById('pearlCount'),
    hudSpeed: document.getElementById('hudSpeed'),
    hudHeading: document.getElementById('hudHeading'),
    hudWind: document.getElementById('hudWind'),
    hudPos: document.getElementById('hudPos'),
    friendLabel: document.getElementById('friendLabel'),
    hearts: document.getElementById('friendHearts'),
    heartsText: document.getElementById('friendHeartsText'),
    cargoRow: document.getElementById('cargoRow'),
    timerRow: document.getElementById('timerRow'),
    quest: document.getElementById('questText'),
    hint: document.getElementById('hintText'),
    dialogue: document.getElementById('dialogue'),
    winBanner: document.getElementById('winBanner'),
    dialoguePortrait: document.getElementById('dialoguePortrait'),
    dlgName: document.getElementById('dialogueName'),
    dlgText: document.getElementById('dialogueText'),
    dlgButtons: document.getElementById('dialogueButtons'),
    overlay: document.getElementById('overlay'),
    muteBtn: document.getElementById('muteBtn')
  };

  // How many of a friend's fetch items have been collected so far.
  function questGotCount(friend) {
    var n = 0;
    for (var i = 0; i < friend.quest.items.length; i++) {
      if (friend.quest.items[i].taken) n++;
    }
    return n;
  }

  function questTotal(friend) {
    return friend.quest.items.length;
  }

  // Cargo hold for deliver quests: at most CARGO_CAPACITY loaded crates.
  var CARGO_CAPACITY = 2;

  function cargoUsedCount() {
    var n = 0;
    for (var i = 0; i < friends.length; i++) {
      if (friends[i].quest.type === 'deliver' && friends[i].quest.loaded) n++;
    }
    return n;
  }

  function friendByIslandId(id) {
    for (var i = 0; i < friends.length; i++) {
      if (friends[i].islandId === id) return friends[i];
    }
    return null;
  }

  // World point a deliver/escort quest heads to: the destination dock.
  function destPoint(friend) {
    var dest = friendByIslandId(friend.quest.destIslandId);
    return dest ? { x: dest.x, y: dest.y } : null;
  }

  // Generic progress for HUD/fillText, by quest type.
  function questProgress(friend) {
    var q = friend.quest;
    if (q.type === 'deliver') return { got: q.delivered ? 1 : 0, total: 1 };
    if (q.type === 'race') return { got: q.raceIndex || 0, total: q.rings.length };
    if (q.type === 'explore') {
      var n = 0;
      for (var i = 0; i < q.waypoints.length; i++) if (q.waypoints[i].taken) n++;
      return { got: n, total: q.waypoints.length };
    }
    if (q.type === 'escort') return { got: q.arrived ? 1 : 0, total: 1 };
    return { got: questGotCount(friend), total: questTotal(friend) };
  }

  // Quest state machine transitions (per friend, forward-only, guarded):
  // notMet --startQuest--> active --type progress complete--> ready
  // --completeQuest--> done. Each returns false as a no-op in a wrong state.
  // Unlock order = friends[] order: a friend can be accepted only once
  // their predecessor in the array is done (index 0 is always unlocked).
  function isLocked(friend) {
    var idx = friends.indexOf(friend);
    return idx > 0 && friends[idx - 1].state !== 'done';
  }

  function currentTargetFriend() {
    for (var i = 0; i < friends.length; i++) {
      if (friends[i].state !== 'done') return friends[i];
    }
    return null;
  }

  function startQuest(friend) {
    if (friend.state !== 'notMet') return false;
    if (isLocked(friend)) return false;
    var q = friend.quest;
    if (q.type === 'deliver') {
      if (cargoUsedCount() >= CARGO_CAPACITY) return false; // hold full: stays notMet
      q.loaded = true;
      q.delivered = false;
    } else if (q.type === 'race') {
      q.raceIndex = 0;
      q.raceTime = 0;
    } else if (q.type === 'escort') {
      spawnEscort(friend);
    }
    friend.state = 'active';
    saveGame();
    return true;
  }

  function collectQuestItem(friend, item) {
    if (friend.quest.type !== 'fetch' || friend.state !== 'active' || item.taken) return false;
    item.taken = true;
    if (questGotCount(friend) >= questTotal(friend)) friend.state = 'ready';
    saveGame();
    return true;
  }

  // Deliver: arriving at the destination with cargo frees the slot -> ready.
  function deliverCargo(friend) {
    var q = friend.quest;
    if (q.type !== 'deliver' || friend.state !== 'active' || !q.loaded) return false;
    q.loaded = false;
    q.delivered = true;
    friend.state = 'ready';
    saveGame();
    return true;
  }

  // Race: only the next ring counts; the last ring -> ready.
  function advanceRaceRing(friend) {
    var q = friend.quest;
    if (q.type !== 'race' || friend.state !== 'active') return false;
    var ring = q.rings[q.raceIndex || 0];
    if (!ring) return false;
    if (distTo(boat.x, boat.y, ring.x, ring.y) >= q.ringRadius) return false;
    q.raceIndex++;
    if (q.raceIndex >= q.rings.length) friend.state = 'ready';
    saveGame();
    return true;
  }

  // Explore: any-order waypoint visits; all visited -> ready.
  function visitWaypoint(friend, wp) {
    var q = friend.quest;
    if (q.type !== 'explore' || friend.state !== 'active' || wp.taken) return false;
    wp.taken = true;
    if (questProgress(friend).got >= q.waypoints.length) friend.state = 'ready';
    saveGame();
    return true;
  }

  function completeQuest(friend) {
    if (friend.state !== 'ready') return false;
    friend.state = 'done';
    if (friend.quest.type === 'escort') {
      friend.quest.npc = null;
      friend.quest.trail = [];
    }
    friend.hearts += friend.quest.rewardHearts;
    pearlCount += friend.quest.rewardPearls;
    saveGame();
    checkWin();
    return true;
  }

  /* Escort: an NPC boat trails the player's breadcrumb path to the target.
   * Breadcrumbs are player positions in open water, so the NPC's route is
   * exactly the sailed route (no corner-cutting through shores). */
  function spawnEscort(friend) {
    var q = friend.quest;
    q.npc = { x: friend.x, y: friend.y, angle: 0, trailIndex: 0 };
    q.trail = [{ x: boat.x, y: boat.y }];
    q.target = destPoint(friend);
    q.arrived = false;
  }

  function updateEscort(friend, dt) {
    var q = friend.quest;
    if (q.type !== 'escort' || !q.npc || friend.state !== 'active') return;
    var last = q.trail[q.trail.length - 1];
    if (!last || distTo(boat.x, boat.y, last.x, last.y) >= q.trailSpacing) {
      q.trail.push({ x: boat.x, y: boat.y });
    }
    var npc = q.npc;
    var guard = 0;
    while (npc.trailIndex < q.trail.length - 1 &&
           distTo(npc.x, npc.y, q.trail[npc.trailIndex].x, q.trail[npc.trailIndex].y) < 22 && guard++ < 100) {
      npc.trailIndex++;
    }
    var tp = q.trail[npc.trailIndex];
    if (tp) {
      var dx = tp.x - npc.x, dy = tp.y - npc.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      // Stuck guard: a breadcrumb hugging the shore push-out boundary can
      // sit just inside the NPC's own reachable radius; if the same point
      // stays out of capture range for >3s, advance past it (still along
      // the trail, never a teleport to the player or the target).
      if (d >= 22) npc.holdTime = (npc.holdTime || 0) + dt; else npc.holdTime = 0;
      if (npc.holdTime > 3) {
        npc.trailIndex++;
        npc.holdTime = 0;
      } else if (d > 0.5) {
        var step = Math.min(d, q.npcSpeed * dt);
        npc.x += (dx / d) * step;
        npc.y += (dy / d) * step;
        npc.angle = Math.atan2(dy, dx);
      }
    }
    // Shore push-out, same ellipse response as the player boat.
    for (var i = 0; i < islands.length; i++) {
      var isl = islands[i];
      var ndx = npc.x - isl.x, ndy = npc.y - isl.y;
      var nrm = (ndx / isl.rx) * (ndx / isl.rx) + (ndy / isl.ry) * (ndy / isl.ry);
      if (nrm < DIFF && nrm > 0.0001) {
        var f = Math.sqrt(DIFF / nrm);
        npc.x = isl.x + ndx * f;
        npc.y = isl.y + ndy * f;
      }
    }
    if (q.target &&
        distTo(boat.x, boat.y, q.target.x, q.target.y) <= q.targetRadius &&
        distTo(npc.x, npc.y, q.target.x, q.target.y) <= q.targetRadius) {
      q.arrived = true;
      friend.state = 'ready';
      addFloater(q.target.x, q.target.y - 44, 'Escort arrived!', '#7bf1a8');
      saveGame();
      updateHUD();
    }
  }

  /* ---------------- Save / load (localStorage, versioned) ---------------- */
  var SAVE_KEY = 'eleven-friends-ocean.save.v1';
  var winShown = false;

  function storageOrNull() {
    try { return window.localStorage || null; } catch (err) { return null; }
  }

  function saveGame() {
    var store = storageOrNull();
    if (!store) return;
    try {
      var data = { version: 1, pearls: pearlCount, winShown: winShown, visited: [], friends: [] };
      var i, f;
      for (i = 0; i < islands.length; i++) {
        if (islands[i].visited) data.visited.push(islands[i].id);
      }
      for (i = 0; i < friends.length; i++) {
        f = friends[i];
        var entry = { id: f.id, state: f.state, hearts: f.hearts };
        var qq = f.quest;
        if (qq.type === 'fetch') {
          entry.itemsTaken = qq.items.map(function (it) { return !!it.taken; });
        } else if (qq.type === 'deliver') {
          entry.loaded = !!qq.loaded;
          entry.delivered = !!qq.delivered;
        } else if (qq.type === 'race') {
          entry.raceIndex = qq.raceIndex || 0;
        } else if (qq.type === 'explore') {
          entry.waypointsTaken = qq.waypoints.map(function (w) { return !!w.taken; });
        } else if (qq.type === 'escort') {
          entry.arrived = !!qq.arrived;
        }
        data.friends.push(entry);
      }
      store.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (err) { /* storage unavailable/full: play continues unsaved */ }
  }

  function loadGame() {
    var store = storageOrNull();
    if (!store) return;
    try {
      var raw = store.getItem(SAVE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || data.version !== 1 || !Array.isArray(data.friends)) return; // corrupt: defaults
      if (typeof data.pearls === 'number' && data.pearls >= 0) pearlCount = Math.floor(data.pearls);
      winShown = !!data.winShown;
      var i, f, sv;
      if (Array.isArray(data.visited)) {
        for (i = 0; i < data.visited.length; i++) {
          var isl = islandById(data.visited[i]);
          if (isl) isl.visited = true;
        }
      }
      for (i = 0; i < friends.length; i++) {
        f = friends[i];
        sv = null;
        for (var j = 0; j < data.friends.length; j++) {
          if (data.friends[j] && data.friends[j].id === f.id) { sv = data.friends[j]; break; }
        }
        if (!sv) continue;
        if (['notMet', 'active', 'ready', 'done'].indexOf(sv.state) >= 0) f.state = sv.state;
        if (typeof sv.hearts === 'number') f.hearts = Math.max(0, Math.min(3, Math.floor(sv.hearts)));
        var qq = f.quest;
        if (qq.type === 'fetch' && Array.isArray(sv.itemsTaken) && sv.itemsTaken.length === qq.items.length) {
          for (var k = 0; k < qq.items.length; k++) qq.items[k].taken = sv.itemsTaken[k] === true;
        } else if (qq.type === 'deliver') {
          qq.delivered = sv.delivered === true;
          qq.loaded = sv.loaded === true && f.state === 'active';
        } else if (qq.type === 'race') {
          qq.raceIndex = Math.max(0, Math.min(qq.rings.length, Math.floor(sv.raceIndex) || 0));
          qq.raceTime = 0;
        } else if (qq.type === 'explore' && Array.isArray(sv.waypointsTaken) && sv.waypointsTaken.length === qq.waypoints.length) {
          for (var w2 = 0; w2 < qq.waypoints.length; w2++) qq.waypoints[w2].taken = sv.waypointsTaken[w2] === true;
        } else if (qq.type === 'escort') {
          qq.arrived = sv.arrived === true;
          if (f.state === 'active') spawnEscort(f);
        }
      }
      // Enforce cargo capacity even for crafted saves (first loaded win).
      var loadedCount = 0;
      for (i = 0; i < friends.length; i++) {
        if (friends[i].quest.type === 'deliver' && friends[i].quest.loaded) {
          loadedCount++;
          if (loadedCount > CARGO_CAPACITY) friends[i].quest.loaded = false;
        }
      }
    } catch (err) { /* corrupt save: keep defaults */ }
  }

  // Win state: banner once when every friend is done; free sail continues.
  function checkWin() {
    if (winShown) return;
    for (var i = 0; i < friends.length; i++) {
      if (friends[i].state !== 'done') return;
    }
    winShown = true;
    if (el.winBanner) el.winBanner.classList.remove('hidden');
    saveGame();
  }

  // Fill {placeholder}s in a friend's dialogue template from their own data.
  function fillText(template, friend) {
    var prog = questProgress(friend);
    var values = {
      '{name}': friend.name,
      '{itemName}': friend.quest.itemName,
      '{itemSingular}': friend.quest.itemSingular,
      '{got}': prog.got,
      '{total}': prog.total,
      '{totalWord}': friend.quest.totalWord,
      '{rewardPearls}': friend.quest.rewardPearls,
      '{rewardHearts}': friend.quest.rewardHearts,
      '{destName}': friend.quest.destName || '',
      '{cargoName}': friend.quest.cargoName || friend.quest.itemName,
      '{npcName}': friend.quest.npcName || '',
      '{timeLimit}': friend.quest.timeLimit || ''
    };
    var out = template;
    for (var key in values) {
      if (Object.prototype.hasOwnProperty.call(values, key)) {
        out = out.split(key).join(String(values[key]));
      }
    }
    return out;
  }

  // The one friend whose hearts/quest the HUD shows: most recently talked
  // to, else the first ready friend, else the first active friend, else the
  // first not-yet-met friend, else the first friend.
  function getFocusedFriend() {
    if (focusedFriend) return focusedFriend;
    var i;
    for (i = 0; i < friends.length; i++) {
      if (friends[i].state === 'ready') return friends[i];
    }
    for (i = 0; i < friends.length; i++) {
      if (friends[i].state === 'active') return friends[i];
    }
    for (i = 0; i < friends.length; i++) {
      if (friends[i].state === 'notMet') return friends[i];
    }
    return friends[0];
  }

  // Hearts are inline SVG (no icon fonts / no emoji glyphs).
  function heartSVG(count) {
    var s = '';
    for (var i = 0; i < 3; i++) {
      s += '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">' +
        '<path d="M12 21C7 16.5 3 13 3 8.8 3 6 5.2 4 7.8 4c1.7 0 3.2.9 4.2 2.3C13 4.9 14.5 4 16.2 4 18.8 4 21 6 21 8.8c0 4.2-4 7.7-9 12.2z" fill="' +
        (i < count ? '#d6336c' : 'none') + '" stroke="#d6336c" stroke-width="1.6"/></svg>';
    }
    return s;
  }

  function updateHUD() {
    el.pearls.textContent = String(pearlCount);
    var friend = getFocusedFriend();
    el.hearts.innerHTML = heartSVG(friend.hearts);
    if (el.friendLabel) el.friendLabel.textContent = friend.name;
    if (el.heartsText) {
      el.heartsText.textContent = friend.name + ' hearts: ' + friend.hearts + ' of 3';
    }
    var prog2 = questProgress(friend);
    if (friend.state === 'notMet') {
      el.quest.textContent = "Sail to " + friend.name + "'s dock (gold marker) to meet your first friend.";
    } else if (friend.state === 'active') {
      if (friend.quest.type === 'deliver') {
        el.quest.textContent = 'Quest: deliver ' + (friend.quest.cargoName || friend.quest.itemName) + ' to ' + friend.quest.destName + ' — cargo ' + cargoUsedCount() + '/' + CARGO_CAPACITY + ' slots.';
      } else if (friend.quest.type === 'race') {
        el.quest.textContent = 'Quest: race rings ' + prog2.got + '/' + prog2.total + ' — follow the next violet ring.';
      } else if (friend.quest.type === 'explore') {
        el.quest.textContent = 'Quest: chart waypoints ' + prog2.got + '/' + prog2.total + ' — follow the violet markers.';
      } else if (friend.quest.type === 'escort') {
        el.quest.textContent = 'Quest: escort ' + friend.quest.npcName + ' to ' + friend.quest.destName + ' — lead the way.';
      } else {
        el.quest.textContent = 'Quest: collect ' + friend.quest.itemName + ' ' + questGotCount(friend) + '/' + questTotal(friend) + ' — follow the violet markers.';
      }
    } else if (friend.state === 'ready') {
      el.quest.textContent = 'Quest complete soon: return to ' + friend.name + ' at the dock.';
    } else {
      el.quest.textContent = friend.name + ' trusts you (+' + friend.quest.rewardHearts + (friend.quest.rewardHearts === 1 ? ' heart' : ' hearts') + '). Free sail: collect pearls, chart the isles!';
    }
    // Cargo/timer readouts follow the focused friend (hidden for other types/states).
    if (el.cargoRow) {
      var showCargo = friend.quest.type === 'deliver' && friend.state === 'active';
      el.cargoRow.classList.toggle('hidden', !showCargo);
      if (showCargo) {
        el.cargoRow.textContent = 'Cargo: ' + (friend.quest.loaded ? (friend.quest.cargoName || friend.quest.itemName) : 'empty') +
          ' (' + cargoUsedCount() + '/' + CARGO_CAPACITY + ' slots)';
      }
    }
    if (el.timerRow) {
      var showTimer = friend.quest.type === 'race' && friend.state === 'active';
      el.timerRow.classList.toggle('hidden', !showTimer);
      if (showTimer) {
        el.timerRow.textContent = 'Race time: ' + (friend.quest.raceTime || 0).toFixed(1) + 's / ' + friend.quest.timeLimit + 's';
      }
    }
  }

  /* ---------------- Audio (synthesized, guarded) ---------------- */
  // Master chain: loops + jingles all route through masterGain, so mute is
  // a single switch. Loops are code-generated (no audio files), started
  // lazily on the first user gesture, and no-op safely without WebAudio.
  var audioCtx = null;
  var muted = false;
  var masterGain = null;
  var loopsStarted = false;
  var pluckTimer = 0;
  var pluckIndex = 0;
  var gullTimer = 3;
  var PLUCK_SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  var PLUCK_PATTERN = [0, 2, 4, 2, 1, 3, 4, 2, 0, 2, 3, 1];

  function ensureAudio() {
    if (muted) return;
    if (!audioCtx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      } catch (err) {
        audioCtx = null;
      }
    }
    if (audioCtx) {
      // Resume on any gesture path (keys, clicks, touch holds all call
      // ensureAudio), not just the keydown handler.
      if (audioCtx.state === 'suspended') {
        try {
          var resumed = audioCtx.resume();
          if (resumed && resumed.catch) resumed.catch(function () {});
        } catch (err) { /* still suspended: silent until a later gesture */ }
      }
      startLoops();
    }
  }

  function startLoops() {
    if (!audioCtx || loopsStarted) return;
    loopsStarted = true;
    try {
      masterGain = audioCtx.createGain();
      masterGain.gain.value = muted ? 0 : 1;
      masterGain.connect(audioCtx.destination);
      // Waves: looping generated noise -> lowpass -> breathing gain (LFO).
      var len = Math.floor(audioCtx.sampleRate * 2);
      var buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      var noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      var waveFilter = audioCtx.createBiquadFilter();
      waveFilter.type = 'lowpass';
      waveFilter.frequency.value = 480;
      waveFilter.Q.value = 0.6;
      var waveGain = audioCtx.createGain();
      waveGain.gain.value = 0.055;
      var lfo = audioCtx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.13;
      var lfoGain = audioCtx.createGain();
      lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain);
      lfoGain.connect(waveGain.gain);
      noise.connect(waveFilter);
      waveFilter.connect(waveGain);
      waveGain.connect(masterGain);
      noise.start();
      lfo.start();
    } catch (err) { /* audio is optional decoration */ }
  }

  // Ukulele-ish pluck: pentatonic triangle note with a fast decay, low gain.
  function playPluck() {
    if (!audioCtx || !masterGain) return;
    try {
      var freq = PLUCK_SCALE[PLUCK_PATTERN[pluckIndex % PLUCK_PATTERN.length]];
      pluckIndex++;
      var t0 = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      var g = audioCtx.createGain();
      g.gain.setValueAtTime(0.11, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.42);
    } catch (err) { /* audio is optional decoration */ }
  }

  // Seagull: a few descending sine chirps with a soft envelope, code-only.
  function playGull() {
    if (!audioCtx || !masterGain) return;
    try {
      var chirps = 2 + Math.floor(Math.random() * 2);
      for (var i = 0; i < chirps; i++) {
        var t0 = audioCtx.currentTime + i * 0.28;
        var osc = audioCtx.createOscillator();
        osc.type = 'sine';
        var f0 = 2100 + Math.random() * 500;
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.62, t0 + 0.16);
        var g = audioCtx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.045, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.22);
      }
    } catch (err) { /* audio is optional decoration */ }
  }

  function tone(freq, delay, dur, type, gain) {
    if (!audioCtx || muted) return;
    try {
      var t0 = audioCtx.currentTime + delay;
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.08, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(masterGain || audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (err) { /* audio is optional decoration */ }
  }

  function sndPickup() { tone(880, 0, 0.12, 'sine', 0.06); tone(1318, 0.07, 0.16, 'sine', 0.05); }
  function sndQuestPearl() { tone(1046, 0, 0.12, 'triangle', 0.07); tone(1568, 0.08, 0.2, 'triangle', 0.06); }
  function sndQuestDone() {
    var notes = [523, 659, 784, 1046];
    for (var i = 0; i < notes.length; i++) tone(notes[i], i * 0.11, 0.28, 'triangle', 0.07);
  }
  function sndClick() { tone(660, 0, 0.06, 'square', 0.03); }

  var MUTE_KEY = 'efo-muted';

  // Restore the persisted mute toggle without creating an AudioContext
  // (creating one before a user gesture would log an autoplay warning).
  function loadMuted() {
    var store = storageOrNull();
    if (!store) return;
    try { muted = store.getItem(MUTE_KEY) === '1'; } catch (err) { muted = false; }
    el.muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  }

  function setMuted(m) {
    muted = m;
    el.muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
    var store = storageOrNull();
    if (store) {
      try { store.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (err) { /* session-only then */ }
    }
    if (audioCtx && masterGain) {
      masterGain.gain.setTargetAtTime(m ? 0 : 1, audioCtx.currentTime, 0.05);
    }
    if (!muted) ensureAudio();
  }

  /* ---------------- Input ---------------- */
  var keys = {};
  var touch = { left: false, right: false, forward: false, back: false };

  window.addEventListener('keydown', function (e) {
    ensureAudio();
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) !== -1) {
      e.preventDefault();
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (dialogueOpen) closeDialogue();
      else setPaused(!paused);
    }
    if (e.code === 'KeyM') setMuted(!muted);
    if (e.code === 'KeyE') tryTalk();
    if (e.code === 'Enter' && dialogueOpen) {
      var primary = el.dlgButtons.querySelector('button.primary');
      if (primary) primary.click();
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });

  function bindHold(button, prop) {
    function on(e) {
      e.preventDefault();
      ensureAudio();
      touch[prop] = true;
      button.classList.add('held');
    }
    function off() {
      touch[prop] = false;
      button.classList.remove('held');
    }
    button.addEventListener('pointerdown', on);
    button.addEventListener('pointerup', off);
    button.addEventListener('pointercancel', off);
    button.addEventListener('pointerleave', off);
    button.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  var holdButtons = document.querySelectorAll('[data-hold]');
  for (var hb = 0; hb < holdButtons.length; hb++) {
    bindHold(holdButtons[hb], holdButtons[hb].getAttribute('data-hold'));
  }
  document.getElementById('talkBtn').addEventListener('click', function () {
    ensureAudio();
    tryTalk();
  });
  document.getElementById('pauseBtn').addEventListener('click', function () { setPaused(!paused); });
  document.getElementById('resumeBtn').addEventListener('click', function () { setPaused(false); });
  el.muteBtn.addEventListener('click', function () { setMuted(!muted); });

  function setPaused(p) {
    paused = p;
    el.overlay.classList.toggle('hidden', !p);
    sndClick();
  }

  function inputActive(code) { return !!keys[code]; }

  /* ---------------- Dialogue / quest ---------------- */
  function distTo(xs, ys, xt, yt) {
    var dx = xt - xs, dy = yt - ys;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function addFloater(x, y, text, color) {
    floaters.push({ x: x, y: y, text: text, color: color || '#ffffff', life: 1.6 });
  }

  function burst(x, y, color, n) {
    for (var i = 0; i < (n || 10); i++) {
      var a = seeded(particles.length * 3 + i) * 6.283;
      var sp = 30 + seeded(i * 7 + particles.length) * 80;
      particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: 0.7 + seeded(i + particles.length) * 0.4,
        maxLife: 1.1,
        color: color
      });
    }
  }

  function showDialogue(friend, text, buttons) {
    dialogueOpen = true;
    dialogueFriend = friend;
    focusedFriend = friend;
    updateHUD(); // HUD hearts/quest row follows the newly focused friend
    el.dlgName.textContent = friend.name;
    el.dlgText.textContent = text;
    if (el.dialoguePortrait) {
      el.dialoguePortrait.style.setProperty('--portrait-skin', friend.portrait.skin);
      el.dialoguePortrait.style.setProperty('--portrait-hair', friend.portrait.hair);
      el.dialoguePortrait.style.setProperty('--portrait-shirt', friend.portrait.shirt);
    }
    el.dlgButtons.innerHTML = '';
    buttons.forEach(function (b) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = b.label;
      if (b.primary) btn.className = 'primary';
      btn.addEventListener('click', function () { b.action(); });
      el.dlgButtons.appendChild(btn);
    });
    el.dialogue.classList.remove('hidden');
    var first = el.dlgButtons.querySelector('button.primary') || el.dlgButtons.querySelector('button');
    if (first) first.focus();
  }

  // HUD focus after a dialogue closes: the current quest must never be
  // replaced by a locked/done friend the player merely passed or talked
  // to explicitly. Prefer the current target (first not-done friend,
  // which is also the active/ready owner in the sequential chain).
  function restoreHudFocus() {
    var restore = currentTargetFriend();
    if (!restore) {
      for (var i = 0; i < friends.length; i++) {
        if (friends[i].state === 'ready') { restore = friends[i]; break; }
      }
    }
    if (!restore) {
      for (var j = 0; j < friends.length; j++) {
        if (friends[j].state === 'active') { restore = friends[j]; break; }
      }
    }
    focusedFriend = restore; // null when all done: getFocusedFriend fallback
    updateHUD();
  }

  function closeDialogue() {
    dialogueOpen = false;
    el.dialogue.classList.add('hidden');
    if (dialogueFriend) dialogueFriend.armed = false; // must leave their radius to re-arm
    dialogueFriend = null;
    restoreHudFocus();
  }

  var closeBtn = { label: 'Close', action: closeDialogue };

  function openDialogue(friend) {
    ensureAudio();
    focusedFriend = friend;
    if (friend.state === 'notMet' && isLocked(friend)) {
      showDialogue(friend, fillText(friend.lines.locked || "{name} is not ready yet — finish the previous quest first.", friend), [closeBtn]);
    } else if (friend.state === 'notMet') {
      showDialogue(friend, fillText(friend.lines.greeting, friend), [
        {
          label: 'Accept quest', primary: true,
          action: function () {
            if (!startQuest(friend)) { // double-click/Enter guard; deliver may be hold-full
              if (friend.state === 'notMet') addFloater(friend.x, friend.y - 44, 'Cargo hold full (' + CARGO_CAPACITY + '/' + CARGO_CAPACITY + ')', '#ffffff');
              return;
            }
            sndClick();
            updateHUD();
            showDialogue(friend, fillText(friend.lines.accepted, friend), [closeBtn]);
          }
        },
        closeBtn
      ]);
    } else if (friend.state === 'active') {
      showDialogue(friend, fillText(friend.lines.active, friend), [closeBtn]);
    } else if (friend.state === 'ready') {
      showDialogue(friend, fillText(friend.lines.ready, friend), [
        {
          label: 'Finish quest (+' + friend.quest.rewardPearls + ' pearls)', primary: true,
          action: function () {
            if (!completeQuest(friend)) return; // double-click/Enter guard
            sndQuestDone();
            burst(friend.x, friend.y - 30, '#ffd166', 22);
            addFloater(
              friend.x, friend.y - 60,
              '+' + friend.quest.rewardPearls + ' pearls · +' + friend.quest.rewardHearts + (friend.quest.rewardHearts === 1 ? ' heart' : ' hearts'),
              '#ffd166'
            );
            updateHUD();
            showDialogue(friend, fillText(friend.lines.finished, friend), [closeBtn]);
          }
        },
        closeBtn
      ]);
    } else {
      showDialogue(friend, fillText(friend.lines.farewell, friend), [closeBtn]);
    }
  }

  // Nearest friend to the boat, or null when none is within maxDist.
  function nearestFriend(maxDist) {
    var best = null;
    var bestDist = maxDist;
    for (var i = 0; i < friends.length; i++) {
      var d = distTo(boat.x, boat.y, friends[i].x, friends[i].y);
      if (d < bestDist) { best = friends[i]; bestDist = d; }
    }
    return best;
  }

  // Auto-open eligibility (Stage 7.5 hotfix): only the current target
  // friend, or a friend whose quest is active/ready, may auto-open a
  // dialogue by proximity. Locked (and done) friends open only via an
  // explicit Talk/E (tryTalk), never by sailing past their dock.
  function canAutoOpenDialogue(friend) {
    if (!friend) return false;
    if (friend.state === 'active' || friend.state === 'ready') return true;
    return friend === currentTargetFriend();
  }

  // Nearest auto-open-eligible friend within maxDist, or null. Scanning
  // eligible friends only (not nearest-then-reject) matters where docks
  // are close: the eligible friend still greets even if an ineligible
  // friend's dock is nearer the boat.
  function nearestAutoFriend(maxDist) {
    var best = null;
    var bestDist = maxDist;
    for (var i = 0; i < friends.length; i++) {
      if (!canAutoOpenDialogue(friends[i])) continue;
      var d = distTo(boat.x, boat.y, friends[i].x, friends[i].y);
      if (d < bestDist) { best = friends[i]; bestDist = d; }
    }
    return best;
  }

  function tryTalk() {
    if (dialogueOpen || paused) return;
    var friend = nearestFriend(190);
    if (friend) openDialogue(friend);
  }

  /* ---------------- Physics ---------------- */
  // Weather gusts: soft 6s episodes every 25s swing the wind and fill the
  // sail a little harder. No damage — speed only. The compass arrow draws
  // windAngle(), so gusts show there automatically.
  function gustStrength() {
    var c = time % 25;
    return c < 6 ? Math.sin((c / 6) * Math.PI) : 0;
  }

  function windAngle() {
    var base = -0.7 + Math.sin(time * 0.05) * 0.45 + Math.sin(time * 0.017 + 1.7) * 0.1;
    return base + Math.sin(time * 0.11) * 0.9 * gustStrength();
  }

  // Wind speed in knots: slow variation plus a little extra in gusts.
  function windSpeed() {
    return (9 + 3.5 * Math.sin(time * 0.021) + 1.5 * Math.sin(time * 0.0073 + 2.0)) *
      (1 + 0.15 * gustStrength());
  }

  // Sail trim vs wind angle: ~0 in irons (within ~20 deg of the wind eye),
  // poor close-hauled, strong on a broad reach / dead run.
  function windFactor(angle) {
    var d = angle - windAngle();
    d = Math.atan2(Math.sin(d), Math.cos(d)); // 0 = dead run, +-PI = in irons
    var offWind = Math.PI - Math.abs(d);      // 0 = in irons, PI = dead run
    var f = offWind < 0.35 ? 0.45 : 0.45 + 0.55 * Math.pow((1 - Math.cos(offWind)) / 2, 0.7);
    return f * (1 + 0.25 * gustStrength());
  }

  // Day cycle (tint only): 120s period — dawn / day / dusk phases with
  // smooth interpolation between phase tints.
  var DAY_PERIOD = 120;
  var DAY_KEYS = [
    { f: 0, c: [255, 150, 70, 0.16] },
    { f: 1 / 3, c: [255, 255, 255, 0] },
    { f: 2 / 3, c: [70, 50, 140, 0.20] },
    { f: 1, c: [255, 150, 70, 0.16] }
  ];

  function dayTintColor() {
    var f = ((time % DAY_PERIOD) + DAY_PERIOD) % DAY_PERIOD / DAY_PERIOD;
    var i = 0;
    while (i < DAY_KEYS.length - 2 && f > DAY_KEYS[i + 1].f) i++;
    var a = DAY_KEYS[i], b = DAY_KEYS[i + 1];
    var t = (f - a.f) / Math.max(0.0001, b.f - a.f);
    var r = Math.round(a.c[0] + (b.c[0] - a.c[0]) * t);
    var g = Math.round(a.c[1] + (b.c[1] - a.c[1]) * t);
    var bl = Math.round(a.c[2] + (b.c[2] - a.c[2]) * t);
    var al = a.c[3] + (b.c[3] - a.c[3]) * t;
    return 'rgba(' + r + ',' + g + ',' + bl + ',' + al.toFixed(3) + ')';
  }

  function update(dt) {
    time += dt;
    wind.dir = windAngle();
    wind.speed = windSpeed();
    if (paused || dialogueOpen) return;

    var turn = 0;
    if (inputActive('KeyA') || inputActive('ArrowLeft') || touch.left) turn -= 1;
    if (inputActive('KeyD') || inputActive('ArrowRight') || touch.right) turn += 1;
    var fwd = inputActive('KeyW') || inputActive('ArrowUp') || touch.forward;
    var back = inputActive('KeyS') || inputActive('ArrowDown') || touch.back;

    var speed = Math.sqrt(boat.vx * boat.vx + boat.vy * boat.vy);
    var turnAuthority = 0.45 + Math.min(1, speed / 140) * 0.75;
    boat.angle += turn * 1.2 * turnAuthority * dt;

    var wf = windFactor(boat.angle);
    var ch = Math.cos(boat.angle), sh = Math.sin(boat.angle);
    var vAlong = boat.vx * ch + boat.vy * sh; // speed along heading (negative = reversing)
    var accel = 0;
    if (fwd) accel += 170 * wf;
    if (back) accel -= (vAlong > 0 ? 85 : 22); // brake hard while moving, reverse gently
    boat.vx += ch * accel * dt;
    boat.vy += sh * accel * dt;
    vAlong = boat.vx * ch + boat.vy * sh;
    if (vAlong < -45) { // cap reverse speed
      var excess = vAlong + 45;
      boat.vx -= excess * ch;
      boat.vy -= excess * sh;
    }

    // Gentle current near islands: pushes away from shore.
    for (var ci = 0; ci < islands.length; ci++) {
      var isl = islands[ci];
      var cdx = boat.x - isl.x, cdy = boat.y - isl.y;
      var n = Math.sqrt((cdx / isl.rx) * (cdx / isl.rx) + (cdy / isl.ry) * (cdy / isl.ry));
      if (n > 1 && n < 2.1 && cdx * cdx + cdy * cdy > 1) {
        var cl = Math.sqrt(cdx * cdx + cdy * cdy);
        boat.vx += (cdx / cl) * 22 * dt;
        boat.vy += (cdy / cl) * 22 * dt;
      }
    }

    // Water drag (drift: velocity persists while turning).
    var drag = Math.max(0, 1 - 0.85 * dt);
    boat.vx *= drag;
    boat.vy *= drag;
    // Braking (S held) heaves the boat to: extra drag keeps speed low.
    if (back) {
      var bdrag = Math.max(0, 1 - 2.2 * dt);
      boat.vx *= bdrag;
      boat.vy *= bdrag;
    }

    var sp = Math.sqrt(boat.vx * boat.vx + boat.vy * boat.vy);
    var MAXS = 265;
    if (sp > MAXS) {
      boat.vx *= MAXS / sp;
      boat.vy *= MAXS / sp;
    }

    boat.x += boat.vx * dt;
    boat.y += boat.vy * dt;

    // Shore slowdown + push-out (no damage).
    for (var i = 0; i < islands.length; i++) {
      var is2 = islands[i];
      var dx = boat.x - is2.x, dy = boat.y - is2.y;
      var nrm = (dx / is2.rx) * (dx / is2.rx) + (dy / is2.ry) * (dy / is2.ry);
      if (nrm < DIFF && nrm > 0.0001) {
        var f = Math.sqrt(DIFF / nrm);
        boat.x = is2.x + dx * f;
        boat.y = is2.y + dy * f;
        // Gentle shore response: remove velocity into the shore (so the
        // boat slides along the beach) and dampen the rest a little.
        var gnx = dx / (is2.rx * is2.rx), gny = dy / (is2.ry * is2.ry);
        var gl = Math.sqrt(gnx * gnx + gny * gny) || 1;
        gnx /= gl; gny /= gl;
        var vn = boat.vx * gnx + boat.vy * gny;
        if (vn < 0) { boat.vx -= vn * gnx; boat.vy -= vn * gny; }
        var shoreDamp = Math.max(0, 1 - 1.5 * dt);
        boat.vx *= shoreDamp;
        boat.vy *= shoreDamp;
        el.hint.textContent = 'Shore slows you — steer back to deep water.';
      }
    }

    // World bounds.
    if (boat.x < 34) { boat.x = 34; boat.vx = Math.abs(boat.vx) * 0.4; }
    if (boat.y < 34) { boat.y = 34; boat.vy = Math.abs(boat.vy) * 0.4; }
    if (boat.x > WORLD_W - 34) { boat.x = WORLD_W - 34; boat.vx = -Math.abs(boat.vx) * 0.4; }
    if (boat.y > WORLD_H - 34) { boat.y = WORLD_H - 34; boat.vy = -Math.abs(boat.vy) * 0.4; }

    // Charting: first near-shore approach to an isle marks it visited.
    for (var vi2 = 0; vi2 < islands.length; vi2++) {
      var visl = islands[vi2];
      if (visl.visited) continue;
      var vdx = (boat.x - visl.x) / visl.rx, vdy = (boat.y - visl.y) / visl.ry;
      if (vdx * vdx + vdy * vdy < 2.25) { // normalized distance < 1.5
        visl.visited = true;
        saveGame();
        addFloater(visl.x, visl.y - visl.ry - 14, 'Charted: ' + visl.name, '#ffd166');
      }
    }

    // Friend approach: each friend re-arms after the boat leaves their
    // radius; only the nearest auto-eligible friend (current target or
    // active/ready owner) auto-opens a dialogue — never a locked friend
    // whose dock the boat merely passes (Stage 7.5 hotfix).
    for (var fa = 0; fa < friends.length; fa++) {
      if (distTo(boat.x, boat.y, friends[fa].x, friends[fa].y) > 170) friends[fa].armed = true;
    }
    if (!dialogueOpen) {
      var nearFriend = nearestAutoFriend(118);
      // Auto-greet only when docking slowly, so sailing past never stalls the sim.
      if (nearFriend && nearFriend.armed && speed < 70) openDialogue(nearFriend);
    }

    // Regular pearls.
    for (var p = 0; p < pearls.length; p++) {
      var pr = pearls[p];
      if (pr.taken) continue;
      if (distTo(boat.x, boat.y, pr.x, pr.y) < boat.radius + 14) {
        pr.taken = true;
        pearlCount++;
        saveGame();
        sndPickup();
        burst(pr.x, pr.y, '#ffe9f4', 8);
        addFloater(pr.x, pr.y - 18, '+1 pearl', '#ffffff');
        updateHUD();
      }
    }

    // Quest items, per friend: only an 'active' friend's items collect.
    for (var fi = 0; fi < friends.length; fi++) {
      var owner = friends[fi];
      if (owner.state !== 'active') continue;
      for (var q = 0; q < owner.quest.items.length; q++) {
        var qp = owner.quest.items[q];
        if (qp.taken) continue;
        if (distTo(boat.x, boat.y, qp.x, qp.y) < boat.radius + 18 && collectQuestItem(owner, qp)) {
          sndQuestPearl();
          burst(qp.x, qp.y, '#c77dff', 14);
          addFloater(qp.x, qp.y - 22, owner.quest.itemSingular + ' ' + questGotCount(owner) + '/' + questTotal(owner), '#e0aaff');
          updateHUD();
        }
      }
    }

    // Non-fetch quest progress, per active friend (type-gated helpers above).
    for (var ti = 0; ti < friends.length; ti++) {
      var tf = friends[ti];
      var tq = tf.quest;
      if (tf.state !== 'active') continue;
      if (tq.type === 'deliver' && tq.loaded) {
        var dest = destPoint(tf);
        if (dest && distTo(boat.x, boat.y, dest.x, dest.y) <= tq.destRadius && deliverCargo(tf)) {
          sndQuestPearl();
          addFloater(dest.x, dest.y - 30, 'Delivered: ' + (tq.cargoName || tq.itemName), '#ffd166');
          updateHUD();
        }
      } else if (tq.type === 'race') {
        tq.raceTime = (tq.raceTime || 0) + dt;
        if (tq.raceTime >= tq.timeLimit) {
          tq.raceIndex = 0;
          tq.raceTime = 0;
          addFloater(boat.x, boat.y - 30, 'Time! Race restarted', '#ffffff');
          saveGame();
          sndClick();
          updateHUD();
        } else if (advanceRaceRing(tf)) {
          sndQuestPearl();
          var rp = questProgress(tf);
          addFloater(boat.x, boat.y - 26, 'Ring ' + rp.got + '/' + rp.total, '#e0aaff');
          if (tf.state === 'ready') addFloater(boat.x, boat.y - 48, 'Finished! Return to ' + tf.name, '#ffd166');
          updateHUD();
        } else if (getFocusedFriend() === tf) {
          updateHUD(); // tick the focused race timer readout
        }
      } else if (tq.type === 'explore') {
        for (var wi = 0; wi < tq.waypoints.length; wi++) {
          var wp = tq.waypoints[wi];
          if (!wp.taken && distTo(boat.x, boat.y, wp.x, wp.y) <= tq.visitRadius && visitWaypoint(tf, wp)) {
            sndQuestPearl();
            var ep = questProgress(tf);
            addFloater(wp.x, wp.y - 24, 'Waypoint ' + ep.got + '/' + ep.total, '#e0aaff');
            updateHUD();
          }
        }
      } else if (tq.type === 'escort') {
        updateEscort(tf, dt);
      }
    }

    // Ambient loop scheduling (game-time driven; frozen while paused or in
    // dialogue by the early return above; skipped entirely while muted).
    if (audioCtx && !muted) {
      pluckTimer += dt;
      if (pluckTimer >= 0.42) {
        pluckTimer -= 0.42;
        playPluck();
      }
      gullTimer -= dt;
      if (gullTimer <= 0) {
        playGull();
        gullTimer = 4 + Math.random() * 9;
      }
    }

    // Particles / floaters.
    for (var k = particles.length - 1; k >= 0; k--) {
      var pt = particles[k];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      if (pt.life <= 0) particles.splice(k, 1);
    }
    for (var f2 = floaters.length - 1; f2 >= 0; f2--) {
      floaters[f2].life -= dt;
      floaters[f2].y -= 26 * dt;
      if (floaters[f2].life <= 0) floaters.splice(f2, 1);
    }
  }

  /* ---------------- Drawing helpers ---------------- */
  function ellipse(x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function drawPalm(x, y, s, lean) {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 10 * s, y - 18 * s, x + lean * 22 * s, y - 32 * s);
    ctx.stroke();
    var tx = x + lean * 22 * s, ty = y - 32 * s;
    ctx.strokeStyle = '#2e8b57';
    ctx.lineWidth = 3.4 * s;
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * Math.PI * 2 + lean * 0.3;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(
        tx + Math.cos(a) * 18 * s, ty + Math.sin(a) * 10 * s - 8 * s,
        tx + Math.cos(a) * 30 * s, ty + Math.sin(a) * 16 * s + 6 * s
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(tx - 3 * s, ty + 3 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + 4 * s, ty + 4 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
  }

  function drawDock(fromX, fromY, toX, toY) {
    var dx = toX - fromX, dy = toY - fromY;
    var len = Math.sqrt(dx * dx + dy * dy);
    var steps = Math.floor(len / 16);
    ctx.save();
    ctx.translate(fromX, fromY);
    ctx.rotate(Math.atan2(dy, dx));
    for (var i = 0; i < steps; i++) {
      ctx.fillStyle = i % 2 ? '#a97c50' : '#8f683f';
      ctx.fillRect(i * 16, -9, 15, 18);
    }
    ctx.restore();
  }

  function drawIsland(isl, index) {
    // shallow water halo
    ctx.fillStyle = 'rgba(160, 230, 240, 0.35)';
    ellipse(isl.x, isl.y, isl.rx * 1.22, isl.ry * 1.3);
    ctx.fill();
    // sand
    ctx.fillStyle = '#eed9a4';
    ellipse(isl.x, isl.y, isl.rx, isl.ry);
    ctx.fill();
    // grass
    ctx.fillStyle = '#69b96f';
    ellipse(isl.x - isl.rx * 0.08, isl.y - isl.ry * 0.1, isl.rx * 0.78, isl.ry * 0.72);
    ctx.fill();
    // grass tufts (deterministic)
    ctx.strokeStyle = '#3f8f4f';
    ctx.lineWidth = 2;
    for (var i = 0; i < 14; i++) {
      var gx = isl.x + (seeded(index * 40 + i) - 0.5) * isl.rx * 1.3;
      var gy = isl.y + (seeded(index * 40 + i + 20) - 0.5) * isl.ry * 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 8);
      ctx.stroke();
    }
    // dock toward open water, direction from this isle's data
    var dockDir = isl.dockDir;
    var dl = Math.sqrt(dockDir.x * dockDir.x + dockDir.y * dockDir.y);
    var edgeX = isl.x + (dockDir.x / dl) * isl.rx * 0.82;
    var edgeY = isl.y + (dockDir.y / dl) * isl.ry * 0.82;
    var endX = isl.x + (dockDir.x / dl) * isl.rx * 1.16;
    var endY = isl.y + (dockDir.y / dl) * isl.ry * 1.2;
    drawDock(edgeX, edgeY, endX, endY);

    // palms
    for (var p = 0; p < isl.palms.length; p++) {
      drawPalm(isl.x + isl.palms[p][0], isl.y + isl.palms[p][1], 1, seeded(index * 9 + p) > 0.5 ? 1 : -1);
    }

    if (isl.landmark === 'cottage') {
      // cottage
      var cx = isl.x - 70, cy = isl.y - 55;
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(cx - 26, cy - 8, 52, 36);
      ctx.fillStyle = '#c65b39';
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy - 6);
      ctx.lineTo(cx, cy - 34);
      ctx.lineTo(cx + 34, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0b5e7a';
      ctx.fillRect(cx - 7, cy + 8, 14, 20);
    } else if (isl.landmark === 'lighthouse') {
      // Little lighthouse stripes
      var lx = isl.x + 70, ly = isl.y - 60;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(lx - 9, ly - 46, 18, 52);
      ctx.fillStyle = '#d6495b';
      ctx.fillRect(lx - 9, ly - 34, 18, 9);
      ctx.fillRect(lx - 9, ly - 16, 18, 9);
      ctx.fillStyle = '#33424a';
      ctx.fillRect(lx - 12, ly - 54, 24, 10);
    } else if (isl.landmark === 'ruins') {
      // Broken stone columns + a fallen piece
      ctx.fillStyle = '#b8b2a4';
      var cols = [[-62, -28, 34], [-8, -42, 54], [48, -24, 26]];
      for (var ci2 = 0; ci2 < cols.length; ci2++) {
        var colX = isl.x + cols[ci2][0], colBase = isl.y + cols[ci2][1], colH = cols[ci2][2];
        ctx.fillRect(colX - 6, colBase - colH, 12, colH);
        ctx.fillRect(colX - 9, colBase - colH, 18, 7); // capital
        ctx.fillRect(colX - 9, colBase - 7, 18, 7); // base
      }
      ctx.fillRect(isl.x + 18, isl.y - 30, 30, 10); // fallen column drum
    } else {
      // rocks
      ctx.fillStyle = '#9aa5ab';
      ctx.beginPath(); ctx.arc(isl.x + 100, isl.y + 55, 14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(isl.x + 122, isl.y + 62, 9, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPearl(x, y, r, phase, quest) {
    var bob = Math.sin(time * 2 + phase) * 3;
    var yy = y + bob;
    ctx.save();
    ctx.shadowColor = quest ? '#b388ff' : '#ffd6ec';
    ctx.shadowBlur = quest ? 18 : 10;
    var g = ctx.createRadialGradient(x - r * 0.35, yy - r * 0.35, r * 0.15, x, yy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, quest ? '#e6ccff' : '#ffeef8');
    g.addColorStop(1, quest ? '#9d4edd' : '#f7a8c9');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, yy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(x - r * 0.35, yy - r * 0.35, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFriend(friend) {
    var d = distTo(boat.x, boat.y, friend.x, friend.y);
    var near = d < 380;
    var waving = near && !dialogueOpen;
    var bobY = Math.sin(time * 2.2) * 1.5;
    var x = friend.x, y = friend.y + bobY;
    ctx.save();
    ctx.translate(x, y);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ellipse(0, 18, 16, 6); ctx.fill();
    // body (shirt colour from this friend's portrait data)
    ctx.fillStyle = friend.portrait.shirt;
    ctx.beginPath();
    ctx.moveTo(-11, 16);
    ctx.lineTo(-9, -8);
    ctx.quadraticCurveTo(0, -14, 9, -8);
    ctx.lineTo(11, 16);
    ctx.closePath();
    ctx.fill();
    // head
    ctx.fillStyle = friend.portrait.skin;
    ctx.beginPath(); ctx.arc(0, -20, 11, 0, Math.PI * 2); ctx.fill();
    // hair (style from portrait data; 'long' is the original style)
    ctx.fillStyle = friend.portrait.hair;
    var hairStyle = friend.portrait.hairStyle || 'long';
    if (hairStyle !== 'bald') {
      ctx.beginPath(); ctx.arc(0, -23, 11, Math.PI, Math.PI * 2); ctx.fill();
    }
    if (hairStyle === 'long') {
      ctx.fillRect(-11, -24, 4, 10);
      ctx.fillRect(7, -24, 4, 10);
    } else if (hairStyle === 'ponytail') {
      ctx.fillRect(7, -24, 4, 18);
    } else if (hairStyle === 'bun') {
      ctx.beginPath(); ctx.arc(0, -33, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (hairStyle === 'curly') {
      var curls = [[-8, -28], [-3, -32], [3, -32], [8, -28], [-10, -22], [10, -22]];
      for (var cu = 0; cu < curls.length; cu++) {
        ctx.beginPath(); ctx.arc(curls[cu][0], curls[cu][1], 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // eyes + smile
    ctx.fillStyle = '#26323a';
    ctx.beginPath(); ctx.arc(-4, -19, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -19, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#26323a';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, -16, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // accessory (from portrait data; 'none' draws nothing)
    var accessory = friend.portrait.accessory || 'none';
    var accColor = friend.portrait.accessoryColor || '#d6495b';
    if (accessory === 'cap') {
      ctx.fillStyle = accColor;
      ctx.beginPath(); ctx.arc(0, -24, 12, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
      ctx.fillRect(0, -26, 14, 3);
    } else if (accessory === 'scarf') {
      ctx.fillStyle = accColor;
      ctx.fillRect(-11, -28, 22, 6);
      ctx.fillRect(8, -24, 5, 12);
    } else if (accessory === 'glasses') {
      ctx.strokeStyle = '#26323a';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(-4, -19, 4.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(4, -19, 4.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0.5, -19); ctx.lineTo(3.5, -19); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8.5, -20); ctx.lineTo(-11, -22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8.5, -20); ctx.lineTo(11, -22); ctx.stroke();
    } else if (accessory === 'earring') {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(-11, -13, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    // waving arm
    ctx.strokeStyle = friend.portrait.skin;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, -8);
    if (waving) {
      var wa = -2.1 + Math.sin(time * 6) * 0.35;
      ctx.lineTo(10 + Math.cos(wa) * 16, -8 + Math.sin(wa) * 16);
    } else {
      ctx.lineTo(17, 4);
    }
    ctx.stroke();
    ctx.restore();

    // name label when near
    if (near) {
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,253,244,0.9)';
      var label = friend.name;
      var w = ctx.measureText(label).width + 16;
      ctx.fillRect(friend.x - w / 2, friend.y - 58, w, 22);
      ctx.strokeStyle = '#0b5e7a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(friend.x - w / 2, friend.y - 58, w, 22);
      ctx.fillStyle = '#0b3d4d';
      ctx.fillText(label, friend.x, friend.y - 43);
    }
  }

  function drawEscortNpc(friend) {
    var npc = friend.quest.npc;
    if (!npc) return;
    ctx.save();
    ctx.translate(npc.x, npc.y);
    ctx.rotate(npc.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ellipse(2, 5, 24, 10); ctx.fill();
    ctx.fillStyle = '#5d7a8a';
    ctx.beginPath();
    ctx.moveTo(-19, -8);
    ctx.lineTo(13, -8);
    ctx.quadraticCurveTo(23, 0, 13, 8);
    ctx.lineTo(-19, 8);
    ctx.quadraticCurveTo(-23, 0, -19, -8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5d3d1a';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -24); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#d8cfc0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -23);
    ctx.lineTo(-13, 3);
    ctx.lineTo(-2, 3);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7bf1a8';
    ctx.beginPath();
    ctx.moveTo(-2, -24);
    ctx.lineTo(8, -21);
    ctx.lineTo(-2, -18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBoat() {
    ctx.save();
    ctx.translate(boat.x, boat.y);
    ctx.rotate(boat.angle);
    // hull shadow
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ellipse(2, 6, 30, 13); ctx.fill();
    // hull
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.moveTo(-24, -10);
    ctx.lineTo(16, -10);
    ctx.quadraticCurveTo(30, 0, 16, 10);
    ctx.lineTo(-24, 10);
    ctx.quadraticCurveTo(-30, 0, -24, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c98d4b';
    ctx.beginPath();
    ctx.moveTo(-20, -6);
    ctx.lineTo(13, -6);
    ctx.quadraticCurveTo(22, 0, 13, 6);
    ctx.lineTo(-20, 6);
    ctx.quadraticCurveTo(-24, 0, -20, -6);
    ctx.closePath();
    ctx.fill();
    // mast + sail (fills with wind)
    ctx.strokeStyle = '#5d3d1a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -30); ctx.stroke();
    var wf = windFactor(boat.angle);
    var swell = 10 + wf * 10;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#d8cfc0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-2, -29);
    ctx.lineTo(-2 - swell, 4);
    ctx.lineTo(-2, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // pennant
    ctx.fillStyle = '#d6495b';
    var fl = Math.sin(time * 7) * 2;
    ctx.beginPath();
    ctx.moveTo(-2, -30);
    ctx.lineTo(-2 + 12, -27 + fl);
    ctx.lineTo(-2, -24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBeacon(x, y, color) {
    var pulse = (time * 0.9) % 1;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 1 - pulse;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 14 + pulse * 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 26 + Math.sin(time * 3) * 3);
  }

  function render() {
    // camera with lookahead
    var camX = boat.x - viewW / 2 + boat.vx * 0.35;
    var camY = boat.y - viewH / 2 + boat.vy * 0.35;
    if (WORLD_W > viewW) camX = Math.max(0, Math.min(WORLD_W - viewW, camX));
    else camX = (WORLD_W - viewW) / 2;
    if (WORLD_H > viewH) camY = Math.max(0, Math.min(WORLD_H - viewH, camY));
    else camY = (WORLD_H - viewH) / 2;

    ctx.save();
    // ocean
    var grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, '#1b8fb4');
    grad.addColorStop(0.55, '#1280a6');
    grad.addColorStop(1, '#0d6d90');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.translate(-camX, -camY);

    // world border
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(20, 20, WORLD_W - 40, WORLD_H - 40);
    ctx.setLineDash([]);

    // animated wave flecks (deterministic grid)
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    var step = 95;
    var startX = Math.floor(Math.max(0, camX - 60) / step) * step;
    var endX = Math.min(WORLD_W, camX + viewW + 60);
    var startY = Math.floor(Math.max(0, camY - 60) / step) * step;
    var endY = Math.min(WORLD_H, camY + viewH + 60);
    for (var wx = startX; wx < endX; wx += step) {
      for (var wy = startY; wy < endY; wy += step) {
        var ph = (wx * 0.013 + wy * 0.017);
        var a = 0.12 + 0.12 * (0.5 + 0.5 * Math.sin(time * 1.4 + ph));
        ctx.globalAlpha = a;
        var wob = Math.sin(time * 1.2 + ph) * 6;
        ctx.beginPath();
        ctx.arc(wx + 20 + wob, wy + 30, 13, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // islands + friend
    for (var i = 0; i < islands.length; i++) drawIsland(islands[i], i);

    // regular pearls
    for (var p = 0; p < pearls.length; p++) {
      if (!pearls[p].taken) drawPearl(pearls[p].x, pearls[p].y, 8, pearls[p].phase, false);
    }
    // quest items + beacons, per friend (gold beacon: current target only)
    var targetFriend = currentTargetFriend();
    for (var ff = 0; ff < friends.length; ff++) {
      var owner2 = friends[ff];
      for (var q = 0; q < owner2.quest.items.length; q++) {
        var qp = owner2.quest.items[q];
        if (qp.taken) continue;
        drawPearl(qp.x, qp.y, 13, qp.phase, true);
        if (owner2.state === 'active') drawBeacon(qp.x, qp.y, '#c77dff');
      }
      if (owner2 === targetFriend && (owner2.state === 'notMet' || owner2.state === 'ready')) {
        drawBeacon(owner2.x, owner2.y - 20, '#ffb703');
      }
    }

    // Non-fetch type markers (active quests only) + escort NPC boat.
    for (var tm = 0; tm < friends.length; tm++) {
      var mf2 = friends[tm];
      var mq = mf2.quest;
      if (mf2.state === 'active') {
        if (mq.type === 'deliver' && mq.loaded) {
          var mdest = destPoint(mf2);
          if (mdest) drawBeacon(mdest.x, mdest.y - 20, '#ffd166');
        } else if (mq.type === 'race') {
          for (var ri = 0; ri < mq.rings.length; ri++) {
            var ring = mq.rings[ri];
            var passed = ri < (mq.raceIndex || 0);
            ctx.strokeStyle = passed ? 'rgba(200,160,255,0.35)' : '#c77dff';
            ctx.lineWidth = passed ? 2 : 3;
            ctx.beginPath();
            ctx.arc(ring.x, ring.y, mq.ringRadius, 0, Math.PI * 2);
            ctx.stroke();
            if (ri === (mq.raceIndex || 0)) drawBeacon(ring.x, ring.y - 10, '#c77dff');
          }
        } else if (mq.type === 'explore') {
          for (var ei = 0; ei < mq.waypoints.length; ei++) {
            if (!mq.waypoints[ei].taken) drawPearl(mq.waypoints[ei].x, mq.waypoints[ei].y, 10, ei * 2, true);
          }
        } else if (mq.type === 'escort' && mq.target) {
          drawBeacon(mq.target.x, mq.target.y - 20, '#7bf1a8');
        }
      }
      if (mq.type === 'escort' && mq.npc) drawEscortNpc(mf2);
    }

    for (var fd2 = 0; fd2 < friends.length; fd2++) drawFriend(friends[fd2]);
    drawBoat();

    // particles
    for (var k = 0; k < particles.length; k++) {
      var pt = particles[k];
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // floating texts
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (var f = 0; f < floaters.length; f++) {
      var fl2 = floaters[f];
      ctx.globalAlpha = Math.min(1, fl2.life);
      ctx.fillStyle = '#083344';
      ctx.fillText(fl2.text, fl2.x + 1, fl2.y + 1);
      ctx.fillStyle = fl2.color;
      ctx.fillText(fl2.text, fl2.x, fl2.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Day-cycle tint overlay (world canvas only; minimap/compass unaffected).
    ctx.fillStyle = dayTintColor();
    ctx.fillRect(0, 0, viewW, viewH);

    drawMinimap();
    drawCompass();
    drawRibbon();
  }

  function drawMinimap() {
    var w = minimap.width, h = minimap.height;
    var sx = w / WORLD_W, sy = h / WORLD_H;
    mctx.clearRect(0, 0, w, h);
    mctx.fillStyle = '#1280a6';
    mctx.fillRect(0, 0, w, h);
    for (var i = 0; i < islands.length; i++) {
      var isl = islands[i];
      // Unvisited isles stay muted; charted isles get a gold centre marker.
      mctx.globalAlpha = isl.visited ? 1 : 0.45;
      mctx.fillStyle = '#eed9a4';
      mctx.beginPath();
      mctx.ellipse(isl.x * sx, isl.y * sy, isl.rx * sx, isl.ry * sy, 0, 0, Math.PI * 2);
      mctx.fill();
      mctx.fillStyle = '#69b96f';
      mctx.beginPath();
      mctx.ellipse(isl.x * sx, isl.y * sy, isl.rx * sx * 0.78, isl.ry * sy * 0.72, 0, 0, Math.PI * 2);
      mctx.fill();
      mctx.globalAlpha = 1;
      if (isl.visited) {
        mctx.fillStyle = '#ffd166';
        mctx.beginPath();
        mctx.arc(isl.x * sx, isl.y * sy, 3, 0, Math.PI * 2);
        mctx.fill();
      }
    }
    // friend markers + active quest items, per friend
    for (var mf = 0; mf < friends.length; mf++) {
      var mfriend = friends[mf];
      mctx.fillStyle = '#ffb703';
      mctx.beginPath(); mctx.arc(mfriend.x * sx, mfriend.y * sy, 4, 0, Math.PI * 2); mctx.fill();
      if (mfriend.state === 'active') {
        mctx.fillStyle = '#e0aaff';
        for (var q = 0; q < mfriend.quest.items.length; q++) {
          if (mfriend.quest.items[q].taken) continue;
          mctx.beginPath();
          mctx.arc(mfriend.quest.items[q].x * sx, mfriend.quest.items[q].y * sy, 3.5, 0, Math.PI * 2);
          mctx.fill();
        }
        var mq2 = mfriend.quest;
        if (mq2.type === 'deliver' && mq2.loaded) {
          var mdest2 = destPoint(mfriend);
          if (mdest2) {
            mctx.fillStyle = '#ffd166';
            mctx.beginPath(); mctx.arc(mdest2.x * sx, mdest2.y * sy, 3.5, 0, Math.PI * 2); mctx.fill();
          }
        } else if (mq2.type === 'race' && mq2.rings[mq2.raceIndex || 0]) {
          var nr = mq2.rings[mq2.raceIndex || 0];
          mctx.fillStyle = '#e0aaff';
          mctx.beginPath(); mctx.arc(nr.x * sx, nr.y * sy, 3.5, 0, Math.PI * 2); mctx.fill();
        } else if (mq2.type === 'explore') {
          mctx.fillStyle = '#e0aaff';
          for (var ew = 0; ew < mq2.waypoints.length; ew++) {
            if (mq2.waypoints[ew].taken) continue;
            mctx.beginPath();
            mctx.arc(mq2.waypoints[ew].x * sx, mq2.waypoints[ew].y * sy, 3.5, 0, Math.PI * 2);
            mctx.fill();
          }
        } else if (mq2.type === 'escort' && mq2.target) {
          mctx.fillStyle = '#7bf1a8';
          mctx.beginPath(); mctx.arc(mq2.target.x * sx, mq2.target.y * sy, 3.5, 0, Math.PI * 2); mctx.fill();
        }
      }
      if (mfriend.quest.type === 'escort' && mfriend.quest.npc) {
        mctx.fillStyle = '#7bf1a8';
        mctx.beginPath();
        mctx.arc(mfriend.quest.npc.x * sx, mfriend.quest.npc.y * sy, 3, 0, Math.PI * 2);
        mctx.fill();
      }
    }
    // boat
    mctx.save();
    mctx.translate(boat.x * sx, boat.y * sy);
    mctx.rotate(boat.angle);
    mctx.fillStyle = '#ffffff';
    mctx.beginPath();
    mctx.moveTo(6, 0); mctx.lineTo(-4, -4); mctx.lineTo(-4, 4);
    mctx.closePath();
    mctx.fill();
    mctx.restore();
  }

  // Screen angle (rad, 0=east, y-down) -> compass bearing degrees (0=N, clockwise).
  function bearingOf(angleRad) {
    var deg = angleRad * 180 / Math.PI;
    return ((deg + 90) % 360 + 360) % 360;
  }
  var CARDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function cardinal(deg) {
    return CARDS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
  }

  // Per-frame text readouts: speed, heading, wind (arrow bearing + speed), position.
  function updateHudDynamic() {
    if (!el.hudSpeed) return;
    var sp = Math.sqrt(boat.vx * boat.vx + boat.vy * boat.vy);
    el.hudSpeed.textContent = sp.toFixed(0) + ' kn';
    var hdg = bearingOf(boat.angle);
    el.hudHeading.textContent = String(Math.round(hdg)).padStart(3, '0') + '° ' + cardinal(hdg);
    var wb = bearingOf(windAngle());
    el.hudWind.textContent = windSpeed().toFixed(0) + ' kn → ' + cardinal(wb);
    el.hudPos.textContent = Math.round(boat.x) + ', ' + Math.round(boat.y);
  }

  // Compass ribbon: cardinal strip scrolling with the heading, centre caret,
  // and a brown wind marker at the wind bearing.
  function drawRibbon() {
    if (!rctx) return;
    var w = rctx.canvas.width, h = rctx.canvas.height;
    var cx = w / 2;
    var pxPerDeg = (w / 2) / 90; // shows +-90 deg around the heading
    rctx.clearRect(0, 0, w, h);
    var headingB = bearingOf(boat.angle);
    rctx.textAlign = 'center';
    rctx.textBaseline = 'middle';
    for (var b = -180; b <= 180; b += 15) {
      var absB = ((headingB + b) % 360 + 360) % 360;
      var x = cx + b * pxPerDeg;
      if (x < 4 || x > w - 4) continue;
      var isCard = b % 45 === 0;
      rctx.strokeStyle = '#52616a';
      rctx.lineWidth = isCard ? 2 : 1;
      rctx.beginPath();
      rctx.moveTo(x, h - 10);
      rctx.lineTo(x, h - (isCard ? 20 : 15));
      rctx.stroke();
      if (isCard) {
        rctx.font = 'bold 12px system-ui, sans-serif';
        rctx.fillStyle = absB === 0 ? '#c0392b' : '#0b3d4d';
        rctx.fillText(cardinal(absB), x, 13);
      }
    }
    // centre caret = boat heading
    rctx.fillStyle = '#0b5e7a';
    rctx.beginPath();
    rctx.moveTo(cx, 2);
    rctx.lineTo(cx - 5, 10);
    rctx.lineTo(cx + 5, 10);
    rctx.closePath();
    rctx.fill();
    // wind marker (brown) at the wind bearing relative to heading
    var wrel = ((bearingOf(windAngle()) - headingB + 540) % 360) - 180;
    var wx = cx + wrel * pxPerDeg;
    if (wx > 6 && wx < w - 6) {
      rctx.fillStyle = '#a0682c';
      rctx.beginPath();
      rctx.moveTo(wx, h - 24);
      rctx.lineTo(wx + 5, h - 17);
      rctx.lineTo(wx, h - 10);
      rctx.lineTo(wx - 5, h - 17);
      rctx.closePath();
      rctx.fill();
    }
  }

  function drawCompass() {
    var w = compass.width, h = compass.height;
    var cx = w / 2, cy = h / 2, r = w / 2 - 8;
    cctx.clearRect(0, 0, w, h);
    cctx.strokeStyle = '#b8a888';
    cctx.lineWidth = 1.5;
    cctx.beginPath(); cctx.arc(cx, cy, r, 0, Math.PI * 2); cctx.stroke();

    var dirs = [
      { a: -Math.PI / 2, t: 'N' },
      { a: 0, t: 'E' },
      { a: Math.PI / 2, t: 'S' },
      { a: Math.PI, t: 'W' }
    ];
    cctx.font = 'bold 11px system-ui, sans-serif';
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    for (var i = 0; i < dirs.length; i++) {
      var rel = dirs[i].a - boat.angle - Math.PI / 2;
      var x = cx + Math.cos(rel) * (r - 9);
      var y = cy + Math.sin(rel) * (r - 9);
      cctx.fillStyle = dirs[i].t === 'N' ? '#c0392b' : '#52616a';
      cctx.fillText(dirs[i].t, x, y);
    }

    // boat heading tick (up)
    cctx.fillStyle = '#0b5e7a';
    cctx.beginPath();
    cctx.moveTo(cx, cy - r + 2);
    cctx.lineTo(cx - 5, cy - r + 13);
    cctx.lineTo(cx + 5, cy - r + 13);
    cctx.closePath();
    cctx.fill();

    // wind arrow (brown): direction wind blows toward, relative to heading
    var wa = windAngle() - boat.angle - Math.PI / 2;
    cctx.save();
    cctx.translate(cx, cy);
    cctx.rotate(wa + Math.PI / 2);
    cctx.strokeStyle = '#a0682c';
    cctx.fillStyle = '#a0682c';
    cctx.lineWidth = 3;
    cctx.beginPath();
    cctx.moveTo(0, 12);
    cctx.lineTo(0, -15);
    cctx.stroke();
    cctx.beginPath();
    cctx.moveTo(0, -21);
    cctx.lineTo(-6, -11);
    cctx.lineTo(6, -11);
    cctx.closePath();
    cctx.fill();
    cctx.restore();
    cctx.font = '9px system-ui, sans-serif';
    cctx.fillStyle = '#a0682c';
    cctx.fillText('wind ' + windSpeed().toFixed(0), cx, cy + r - 12);
  }

  /* ---------------- Resize + main loop ---------------- */
  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  loadGame();
  checkWin();
  window.addEventListener('beforeunload', saveGame);
  var winCloseBtn = document.getElementById('winCloseBtn');
  if (winCloseBtn) {
    winCloseBtn.addEventListener('click', function () {
      if (el.winBanner) el.winBanner.classList.add('hidden');
    });
  }

  updateHUD();
  loadMuted();

  // Debug handle for automated checks (R9): live boat/wind objects plus
  // rolling frame-time stats; refreshed every frame.
  var __ocean = window.__ocean = {
    boat: boat,
    wind: wind,
    stats: { frames: 0, avgMs: 0, p95Ms: 0, maxMs: 0 }
  };
  var frameSamples = [];
  var frameCount = 0;
  var MAX_SAMPLES = 1800; // ~30 s at 60 fps

  function refreshStats() {
    var n = frameSamples.length;
    if (!n) return;
    var sorted = frameSamples.slice().sort(function (a, b) { return a - b; });
    var sum = 0;
    for (var i = 0; i < n; i++) sum += frameSamples[i];
    var p95idx = Math.min(n - 1, Math.ceil(0.95 * n) - 1);
    __ocean.stats.frames = frameCount;
    __ocean.stats.avgMs = Math.round((sum / n) * 100) / 100;
    __ocean.stats.p95Ms = Math.round(sorted[p95idx] * 100) / 100;
    __ocean.stats.maxMs = Math.round(sorted[n - 1] * 100) / 100;
  }

  var lastTs = 0;
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt > 0.05) dt = 0.05; // clamp big pauses
    if (dt < 0) dt = 0;
    var t0 = performance.now();
    update(dt);
    render();
    var ms = performance.now() - t0;
    frameCount++;
    if (frameCount > 1) { // first load frame exempt from stats
      frameSamples.push(ms);
      if (frameSamples.length > MAX_SAMPLES) frameSamples.shift();
    }
    refreshStats();
    boat.heading = boat.angle;
    boat.speed = Math.sqrt(boat.vx * boat.vx + boat.vy * boat.vy);
    wind.dir = windAngle();
    wind.speed = windSpeed();
    updateHudDynamic();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
