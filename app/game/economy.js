/* =====================================================================
   ECONOMY: gear you can buy, and what things sell for.
   ===================================================================== */

// Gloves: luck makes rare finds likelier, dig makes you dig faster,
// sense is how far (metres) your hand can feel something buried.
export const GLOVES = [
  { id: 'bare',     name: 'Bare Hands',         price: 0,      luck: 1.0,  dig: 1.0, sense: 0.05, color: '#e0b8a0' },
  { id: 'garden',   name: 'Garden Gloves',      price: 150,    luck: 1.15, dig: 1.2, sense: 0.06, color: '#7aa05a' },
  { id: 'rubber',   name: 'Rubber Gloves',      price: 600,    luck: 1.3,  dig: 1.4, sense: 0.07, color: '#e8c83a' },
  { id: 'leather',  name: 'Leather Work Gloves', price: 2500,  luck: 1.5,  dig: 1.7, sense: 0.08, color: '#8a5a32' },
  { id: 'prospect', name: 'Prospector Gloves',  price: 9000,   luck: 1.8,  dig: 2.0, sense: 0.10, color: '#5a6a8a' },
  { id: 'diver',    name: 'Diver\'s Gauntlets', price: 30000,  luck: 2.2,  dig: 2.4, sense: 0.12, color: '#2a3a4a' },
  { id: 'golden',   name: 'Golden Gauntlets',   price: 120000, luck: 3.0,  dig: 3.0, sense: 0.15, color: '#e8b830' },
];

// Bag sizes: how many finds you can carry before you have to sell.
export const BAGS = [
  { name: 'Pockets',          slots: 20,  price: 0 },
  { name: 'Canvas Satchel',   slots: 30,  price: 100 },
  { name: 'Field Bag',        slots: 45,  price: 500 },
  { name: 'Prospector\'s Pack', slots: 60, price: 2000 },
  { name: 'Expedition Pack',  slots: 80,  price: 8000 },
  { name: 'Bottomless Bag',   slots: 120, price: 30000 },
];

/** Your total luck: gloves, times any active luck boosts. */
export function currentLuck(state, now) {
  const glove = GLOVES[state.gloves] ?? GLOVES[0];
  let bonus = 0;
  for (const e of state.effects) if (e.kind === 'luck' && e.until > now) bonus += e.amount;
  return glove.luck * (1 + bonus);
}

export const bagSlots = (state) => (BAGS[state.bag] ?? BAGS[0]).slots;
export const bagFull = (state) => state.inventory.length >= bagSlots(state);

export function nextGlove(state) { return GLOVES[state.gloves + 1] ?? null; }
export function nextBag(state) { return BAGS[state.bag + 1] ?? null; }

/** Buy the next gloves. Returns true if it worked. */
export function buyGlove(state) {
  const g = nextGlove(state);
  if (!g || state.coins < g.price) return false;
  state.coins -= g.price;
  state.gloves += 1;
  return true;
}

/** Buy the next bag. Returns true if it worked. */
export function buyBag(state) {
  const b = nextBag(state);
  if (!b || state.coins < b.price) return false;
  state.coins -= b.price;
  state.bag += 1;
  return true;
}

/** Sell finds from the bag by their uid. Returns the coins earned. */
export function sell(state, uids) {
  const set = new Set(uids);
  let earned = 0;
  state.inventory = state.inventory.filter((f) => {
    if (!set.has(f.uid)) return true;
    earned += f.value;
    return false;
  });
  state.coins += earned;
  state.stats.coinsEarned += earned;
  state.stats.itemsSold += set.size;
  return earned;
}
