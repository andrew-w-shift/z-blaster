// Salvage Run: what the upgrades do and how tough the enemies are. Server and browser both load this file.
import { WEAPONS } from './defs.js';

export const CREW = 4, ROOMS = 5, SECTORS = 3;   // rooms before a boss, and sectors before you have won
export const HANDS = 3;                          // how many weapons you can carry
export const REVIVE = 3, HELP = 78;              // seconds next to a teammate to repair them, and how near you have to be
export const REST = .15;                         // share of your health repaired after every room
export const FIRST = ['saw', 'gun', 'shotgun', 'cannon', 'flame', 'arc', 'gatling', 'rocket', 'laser', 'sticky', 'rail', 'plasma']; // good enough to start with

// Shots that no weapon of its own fires: pieces of a grenade, a drone's bullets, what enemies shoot.
export const AMMO = { shard: { speed: 620, range: 190, r: 5 }, ball: { speed: 300, range: 130, r: 9 }, bit: { speed: 300, range: 100, r: 6 }, drone: { speed: 780, range: 430, r: 4 }, missile: { speed: 340, range: 1100, r: 7 }, shell: { speed: 330, range: 520, r: 7 }, spike: { speed: 205, range: 1100, r: 8 }, slug: { speed: 1150, range: 1500, r: 6 }, lance: { speed: 1500, range: 1500, r: 11 }, ray: { speed: 1100, range: 1200, r: 8 }, fireball: { speed: 520, range: 460, r: 13 }, spear: { speed: 880, range: 560, r: 7 }, pellet: { speed: 950, range: 300, r: 5 } };
// Marks on an enemy that everyone can see, sent with its position.
export const HOT = 64, COLD = 128, ICE = 256, WEAK = 512, SIGHT = 1024, BARE = 2048;

/* ---------- weapon routes ---------- */
// Three routes of three steps for every weapon. A step is what the card says, and what it does to your version of the weapon.
const more = (D, k, fan) => { D.n = (D.n || 1) + k; D.fan = Math.max(D.fan || 0, fan * (D.n - 1)); };
const R = (name, ...s) => ({ name, steps: s.map(q => q[0]), fn: s.map(q => q[1]) });
export const ROUTES = {
  saw: [
    R('Repair', ['Cutting enemies repairs you.', D => { D.heal = .05; }], ['Cutting repairs you twice as much.', D => { D.heal = .1; }], ['Your cuts also repair teammates near you. Each enemy you saw apart repairs 8 more.', D => { D.team = true; }]),
    R('Spin', ['Cuts in a much wider arc.', D => { D.cone = 1.5; }], ['Reaches a third farther.', D => { D.range = 88; }], ['Three blades circle you all the time, whatever weapon you are using.', D => { D.auto = true; D.cone = Math.PI; }]),
    R('Throw', ['Cuts 25% harder.', D => { D.dmg *= 1.25; }], ['Cuts another 25% harder.', D => { D.dmg *= 1.25; }], ['Throws the blade. It cuts everything on the way out and on the way back.', D => { Object.assign(D, { kind: 'blade', dmg: D.dmg * 3, cd: .85, speed: 580, range: D.range > 80 ? 400 : 310, r: D.cone > 1 ? 30 : 23 }); }])
  ],
  gun: [
    R('Ricochet', ['Bullets bounce off walls once.', D => { D.hop = 1; }], ['Bullets bounce twice.', D => { D.hop = 2; }], ['Bullets bounce four times, turn towards an enemy each time and hit harder after every bounce.', D => { D.hop = 4; D.seek = true; }]),
    R('Spin-up', ['Fires up to 50% faster while you hold fire.', D => { D.rev = 1.5; }], ['Fires up to twice as fast. Bigger magazine.', D => { D.rev = 2; D.mag = 90; }], ['Fires up to three times as fast and never reloads.', D => { D.rev = 3; D.mag = 0; }]),
    R('Explosive', ['Every tenth bullet explodes.', D => { D.boom = 10; }], ['Every sixth bullet explodes.', D => { D.boom = 6; }], ['Every third bullet explodes, and enemies destroyed by it explode too.', D => { D.boom = 3; D.chain = true; }])
  ],
  shotgun: [
    R('Slam', ['Knocks enemies back.', D => { D.push = 300; }], ['Knocks them farther. Hitting a wall hurts them.', D => { D.push = 460; D.slam = 18; }], ['Enemies you knock into each other are both hurt and stunned.', D => { D.crash = true; }]),
    R('Double barrel', ['Two more pellets in every shot.', D => { D.n += 2; D.fan += .06; }], ['Reloads a third faster.', D => { D.rl *= .67; }], ['Fires both barrels at once for huge damage, then has to reload.', D => { D.n *= 2; D.fan += .16; D.dmg *= 1.3; D.mag = 1; }]),
    R('Fire shells', ['Sets enemies on fire.', D => { D.burn = 8; }], ['The fire burns twice as hot.', D => { D.burn = 16; }], ['Every pellet goes through all enemies, and burning enemies explode when destroyed.', D => { D.pierce = 99; D.blaze = true; }])
  ],
  cannon: [
    R('Cluster', ['A third bigger explosion.', D => { D.splash *= 1.33; }], ['Breaks into four small grenades.', D => { D.bits = 4; }], ['Breaks into eight, and each of those breaks into two more.', D => { D.bits = 8; D.bits2 = 2; }]),
    R('Carpet', ['Loads a third faster.', D => { D.rl *= .67; D.cd *= .75; }], ['Throws two at once.', D => more(D, 1, .22)], ['Throws five at once.', D => more(D, 3, .2)]),
    R('Fire bomb', ['Sets enemies on fire.', D => { D.burn = 10; }], ['Leaves a burning patch on the floor.', D => { D.patch = 52; }], ['The patches are twice as big, burn hotter and last longer.', D => { D.patch = 100; D.burn = 20; }])
  ],
  flame: [
    R('Wildfire', ['Enemies keep burning.', D => { D.burn = 14; }], ['Fire jumps from burning enemies to the ones next to them.', D => { D.spread = true; }], ['Burning enemies explode when destroyed.', D => { D.blaze = true; D.burn = 28; }]),
    R('Pressure', ['Reaches a third farther.', D => { D.range *= 1.33; }], ['Sprays much wider.', D => { D.cone = .6; }], ['Never reloads, and sprays fire all around you.', D => { D.mag = 0; D.cone = Math.PI; }]),
    R('Freezer', ['Sprays cold: it slows enemies.', D => { D.ice = 2; }], ['Freezes enemies solid.', D => { D.freeze = .11; }], ['Freezes twice as fast. Frozen enemies burst into shards when destroyed.', D => { D.freeze = .22; D.shatter = true; }])
  ],
  arc: [
    R('Chain', ['Jumps to three more enemies.', D => { D.jump = 3; }], ['Jumps to six more enemies.', D => { D.jump = 6; }], ['Jumps to everything it can reach, without getting weaker.', D => { D.jump = 16; D.full = true; }]),
    R('Storm', ['Reaches a third farther.', D => { D.range *= 1.33; }], ['Hits 40% harder.', D => { D.dmg *= 1.4; }], ['Hits every enemy in front of you at once.', D => { D.all = true; D.cone = .8; }]),
    R('Overload', ['Slows the enemies it hits.', D => { D.ice = 1.2; }], ['Destroyed enemies strike four others with lightning.', D => { D.last = 4; }], ['Never reloads and fires twice as fast.', D => { D.mag = 0; D.cd *= .5; }])
  ],
  gatling: [
    R('Overdrive', ['Fires up to 40% faster while you hold fire.', D => { D.rev = 1.4; }], ['Fires up to 80% faster.', D => { D.rev = 1.8; }], ['Fires up to two and a half times as fast and never reloads.', D => { D.rev = 2.5; D.mag = 0; }]),
    R('Shredder', ['Every hit makes an enemy take 2% more damage, up to 30%.', D => { D.shred = .02; D.shredMax = .3; }], ['Up to 70% more damage.', D => { D.shred = .03; D.shredMax = .7; }], ['Up to 200% more damage, from everyone.', D => { D.shred = .05; D.shredMax = 2; }]),
    R('Hail', ['Fires two bullets at once.', D => { more(D, 1, .08); D.dmg *= .72; }], ['Fires three at once.', D => { more(D, 1, .08); D.dmg *= .9; }], ['Fires six at once, and they bounce off walls.', D => { more(D, 3, .08); D.dmg *= .85; D.hop = 1; }])
  ],
  rocket: [
    R('Swarm', ['Fires two smaller rockets.', D => { more(D, 1, .16); D.dmg *= .65; }], ['Fires four.', D => { more(D, 2, .14); D.dmg *= .8; }], ['Fires eight, and they follow enemies.', D => { more(D, 4, .13); D.dmg *= .8; D.home = 4.5; }]),
    R('Warhead', ['A third bigger explosion.', D => { D.splash *= 1.33; }], ['Hits 60% harder.', D => { D.dmg *= 1.6; }], ['One enormous explosion that fills half the room. Reloads after every shot.', D => { D.splash = 230; D.dmg *= 3; D.mag = 1; D.nuke = true; }]),
    R('Fuel', ['Sets enemies on fire.', D => { D.burn = 10; }], ['Leaves a burning patch on the floor.', D => { D.patch = 56; }], ['Every rocket explodes three times.', D => { D.echo = 2; }])
  ],
  laser: [
    R('Prism', ['Goes through one enemy.', D => { D.pierce = 1; }], ['Goes through every enemy.', D => { D.pierce = 99; }], ['Fires five beams at once.', D => { more(D, 4, .13); D.dmg *= .7; }]),
    R('Mirror', ['Bounces off walls twice.', D => { D.hop = 2; }], ['Bounces four times.', D => { D.hop = 4; }], ['Bounces eight times, turns towards an enemy each time and gets stronger.', D => { D.hop = 8; D.seek = true; }]),
    R('Overcharge', ['Hits 30% harder.', D => { D.dmg *= 1.3; }], ['Fires 40% faster.', D => { D.cd *= .6; }], ['Every bolt explodes.', D => { D.splash = 78; }])
  ],
  sticky: [
    R('Handful', ['Throws two bombs.', D => { more(D, 1, .2); D.dmg *= .8; }], ['Throws three, twice as far.', D => { more(D, 1, .2); D.range *= 2; }], ['Throws seven.', D => { more(D, 4, .17); D.dmg *= .85; }]),
    R('Short fuse', ['Explodes after one second.', D => { D.fuse = 1; }], ['Hits 50% harder.', D => { D.dmg *= 1.5; }], ['Every bomb explodes three times.', D => { D.echo = 2; }]),
    R('Shrapnel', ['Bursts into six shards.', D => { D.shard = 6; }], ['Bursts into twelve shards.', D => { D.shard = 12; }], ['The shards explode too.', D => { D.shardBoom = true; }])
  ],
  rail: [
    R('Drill', ['Goes through two enemies.', D => { D.pierce = 2; }], ['Goes through every enemy.', D => { D.pierce = 99; }], ['Gets 40% stronger with every enemy it goes through, and cuts a much wider path.', D => { D.grow = 1.4; D.r = 22; }]),
    R('Splinter', ['Bursts into five shards when it hits.', D => { D.shard = 5; }], ['Bursts into ten shards.', D => { D.shard = 10; }], ['The shards explode too.', D => { D.shardBoom = true; }]),
    R('Autoloader', ['Reloads 40% faster.', D => { D.rl *= .6; }], ['Fires 40% faster.', D => { D.cd *= .6; }], ['Fires three slugs at once and never reloads.', D => { more(D, 2, .09); D.dmg *= .75; D.mag = 0; }])
  ],
  plasma: [
    R('Ball lightning', ['Zaps two enemies as it flies past.', D => { D.storm = 2; }], ['Zaps five.', D => { D.storm = 5; }], ['Flies slowly through everything and zaps all enemies around it.', D => { D.storm = 14; D.pierce = 99; D.speed *= .55; D.range *= .8; }]),
    R('Black hole', ['The explosion pulls enemies in.', D => { D.gulp = 170; }], ['Pulls them from farther away.', D => { D.gulp = 260; }], ['Leaves a black hole that holds enemies together, then explodes again.', D => { D.gulp = 330; D.hole = true; }]),
    R('Split', ['A third bigger explosion.', D => { D.splash *= 1.33; }], ['Breaks into four small balls.', D => { D.bits = 4; }], ['Breaks into seven, and each of those breaks into two more.', D => { D.bits = 7; D.bits2 = 2; }])
  ],
  harpoon: [
    R('Chain', ['Flies farther and hits harder.', D => { D.range = 540; D.dmg *= 1.6; }], ['Goes through one enemy and drags in two.', D => { D.drag = 2; }], ['Drags in everything in its path.', D => { D.drag = 99; }]),
    R('Leap', ['Reloads a third faster.', D => { D.rl *= .67; }], ['Speared enemies take 30% more damage for 4 seconds.', D => { D.weak = 4; }], ['Pulls you to the enemy instead. You land blade first and hit everything around you.', D => { D.leap = true; }]),
    R('Live wire', ['Shocks the speared enemy and two others.', D => { D.zap = 2; }], ['Shocks six others.', D => { D.zap = 6; }], ['Fires five harpoons at once.', D => { more(D, 4, .16); }])
  ],
  tar: [
    R('Fire', ['Bigger puddles.', D => { D.pool = 98; }], ['Hot tar: it hurts enemies who stand in it.', D => { D.sting = 9; }], ['The tar burns by itself.', D => { D.lit = true; }]),
    R('Hard tar', ['Puddles last longer, and you can have five.', D => { D.time = 19; D.most = 5; }], ['Loads 40% faster.', D => { D.rl *= .6; }], ['After a moment the tar sets hard. It holds enemies in place, and they take 30% more damage.', D => { D.set = true; }]),
    R('Flood', ['Throws two blobs at once.', D => { more(D, 1, .4); D.most += 2; }], ['Throws four.', D => { more(D, 2, .35); D.most += 4; }], ['You leave a trail of tar wherever you walk.', D => { D.trail = true; }])
  ],
  mine: [
    R('Minefield', ['Drops two at once.', D => { more(D, 1, 0); D.most = 10; }], ['Drops four at once, and up to 20 can lie there.', D => { more(D, 2, 0); D.most = 20; }], ['Mines drop by themselves while you walk, whatever weapon you are using.', D => { D.auto = true; }]),
    R('Big charge', ['A third bigger explosion.', D => { D.splash *= 1.33; }], ['Hits twice as hard.', D => { D.dmg *= 2; }], ['Every mine bursts into ten shards.', D => { D.shard = 10; }]),
    R('Cold mines', ['Slows everyone it hits.', D => { D.ice = 3; }], ['Pulls enemies in before it explodes.', D => { D.gulp = 210; }], ['Freezes everyone it hits solid.', D => { D.freeze = 1; }])
  ],
  shock: [
    R('Quake', ['Reaches a third farther.', D => { D.range *= 1.33; }], ['Hits 50% harder.', D => { D.dmg *= 1.5; }], ['Sends out three waves, one after another.', D => { D.echo = 2; }]),
    R('Heartbeat', ['Reloads a third faster.', D => { D.rl *= .67; }], ['Reloads another third faster.', D => { D.rl *= .67; }], ['Goes off by itself every two seconds, whatever weapon you are using.', D => { D.auto = true; }]),
    R('Static', ['Stuns enemies for a moment.', D => { D.stun = .7; }], ['Stuns them for longer.', D => { D.stun = 1.5; }], ['Every enemy it hits strikes two others with lightning.', D => { D.zap = 2; }])
  ],
  coil: [
    R('Network', ['Set up three coils.', D => { D.most = 3; D.rl *= .7; }], ['Set up five, and they reach farther.', D => { D.most = 5; D.range *= 1.3; D.rl *= .7; }], ['Lightning runs from coil to coil and hurts everyone who walks through it.', D => { D.link = true; }]),
    R('High voltage', ['Zaps two enemies at once.', D => { D.arcs = 2; }], ['Zaps almost twice as often.', D => { D.every *= .55; }], ['Zaps every enemy in reach.', D => { D.arcs = 20; }]),
    R('Outpost', ['Coils repair you while you stand near them.', D => { D.mend = 4; }], ['They repair twice as fast, teammates too.', D => { D.mend = 8; }], ['Coils launch homing missiles.', D => { D.rack = true; }])
  ]
};
export const RUN_WEAPONS = Object.keys(ROUTES);
export const FOUND = {
  saw: 'Close range. Never needs to reload.', gun: 'Fires quickly at any range.', shotgun: 'A wide blast. Best up close.', cannon: 'Hold fire to throw farther. Flies over walls.', flame: 'Burns everything in front of you.', arc: 'Locks on to an enemy and jumps to the next.', gatling: 'A storm of bullets. Not very accurate.', rocket: 'Explodes on impact.',
  laser: 'Strong bolts with a very long range.', sticky: 'Stick to an enemy and explode after 2 seconds.', rail: 'Long range and very high damage.', plasma: 'A slow ball of energy with a large blast.', harpoon: 'Spears an enemy and drags it towards you.', tar: 'Hold fire to throw farther. Tar slows enemies.', mine: 'Dropped behind you. Explodes when an enemy comes near.', shock: 'Hits every enemy around you.', coil: 'Stands on the floor and zaps enemies who come near.'
};

/* ---------- upgrades for everything you carry ---------- */
// max: how often you can take it. rare: comes up less often. text can differ for every time you take it.
export const EXTRA = {
  armor: { name: 'Armor', max: 6, text: '25 more health, and repairs you by 25.' }, shield: { name: 'Shield', max: 6, text: '15 more shield. It recharges on its own.' }, power: { name: 'Power', max: 8, text: 'You do 15% more damage.' },
  speed: { name: 'Legs', max: 4, text: 'You walk 8% faster.' }, reload: { name: 'Loader', max: 5, text: 'All your weapons reload 15% faster.' }, rate: { name: 'Motor', max: 6, text: 'All your weapons fire 12% faster.' },
  wide: { name: 'Big bang', max: 4, text: 'All your explosions are 18% bigger.' }, leech: { name: 'Scrapper', max: 3, text: 'Every enemy you destroy repairs you a little.' },
  twin: { name: 'Twin barrels', max: 3, rare: 1, text: 'Everything that shoots or throws fires one more shot. Other weapons hit 35% harder.' },
  crit: { name: 'Weak spots', max: 5, text: '8% more of your hits do three times the damage.' },
  burn: { name: 'Hot rounds', max: 3, text: 'All your hits set enemies on fire. Each step burns hotter.' }, cold: { name: 'Coolant', max: 2, text: ['All your hits slow enemies down.', 'Enemies you slow down take 25% more damage.'] },
  zap: { name: 'Sparks', max: 3, text: ['Every ninth hit strikes three enemies with lightning.', 'Every sixth hit strikes four.', 'Every third hit strikes five.'] },
  bang: { name: 'Fuel leak', max: 3, text: ['A quarter of the enemies you destroy explode.', 'Half of them explode.', 'All of them explode.'] },
  blades: { name: 'Blades', max: 5, text: 'One more blade circles around you.' }, drone: { name: 'Drone', max: 5, rare: 1, text: 'One more drone flies with you and shoots at enemies.' },
  rack: { name: 'Missile rack', max: 4, rare: 1, text: 'Launches one more homing missile every four seconds.' },
  frenzy: { name: 'Frenzy', max: 2, text: 'Every enemy you destroy makes you fire faster for a few seconds.' }, rage: { name: 'Last stand', max: 2, text: 'You do 50% more damage while your health is below half.' },
  wave: { name: 'Overload', max: 2, text: 'When your shield breaks, a shockwave throws everyone back.' }, spare: { name: 'Spare mech', max: 2, rare: 1, text: 'The next time you are destroyed, you get straight back up.' },
  supply: { name: 'Supplies', max: 2, text: ['Every 24 enemies you destroy give you one more special.', 'Every 12 enemies are enough.'] },
  thorn: { name: 'Spikes', max: 3, text: 'Enemies that bite or run into you are hurt badly.' }, first: { name: 'First strike', max: 2, text: 'You do 60% more damage to enemies that are not hurt yet.' },
  exec: { name: 'Finisher', max: 3, text: ['Your hits destroy anything below 8% health at once, except bosses.', 'Below 14% health.', 'Below 20% health.'] }, far: { name: 'Long shot', max: 3, text: 'Up to 20% more damage to enemies that are far away.' },
  close: { name: 'Point blank', max: 3, text: '25% more damage to enemies right next to you.' }, braced: { name: 'Braced', max: 2, text: 'You do 30% more damage while you stand still.' },
  mortar: { name: 'Shoulder mortar', max: 4, rare: 1, text: 'Drops one more grenade into the thickest crowd every three seconds.' }, static: { name: 'Static', max: 3, text: 'Walking charges you up. Every few steps, lightning strikes the enemies nearest to you.' },
  streak: { name: 'Streak', max: 2, text: 'Every enemy you destroy adds 1% damage until the room is over, up to 30%.' }, scav: { name: 'Scavenger', max: 2, text: 'Enemies drop repair kits more than twice as often.' },
  trail: { name: 'Afterburner', mech: 'scout', max: 1, text: 'You leave a trail of fire while Speed Boost is on.' }, bull: { name: 'Battering ram', mech: 'scout', max: 2, text: ['You run enemies over while Speed Boost is on.', 'You hit them twice as hard.'] },
  salvo: { name: 'Salvo', mech: 'hunter', max: 2, text: ['Homing Missile fires three missiles.', 'It fires six.'] }, warhead: { name: 'Big warhead', mech: 'hunter', max: 1, text: 'Your Homing Missile hits twice as hard, and its explosion is twice as big.' },
  mirror: { name: 'Mirror', mech: 'tank', max: 1, text: 'Full Shield throws everything that hits it back at whoever fired it.' }, discharge: { name: 'Discharge', mech: 'tank', max: 2, text: ['When Full Shield ends, it throws everyone back and hurts them.', 'The shockwave is twice as strong.'] }
};
// Gold upgrades. Each one needs two others first.
export const GOLD = {
  wildfire: { name: 'Wildfire', needs: ['burn', 'bang'], text: 'Fire spreads from every burning enemy to those next to it.' }, shatter: { name: 'Shatter', needs: ['cold', 'crit'], text: 'Slowed enemies freeze solid after a few hits, and hits on frozen enemies always do triple damage.' },
  storm: { name: 'Storm front', needs: ['zap', 'shield'], text: 'Every second, lightning strikes the six enemies nearest to you.' }, airforce: { name: 'Air force', needs: ['drone', 'rack'], text: 'Your drones launch missiles too.' },
  grinder: { name: 'Grinder', needs: ['blades', 'power'], text: 'Your circling blades are twice as big and cut three times as hard.' }, limits: { name: 'No limits', needs: ['frenzy', 'rate'], text: 'Frenzy lasts twice as long and has no upper limit.' },
  porcupine: { name: 'Porcupine', needs: ['thorn', 'armor'], text: 'Every time you are hit, spikes fly out in all directions.' }, battery: { name: 'Battery', needs: ['mortar', 'rack'], text: 'Your mortar also drops a grenade on five other enemies.' },
  dynamo: { name: 'Dynamo', needs: ['static', 'speed'], text: 'Static strikes ten enemies, much harder, and stuns them.' }, rampage: { name: 'Rampage', needs: ['streak', 'power'], text: 'Streak has no upper limit, and half of it stays when you enter the next room.' },
  boomers: { name: 'Everything explodes', needs: ['twin', 'wide'], text: 'One in six of your hits sets off an explosion.' }, juggernaut: { name: 'Juggernaut', needs: ['armor', 'leech'], text: 'You do 1% more damage for every 3 health you have.' }
};

// Pairs. Each one needs two weapons with at least two steps each, and works for as long as you carry both.
export const DUO = {
  ground: { name: 'Burning ground', guns: ['flame', 'tar'], text: 'Your flames leave burning patches under the enemies they hit.' }, grid: { name: 'Power grid', guns: ['arc', 'coil'], text: 'Whenever you fire the Lightning Gun, all your coils strike three enemies each.' },
  hook: { name: 'Meat hook', guns: ['harpoon', 'saw'], text: 'Enemies you drag in are sawed the moment they reach you.' }, both: { name: 'Both hands', guns: ['gun', 'gatling'], text: 'The one you are not using fires at the nearest enemy by itself.' },
  bombs: { name: 'Special delivery', guns: ['rocket', 'sticky'], text: 'Every rocket leaves Sticky Bombs on the two enemies nearest to where it lands.' }, layer: { name: 'Minelayer', guns: ['cannon', 'mine'], text: 'Every grenade leaves two mines where it lands.' },
  thunder: { name: 'Thunder shells', guns: ['shotgun', 'shock'], text: 'Every shotgun blast also sends out a shockwave.' }, lance: { name: 'Lance', guns: ['laser', 'rail'], text: 'Every fifth laser bolt comes with a railgun slug that goes through everyone.' },
  ball: { name: 'Thunderball', guns: ['plasma', 'arc'], text: 'Plasma strikes up to eight enemies with lightning where it lands.' }, tracer: { name: 'Tracer', guns: ['gun', 'laser'], text: 'Every eighth bullet comes with a laser beam that goes through everyone.' },
  butcher: { name: 'Butcher', guns: ['saw', 'shotgun'], text: 'Destroying an enemy with either one loads your Shotgun at once and repairs you by 3.' }, after: { name: 'Aftershock', guns: ['mine', 'shock'], text: 'Every mine that explodes sends out a shockwave.' },
  conductor: { name: 'Conductor', guns: ['rail', 'coil'], text: 'Lightning strikes four others around every enemy your Railgun hits.' }, pit: { name: 'Tar pit', guns: ['tar', 'harpoon'], text: 'Speared enemies drip tar, and the Harpoon hits enemies in tar twice as hard.' },
  ringfire: { name: 'Ring of fire', guns: ['flame', 'rocket'], text: 'Every rocket leaves a ring of fire where it lands.' }, belt: { name: 'Grenade belt', guns: ['cannon', 'gatling'], text: 'Every fifteenth bullet of the Gatling Gun is a grenade.' },
  gravity: { name: 'Gravity bombs', guns: ['sticky', 'plasma'], text: 'Sticky Bombs pull everyone in and then explode a second time.' }
};
export const paired = (up, id) => !!up.x[id] && DUO[id].guns.every(q => up.w[q]);

// Final forms. Each needs a weapon with two finished routes, and works for as long as you carry it. There are two for every weapon,
// and you can only have one of them. The first adds something of its own (server/run.js), the second changes the weapon itself: fn.
export const APEX = {
  top_saw: { name: 'Sawmill', gun: 'saw', text: 'Six more blades fly around you in a wide ring, whatever weapon you are using.' }, top_gun: { name: 'Bullet storm', gun: 'gun', text: 'Every enemy destroyed by your bullets bursts into ten more bullets.' },
  top_shotgun: { name: 'Full circle', gun: 'shotgun', text: 'Every shot also fires 24 pellets in all directions.' }, top_cannon: { name: 'Barrage', gun: 'cannon', text: 'Six more explosions follow wherever a grenade lands.' },
  top_flame: { name: 'Fire breather', gun: 'flame', text: 'Also throws balls of fire that explode and set the floor on fire.' }, top_arc: { name: 'Thunderstorm', gun: 'arc', text: 'While you fire, lightning strikes five enemies anywhere in the room, twice a second.' },
  top_gatling: { name: 'Lead rain', gun: 'gatling', text: 'Every bullet that hits flies on to the next enemy.' }, top_rocket: { name: 'Air strike', gun: 'rocket', text: 'Every third shot calls in a line of explosions right across the room.' },
  top_laser: { name: 'Kaleidoscope', gun: 'laser', text: 'Every bolt that hits an enemy breaks into four long beams.' }, top_sticky: { name: 'Epidemic', gun: 'sticky', text: 'Every enemy caught in an explosion gets a bomb of its own.' },
  top_rail: { name: 'Executioner', gun: 'rail', text: 'Every hit explodes, and destroys anything below 40% health at once. Bosses take 60% more instead.' }, top_plasma: { name: 'Small sun', gun: 'plasma', text: 'A small sun circles around you and burns everything it touches.' },
  top_harpoon: { name: 'Whaler', gun: 'harpoon', text: 'Every shot also spears the six enemies nearest to you.' }, top_tar: { name: 'Volcano', gun: 'tar', text: 'Every two seconds your puddles erupt and throw burning tar around.' },
  top_mine: { name: 'Chain reaction', gun: 'mine', text: 'Every enemy you destroy, with any weapon, leaves a mine behind.' }, top_shock: { name: 'Aftershocks', gun: 'shock', text: 'Every enemy it hits sends out a smaller shockwave of its own.' },
  top_coil: { name: 'Human coil', gun: 'coil', text: 'You are a coil too: lightning strikes the six enemies nearest to you all the time.' },
  alt_saw: { name: 'Buzzsaw', gun: 'saw', text: 'Cuts all around you, reaches much farther and is almost twice as fast. A thrown saw becomes four.', fn: D => { D.cd *= .55; if (D.kind === 'blade') { D.n = 4; D.fan = 1.1; D.range *= 1.2; } else { D.cone = Math.PI; D.range *= 1.4; } } },
  alt_gun: { name: 'Elephant gun', gun: 'gun', text: 'Fires more slowly, but every bullet hits four times as hard and goes through everyone.', fn: D => { D.cd *= 1.8; D.dmg *= 4; D.pierce = 99; D.r = 10; D.fat = 2.6; } },
  alt_shotgun: { name: 'Slug', gun: 'shotgun', text: 'All pellets become one huge slug. It flies more than twice as far, hits as hard as all of them and goes through everyone.', fn: D => { D.dmg *= D.n * 1.1; D.n = 1; D.fan = 0; D.range *= 2.4; D.pierce = 99; D.r = 14; D.fat = 4; } },
  alt_cannon: { name: 'Big one', gun: 'cannon', text: 'Grenades hit two and a half times as hard, and their explosions are almost twice as big.', fn: D => { D.dmg *= 2.5; D.splash *= 1.8; } },
  alt_flame: { name: 'Blue flame', gun: 'flame', text: 'Burns more than twice as hot and reaches a third farther.', fn: D => { D.dmg *= 2.3; D.range *= 1.35; D.burn = Math.max(D.burn || 0, 24); D.blue = true; } },
  alt_arc: { name: 'High tension', gun: 'arc', text: 'Reaches half as far again, hits twice as hard and stuns everyone it touches.', fn: D => { D.dmg *= 2; D.range *= 1.5; D.stun = .35; } },
  alt_gatling: { name: 'Hot lead', gun: 'gatling', text: 'Bullets hit twice as hard, fly straighter and set enemies on fire.', fn: D => { D.dmg *= 2; D.spread *= .4; D.burn = 22; D.fat = 1.8; } },
  alt_rocket: { name: 'Conveyor belt', gun: 'rocket', text: 'Fires twice as fast and never reloads.', fn: D => { D.mag = 0; D.cd *= D.nuke ? 1.8 : .5; } },
  alt_laser: { name: 'Searchlight', gun: 'laser', text: 'Bolts are three times as wide, hit 40% harder and go through everyone.', fn: D => { D.dmg *= 1.4; D.r = 16; D.pierce = 99; D.fat = 3; } },
  alt_sticky: { name: 'Satchel charge', gun: 'sticky', text: 'Bombs hit more than twice as hard and pull everyone in when they explode.', fn: D => { D.dmg *= 2.3; D.splash *= 1.35; D.gulp = 230; } },
  alt_rail: { name: 'Volley', gun: 'rail', text: 'Fires four more slugs with every shot.', fn: D => { more(D, 4, .07); D.dmg *= .8; } },
  alt_plasma: { name: 'Overflow', gun: 'plasma', text: 'Fires two and a half times as fast, with three times the magazine.', fn: D => { D.cd *= .4; D.mag *= 3; } },
  alt_harpoon: { name: 'Power winch', gun: 'harpoon', text: 'Loads and fires twice as fast, and hits more than twice as hard.', fn: D => { D.cd *= .5; D.rl *= .5; D.dmg *= 2.2; } },
  alt_tar: { name: 'Black lake', gun: 'tar', text: 'Puddles are much bigger, last twice as long, and hurt everyone who stands in them.', fn: D => { D.pool *= 1.7; D.time *= 2; D.most += 3; D.sting = Math.max(D.sting || 0, 22); D.dmg *= 2; } },
  alt_mine: { name: 'Crawling mines', gun: 'mine', text: 'Your mines have legs. They run to the nearest enemy and explode.' },
  alt_shock: { name: 'Earthquake', gun: 'shock', text: 'Reaches half as far again, hits 70% harder and stuns everyone.', fn: D => { D.range *= 1.5; D.dmg *= 1.7; D.stun = Math.max(D.stun || 0, 1.5); } },
  alt_coil: { name: 'Power plant', gun: 'coil', text: 'Coils zap more than twice as often and reach much farther. You can have one more.', fn: D => { D.every *= .42; D.range *= 1.4; D.most++; } }
};
export const crowned = (up, id) => !!up.x[id] && !!up.w[APEX[id].gun], ripe = w => !!w && w.slice(0, 3).filter(n => n > 2).length > 1;

// Bargains: something strong at a price. You can have each of them once.
export const PACT = {
  glass: { name: 'Glass cannon', text: 'You do 60% more damage, but you have a third less health.' }, weight: { name: 'Dead weight', text: '90 more health, but you walk 15% slower.' },
  heat: { name: 'Overheated', text: 'You fire 40% faster, but reloading takes 50% longer.' }, hunger: { name: 'Hunger', text: 'Every enemy you destroy repairs you by 4, but you are no longer repaired between rooms.' },
  core: { name: 'Open core', text: 'Every enemy you destroy explodes, but you have no shield.' }, magnet: { name: 'Target', text: 'One more card to choose from every time, but 30% more enemies.' }
};

export const MORE = { ...EXTRA, ...GOLD, ...PACT, ...DUO, ...APEX }; // everything that is not a step of a weapon
export const newUp = (mech = '') => ({ m: mech, w: { gun: [0, 0, 0] }, x: {} });
export const speedOf = up => (1 + .08 * (up?.x.speed || 0)) * (up?.x.weight ? .85 : 1);
export const might = up => (1 + .15 * (up?.x.power || 0)) * (up?.x.glass ? 1.6 : 1);
const EVEN = { harpoon: 2.3, shock: 1.9, flame: 1.35, arc: 1.25, sticky: 1.4, rocket: 1.3, gun: 1.2, mine: 1.69, rail: 1.35, laser: 1.15, tar: 1.82, coil: 1.35, saw: 1.3 }; // so that every weapon is worth picking here
const LOBS = { shot: 1, lob: 1, blade: 1, mine: 1 };

// Your own version of a weapon, with everything you picked for it.
export function tune(id, up) {
  const D = { ...WEAPONS[id] }, x = up.x, w = up.w[id] || []; if (id === 'harpoon') D.drag = 1;
  for (let r = 0; r < 3; r++) for (let n = 0; n < (w[r] || 0); n++) ROUTES[id][r].fn[n](D); if (x['alt_' + id]) APEX['alt_' + id].fn?.(D);
  D.dmg *= (EVEN[id] || 1) * might(up) * 1.2 ** (w[3] || 0); if (D.rl) D.rl *= .85 ** (x.reload || 0); D.cd *= .89 ** (x.rate || 0); if (D.every) D.every *= .89 ** (x.rate || 0);
  if (x.twin) { if (LOBS[D.kind]) { more(D, x.twin, { rocket: .13, sticky: .17, cannon: .2, tar: .35, harpoon: .16, saw: .5 }[id] || .06); if (id !== 'shotgun') D.dmg *= .82 ** x.twin; } else D.dmg *= 1.35 ** x.twin; }
  if (x.heat) { D.cd *= .71; if (D.rl) D.rl *= 1.5; } const k = 1 + .18 * (x.wide || 0); if (D.splash) D.splash *= k; if (D.pool) D.pool *= k; if (D.patch) D.patch *= k; if (id === 'shock') D.range *= k; return D;
}
export const kit = up => Object.fromEntries(Object.keys(up.w).map(id => [id, tune(id, up)]));
// How long until the next bullet, for a gun that speeds up. heat: 0 to 1
export const pace = (D, heat) => D.cd / (1 + ((D.rev || 1) - 1) * heat), warm = (heat, on, dt) => Math.max(0, Math.min(1, heat + (on ? dt / 2 : -dt / .8)));
export const steps = up => Object.values(up.w).flat().reduce((a, b) => a + b, 0) + Object.values(up.x).reduce((a, b) => a + b, 0);

/* ---------- the cards ---------- */
export function options(up) {
  const L = [], own = Object.keys(up.w); if (own.length < HANDS) for (const id of RUN_WEAPONS) if (!up.w[id]) L.push({ k: 'weapon', id, v: Object.values(DUO).some(D => D.guns.includes(id) && D.guns.some(q => up.w[q])) ? 1 : .45 });
  for (const id of own) { const w = up.w[id]; let all = true; for (let r = 0; r < 3; r++) { const n = w[r]; if (n > 2) continue; all = false; L.push({ k: 'route', id, r, n: n + 1, v: [1.3, 2.6, 4.2][n], top: n > 1 }); } if (all) L.push({ k: 'route', id, r: 3, n: (w[3] || 0) + 1, v: 1 }); }
  for (const [id, E] of Object.entries(EXTRA)) { const n = up.x[id] || 0; if (n < E.max && (!E.mech || E.mech === up.m)) L.push({ k: 'extra', id, n: n + 1, v: E.rare ? .4 : n ? .75 : .5, top: !!E.rare }); }
  for (const [id, G] of Object.entries(GOLD)) if (!up.x[id] && G.needs.every(q => up.x[q])) L.push({ k: 'gold', id, n: 1, v: 3, top: true });
  for (const [id, D] of Object.entries(DUO)) if (!up.x[id] && D.guns.every(q => up.w[q]?.reduce((a, b) => a + b, 0) > 1)) L.push({ k: 'duo', id, n: 1, v: 4, top: true });
  for (const [id, A] of Object.entries(APEX)) if (!up.x['top_' + A.gun] && !up.x['alt_' + A.gun] && ripe(up.w[A.gun])) L.push({ k: 'apex', id, n: 1, v: 6, top: true }); return L;
}
export function apply(up, o) {
  if (o.k === 'swap') { up.w = Object.fromEntries(Object.entries(up.w).map(([id, w]) => id === o.old ? [o.id, [...o.lv]] : [id, w])); for (const id in DUO) if (up.x[id] && !paired(up, id)) delete up.x[id]; for (const id in APEX) if (up.x[id] && !crowned(up, id)) delete up.x[id]; return; }
  if (o.k === 'first') up.w = { [o.id]: [0, 0, 0] }; else if (o.k === 'weapon') up.w[o.id] = [0, 0, 0]; else if (o.k === 'route') up.w[o.id][o.r] = (up.w[o.id][o.r] || 0) + (o.two ? 2 : 1); else up.x[o.id] = (up.x[o.id] || 0) + 1;
}
// Three to choose from. type: '' any, 'first' the weapon you start with, 'gold' only strong ones, 'swap' trade in a weapon.
export function deal(up, type = '', n = 3, rnd = Math.random) {
  const pick = a => a.splice(Math.floor(rnd() * a.length), 1)[0], out = [], own = Object.keys(up.w); if (type === 'first') { const a = [...FIRST]; return Array.from({ length: n }, () => ({ k: 'first', id: pick(a) })); }
  if (type === 'pact') { const a = Object.keys(PACT).filter(id => !up.x[id]); while (out.length < n && a.length) out.push({ k: 'pact', id: pick(a), n: 1 }); return out; }
  if (type === 'swap') { const a = RUN_WEAPONS.filter(id => !up.w[id]), sum = id => up.w[id].reduce((s, q) => s + q, 0), old = [...own].sort((p, q) => sum(p) - sum(q)); return Array.from({ length: n }, (_, i) => { const from = old[i % old.length], lv = [0, 0, 0]; for (let k = Math.min(9, sum(from) + 1); k > 0; k--) { const r = [0, 1, 2].filter(r => lv[r] < 3).sort((p, q) => lv[q] - lv[p]); lv[r[rnd() < .6 ? 0 : Math.floor(rnd() * r.length)]]++; } return { k: 'swap', id: pick(a), old: from, lv }; }); }
  if (type === 'bench') { // two steps at once for a weapon you carry
    const R = own.flatMap(id => [0, 1, 2].filter(r => up.w[id][r] < 2).map(r => ({ k: 'route', id, r, n: up.w[id][r] + 2, two: 1 }))), M = own.flatMap(id => [0, 1, 2].filter(r => up.w[id][r] === 2).map(r => ({ k: 'route', id, r, n: 3 }))); while (out.length < n && (R.length || M.length)) out.push(pick(R.length ? R : M)); for (const id of own) if (out.length < n) out.push({ k: 'route', id, r: 3, n: (up.w[id][3] || 0) + 2, two: 1 }); return out;
  }
  let L = options(up); if (type === 'gun') L = L.filter(o => o.k === 'weapon'); const take = P => { let t = rnd() * P.reduce((s, o) => s + o.v, 0), o = P[P.length - 1]; for (const q of P) if ((t -= q.v) <= 0) { o = q; break; } out.push(o); L = L.filter(q => q !== o); const two = o.k === 'apex' && L.find(q => q.k === 'apex' && APEX[q.id].gun === APEX[o.id].gun); if (two) { L = L.filter(q => q !== two); if (out.length >= n && n > 1) out.shift(); if (out.length < n) out.push(two); } }; // both final forms of a weapon come together
  if (type === 'gold') while (out.length < n && L.some(o => o.top)) take(L.filter(o => o.top)); const guns = L.filter(o => o.k === 'weapon'); if (type !== 'gold' && guns.length && steps(up) > 1) take(guns); // weapons come up until your hands are full
  const own2 = L.filter(o => o.k === 'route' && o.r < 3); if (type === '' && n > 2 && own2.length && rnd() < .35) take(own2); // a third of the time one card is certain to be for a weapon you carry
  while (out.length < n && L.length) take(L.filter(o => o.k !== 'weapon').length ? L.filter(o => o.k !== 'weapon') : L); return out.map(({ v, top, ...o }) => o);
}
export const label = o => { // the words on a card. n: which step, of: how many there are
  const W = WEAPONS[o.id]; if (o.k === 'first') return { name: W.name, sub: 'First weapon', text: FOUND[o.id] }; if (o.k === 'weapon') return { name: W.name, sub: 'New weapon', text: FOUND[o.id] };
  if (o.k === 'swap') return { name: W.name, sub: 'Trade', text: 'Replaces your ' + WEAPONS[o.old].name + '. Comes with ' + o.lv.reduce((a, b) => a + b, 0) + ' upgrades: ' + o.lv.map((n, r) => n ? ROUTES[o.id][r].name + ' ' + n : '').filter(Boolean).join(', ') + '.' };
  if (o.k === 'pact') return { name: PACT[o.id].name, sub: 'Bargain', text: PACT[o.id].text, pact: true };
  if (o.k === 'apex') return { name: APEX[o.id].name, sub: 'Final form: ' + WEAPONS[APEX[o.id].gun].name, text: APEX[o.id].text, gold: true, apex: true };
  if (o.k === 'duo') return { name: DUO[o.id].name, sub: DUO[o.id].guns.map(q => WEAPONS[q].name).join(' + '), text: DUO[o.id].text, gold: true };
  if (o.k === 'gold') return { name: GOLD[o.id].name, sub: GOLD[o.id].needs.map(q => EXTRA[q].name).join(' + '), text: GOLD[o.id].text, gold: true }; if (o.k === 'extra') { const E = EXTRA[o.id]; return { name: E.name, sub: 'Works on everything', text: Array.isArray(E.text) ? E.text[o.n - 1] : E.text, n: o.n, of: E.max }; }
  if (o.r > 2) return { name: 'Master', sub: W.name, text: o.two ? 'Hits 44% harder.' : 'Hits 20% harder. You can take this as often as you like.', n: 0 }; const Q = ROUTES[o.id][o.r]; return { name: Q.name, sub: W.name + (o.two ? ', two steps' : ''), text: (o.two ? Q.steps[o.n - 2] + ' ' : '') + Q.steps[o.n - 1], n: o.n, of: 3, gold: o.n > 2 };
};

/* ---------- enemies ---------- */
// cost: how much of a room's budget it takes. from: the room it first turns up in, counted through all sectors. most: how many at once
export const WILD = {
  crawler: { name: 'Crawler', hp: 28, speed: 136, turn: 5, r: 16, dmg: 4, cost: 1, from: 1 },
  gunner: { name: 'Gunner', hp: 44, speed: 92, turn: 3.4, r: 20, dmg: 5, cost: 2, from: 1, most: 5 },
  bomber: { name: 'Bomb carrier', hp: 60, speed: 96, turn: 3, r: 22, dmg: 28, cost: 2.5, from: 2, most: 6 },
  jumper: { name: 'Jumper', hp: 50, speed: 90, turn: 4, r: 19, dmg: 11, cost: 2.5, from: 3, most: 5 },
  guard: { name: 'Shield carrier', hp: 80, shield: 80, speed: 62, turn: 1.6, r: 28, dmg: 5, cost: 4.5, from: 4, most: 3 },
  ram: { name: 'Ram', hp: 105, speed: 80, turn: 2.4, r: 26, dmg: 14, cost: 4, from: 5, most: 3 },
  mortar: { name: 'Mortar', hp: 70, speed: 58, turn: 2, r: 23, dmg: 11, cost: 4, from: 7, most: 3 },
  carrier: { name: 'Carrier', hp: 130, speed: 58, turn: 1.8, r: 30, dmg: 6, cost: 5.5, from: 8, most: 3 },
  mechanic: { name: 'Mechanic', hp: 58, speed: 104, turn: 4, r: 19, dmg: 0, cost: 4, from: 9, most: 2 },
  sniper: { name: 'Sniper', hp: 46, speed: 72, turn: 2.6, r: 20, dmg: 16, cost: 4, from: 10, most: 3 },
  burner: { name: 'Burner', hp: 80, speed: 62, turn: 2.2, r: 23, dmg: 9, cost: 4, from: 6, most: 2 },
  wasp: { name: 'Wasp', hp: 22, speed: 128, turn: 6, r: 15, dmg: 4, cost: 1.8, from: 5, most: 6, fly: true },
  roller: { name: 'Roller', hp: 72, speed: 235, turn: 0, r: 22, dmg: 9, cost: 3, from: 4, most: 3 },
  layer: { name: 'Mine layer', hp: 64, speed: 112, turn: 4, r: 20, dmg: 12, cost: 3.5, from: 8, most: 2 },
  booster: { name: 'Booster', hp: 62, speed: 84, turn: 3, r: 20, dmg: 0, cost: 4, from: 11, most: 2 },
  flak: { name: 'Flak gun', hp: 84, speed: 56, turn: 2, r: 24, dmg: 6, cost: 4.5, from: 12, most: 2 },
  digger: { name: 'Digger', hp: 1900, speed: 70, turn: 1.4, r: 46, dmg: 16, boss: true }, magnet: { name: 'Magnet', hp: 2100, speed: 42, turn: 1, r: 50, dmg: 12, boss: true },
  foreman: { name: 'Foreman', hp: 3300, speed: 62, turn: 1.1, r: 56, dmg: 13, boss: true },
  rival: { name: 'Rival', hp: 1050, speed: 128, turn: 5, r: 26, dmg: 7, boss: true },
  courier: { name: 'Courier', hp: 95, speed: 178, turn: 6, r: 20, dmg: 0 },
  crusher: { name: 'Crusher', hp: 2300, speed: 78, turn: 1.1, r: 54, dmg: 24, boss: true },
  hive: { name: 'Hive', hp: 2300, speed: 46, turn: 1, r: 52, dmg: 8, boss: true },
  tower: { name: 'Lighthouse', hp: 1700, speed: 0, turn: 0, r: 48, dmg: 9, boss: true }, pylon: { name: 'Generator', hp: 150, speed: 0, turn: 0, r: 24, dmg: 0, part: true },
  furnace: { name: 'Furnace', hp: 2200, speed: 44, turn: 1, r: 52, dmg: 9, boss: true },
  engine: { name: 'Freight Train', hp: 1500, speed: 150, turn: 0, r: 40, dmg: 18, boss: true }, wagon: { name: 'Wagon', hp: 330, speed: 0, turn: 0, r: 31, dmg: 7, part: true },
  hammer: { name: 'Hammer', hp: 1250, speed: 92, turn: 1.6, r: 40, dmg: 20, boss: true }, needle: { name: 'Needle', hp: 950, speed: 84, turn: 2, r: 32, dmg: 14, boss: true }
};
export const BOSSES = { crusher: { name: 'Crusher', list: ['crusher'] }, hive: { name: 'Hive', list: ['hive'] }, tower: { name: 'Lighthouse', list: ['tower'] }, twins: { name: 'Hammer and Needle', list: ['hammer', 'needle'] }, furnace: { name: 'Furnace', list: ['furnace'] }, train: { name: 'Freight Train', list: ['engine'] }, digger: { name: 'Digger', list: ['digger'] }, magnet: { name: 'Magnet', list: ['magnet'] }, foreman: { name: 'Foreman', list: ['foreman'], last: true } }; // last: waits at the end of every third sector
// What a boss can be fitted with from sector 2 on. It shows on its roof. every: seconds between two uses, not: bosses it makes no sense on
export const MODS = {
  mortars: { name: 'Mortars', text: 'Drops shells near you all the time', every: 5.4 }, oil: { name: 'Burning oil', text: 'Leaves a trail of fire', every: .12, not: ['tower'] }, mines: { name: 'Mine rack', text: 'Leaves bombs behind', every: 2.3, not: ['tower'] },
  wasps: { name: 'Wasps', text: 'Keeps sending Wasps', every: 11 }, volt: { name: 'Lightning', text: 'Lightning runs along the floor towards you', every: 5.8 }, spikes: { name: 'Spikes', text: 'Fires a ring of spikes', every: 4.8 },
  nest: { name: 'Crawler nest', text: 'Crawlers climb out as it gets damaged', every: .5 }, armor: { name: 'Extra armor', text: 'Can take a third more damage', every: 9e9 }, motor: { name: 'Second engine', text: 'Moves a third faster', every: 9e9, not: ['tower', 'engine', 'digger'] }
};
// The sectors. Each has its own floor and its own danger, which hurts enemies as well as you.
export const PLACES = {
  foundry: { name: 'Foundry', floor: 'grate', every: 4.6, text: 'Fire shoots out of the vents. It burns enemies too' }, cold: { name: 'Cold store', floor: 'ice', every: 4.4, text: 'Ice falls from the roof. Enemies it hits are frozen' },
  yard: { name: 'Scrapyard', floor: 'dust', every: 6, text: 'A crane drops scrap. It flattens enemies too' }, power: { name: 'Power station', floor: 'plate', every: 6.4, text: 'Lightning strikes in long lines. It hits enemies too' },
  range: { name: 'Firing range', floor: 'sand', every: 9, text: 'Shells cross the room row by row. They hit enemies too' }
};
export const ventsOf = salt => { const L = []; for (let i = 0; i < 6; i++) { const a = Math.sin(salt * 12.9898 + i * 78.233) * 43758.5453, b = Math.sin(salt * 39.346 + i * 11.135) * 24634.6345; L.push([Math.round(200 + (i % 3) * 400 + (a - Math.floor(a) - .5) * 220), Math.round(210 + (i > 2) * 340 + (b - Math.floor(b) - .5) * 190)]); } return L; }; // where the vents of a foundry are
export const ARMS = { gatling: 'a gatling gun', shotgun: 'a shotgun', cannon: 'a grenade launcher', rail: 'a railgun', plasma: 'a plasma gun' }, NAMES = ['Dutch', 'Marlow', 'Pike', 'Tully', 'Bram', 'Odell', 'Hatch', 'Roscoe']; // what a rival can carry, and who they are
export const BOMB_R = 105, OPEN = 6, ELITE = 1.4;  // reach of a bomb carrier, seconds a broken shield stays down, size of an elite
// Enemies that come in together. of: the kinds and how often, by: which gates they use, from: the first room it can be in, counted from the start
export const SQUADS = {
  flood: { name: 'Crawlers from every side', of: { crawler: 1 }, by: 'all', from: 2 }, bombs: { name: 'Bombing run', of: { bomber: 3, crawler: 2 }, by: 'two', from: 3 }, ambush: { name: 'Ambush', of: { jumper: 1 }, by: 'all', from: 4 },
  line: { name: 'Firing line', of: { gunner: 3, guard: 1 }, by: 'one', from: 5 }, convoy: { name: 'Convoy. Get the courier', of: { gunner: 2, guard: 1, crawler: 2 }, lead: 'courier', by: 'one', from: 5 }, swarm: { name: 'Swarm', of: { wasp: 1 }, by: 'all', from: 6 },
  stampede: { name: 'Stampede', of: { ram: 2, roller: 1, crawler: 1 }, by: 'one', from: 6 }, fire: { name: 'Fire crew', of: { burner: 1, crawler: 2 }, by: 'two', from: 7 }, battery: { name: 'Battery', of: { mortar: 3, guard: 1, mechanic: 1 }, by: 'one', from: 9 },
  nest: { name: 'Sharpshooters', of: { sniper: 2, layer: 1 }, by: 'two', from: 10 }, racers: { name: 'Racers', of: { crawler: 3, roller: 1 }, lead: 'booster', by: 'two', from: 11 }, wall: { name: 'Steel wall', of: { guard: 2, flak: 1 }, lead: 'mechanic', by: 'one', from: 12 }
};
export const tough = (sector, room) => (1 + .11 * (room - 1)) * 2.1 ** (sector - 1) * 1.3 ** Math.max(0, sector - 3), mean = (sector, room) => (1 + .04 * (room - 1)) * 1.32 ** (sector - 1) * 1.12 ** Math.max(0, sector - 3);
export const budget = (sector, room, crew) => (8 + 9 * room + 34 * (sector - 1)) * [1, 1, 1.8, 2.6, 3.3][crew], MOST = 48; // MOST: enemies in the room at the same time

/* ---------- gates ---------- */
export const DOORS = {
  start: { name: 'Start' }, fight: { name: 'Fight', text: '2 upgrades', picks: ['', ''] }, hard: { name: 'Hard fight', text: '3 upgrades', picks: ['', '', ''] }, elite: { name: 'Elite', text: '1 strong upgrade, 1 normal', picks: ['gold', ''] },
  duel: { name: 'Rival', text: 'Another mech: 2 strong upgrades, 1 normal', picks: ['gold', 'gold', ''] }, pads: { name: 'Switches', text: 'Turn on all four: 3 upgrades', picks: ['', '', ''] }, hunt: { name: 'Hunt', text: 'Catch couriers against the clock: up to 3 upgrades', picks: [] }, hold: { name: 'Hold out', text: 'Last 40 seconds: 3 upgrades', picks: ['', '', ''] }, repair: { name: 'Repair bay', text: 'Repairs you fully', picks: [] }, shop: { name: 'Workshop', text: 'Trade in a weapon', picks: ['swap'] },
  cart: { name: 'Cart', text: 'Push it to the other side: 3 upgrades', picks: ['', '', ''] }, free: { name: 'Rescue', text: 'Free a teammate who fights with you: 1 upgrade', picks: [''] }, luck: { name: 'Three crates', text: 'Break one and see', picks: ['', ''] }, bench: { name: 'Weapon bench', text: 'Two steps at once for a weapon', picks: ['bench'] },
  pact: { name: 'Bargain', text: 'Something strong, at a price', picks: ['pact'] }, vault: { name: 'Storage', text: 'Break crates against the clock: up to 3 upgrades', picks: [] },
  boss: { name: 'Boss', text: '4 upgrades, 1 of them strong', picks: ['gold', '', '', ''] }, on: { name: 'Next sector', text: 'Everything gets tougher' }, home: { name: 'Go home', text: 'Keep everything' }
};
// What makes a hard fight hard.
export const TWISTS = { swarm: 'Twice as many, but weaker', fast: 'Fast enemies', shields: 'Everyone has a shield', bombs: 'Enemies explode when destroyed', rain: 'Shells fall from above', big: 'Fewer, but much bigger', dark: 'The lights are out', split: 'The big ones break up into crawlers', close: 'Fire closes in from the walls', turbo: 'Everyone is faster, you too', again: 'Every enemy gets up once more' };
// Things that stand in some rooms. Stand next to one for a moment and it works, once.
export const TOOLS = { button: { name: 'Air raid', text: 'Shells fall on your enemies' }, turret: { name: 'Old turret', text: 'Fires at enemies for 20 seconds' }, medic: { name: 'Repair post', text: 'Repairs everyone by a third' }, freezer: { name: 'Coolant tank', text: 'Freezes every enemy for a moment' } }, REACH = 70;
export const CALM = ['repair', 'shop', 'pact', 'bench']; // rooms without enemies
// The way the cart takes. p: 0 at the start, 1 at the end
export const cartAt = p => ({ x: 175 + 850 * p, y: 380 + Math.sin(p * Math.PI * 2) * 150 }), CART = 110; // CART: how close you have to be to push it
export const HUNT = 24, PREY = 6, HOLD = 40, VAULT = 22, CRATES = 12; // seconds you have to hold out, seconds in the storage room, and crates in it
// Only bosses pay, and not much: worth so many destroyed mechs in your own division. After the last sector you play on for the record.
export const PAY = [0, 1.2, 1.6, 2.4], payOf = sector => PAY[sector] || 0;
export const better = (a, b) => !a || b && (b[0] - a[0] || b[1] - a[1] || b[2] - a[2]) > 0 ? b : a; // best run: [sector, room, enemies destroyed]
