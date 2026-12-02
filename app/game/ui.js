/* =====================================================================
   UI: everything on top of the creek. The heads-up display, the card that
   shows what you found, and the bag, book, shop and settings panels.
   It only draws and reports button presses; main.js decides what happens.
   ===================================================================== */
import { ITEMS, ITEM_BY_ID, TIERS, TIER_BY_ID, CONDITIONS, USES } from './items.js';
import { GLOVES, BAGS, nextGlove, nextBag, bagSlots, currentLuck } from './economy.js';
import { iconCanvas } from './icons.js';
import { variantKey } from './loot.js';

/** Tiny element helper: h('div', { class: 'x', onclick }, [children or text]) */
function h(tag, attrs = {}, kids = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v);
  }
  for (const kid of [].concat(kids)) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}

export function money(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k';
  return n.toLocaleString('en-US');
}

const conditionName = (id) => CONDITIONS.find((c) => c.id === id)?.name ?? id;
const variantLine = (f) => [f.color, f.brand, conditionName(f.condition)].filter(Boolean).join(' · ');

export function createUI(root, api) {
  const stop = (e) => e.stopPropagation();
  root.addEventListener('pointerdown', stop);

  // ---------- heads-up display ----------
  const coinsEl = h('span', { class: 'coins' }, '0');
  const luckEl = h('span', { class: 'luck' });
  const leftEl = h('div', { class: 'pill finds-left' });
  const comboEl = h('div', { class: 'combo' });
  const bagBtn = h('button', { class: 'hud-btn', onclick: () => openBag() }, ['🎒 ', h('span', {}, '0/20')]);
  const bookBtn = h('button', { class: 'hud-btn', onclick: () => openBook() }, ['📖 ', h('span', {}, '0/100')]);
  const shopBtn = h('button', { class: 'hud-btn', onclick: () => openShop() }, '🧤 Shop');
  const menuBtn = h('button', { class: 'hud-btn', onclick: () => openSettings(), 'aria-label': 'Settings' }, '⚙︎');
  const effectsEl = h('div', { class: 'effects' });
  const hud = h('div', { class: 'hud' }, [
    h('div', { class: 'hud-left' }, [h('div', { class: 'pill' }, ['🪙 ', coinsEl]), h('div', { class: 'pill small' }, luckEl), leftEl, effectsEl]),
    comboEl,
    h('div', { class: 'hud-right' }, [bagBtn, bookBtn, shopBtn, menuBtn]),
  ]);
  const upstreamBtn = h('button', { class: 'upstream', onclick: () => api.onMoveUpstream() }, 'Move upstream →');
  const toastEl = h('div', { class: 'toast' });
  const popLayer = h('div', { class: 'pops' });
  const modal = h('div', { class: 'modal hidden' });
  const tutorialEl = h('div', { class: 'tutorial hidden' });
  root.append(popLayer, hud, upstreamBtn, tutorialEl, toastEl, modal);

  let toastTimer = 0;
  function toast(text, ms = 2200) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  /** Text that floats up from a spot on the creek (x, y in points, y up). */
  function pop(text, x, y, color = '#fff', big = false) {
    const el = h('div', { class: 'pop' + (big ? ' big' : ''), style: `left:${x}px;bottom:${y}px;color:${color}` }, text);
    popLayer.append(el);
    setTimeout(() => el.remove(), 1300);
  }

  function update(view) {
    const s = api.state;
    coinsEl.textContent = money(s.coins);
    luckEl.textContent = `🍀 Luck ×${currentLuck(s, Date.now()).toFixed(2)} · ${GLOVES[s.gloves].name}`;
    leftEl.textContent = view.findsLeft > 0 ? `${view.findsLeft} finds buried here` : 'This spot is dug out';
    bagBtn.lastChild.textContent = `${s.inventory.length}/${bagSlots(s)}`;
    bagBtn.classList.toggle('full', s.inventory.length >= bagSlots(s));
    bookBtn.lastChild.textContent = `${Object.keys(s.collection).length}/${ITEMS.length}`;
    comboEl.textContent = view.combo >= 2 ? `Rhythm ×${view.comboMult.toFixed(1)}` : '';
    comboEl.classList.toggle('hot', view.combo >= 10);
    upstreamBtn.classList.toggle('show', view.findsLeft === 0);
    const now = Date.now();
    effectsEl.replaceChildren(...s.effects.filter((e) => e.until > now).map((e) => h('div', { class: 'pill small effect' }, `${e.label} ${Math.ceil((e.until - now) / 1000)}s`)));
  }

  // ---------- modal panels ----------
  let onClose = null;
  function open(content, { closeable = true, wide = false } = {}) {
    modal.replaceChildren(h('div', { class: 'sheet' + (wide ? ' wide' : '') }, [
      closeable ? h('button', { class: 'close', onclick: close, 'aria-label': 'Close' }, '✕') : null,
      content,
    ]));
    modal.classList.remove('hidden');
    modal.onclick = (e) => { if (e.target === modal && closeable) close(); };
  }
  function close() {
    modal.classList.add('hidden');
    modal.replaceChildren();
    const cb = onClose; onClose = null;
    if (cb) cb();
  }
  const isOpen = () => !modal.classList.contains('hidden');

  // The card you see when you pick something up.
  function reveal(find, info) {
    return new Promise((resolve) => {
      const item = ITEM_BY_ID[find.itemId];
      const tier = TIER_BY_ID[item.tier];
      const done = (choice) => { onClose = null; close(); resolve(choice); };
      onClose = () => resolve('keep');
      const badges = [info.isNew && h('span', { class: 'badge new' }, 'NEW ITEM'), !info.isNew && info.isNewVariant && h('span', { class: 'badge' }, 'NEW VARIANT')];
      open(h('div', { class: `reveal tier-${item.tier}`, style: `--tier:${tier.color}` }, [
        h('div', { class: 'rays' }),
        h('div', { class: 'tier-label' }, tier.name.toUpperCase()),
        h('div', { class: 'reveal-icon' }, iconCanvas(find, 132)),
        h('h2', {}, item.name),
        h('div', { class: 'variant' }, variantLine(find)),
        h('div', { class: 'badges' }, badges),
        h('p', { class: 'desc' }, item.desc),
        h('div', { class: 'value' }, ['Worth ', h('b', {}, '🪙 ' + money(find.value))]),
        h('div', { class: 'actions' }, [
          h('button', { class: 'btn primary', onclick: () => done('keep') }, info.bagFull ? 'Bag full' : 'Keep'),
          h('button', { class: 'btn', onclick: () => done('sell') }, `Sell 🪙 ${money(find.value)}`),
          item.use ? h('button', { class: 'btn use', onclick: () => done('use') }, 'Use now') : null,
        ]),
      ]));
    });
  }

  function findTile(f, onclick) {
    const item = ITEM_BY_ID[f.itemId];
    return h('button', { class: `tile tier-${item.tier}`, style: `--tier:${TIER_BY_ID[item.tier].color}`, onclick }, [
      iconCanvas(f, 48),
      h('div', { class: 'tile-name' }, item.name),
      h('div', { class: 'tile-value' }, '🪙 ' + money(f.value)),
    ]);
  }

  function openBag() {
    api.onPanel?.();
    const s = api.state;
    const list = h('div', { class: 'grid' });
    const render = () => {
      list.replaceChildren(...[...s.inventory].sort((a, b) => b.value - a.value).map((f) => findTile(f, () => openFind(f))));
      title.textContent = `Bag · ${s.inventory.length}/${bagSlots(s)}`;
      total.textContent = '🪙 ' + money(s.inventory.reduce((t, f) => t + f.value, 0));
    };
    const title = h('h2');
    const total = h('b');
    const sellWhere = (pred, label) => h('button', { class: 'btn', onclick: () => {
      const uids = s.inventory.filter(pred).filter((f) => !ITEM_BY_ID[f.itemId].use || !label.includes('junk')).map((f) => f.uid);
      if (uids.length) api.onSell(uids);
      render();
    } }, label);
    open(h('div', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [title, h('div', { class: 'spacer' }), h('span', {}, ['All worth ', total])]),
      h('div', { class: 'actions left' }, [
        sellWhere((f) => ITEM_BY_ID[f.itemId].tier === 'common', 'Sell common junk'),
        sellWhere((f) => ['common', 'uncommon'].includes(ITEM_BY_ID[f.itemId].tier) && !ITEM_BY_ID[f.itemId].use, 'Sell common + uncommon'),
      ]),
      list,
      s.inventory.length === 0 ? h('p', { class: 'muted' }, 'Your bag is empty. Go find something!') : null,
    ]), { wide: true });
    render();
  }

  function openFind(f) {
    const item = ITEM_BY_ID[f.itemId];
    const tier = TIER_BY_ID[item.tier];
    open(h('div', { class: `reveal small tier-${item.tier}`, style: `--tier:${tier.color}` }, [
      h('div', { class: 'tier-label' }, tier.name.toUpperCase()),
      h('div', { class: 'reveal-icon' }, iconCanvas(f, 100)),
      h('h2', {}, item.name),
      h('div', { class: 'variant' }, variantLine(f)),
      h('p', { class: 'desc' }, item.desc),
      h('div', { class: 'actions' }, [
        h('button', { class: 'btn', onclick: () => { api.onSell([f.uid]); openBag(); } }, `Sell 🪙 ${money(f.value)}`),
        item.use ? h('button', { class: 'btn use', onclick: () => { api.onUse(f.uid); close(); } }, 'Use') : null,
        h('button', { class: 'btn', onclick: openBag }, 'Back'),
      ]),
    ]));
  }

  function openBook() {
    api.onPanel?.();
    const s = api.state;
    const found = Object.keys(s.collection).length;
    const sections = TIERS.map((t) => {
      const items = ITEMS.filter((i) => i.tier === t.id);
      const have = items.filter((i) => s.collection[i.id]).length;
      return h('div', { class: 'book-tier' }, [
        h('h3', { style: `color:${t.color}` }, `${t.name} · ${have}/${items.length}`),
        h('div', { class: 'grid' }, items.map((i) => {
          const entry = s.collection[i.id];
          if (i.eventOnly && !entry) return h('div', { class: 'tile locked event', style: `--tier:${t.color}` }, [iconCanvas({ itemId: i.id }, 48), h('div', { class: 'tile-name' }, 'Event'), h('div', { class: 'tile-value' }, 'Coming later')]);
          if (!entry) return h('div', { class: 'tile locked', style: `--tier:${t.color}` }, [iconCanvas({ itemId: i.id }, 48, { silhouette: true }), h('div', { class: 'tile-name' }, '???'), h('div', { class: 'tile-value' }, '')]);
          const variantsTotal = Math.max(1, (i.colors?.length ?? 1) * (i.brands?.length ?? 1));
          const variantsHave = Object.keys(entry.variants).length;
          return h('button', { class: `tile tier-${i.tier}`, style: `--tier:${t.color}`, onclick: () => toast(`${i.name}: found ${entry.count}×, best worth 🪙 ${money(entry.best)}`) }, [
            iconCanvas({ itemId: i.id }, 48),
            h('div', { class: 'tile-name' }, i.name),
            h('div', { class: 'tile-value' }, variantsTotal > 1 ? `${variantsHave}/${variantsTotal} looks` : `×${entry.count}`),
          ]);
        })),
      ]);
    });
    open(h('div', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [h('h2', {}, `Collection · ${found}/${ITEMS.length}`), h('div', { class: 'spacer' }), h('div', { class: 'bar' }, h('div', { style: `width:${found}%` }))]),
      ...sections,
    ]), { wide: true });
  }

  function openShop() {
    api.onPanel?.();
    const s = api.state;
    const g = GLOVES[s.gloves], ng = nextGlove(s);
    const b = BAGS[s.bag], nb = nextBag(s);
    const stat = (label, now, next) => h('div', { class: 'stat' }, [h('span', {}, label), h('b', {}, now), next !== undefined ? h('span', { class: 'up' }, ' → ' + next) : null]);
    const card = (title, current, next, rows, price, onBuy) => h('div', { class: 'card' }, [
      h('h3', {}, title),
      h('div', { class: 'muted' }, current),
      ...rows,
      next ? h('button', { class: 'btn primary', disabled: s.coins < price ? '' : null, onclick: () => { onBuy(); openShop(); } }, `Buy ${next} · 🪙 ${money(price)}`) : h('div', { class: 'muted' }, 'Maxed out'),
    ].filter(Boolean));
    open(h('div', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [h('h2', {}, 'Shop'), h('div', { class: 'spacer' }), h('span', {}, ['You have ', h('b', {}, '🪙 ' + money(s.coins))])]),
      h('div', { class: 'cards' }, [
        card('Gloves', `Wearing: ${g.name}`, ng?.name, [
          stat('Luck ', '×' + g.luck.toFixed(2), ng && '×' + ng.luck.toFixed(2)),
          stat('Dig speed ', '×' + g.dig.toFixed(1), ng && '×' + ng.dig.toFixed(1)),
          stat('Feel for finds ', Math.round(g.sense * 100) + ' cm', ng && Math.round(ng.sense * 100) + ' cm'),
        ], ng?.price, api.onBuyGlove),
        card('Bag', `Carrying: ${b.name}`, nb?.name, [stat('Slots ', b.slots, nb?.slots)], nb?.price, api.onBuyBag),
      ]),
      h('p', { class: 'muted' }, 'Better gloves make rare finds likelier in every spot you move to next.'),
    ]), { wide: true });
  }

  function openSettings() {
    api.onPanel?.();
    const s = api.state;
    const st = s.stats;
    const rarest = st.rarest ? `${ITEM_BY_ID[st.rarest.itemId].name} (🪙 ${money(st.rarest.value)})` : '-';
    const row = (k, v) => h('div', { class: 'stat' }, [h('span', {}, k), h('b', {}, v)]);
    open(h('div', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [h('h2', {}, 'Mudlark')]),
      h('div', { class: 'cards' }, [
        h('div', { class: 'card' }, [
          h('h3', {}, 'Stats'),
          row('Finds ', st.finds.toLocaleString()),
          ...TIERS.filter((t) => t.id !== 'event').map((t) => row(`  ${t.name} `, (st.byTier[t.id] ?? 0).toLocaleString())),
          row('Coins earned ', '🪙 ' + money(st.coinsEarned)),
          row('Best find ', rarest),
          row('Best rhythm ', st.bestCombo + ' beats'),
          row('Spots dug out ', st.spots),
          row('Time digging ', Math.round(st.digSeconds / 60) + ' min'),
        ]),
        h('div', { class: 'card' }, [
          h('h3', {}, 'Settings'),
          h('button', { class: 'btn', onclick: () => { api.onSetting('sound', !s.settings.sound); openSettings(); } }, s.settings.sound ? '🔊 Sound on' : '🔇 Sound off'),
          h('button', { class: 'btn', onclick: () => { close(); api.onTutorial(); } }, 'How to play'),
          h('a', { class: 'btn', href: 'classic/' }, 'Open Ripple Classic'),
          h('button', { class: 'btn', onclick: () => { const code = api.onExport(); navigator.clipboard?.writeText(code); toast('Backup code copied'); } }, 'Copy backup code'),
          h('button', { class: 'btn', onclick: () => { const code = prompt('Paste a backup code'); if (code) api.onImport(code); } }, 'Restore from code'),
          h('button', { class: 'btn danger', onclick: () => { if (confirm('Start over? This erases all your progress.')) api.onReset(); } }, 'Start over'),
        ]),
      ]),
    ]), { wide: true });
  }

  // ---------- tutorial ----------
  const TUTORIAL = [
    'Put a thumb on each half of the screen. Your left thumb moves your left hand, your right thumb your right hand.',
    'Pull a hand toward you to scrape the creek bed and dig. Something is buried here.',
    'Felt something? Keep digging there until it shows.',
    'Found it! Hold your hand still on it to pick it up.',
    'Dig faster: alternate hands in a steady rhythm, left, right, left, right…',
  ];
  function tutorial(step) {
    if (step >= TUTORIAL.length) { tutorialEl.classList.add('hidden'); return; }
    tutorialEl.replaceChildren(h('div', {}, TUTORIAL[step]), h('button', { class: 'skip', onclick: () => api.onSetting('tutorial', 99) }, 'Skip'));
    tutorialEl.classList.remove('hidden');
  }

  return { update, toast, pop, reveal, isOpen, close, tutorial, openBag };
}
