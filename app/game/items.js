/* =====================================================================
   THE CATALOGUE: every item you can dig up.

   100 items: 40 common, 25 uncommon, 17 rare, 9 epic, 4 legendary,
   4 mythic and 1 event item (not obtainable yet; awarded at a future event).

   Each item can have:
   - colors: variants by colour (rarer colours are worth more)
   - brands: made-up makers (better makers are worth more)
   - use:    what it does when you use it (otherwise it's just for
             collecting or selling)
   Every find also rolls a condition (worn, good, pristine).

   To add or change items, edit this file; the game picks it all up.
   Brands here are invented. Don't put real brand names in the game.
   ===================================================================== */

export const TIERS = [
  // weight: how likely a find is to be this tier, before luck.
  // luckPower: how strongly luck boosts this tier (luck ^ luckPower).
  { id: 'common',    name: 'Common',    color: '#c9d1d6', weight: 62,     luckPower: 0 },
  { id: 'uncommon',  name: 'Uncommon',  color: '#62d47f', weight: 25,     luckPower: 0.5 },
  { id: 'rare',      name: 'Rare',      color: '#4fa9ff', weight: 9.5,    luckPower: 1 },
  { id: 'epic',      name: 'Epic',      color: '#b773ff', weight: 2.8,    luckPower: 1.5 },
  { id: 'legendary', name: 'Legendary', color: '#ffb547', weight: 0.6,    luckPower: 2 },
  { id: 'mythic',    name: 'Mythic',    color: '#ff4fa3', weight: 0.0004, luckPower: 2.5 },
  { id: 'event',     name: 'Event',     color: '#3fe6dc', weight: 0,      luckPower: 0 },
];

export const CONDITIONS = [
  { id: 'worn',     name: 'Worn',     weight: 55, mult: 0.6, luckPower: 0 },
  { id: 'good',     name: 'Good',     weight: 37, mult: 1,   luckPower: 0.5 },
  { id: 'pristine', name: 'Pristine', weight: 8,  mult: 2.2, luckPower: 1.2 },
];

// ---- colour sets (name, hex, weight, value multiplier) ----
const C = (name, hex, weight, mult = 1) => ({ name, hex, weight, mult });
const COLORS = {
  cap:     [C('Red', '#c8362f', 30), C('Blue', '#2f62c8', 25), C('Green', '#2f9c4a', 20), C('Silver', '#b8bec4', 15), C('Gold', '#d4a62a', 8, 1.8), C('Black', '#2a2a2a', 2, 3)],
  glass:   [C('Brown', '#7a4a1e', 35), C('Green', '#3e8a4a', 30), C('Clear', '#cfe3e6', 20), C('Cobalt', '#2547a8', 10, 2), C('Amethyst', '#8a5ab8', 5, 3)],
  marble:  [C('Cat\'s Eye', '#4a9ad8', 30), C('Swirl Red', '#c84a3a', 25), C('Milky', '#e8e4da', 20), C('Oxblood', '#6a1a1a', 15, 1.6), C('Aventurine', '#c0a050', 8, 2.5), C('Onionskin', '#e070c0', 2, 5)],
  button:  [C('Bone', '#e2d6bc', 35), C('Black', '#222222', 30), C('Brass', '#c09a3a', 20, 1.5), C('Mother-of-Pearl', '#e8eef4', 15, 2.5)],
  copper:  [C('Copper', '#b8703a', 70), C('Dark', '#5a3a22', 25), C('Bright Red', '#d4683a', 5, 3)],
  metal:   [C('Brass', '#c09a3a', 55), C('Steel', '#9aa4ac', 45)],
  toy:     [C('Green', '#4f7a3a', 40), C('Tan', '#b89a6a', 30), C('Grey', '#8a8e92', 20), C('Blue', '#3a5aa0', 8, 2), C('Gold', '#d4a62a', 2, 6)],
  dino:    [C('Green', '#3fa050', 35), C('Purple', '#7a4ab0', 25), C('Orange', '#e0782a', 20), C('Yellow', '#e0c83a', 15), C('Glow', '#b8ff7a', 5, 4)],
  bright:  [C('Pink', '#e86aa8', 25), C('Yellow', '#f0d040', 25), C('Blue', '#4a8ae0', 25), C('Red', '#d84040', 20), C('Tortoiseshell', '#7a4a22', 5, 3)],
  bead:    [C('Blue', '#2a6ad8', 30), C('Red', '#c83030', 25), C('Green', '#2aa060', 20), C('White', '#ece8e0', 15), C('Chevron', '#c84a2a', 10, 2.5)],
  pottery: [C('Terracotta', '#b8603a', 45), C('Cream', '#e6dcc4', 35), C('Blue Willow', '#3a5ab8', 20, 2.2)],
  lure:    [C('Red & White', '#d83a3a', 30), C('Chartreuse', '#c8e03a', 25), C('Silver', '#c0c8d0', 25), C('Firetiger', '#e0a020', 15, 1.6), C('Gold Leaf', '#e0b840', 5, 3)],
  dice:    [C('White', '#f0ece4', 45), C('Red', '#c83030', 25), C('Green', '#2a9a50', 15), C('Glow', '#c8ff9a', 10, 2), C('Bone', '#d8c8a0', 5, 3)],
  domino:  [C('Ivory', '#ece2c8', 60), C('Black', '#1e1e1e', 35), C('Bakelite', '#d07a2a', 5, 4)],
  thimble: [C('Brass', '#c09a3a', 60), C('Silver', '#c4cad0', 35, 2), C('Enamel', '#3a6ad8', 5, 4)],
  agate:   [C('Banded Red', '#b8502a', 40), C('Blue Lace', '#8ab0d8', 30), C('Moss', '#5a8a4a', 20), C('Fire', '#e06a2a', 10, 2.5)],
  lighter: [C('Red', '#c83030', 30), C('Black', '#222222', 30), C('Chrome', '#c8d0d8', 25), C('Brass', '#c09a3a', 12, 1.8), C('Pearl', '#f0eef0', 3, 4)],
  pen:     [C('Blue', '#2a4ab8', 40), C('Black', '#222222', 35), C('Red', '#c83030', 20), C('Marbled', '#7a5a3a', 5, 3)],
  duck:    [C('Yellow', '#f0d020', 60), C('Pink', '#f07ab0', 15), C('Black', '#2a2a2a', 12, 1.5), C('Rainbow', '#7ac8f0', 8, 2), C('Gold', '#e0b030', 5, 4)],
  bobber:  [C('Red & White', '#d83a3a', 60), C('Orange', '#f0802a', 30), C('Glow', '#c8ff7a', 10, 2)],
  flint:   [C('Flint', '#6a6460', 55), C('Chert Pink', '#c89a8a', 25, 1.4), C('Obsidian', '#18161a', 15, 2.2), C('Jasper', '#a83a2a', 5, 3.5)],
  insul:   [C('Aqua', '#7ad0c8', 50), C('Clear', '#d8ecec', 25), C('Green', '#4a9a5a', 15), C('Cobalt', '#2a4ab0', 8, 2.5), C('Amber', '#d08a2a', 2, 5)],
  car:     [C('Red', '#c83030', 30), C('Blue', '#2a5ad0', 25), C('Green', '#2a8a4a', 20), C('Yellow', '#e0c030', 15), C('Chrome', '#d0d8e0', 8, 2), C('Spectraflame', '#d03ab0', 2, 6)],
  mirror:  [C('Silver', '#c4cad0', 55), C('Pink Enamel', '#e88ab0', 30), C('Gilt', '#d4a62a', 15, 2.5)],
  comb:    [C('Black', '#222222', 50), C('Tortoiseshell', '#7a4a22', 40, 1.6), C('Celluloid Pink', '#f0a8b8', 10, 2.5)],
  brooch:  [C('Tin', '#a8aeb4', 50), C('Enamel Blue', '#3a6ad8', 25), C('Enamel Red', '#c83a3a', 20), C('Gilt', '#d4a62a', 5, 3)],
  ring:    [C('Brass', '#c09a3a', 60), C('Copper', '#b8703a', 30), C('Silver', '#c4cad0', 10, 3)],
  carnel:  [C('Carnelian', '#d0602a', 70), C('Blood Red', '#9a1a1a', 25, 1.8), C('Banded', '#e8a070', 5, 3)],
  buckle:  [C('Brass', '#c09a3a', 50), C('Iron', '#6a6e72', 35), C('Silver', '#c4cad0', 15, 2.5)],
  perfume: [C('Rose', '#e88ab0', 35), C('Amber', '#d0902a', 30), C('Clear', '#d8ecec', 25), C('Cobalt', '#2a4ab0', 10, 2.5)],
  gold:    [C('Yellow Gold', '#e0b030', 70), C('Rose Gold', '#e0907a', 20, 1.5), C('White Gold', '#e8e8ea', 10, 2)],
  geode:   [C('Quartz', '#e8eef4', 50), C('Amethyst', '#9a5ad0', 35, 1.8), C('Citrine', '#f0c040', 15, 2.5)],
  jade:    [C('Green Jade', '#3aa070', 70), C('Lavender Jade', '#b090d0', 25, 2), C('Imperial', '#10a050', 5, 5)],
  cameo:   [C('Shell Pink', '#f0b8a8', 60), C('Onyx', '#2a2a2e', 30, 1.5), C('Blue Jasper', '#5a7ad0', 10, 2.5)],
  pearl:   [C('White', '#f4f0ea', 60), C('Pink', '#f0c0c8', 30, 1.6), C('Black', '#3a3a48', 10, 3)],
  sapph:   [C('Blue', '#2a4ad8', 70), C('Pink', '#e05aa0', 20, 1.4), C('Yellow', '#f0c830', 10, 1.6)],
  goggles: [C('Black', '#222222', 50), C('Blue', '#2a6ad8', 35), C('Yellow', '#f0c830', 15, 1.5)],
};

// ---- made-up brands (name, weight, value multiplier) ----
const B = (name, weight, mult) => ({ name, weight, mult });
const BRANDS = {
  toy:      [B('Kidbright', 55, 1), B('Tinwell', 35, 1.5), B('Ridgeline', 10, 2.5)],
  cutlery:  [B('Hollins', 60, 1), B('Bramley & Co', 30, 1.6), B('Silverbrook', 10, 3)],
  bottle:   [B('Riverside Dairy', 40, 1), B('Dr. Pell\'s Tonic', 35, 1.4), B('Halcyon Soda', 20, 1.8), B('Old Mill Apothecary', 5, 4)],
  lure:     [B('Snagmaster', 55, 1), B('Rivercraft', 35, 1.6), B('Golden Fin', 10, 3)],
  lighter:  [B('Flicko', 55, 1), B('Brassfire', 35, 2), B('Old Ember', 10, 4)],
  pen:      [B('Scrivo', 60, 1), B('Penhallow', 30, 1.8), B('Montvale', 10, 4)],
  arcade:   [B('Galaxy Arcade', 50, 1), B('Pinball Palace', 35, 1.4), B('Starlight Lanes', 15, 2)],
  harp:     [B('Breezer', 65, 1), B('Lindqvist', 35, 2)],
  diecast:  [B('Ridgeline Diecast', 55, 1), B('Speedwell', 35, 1.6), B('Victory Models', 10, 3)],
  watch:    [B('Tockley', 50, 1), B('Halvorsen', 30, 1.8), B('Marceau & Fils', 15, 3.5), B('Aurelio', 5, 8)],
  goggles:  [B('Aquaview', 65, 1), B('Deepline', 35, 1.7)],
  thermos:  [B('Campwell', 60, 1), B('Northline', 40, 1.6)],
  robot:    [B('Tinwell', 60, 1), B('Astro Toys', 30, 2), B('Nakamura Tin', 10, 4)],
};

// ---- what usable items do ----
export const USES = {
  compass:   { name: 'Points to the nearest find', seconds: 45 },
  luck:      { name: 'Boosts your luck' },
  reveal:    { name: 'Makes every buried find in this spot glint', seconds: 40 },
  magnet:    { name: 'Pulls buried metal finds closer to the surface' },
  dig:       { name: 'You dig much faster', seconds: 60 },
  clear:     { name: 'Mud doesn\'t cloud your view', seconds: 60 },
  map:       { name: 'Marks every find in this spot', seconds: 120 },
};

// ---- the items ----
// shape: how the icon is drawn (see icons.js). color: fixed colour when there's no colour set.
// metal: a magnet can pull it up. w: how common it is within its tier (default 1).
const I = (id, name, tier, value, shape, extra = {}) => ({ id, name, tier, value, shape, ...extra });

export const ITEMS = [
  // ---------------- common (40) ----------------
  I('bottle_cap', 'Bottle Cap', 'common', 3, 'cap', { colors: COLORS.cap, metal: true, w: 3, desc: 'Crimped tin, flattened by the current.' }),
  I('pull_tab', 'Pull Tab', 'common', 1, 'tab', { color: '#b8bec4', metal: true, w: 3, desc: 'From a can older than you might think.' }),
  I('glass_shard', 'Glass Shard', 'common', 2, 'shard', { colors: COLORS.glass, w: 3, desc: 'Its edges are already turning soft.' }),
  I('rusty_nail', 'Rusty Nail', 'common', 1, 'nail', { color: '#8a4a2a', metal: true, w: 3, desc: 'Square-cut. Hand forged, maybe.' }),
  I('fish_hook', 'Fish Hook', 'common', 2, 'hook', { color: '#9aa4ac', metal: true, w: 2, desc: 'Someone lost a good one here.' }),
  I('marble', 'Marble', 'common', 4, 'sphere', { colors: COLORS.marble, w: 2, desc: 'Rolled all the way down from a schoolyard.' }),
  I('button', 'Button', 'common', 2, 'button', { colors: COLORS.button, w: 2.5, desc: 'Four holes, no coat.' }),
  I('penny', 'Penny', 'common', 3, 'coin', { colors: COLORS.copper, metal: true, w: 2.5, desc: 'Worn smooth. You can just read the year.' }),
  I('crinoid', 'Crinoid Fossil', 'common', 6, 'stem', { color: '#b8ae9a', w: 1.2, desc: 'A sea lily stem, 300 million years old.' }),
  I('snail_shell', 'Snail Shell', 'common', 2, 'snail', { color: '#c8b088', w: 2, desc: 'Empty, and perfect.' }),
  I('mussel_shell', 'Mussel Shell', 'common', 2, 'clam', { color: '#4a4a62', w: 2, desc: 'Pearly inside, if you tilt it.' }),
  I('lead_sinker', 'Lead Sinker', 'common', 2, 'sinker', { color: '#7a7e84', metal: true, w: 2, desc: 'It did its job a little too well.' }),
  I('washer', 'Washer', 'common', 1, 'washer', { color: '#9aa4ac', metal: true, w: 2.5, desc: 'Holds nothing together anymore.' }),
  I('small_key', 'Small Key', 'common', 3, 'key', { colors: COLORS.metal, metal: true, w: 1.5, desc: 'Opens a diary somewhere.' }),
  I('safety_pin', 'Safety Pin', 'common', 1, 'pin', { color: '#c4cad0', metal: true, w: 2, desc: 'Still clicks shut.' }),
  I('toy_soldier', 'Toy Soldier', 'common', 5, 'soldier', { colors: COLORS.toy, brands: BRANDS.toy, w: 1.5, desc: 'Lost his platoon decades ago.' }),
  I('toy_dinosaur', 'Toy Dinosaur', 'common', 5, 'dino', { colors: COLORS.dino, brands: BRANDS.toy, w: 1.5, desc: 'Back where dinosaurs belong.' }),
  I('old_spoon', 'Old Spoon', 'common', 6, 'spoon', { color: '#a8aeb4', brands: BRANDS.cutlery, metal: true, w: 1.2, desc: 'Picnic casualty.' }),
  I('hair_clip', 'Hair Clip', 'common', 2, 'clip', { colors: COLORS.bright, w: 1.5, desc: 'Snapped open in the current.' }),
  I('glass_bead', 'Glass Bead', 'common', 3, 'bead', { colors: COLORS.bead, w: 1.5, desc: 'One bead from a broken string.' }),
  I('hex_bolt', 'Hex Bolt', 'common', 1, 'bolt', { color: '#8a9098', metal: true, w: 2, desc: 'From a bridge, hopefully not a recent one.' }),
  I('zipper_pull', 'Zipper Pull', 'common', 1, 'zipper', { color: '#b8bec4', metal: true, w: 2, desc: 'Somebody\'s jacket is still open.' }),
  I('pottery_shard', 'Pottery Shard', 'common', 4, 'pottery', { colors: COLORS.pottery, w: 1.5, desc: 'Part of a plate. Part of a story.' }),
  I('medicine_bottle', 'Medicine Bottle', 'common', 8, 'bottle', { colors: COLORS.glass, brands: BRANDS.bottle, w: 1, desc: 'Embossed glass. The cork is long gone.' }),
  I('jingle_bell', 'Jingle Bell', 'common', 3, 'bell', { color: '#c8a03a', metal: true, w: 1.2, desc: 'Gives a tiny, muddy jingle.' }),
  I('fishing_lure', 'Fishing Lure', 'common', 7, 'lure', { colors: COLORS.lure, brands: BRANDS.lure, metal: true, w: 1.2, desc: 'Fooled a fish, then fooled the angler.' }),
  I('tin_whistle', 'Tin Whistle', 'common', 4, 'whistle', { color: '#b8bec4', metal: true, w: 1, desc: 'Gargles more than whistles.' }),
  I('die', 'Die', 'common', 3, 'die', { colors: COLORS.dice, w: 1.2, desc: 'Landed on six, then on the creek bed.' }),
  I('domino', 'Domino', 'common', 3, 'domino', { colors: COLORS.domino, w: 1, desc: 'Double four.' }),
  I('thimble', 'Thimble', 'common', 4, 'thimble', { colors: COLORS.thimble, metal: true, w: 1, desc: 'For the smallest finger in the family.' }),
  I('clay_pipe', 'Clay Pipe Stem', 'common', 5, 'pipe', { color: '#e2d8c4', w: 1, desc: 'Very common in old rivers. Very old.' }),
  I('chain_links', 'Chain Links', 'common', 2, 'chain', { color: '#8a9098', metal: true, w: 1.5, desc: 'Three links of something bigger.' }),
  I('agate_chip', 'Agate Chip', 'common', 6, 'pebble', { colors: COLORS.agate, w: 1, desc: 'Glows when the sun hits it wet.' }),
  I('watch_battery', 'Watch Battery', 'common', 1, 'battery', { color: '#c4cad0', metal: true, w: 1.5, desc: 'Dead. Very dead.' }),
  I('lighter', 'Lighter', 'common', 6, 'lighter', { colors: COLORS.lighter, brands: BRANDS.lighter, metal: true, w: 1, desc: 'Won\'t light. Might, if it dries out.' }),
  I('ballpoint', 'Ballpoint Pen', 'common', 3, 'pen', { colors: COLORS.pen, brands: BRANDS.pen, w: 1.2, desc: 'Writes underwater, apparently.' }),
  I('arcade_token', 'Arcade Token', 'common', 4, 'token', { color: '#c8a03a', brands: BRANDS.arcade, metal: true, w: 1.2, desc: 'Good for one game of something.' }),
  I('rubber_duck', 'Rubber Duck', 'common', 5, 'duck', { colors: COLORS.duck, w: 1, desc: 'Floated off. Sank, eventually.' }),
  I('creek_glass', 'Creek Glass', 'common', 5, 'pebble', { colors: COLORS.glass, w: 1, desc: 'Glass tumbled into a gem by years of water.' }),
  I('fishing_bobber', 'Fishing Bobber', 'common', 3, 'bobber', { colors: COLORS.bobber, w: 1.2, desc: 'It\'s supposed to float.' }),

  // ---------------- uncommon (25) ----------------
  I('arrowhead', 'Arrowhead', 'uncommon', 30, 'arrowhead', { colors: COLORS.flint, desc: 'Knapped by hand, long before maps.' }),
  I('old_compass', 'Old Compass', 'uncommon', 40, 'compass', { color: '#c09a3a', use: 'compass', metal: true, desc: 'Use it: points to the nearest find.' }),
  I('harmonica', 'Harmonica', 'uncommon', 35, 'harmonica', { color: '#c4cad0', brands: BRANDS.harp, metal: true, desc: 'Plays the blues by default now.' }),
  I('shark_tooth', 'Fossil Shark Tooth', 'uncommon', 45, 'tooth', { color: '#3a3430', desc: 'This creek was a sea, once.' }),
  I('insulator', 'Glass Insulator', 'uncommon', 30, 'insulator', { colors: COLORS.insul, desc: 'From a telegraph pole that\'s long gone.' }),
  I('toy_car', 'Toy Car', 'uncommon', 25, 'car', { colors: COLORS.car, brands: BRANDS.diecast, metal: true, desc: 'Still rolls. Sort of.' }),
  I('skeleton_key', 'Skeleton Key', 'uncommon', 30, 'skeletonkey', { colors: COLORS.metal, metal: true, desc: 'Opened a door in a house that isn\'t there.' }),
  I('dog_tag', 'Dog Tag', 'uncommon', 20, 'dogtag', { color: '#b8bec4', metal: true, desc: 'The name has worn away. The dog was good.' }),
  I('pocket_mirror', 'Pocket Mirror', 'uncommon', 25, 'mirror', { colors: COLORS.mirror, desc: 'You look surprised.' }),
  I('horseshoe', 'Horseshoe', 'uncommon', 35, 'horseshoe', { color: '#6a6e72', use: 'luck', luck: 0.25, seconds: 180, metal: true, desc: 'Use it: +25% luck for 3 minutes.' }),
  I('magnifier', 'Magnifying Glass', 'uncommon', 45, 'magnifier', { color: '#c09a3a', use: 'reveal', desc: 'Use it: every buried find in this spot glints.' }),
  I('rusty_magnet', 'Rusty Magnet', 'uncommon', 30, 'magnet', { color: '#c83030', use: 'magnet', metal: true, desc: 'Use it: pulls buried metal finds up toward you.' }),
  I('bronze_medal', 'Bronze Medal', 'uncommon', 50, 'medal', { color: '#b8703a', metal: true, desc: 'Third place in something, once.' }),
  I('old_comb', 'Old Comb', 'uncommon', 22, 'comb', { colors: COLORS.comb, desc: 'Missing teeth, like its owner.' }),
  I('spectacles', 'Spectacles', 'uncommon', 28, 'glasses', { color: '#8a6a3a', metal: true, desc: 'Round wire frames. Everything looks blurry.' }),
  I('tin_brooch', 'Tin Brooch', 'uncommon', 35, 'brooch', { colors: COLORS.brooch, metal: true, desc: 'Costume jewellery. Charming anyway.' }),
  I('silver_dime', 'Silver Dime', 'uncommon', 55, 'coin', { color: '#d0d6dc', metal: true, desc: 'Real silver, back when coins were.' }),
  I('brass_ring', 'Brass Ring', 'uncommon', 25, 'ring', { colors: COLORS.ring, metal: true, desc: 'Turned your finger green, probably.' }),
  I('trade_bead', 'Trade Bead', 'uncommon', 40, 'bead', { colors: COLORS.bead, desc: 'Venetian glass that travelled very far.' }),
  I('carnelian', 'Carnelian Pebble', 'uncommon', 45, 'pebble', { colors: COLORS.carnel, desc: 'Translucent orange, like a tiny sunset.' }),
  I('wristwatch', 'Wristwatch', 'uncommon', 50, 'watch', { color: '#c4cad0', brands: BRANDS.watch, metal: true, desc: 'Stopped at 4:12. Water-resistant, it said.' }),
  I('belt_buckle', 'Belt Buckle', 'uncommon', 30, 'buckle', { colors: COLORS.buckle, metal: true, desc: 'Cowboy sized.' }),
  I('tin_robot', 'Tin Robot', 'uncommon', 60, 'robot', { color: '#9aa8b8', brands: BRANDS.robot, metal: true, desc: 'Wind-up. Won\'t wind up.' }),
  I('perfume_bottle', 'Perfume Bottle', 'uncommon', 40, 'perfume', { colors: COLORS.perfume, desc: 'Still smells faintly of roses. And creek.' }),
  I('thermos', 'Thermos', 'uncommon', 30, 'thermos', { color: '#3a7a5a', brands: BRANDS.thermos, use: 'dig', desc: 'Use it: hot coffee. You dig much faster for a minute.' }),

  // ---------------- rare (17) ----------------
  I('pocket_watch', 'Pocket Watch', 'rare', 180, 'pocketwatch', { colors: [C('Silver', '#c4cad0', 70), C('Gold', '#e0b030', 30, 2)], brands: BRANDS.watch, metal: true, desc: 'The chain is gone. It still ticks if you shake it.' }),
  I('silver_coin', 'Silver Coin', 'rare', 150, 'coin', { color: '#d8dee4', metal: true, desc: 'A crown piece, heavy and bright under the mud.' }),
  I('gold_ring', 'Gold Ring', 'rare', 250, 'ring', { colors: COLORS.gold, metal: true, desc: 'Engraved inside: "Always".' }),
  I('trilobite', 'Trilobite', 'rare', 200, 'trilobite', { color: '#5a5048', desc: 'Older than the dinosaurs by a long way.' }),
  I('ammonite', 'Ammonite', 'rare', 220, 'ammonite', { color: '#b89a6a', desc: 'A perfect spiral, turned to stone.' }),
  I('geode', 'Geode', 'rare', 160, 'geode', { colors: COLORS.geode, desc: 'Plain outside. A cave of crystals inside.' }),
  I('jade_pendant', 'Jade Pendant', 'rare', 240, 'pendant', { colors: COLORS.jade, desc: 'Cool to the touch, even in the sun.' }),
  I('garnet', 'Garnet', 'rare', 180, 'gem', { color: '#8a1a2a', desc: 'Deep red, washed out of the hills.' }),
  I('diving_goggles', 'Diving Goggles', 'rare', 120, 'goggles', { colors: COLORS.goggles, brands: BRANDS.goggles, use: 'clear', desc: 'Use them: mud doesn\'t cloud your view for a minute.' }),
  I('clover_charm', 'Four-Leaf Charm', 'rare', 200, 'clover', { color: '#3aa050', use: 'luck', luck: 0.6, seconds: 300, desc: 'Use it: +60% luck for 5 minutes.' }),
  I('silver_locket', 'Silver Locket', 'rare', 210, 'locket', { color: '#d0d6dc', metal: true, desc: 'Two tiny portraits, faded to ghosts.' }),
  I('empire_coin', 'Old Empire Coin', 'rare', 280, 'oldcoin', { colors: [C('Bronze', '#a8703a', 75), C('Silver', '#d0d6dc', 25, 2.5)], metal: true, desc: 'An emperor nobody remembers, still in profile.' }),
  I('cameo', 'Cameo', 'rare', 260, 'cameo', { colors: COLORS.cameo, desc: 'A carved face, calm for two hundred years.' }),
  I('silver_spoon', 'Silver Spoon', 'rare', 140, 'spoon', { color: '#e0e6ec', brands: BRANDS.cutlery, metal: true, desc: 'Hallmarked. Somebody was born with it.' }),
  I('signet_ring', 'Signet Ring', 'rare', 230, 'signet', { colors: COLORS.gold, metal: true, desc: 'Pressed into wax on important letters.' }),
  I('river_pearl', 'River Pearl', 'rare', 300, 'pearl', { colors: COLORS.pearl, desc: 'Grown in a creek mussel, slowly.' }),
  I('prospector_journal', 'Prospector\'s Journal', 'rare', 150, 'journal', { color: '#6a4a2a', use: 'map', desc: 'Use it: marks every find in this spot.' }),

  // ---------------- epic (9) ----------------
  I('gold_coin', 'Gold Coin', 'epic', 900, 'coin', { color: '#f0c040', metal: true, desc: 'Gold doesn\'t rust. It waited for you.' }),
  I('emerald', 'Emerald', 'epic', 1200, 'gem', { color: '#1aa060', desc: 'Green fire in a pebble of mud.' }),
  I('sapphire', 'Sapphire', 'epic', 1300, 'gem', { colors: COLORS.sapph, desc: 'Water-clear, deep-coloured.' }),
  I('ruby', 'Ruby', 'epic', 1400, 'gem', { color: '#d0103a', desc: 'Pigeon\'s-blood red.' }),
  I('raptor_claw', 'Raptor Claw', 'epic', 1100, 'claw', { color: '#4a3a30', desc: 'Curved, sharp, and very, very old.' }),
  I('gold_nugget', 'Gold Nugget', 'epic', 1000, 'nugget', { color: '#e8b830', metal: true, desc: 'The reason people came to these hills.' }),
  I('jeweled_brooch', 'Jeweled Brooch', 'epic', 1500, 'jewelbrooch', { colors: [C('Ruby', '#d0103a', 40), C('Sapphire', '#2a4ad8', 35), C('Emerald', '#1aa060', 25, 1.3)], metal: true, desc: 'Lost at a dance, a century ago.' }),
  I('bronze_mask', 'Bronze Mask Fragment', 'epic', 1250, 'mask', { color: '#6a8a6a', metal: true, desc: 'Half a face, green with age, still watching.' }),
  I('gold_watch', 'Gold Watch', 'epic', 1600, 'pocketwatch', { color: '#f0c040', brands: BRANDS.watch, metal: true, desc: 'A retirement gift, retired early.' }),

  // ---------------- legendary (4) ----------------
  I('golden_idol', 'Golden Idol', 'legendary', 6000, 'idol', { color: '#f0c040', metal: true, desc: 'Small, heavy, and definitely watching you.' }),
  I('mammoth_tooth', 'Mammoth Tooth', 'legendary', 4500, 'mammoth', { color: '#8a7a62', desc: 'A molar the size of a brick, from the ice age.' }),
  I('iron_meteorite', 'Iron Meteorite', 'legendary', 5000, 'meteorite', { color: '#4a4a50', metal: true, desc: 'It fell from the sky into this very creek.' }),
  I('ancient_crown', 'Ancient Crown', 'legendary', 9000, 'crown', { color: '#e8b830', metal: true, desc: 'Whoever wore this ruled more than a creek.' }),

  // ---------------- mythic (4) ----------------
  I('dragons_eye', 'Dragon\'s Eye Opal', 'mythic', 150000, 'opal', { color: '#ff5ac8', desc: 'Every colour at once, and it blinks.' }),
  I('fallen_star', 'Fallen Star', 'mythic', 220000, 'star', { color: '#fff0a0', desc: 'Still warm. Still shining.' }),
  I('creek_heart', 'Heart of the Creek', 'mythic', 300000, 'heart', { color: '#3fe0ff', desc: 'The creek gave you its heart. It beats slowly.' }),
  I('first_coin', 'The First Coin', 'mythic', 500000, 'firstcoin', { color: '#ffd84a', metal: true, desc: 'The first coin ever lost. Everything since was just practice.' }),

  // ---------------- event (1) ----------------
  I('event_relic', 'Event Relic', 'event', 0, 'event', { color: '#3fe6dc', eventOnly: true, desc: 'Awarded at a special event. Coming later.' }),
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((it) => [it.id, it]));
export const TIER_BY_ID = Object.fromEntries(TIERS.map((t) => [t.id, t]));
export const TIER_ORDER = TIERS.map((t) => t.id);
export const tierIndex = (id) => TIER_ORDER.indexOf(id);
