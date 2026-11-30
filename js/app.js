// AIM dealer prototype — a tiny, dependency-free single-page app.
// Every screen is a function that returns an HTML string; clicks are handled by
// one delegated listener that looks up `data-a` (action) attributes.
import { ic } from './icons.js';
import * as D from './data.js';

const W = 1440, H = 1024;
const stage = document.getElementById('stage');
let scale = 1;

/* ------------------------------------------------------------------ state */
const state = {
  route: 'dashboard', id: null, stack: [],
  navOpen: new Set(), navCollapsed: false,
  statRange: '24h',
  feed: { order: false, addendum: false, who: null },
  prod: { q: '', cats: new Set(), types: new Set(), puc: 'All', fit: 'Any', expanded: false, selected: null },
  orders: { q: '', status: null, checked: new Set(), selected: null },
  adds: { q: '', status: null, selected: null },
  coupons: { q: '', status: 'All' },
  railTab: 'Details', panelTab: 'Details', modalTab: null,
  orderStatus: 'Pending', addendumStatus: 'Processed', addendumTemplate: 'Standard',
  // Line items on the order / addendum detail pages (name, part number, image)
  lines: {
    order: [0, 1].map(() => ({ name: 'Rear Hatch Cargo Lamps', sku: 'PT944-48260-C0', img: 'assets/img/roof-rack.jpg', qty: 111 })),
    addendum: [{ name: 'Rear Hatch Cargo Lamps', sku: 'PT944-48260-C0', img: 'assets/img/roof-rack.jpg', qty: 1 }],
  },
  addRowOpen: false, // addendum page reveals the search box from the Add menu
  // Recipients ("Sent to") are derived from the @mentions in each note's text.
  notes: [
    { id: 1, who: 'Manny Demarcuez', when: '4:22PM, 04/24/2026', isNew: true, text: '@George Lakey @Dana Ortiz customer wants the cargo lamps and floor liners installed before the weekend. Can we confirm a Friday service slot?' },
    { id: 2, who: 'George Lakey', when: '9:02AM, 04/22/2026', isNew: false, text: 'Rear Hatch Cargo Lamps are on back order, ETA from the distributor is Tuesday. @Manny Demarcuez @Sam Daniels @Priya Shah please let the customer know and hold the install bay.' },
    { id: 3, who: 'Vernedrea Williams', when: '4:10PM, 04/21/2026', isNew: false, text: 'Customer prefers text messages over phone calls.' },
  ],
  sentOpen: new Set(['note-2']),
  pricingMode: 'Traditional', commissionMode: 'Retail', rules: [...D.pricingRules], ruleCount: 16,
  breakpoints: [{ from: '$10,000', pct: '10', cap: '$10,000', applies: 'Line item' }],
  form: { image: false },
  fitOpen: new Set([0]), carousel: 0,
  coupon: null, couponSplit: 'multi',
};

const ROUTES = {
  dashboard: { nav: 'dashboard' },
  products: { nav: 'products' }, product: { nav: 'products' }, productNew: { nav: 'products' }, productEdit: { nav: 'products' },
  pricing: { nav: 'pricing', group: 'pricing' }, coupons: { nav: 'coupons', group: 'pricing' },
  orders: { nav: 'orders', group: 'orders' }, order: { nav: 'orders', group: 'orders' },
  addendums: { nav: 'addendums', group: 'orders' }, addendum: { nav: 'addendums', group: 'orders' },
  analytics: { nav: 'analytics', group: 'reporting' },
};

/* ---------------------------------------------------------------- helpers */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel) => stage.querySelector(sel);
const product = (id) => D.products.find((p) => p.id === id) || D.products[0];
const on = (b) => (b ? ' on' : '');

function toast(msg) {
  stage.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `${ic('check')}<span>${esc(msg)}</span>`;
  stage.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}
const notInPrototype = (what) => toast(`${what} isn’t part of this prototype`);

/* --------------------------------------------------------------- routing */
function go(route, id = null, { push = true } = {}) {
  closeAll();
  if (push && (state.route !== route || state.id !== id)) state.stack.push([state.route, state.id]);
  state.route = route; state.id = id;
  state.panelTab = 'Details';
  state.addRowOpen = false;
  const g = ROUTES[route]?.group;
  if (g) state.navOpen.add(g);
  history.replaceState(null, '', '#' + route + (id ? '/' + id : ''));
  render();
}
function back(fallback) {
  const prev = state.stack.pop();
  if (prev) go(prev[0], prev[1], { push: false });
  else go(fallback || 'dashboard', null, { push: false });
}

/* ------------------------------------------------------------- overlays */
const layer = () => $('#layer');
function closeAll() { const l = layer(); if (l) l.innerHTML = ''; popCb = null; }
function closeTop() { const l = layer(); if (l && l.lastElementChild) l.lastElementChild.remove(); popCb = null; }
function pushLayer(html) {
  const wrap = document.createElement('div');
  wrap.className = 'layer-item';
  wrap.style.cssText = 'position:absolute;inset:0';
  wrap.innerHTML = html;
  layer().appendChild(wrap);
  return wrap;
}
function openRail(html, width = 340) {
  closeAll();
  // No scrim: the page stays visible and clickable; clicking outside the panel closes it.
  const item = pushLayer(`<aside class="rail" style="width:${width}px">${html}</aside>`);
  item.style.pointerEvents = 'none';
}
function refreshRail(html) { const r = layer().querySelector('.rail'); if (r) r.innerHTML = html; }
function openModal(html, cls = '') {
  closeAll();
  pushLayer(`<div class="scrim"></div><div class="modal-wrap" data-a="modalBackdrop"><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div></div>`);
}
function refreshModal(html) { const m = layer().querySelector('.modal'); if (m) m.innerHTML = html; }

let popCb = null;
function rel(el) {
  const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
  return { x: (r.left - s.left) / scale, y: (r.top - s.top) / scale, w: r.width / scale, h: r.height / scale };
}
function openPopover(anchor, html, cb, { cls = '', alignRight = false } = {}) {
  const pops = layer().querySelectorAll('.popover'); const top = pops[pops.length - 1];
  if (top && !top.contains(anchor)) closeTop(); // menus opened from inside a popover stack on top of it
  const a = rel(anchor);
  const el = pushLayer(`<div class="click-catcher" data-a="closeTop"></div><div class="popover ${cls}">${html}</div>`);
  const pop = el.querySelector('.popover');
  pop.style.minWidth = Math.max(160, a.w) + 'px'; // menu is at least as wide as its trigger
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = alignRight ? a.x + a.w - pw : a.x;
  let y = a.y + a.h + 4;
  if (x + pw > W - 8) x = W - 8 - pw;
  if (y + ph > H - 8) y = Math.max(8, a.y - ph - 4);
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
  popCb = cb;
}
const menu = (items, current) => items.map((v) => `<button class="mi${on(v === current)}" data-a="pick" data-v="${esc(v)}">${esc(v)}</button>`).join('');
const checkMenu = (items, set) => items.map((v) => `<button class="mi" data-a="pickMulti" data-v="${esc(v)}"><span class="check${on(set.has(v))}">${ic('check')}</span>${esc(v)}</button>`).join('');
const exportMenu = ['Print page', 'Export to Excel', 'Export to CSV', 'Export to PDF'];

/* ----------------------------------------------------------------- shell */
function shell() {
  stage.innerHTML = `
  <header class="appbar">
    <div class="left">
      <button class="icon-btn" data-a="toggleNav" aria-label="Toggle navigation">${ic('menu')}</button>
      <div class="title">${ic('logo')}
        <div class="crumbs"><span>Gulf States</span><i class="vr"></i><span>Wilson Toyota</span><i class="vr"></i><span>Application Title</span></div>
      </div>
    </div>
    <div class="right">
      <button class="hdr-btn" data-a="nip" data-v="Inbox"><span class="count">11</span>Inbox</button>
      <i class="vr"></i>
      <button class="hdr-btn" data-a="nip" data-v="Account settings">${ic('account')}Aurora Borealis</button>
    </div>
  </header>
  <nav class="sidenav" id="nav"></nav>
  <main class="main" id="main"></main>
  <div id="layer"></div>`;
}

const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: 'home', route: 'dashboard' },
  { key: 'products', label: 'Products', icon: 'accessories', route: 'products' },
  { key: 'pricing', label: 'Pricing', icon: 'moneyBag', sub: [['pricing', 'Pricing & Profit'], ['coupons', 'Coupons']] },
  { key: 'orders', label: 'Orders', icon: 'order', sub: [['orders', 'Orders'], ['addendums', 'Addendums']] },
  { key: 'reporting', label: 'Reporting', icon: 'barChart', sub: [['analytics', 'Analytics'], ['nip:Power BI', 'Power BI']] },
  { key: 'dealership', label: 'Dealership', icon: 'dealer', sub: [['nip:Dealership settings', 'Settings'], ['nip:User management', 'Users']] },
  { key: 'support', label: 'Support', icon: 'help', nip: 'Support' },
];
function renderNav() {
  const cur = ROUTES[state.route]?.nav;
  $('#nav').innerHTML = NAV.map((n) => {
    if (!n.sub) {
      const act = n.nip ? `data-a="nip" data-v="${n.nip}"` : `data-a="nav" data-v="${n.route}"`;
      return `<button class="nav-item${on(cur === n.key)}" ${act}>${ic(n.icon)}<span class="label">${n.label}</span></button>`;
    }
    const open = state.navOpen.has(n.key);
    return `<div class="nav-group${on(open).replace(' on', ' open')}">
      <button class="nav-item" data-a="navGroup" data-v="${n.key}" aria-expanded="${open}">${ic(n.icon)}<span class="label">${n.label}</span><span class="chev">${ic('chevronRight')}</span></button>
      <div class="nav-sub">${n.sub.map(([r, l]) => r.startsWith('nip:')
        ? `<button data-a="nip" data-v="${r.slice(4)}">${l}</button>`
        : `<button class="${cur === r ? 'active' : ''}" data-a="nav" data-v="${r}">${l}</button>`).join('')}</div>
    </div>`;
  }).join('') + `<button class="btn btn-dark btn-sm present-btn" data-a="nip" data-v="Presentation Mode">Presentation Mode ${ic('newWindow')}</button>`;
}

function pageHeader({ title, back: backTo, sub, after = '', actions = '' }) {
  return `<div class="page-header">
    <div class="details">
      ${backTo ? `<button class="back" data-a="back" data-v="${backTo}" aria-label="Back">${ic('chevronLeft')}</button><i class="vr" style="height:24px"></i>` : ''}
      <div>${`<h1>${title}</h1>`}${sub ? `<div class="sub">${sub}</div>` : ''}</div>
      ${after}
    </div>
    <div class="actions">${actions}</div>
  </div>`;
}

function render() {
  renderNav();
  stage.classList.toggle('nav-collapsed', state.navCollapsed);
  const main = $('#main');
  // Scroll areas jump to the top only when switching screens; in-page updates keep their position.
  const SCROLLERS = '.content, .split > .left, .split > .right, .tbody';
  const sameScreen = lastRendered === state.route + '/' + state.id;
  const saved = sameScreen ? [...main.querySelectorAll(SCROLLERS)].map((el) => el.scrollTop) : [];
  main.innerHTML = (SCREENS[state.route] || SCREENS.dashboard)();
  main.querySelectorAll(SCROLLERS).forEach((el, i) => (el.scrollTop = saved[i] || 0));
  lastRendered = state.route + '/' + state.id;
}
let lastRendered = null;

/* ============================================================= SCREENS */
const SCREENS = {};

/* ---------- Dashboard ---------- */
SCREENS.dashboard = () => {
  const r = D.statRanges[state.statRange];
  const stat = (title, vals) => `<div class="stat"><h3>${title} <span>(${r.short})</span></h3>
    <div class="card" data-stat>${D.statRows.map((l, i) => `<div class="line"><span>${l}</span><span>${vals[i]}</span></div>`).join('')}</div></div>`;
  return pageHeader({ title: 'Dashboard', actions: `<button class="btn btn-outline" data-a="export">Export</button>` }) + `
  <div class="content">
    <div class="dash-head">
      <button class="pill-btn" data-a="statRange"><span><b>Stats:</b> <span class="secondary">${r.label}</span></span>${ic('chevronDown')}</button>
      <div class="right">
        <button class="icon-btn" data-a="refreshStats" aria-label="Refresh">${ic('reset')}</button>
        <button class="icon-btn outline" data-a="nip" data-v="Dashboard settings" aria-label="Settings">${ic('settings')}</button>
      </div>
    </div>
    <div class="stat-grid">${stat('Orders', r.orders)}${stat('Per presentation', r.perPres)}${stat('Close %', r.close)}</div>
    <div class="dash-rule"></div>
    <div class="dash-cols">
      <div class="feed"><h3>Activity</h3>
        <div class="card">
          <div class="fhead">
            <button class="chip${on(state.feed.order)}" data-a="feedType" data-v="order">Orders</button>
            <button class="chip${on(state.feed.addendum)}" data-a="feedType" data-v="addendum">Addendums</button>
            <button class="chip${on(state.feed.who)}" data-a="feedWho">${state.feed.who || 'Salesman'} ${ic('chevronDown')}</button>
          </div>
          <div id="feed">${feedRows()}</div>
        </div>
      </div>
      <div class="feed news"><h3>What’s new</h3>
        <div class="card">${D.whatsNew.map((n) => `<button class="feed-row" data-a="nav" data-v="products">
          <span class="stack gap-4" style="width:229px"><span class="t">${n.title}</span><span class="m">${n.meta}</span></span>
          <span class="go">${ic('arrow')}</span></button>`).join('')}</div>
      </div>
    </div>
  </div>`;
};
function feedRows() {
  const { order, addendum, who } = state.feed;
  const rows = D.activity.map((a, i) => ({ ...a, i })).filter((a) =>
    (!(order || addendum) || (order && a.type === 'order') || (addendum && a.type === 'addendum')) && (!who || a.who === who));
  if (!rows.length) return `<div class="empty-row">No activity matches these filters.</div>`;
  return rows.map((a) => `<button class="feed-row" data-a="feedGo" data-v="${a.i}">
    <span class="l">${ic(a.kind === 'warning' ? 'warning' : 'info')}<span class="stack gap-4"><span class="t">${a.title}</span><span class="m">${a.meta}</span></span></span>
    <span class="go">${ic('arrow')}</span></button>`).join('');
}

/* ---------- Products ---------- */
const PROD_COLS = 'style="grid-template-columns:275px 66px 87px 64px 114px 84px 96px 121px 96px 1fr;column-gap:0;padding:0 16px"';
SCREENS.products = () => {
  const p = state.prod;
  const catLabel = p.cats.size ? (p.cats.size === 1 ? [...p.cats][0] : `${p.cats.size} selected`) : 'All';
  const typeLabel = p.types.size ? (p.types.size === 1 ? [...p.types][0] : `${p.types.size} types`) : 'Custom Parts';
  return pageHeader({
    title: 'Products',
    actions: `<button class="icon-btn" data-a="nip" data-v="Table settings" aria-label="Settings">${ic('settings')}</button>
      <button class="icon-btn" data-a="print" aria-label="Print">${ic('print')}</button>
      <button class="btn btn-outline" data-a="export">Export</button>
      <button class="btn btn-brand" data-a="nav" data-v="productNew">Add Custom Product ${ic('add')}</button>`,
  }) + `
  <div class="content list">
    <div class="toolbar">
      <label class="search">${ic('search')}<input data-search="prod" placeholder="Search" value="${esc(p.q)}"></label>
      <button class="chip${on(p.fit !== 'Any')}" data-a="prodFit">Vehicle Fit: ${esc(p.fit)} ${ic('chevronDown')}</button>
      <button class="chip${on(p.cats.size)}" data-a="prodCat">Category: ${esc(catLabel)} ${ic('chevronDown')}</button>
      <button class="chip${on(p.puc !== 'All')}" data-a="prodPuc">PUC: ${p.puc === 'Priced Under Cost' ? 'Only' : p.puc === 'Standard Price' ? 'Standard' : 'All'} ${ic('chevronDown')}</button>
      <button class="chip${on(p.types.size)}" data-a="prodType">${esc(typeLabel)} ${ic('chevronDown')}</button>
      <button class="chip" data-a="nip" data-v="More filters">Other ${ic('chevronDown')}</button>
    </div>
    <div class="table">
      <div class="trow thead" ${PROD_COLS}><span>Order &amp; Customer</span><span>Hidden</span><span>Req Install</span><span>PUC?</span><span>Prod Type</span><span>Part MSRP</span><span>Part Cost</span><span>Parts Dept Profit</span><span>Lbr Hrs</span><span>Sales Dept Profit</span></div>
      <div class="tbody" id="tbody">${prodRows()}</div>
    </div>
  </div>`;
};
function prodRows() {
  const p = state.prod, q = p.q.toLowerCase();
  const list = D.products.filter((x) =>
    (!q || x.name.toLowerCase().includes(q) || x.sku.toLowerCase().includes(q)) &&
    (!p.cats.size || p.cats.has(x.category)) && (!p.types.size || p.types.has(x.type)) &&
    (p.puc === 'All' || (p.puc === 'Priced Under Cost') === x.puc));
  if (!list.length) return `<div class="empty-row">No products match. <button class="link-btn" data-a="clearProd">Clear filters</button></div>`;
  const row = (x, child = false) => `<div class="trow clickable${on(p.selected === x.id).replace(' on', ' selected')}" ${PROD_COLS} data-a="prodRow" data-v="${x.id}">
    <span class="cell-name" style="${child ? 'padding-left:32px' : ''}">
      ${x.type === 'Package' && !child ? `<span class="thumb empty"><span class="icon-btn sm" data-a="togglePkg" style="transform:rotate(${p.expanded ? 90 : 0}deg)">${ic('chevronRight')}</span></span>`
        : child || !x.img ? '<span class="thumb ph" aria-hidden="true"></span>' : `<img class="thumb" src="${x.img}" alt="" loading="lazy">`}
      <span class="stack"><span class="t">${esc(x.name)}</span><span class="s">${esc(x.sku)}</span></span></span>
    <span>${x.hidden}</span><span>${x.reqInstall}</span>
    <span style="display:flex;align-items:center;gap:2px">${x.puc ? 'Y' + ic('warning').replace('width="20" height="20"', 'width="16" height="16"') : 'N'}</span>
    <span>${x.type}</span><span>${x.msrp}</span><span>${x.cost}</span><span>${x.partsProfit}</span><span>${x.lbr}</span><span>${x.salesProfit}</span></div>`;
  return list.map((x) => row(x) + (x.type === 'Package' && p.expanded ? [product('p-lamps'), product('p-mud')].map((c) => row(c, true)).join('') : '')).join('');
}
function productRail(id) {
  const x = product(id);
  const prices = ['Retail Price', 'Retail Part Price', 'Part MSRP', 'Part Cost', 'Parts Dept Profit', 'Part Cost to Sales', 'Lbr Hrs', 'ALR', 'Total Lbr Sales', 'Int. Cost to Sales', 'Sales Dept. GP', 'Comm', 'Sales Dept Net Profit'];
  return `<div class="rail-head"><div class="grow"><div class="h20">${esc(x.name)}</div><div class="b16 muted" style="margin-top:6px">${esc(x.sku)}</div></div>
      <button class="icon-btn outline" data-a="openProduct" data-v="${x.id}" aria-label="Open product page">${ic('newWindow')}</button>
      <button class="icon-btn outline" data-a="closeAll" aria-label="Close">${ic('close')}</button></div>
    <div class="rail-body">
      ${x.img ? `<img class="rail-img" src="${x.img}" alt="">` : ''}
      ${x.puc ? `<div class="puc">${ic('warningCircle')}Priced under cost<button class="link" data-a="nav" data-v="pricing">View formula</button></div>` : '<div style="height:16px"></div>'}
      <div class="toggles">
        <label class="switch-row" data-a="toggle"><span class="switch on"></span>Hide Product</label>
        <label class="switch-row" data-a="toggle"><span class="switch on"></span>Requires Install</label>
      </div>
      <div class="prices">${prices.map((l) => `<div class="r"><span class="bold">${l}</span><span>165.00</span></div>`).join('')}</div>
    </div>`;
}

/* ---------- Product (read only) ---------- */
SCREENS.product = () => {
  const x = product(state.id || 'p-tint');
  const imgs = [x.img || D.vehicle.img, D.vehicle.img, 'assets/img/corolla.jpg'];
  const i = state.carousel % imgs.length;
  const dl = (rows, cls = '') => `<dl class="pv-grid ${cls}">${rows.map(([k, v, b]) => `<dt>${k}</dt><dd class="${b ? 'bold' : ''}">${v}</dd>`).join('')}</dl>`;
  return pageHeader({ title: esc(x.name), back: 'products' }) + `
  <div class="content">
    <div class="product-view">
      <div class="carousel">
        <img src="${imgs[i]}" alt="${esc(x.name)}" style="object-fit:${i ? 'contain;background:#fff' : 'cover'}">
        <div class="ctrl"><button class="icon-btn dark" data-a="carousel" data-v="-1" aria-label="Previous image">${ic('chevronLeft')}</button>
          <span>${i + 1} of ${imgs.length}</span>
          <button class="icon-btn dark" data-a="carousel" data-v="1" aria-label="Next image">${ic('chevronRight')}</button></div>
      </div>
      <div>
        <span class="status">Live</span>
        <h2 style="font-size:32px;font-weight:600;letter-spacing:-.5px;margin:20px 0">${esc(x.name)}</h2>
        <button class="btn btn-dark" data-a="nav" data-v="productEdit">Edit Product ${ic('edit')}</button>
        <div class="stack gap-8 b16 secondary" style="margin:24px 0 20px">
          <span>SKU: ${esc(x.sku)}</span><span>Manufacturer:</span>
          <label class="switch-row b14" data-a="toggle" style="font-size:14px"><span class="switch"></span>Hide Product</label>
          <label class="switch-row" data-a="toggle" style="font-size:14px"><span class="switch"></span>Requires Install</label>
        </div>
        <div class="pv-section" style="border-top:1px solid var(--border-primary)"><div class="h20">Details</div>
          ${dl([['Category', 'Interior Products'], ['Subcategory', 'Illuminated Door Sills'], ['Description', '4'], ['Product grouping', 'PT206-35250-02'], ['Related products', 'Lorem, ipsum dolor, sit'], ['Required products', 'Lorem, ipsum dolor, sit amet consectetur, ipsum dolor'], ['Other', 'D-Cab']])}</div>
        <div class="pv-section"><div class="h20">Pricing</div>
          ${dl([['Part MSRP', '$0.00'], ['Cost', '$0.00'], ['Current labor time', '0.00 hours']], 'money')}
          <div class="divider" style="margin:12px 0"></div>
          ${dl([['Part-only price', '$0.00', 1], ['Retail-installed price', '$0.00', 1]], 'money')}</div>
        <div class="pv-section"><div class="h20">Profits &amp; Commissions</div>
          ${dl([['Retail price', '$0.00'], ['Part cost', '$0.00'], ['Part cost to sales', '$0.00'], ['Total labor sales', '$0.00'], ['Internal cost  to sales', '$0.00']], 'money')}
          <div class="divider" style="margin:12px 0"></div>
          ${dl([['Parts dept. profit', '$0.00', 1], ['Sales dept. profit', '$0.00', 1], ['Sales commission', '$0.00', 1]], 'money')}</div>
        <div style="padding:24px 0 40px"><div class="h16">Fitments</div>
          <p class="secondary" style="margin:8px 0 16px">This product fits 221 vehicle variants. 4 models, 221 variants between 2020 and 2023.</p>
          <div class="fit">${D.fitments.map((f, n) => `<div class="fit-row${on(state.fitOpen.has(n)).replace(' on', ' open')}" data-a="fit" data-v="${n}">
            <span class="chev">${ic('chevronRight')}</span>
            <div><div class="bold">${f.model}</div><div class="v">${f.variants}</div></div></div>`).join('')}</div>
        </div>
      </div>
    </div>
  </div>`;
};

/* ---------- Add / edit product ---------- */
function productForm(edit) {
  const v = (s) => (edit ? s : '');
  const img = edit || state.form.image;
  return `<div class="content"><form class="form-card" data-form="${edit ? 'edit' : 'new'}" onsubmit="return false">
    <section><div class="h20">Basic Information</div>
      ${img ? `<img class="form-hero" src="assets/img/window-tint.jpg" alt="">
        <div class="stack gap-8"><span class="caps">Uploaded image</span><div class="file-row">tint.jpg<button type="button" class="icon-btn sm" data-a="removeImage" aria-label="Remove image">${ic('delete')}</button></div></div>
        <button type="button" class="link-btn" data-a="addImage">Upload another image ${ic('upload')}</button><div class="divider"></div>`
      : `<button type="button" class="dropzone" data-a="addImage">${ic('upload')}<span class="bold">Upload Product Image</span><span class="b12 muted">Supports PNG, SVG, JPG</span></button>`}
      <div class="field"><label>Product Name</label><input class="input" name="name" value="${v('5% Window Tint')}"></div>
      <div class="field"><label>SKU</label><input class="input" name="sku" value="${v('11111')}"></div>
      <div class="row"><div class="field"><label>Manufacturer</label><input class="input" value="${v('Toyota of Denton')}"></div>
        <div class="field"><label>Status</label><select class="select"><option>Live</option><option>Draft</option><option>Archived</option></select></div></div>
      <div class="row"><div class="stack gap-12">
          <label class="switch-row" data-a="toggle"><span class="switch"></span>Hide from presentation</label>
          <label class="switch-row" data-a="toggle"><span class="switch"></span>Hide from Accessory zone</label></div>
        <div><label class="switch-row" data-a="toggle"><span class="switch${on(edit)}"></span>Requires Install</label></div></div>
    </section>
    <section><div class="h20">Details</div>
      <div class="row"><div class="field"><label>Category</label><select class="select">${['Exterior Styling', 'Interior', 'Electronics', 'Overlanding', 'TRD'].map((o) => `<option>${o}</option>`).join('')}</select></div>
        <div class="field"><label>Subcategory</label><select class="select"><option>Default</option><option>Window film</option></select></div></div>
      <div class="field"><label>Description</label><textarea class="input" rows="6">${v('Window tint for all your tinting needs')}</textarea></div>
    </section>
    <section><div class="h20">Product Grouping</div>
      <div class="row"><div class="field"><label>Group Name</label><input class="input"></div><div class="field"><label>Option Name</label><input class="input"></div></div>
      <div class="field"><label>Related Products (Comma separated list of part numbers)</label><input class="input"></div>
      <div class="field"><label>Required Products (Comma separated list of part numbers)</label><input class="input"></div>
    </section>
    <section><div class="h16">Pricing</div>
      <div class="row"><div class="field"><label>Part MSRP</label><input class="input" value="${edit ? '$300.00' : '$0.00'}"></div>
        <div class="field"><label>${edit ? 'Cost' : 'Current Labor Time'}</label><input class="input" value="${edit ? '$50' : '0.00'}"></div>
        <div class="field"><label>${edit ? 'Current Labor Time' : 'Cost'}</label><input class="input" value="${edit ? '2' : '$0.00'}"></div></div>
    </section>
    <section><div class="h20">Profits &amp; Commissions</div>
      ${edit ? `<div class="field" style="width:50%"><label>Flat Commission</label><input class="input" value="$0.00"></div>
        <div class="calc"><dl class="pv-grid money" style="margin:0;grid-template-columns:1fr auto">${['Retail price', 'Part cost', 'Part cost to sales', 'Total labor sales', 'Internal cost  to sales'].map((k) => `<dt>${k}</dt><dd>$0.00</dd>`).join('')}</dl>
        <div class="divider" style="margin:12px 0"></div><dl class="pv-grid money" style="margin:0;grid-template-columns:1fr auto">${['Parts dept. profit', 'Sales dept. profit', 'Sales commission'].map((k) => `<dt>${k}</dt><dd class="bold">$0.00</dd>`).join('')}</dl></div>`
      : `<div class="row"><div class="field"><label>Retail Price</label><input class="input" value="$0.00"></div><div class="field"><label>Part Cost</label><input class="input" value="$0.00"></div></div>
        <div class="row"><div class="field"><label>Part Cost To Sales</label><input class="input" value="$0.00"></div><div class="field"><label>Internal Cost To Sales</label><input class="input" value="$0.00"></div><div class="field"><label>Total Labor Sales</label><input class="input" value="$0.00"></div></div>`}
    </section>
    <section><div class="h20">Fitments</div>
      <div class="row"><div class="field"><label>Years</label><select class="select"><option>Select years</option><option>2020–2023</option><option>2024–2026</option></select></div>
        <div class="field"><label>Models</label><select class="select"><option>Select Models</option><option>Camry</option><option>Corolla</option><option>RAV4</option><option>Tacoma</option></select></div></div>
      <button type="button" class="link-btn" data-a="nip" data-v="Additional fitments">${ic('add')} Add additional fitment</button>
      <label class="opt" data-a="check"><span class="check">${ic('check')}</span>Automatically add new model years as they become available</label>
    </section>
    <div class="form-footer"><button type="button" class="btn btn-brand" data-a="${edit ? 'saveProduct' : 'createProduct'}">${edit ? 'Save Changes' : 'Add Custom Product'}</button></div>
  </form></div>`;
}
SCREENS.productNew = () => { return pageHeader({ title: 'Add Custom Product', back: 'products' }) + productForm(false); };
SCREENS.productEdit = () => pageHeader({ title: 'Edit 5% Window Tint', back: 'product' }) + productForm(true);

/* ---------- Pricing ---------- */
SCREENS.pricing = () => pageHeader({ title: 'Pricing &amp; Profit' }) + `
  <div class="content"><div class="narrow">
    <h2 class="h20" style="margin-top:12px">Global Labor Rates</h2>
    <div class="card pcard"><div class="row">
      ${[['True Cost of Labor', '$28.00 / hr'], ['Internal Labor Rate', '$130.00 / hr'], ['Retail Labor Rate', '$211.00 / hr']].map(([l, val]) => `<div class="field"><label class="bold" style="color:#000">${l}</label><input class="input" style="height:48px" value="${val}"></div>`).join('')}
    </div></div>
    <h2 class="h20">Retail pricing formulas</h2>
    <div class="card pcard">
      <div class="seg">${['Traditional', 'Revenue Sharing'].map((m) => `<button class="${on(state.pricingMode === m)}" data-a="pricingMode" data-v="${m}">${m}</button>`).join('')}</div>
      ${state.pricingMode === 'Traditional' ? traditional() : revenueSharing()}
    </div>
    <h2 class="h20">Sales Commission Table</h2>
    <div class="card pcard">
      <div class="seg">${[['Retail', 'Calculate against Retail Price'], ['Profit', 'Calculate against Sales Dept. Profit']].map(([k, l]) => `<button class="${on(state.commissionMode === k)}" data-a="commissionMode" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="card pcard">
        <div style="display:flex;justify-content:space-between;align-items:center"><div class="h20">${state.breakpoints.length} breakpoint${state.breakpoints.length === 1 ? '' : 's'}</div>
          <button class="btn btn-dark" data-a="addBreakpoint">Add breakpoint ${ic('add')}</button></div>
        <div class="table">
          <div class="trow thead" style="grid-template-columns:200px 160px 140px 1fr 40px"><span>${state.commissionMode === 'Retail' ? 'Retail Price Range' : 'Sales Dept. Profit Range'}</span><span>Commission</span><span>$ Cap</span><span>Cap Applies to</span><span></span></div>
          <div class="tbody">${state.breakpoints.map((b, i) => `<div class="trow" style="grid-template-columns:200px 160px 140px 1fr 40px">
            <span style="display:flex;align-items:center;gap:8px"><input class="input sm" style="width:90px" value="${b.from}"> and up</span>
            <span class="input-group" style="width:140px"><input style="width:70px;text-align:center" value="${b.pct}"><select><option>%</option><option>$</option></select></span>
            <span><input class="input sm" style="width:90px" value="${b.cap}"></span>
            <span style="display:flex;gap:28px">${['Entire order', 'Line item'].map((o) => `<span class="opt${on(b.applies === o)}" data-a="capApplies" data-i="${i}" data-v="${o}"><span class="radio${on(b.applies === o)}">${ic('check')}</span>${o}</span>`).join('')}</span>
            <button class="icon-btn sm" data-a="delBreakpoint" data-v="${i}" aria-label="Delete">${ic('delete')}</button></div>`).join('')}</div>
        </div>
      </div>
    </div>
    <div style="height:40px"></div>
  </div></div>`;
function sel(opts, w) { return `<select style="${w ? 'width:' + w + 'px' : ''}">${opts.map((o) => `<option>${o}</option>`).join('')}</select>`; }
function traditional() {
  const pct = () => `<span class="input-group">${sel(['+', '−'])}<input value="0">${sel(['%', '$'])}</span>`;
  return `<div class="card pcard">
      <div class="h20">Global default formula</div>
      <div class="stack gap-12"><span class="caps" style="font-size:12px">Profit Calculation</span>
        <div class="formula">Retail Price <b>−</b> <span class="input-group">${sel(['Part Cost', 'Part MSRP'], 150)}</span>${pct()} <b>+</b> <span class="input-group">${sel(['Internal Labor Sale', 'Retail Labor Sale'], 160)}</span>${pct()}</div></div>
      <div class="divider"></div>
      <div class="stack gap-12"><span class="caps" style="font-size:12px">Retail Installed Pricing</span>
        <div class="formula"><span class="input-group">${sel(['Part MSRP', 'Part Cost'], 150)}</span>${pct()} <b>+</b> <span class="input-group">${sel(['Retail Labor Sale', 'Internal Labor Sale'], 160)}</span>${pct()}</div></div>
    </div>
    <div class="card pcard">
      <div style="display:flex;justify-content:space-between;align-items:center"><div class="h20">${state.ruleCount} Rules</div><button class="btn btn-dark" data-a="addRule">Add Rule ${ic('add')}</button></div>
      <div class="table">
        <div class="trow thead" style="grid-template-columns:230px 1fr 1fr 88px"><span>Scope</span><span>Retail Installed Pricing</span><span>Profit Calculation</span><span></span></div>
        <div class="tbody">${state.rules.map((r, i) => `<div class="trow" style="grid-template-columns:230px 1fr 1fr 88px;padding-top:10px;padding-bottom:10px">
          <span class="cell-name"><span class="stack"><span class="t">${r.scope}</span><span class="s">${r.detail}</span></span></span>
          <span>(Part MSRP + 20%) + (Retail Labor Sale + 20%)</span><span>Retail Price - ((Part Cost + 20%) + (Internal Labor Sale))</span>
          <span class="row-actions"><button class="icon-btn sm" data-a="nip" data-v="Rule editor" aria-label="Edit">${ic('edit')}</button><button class="icon-btn sm" data-a="delRule" data-v="${i}" aria-label="Delete">${ic('delete')}</button></span></div>`).join('')}</div>
      </div>
    </div>`;
}
function revenueSharing() {
  return `<div class="card pcard"><div class="h20">Revenue split by department</div>
    <p class="secondary">Retail price is split across departments by percentage instead of a cost-plus formula.</p>
    <div class="row">${[['Parts Dept.', '40'], ['Sales Dept.', '35'], ['Service Dept.', '25']].map(([l, v]) => `<div class="field"><label>${l}</label><span class="input-group" style="height:40px"><input value="${v}" style="flex:1"><span class="addon">${ic('percent')}</span></span></div>`).join('')}</div></div>`;
}

/* ---------- Coupons ---------- */
const CPN_COLS = 'style="grid-template-columns:311px 118px 101px 126px 159px 1fr 120px;column-gap:0;padding:0 16px"';
SCREENS.coupons = () => pageHeader({
  title: 'Coupons',
  actions: `<button class="btn btn-outline" data-a="export">Export</button><button class="btn btn-brand" data-a="couponNew">New Coupon</button>`,
}) + `
  <div class="content">
    <div class="toolbar">
      <label class="search">${ic('search')}<input data-search="coupons" placeholder="Search" value="${esc(state.coupons.q)}"></label>
      <button class="chip" data-a="nip" data-v="Created filter">Created ${ic('chevronDown')}</button>
      <button class="chip${on(state.coupons.status !== 'All')}" data-a="couponStatus">${state.coupons.status === 'All' ? 'Status' : state.coupons.status} ${ic('chevronDown')}</button>
      <button class="chip" data-a="nip" data-v="Duration filter">Duration ${ic('chevronDown')}</button>
    </div>
    <div class="table">
      <div class="trow thead" ${CPN_COLS}><span>Coupon Name</span><span>Discount %</span><span>Code</span><span>Status</span><span>Duration</span><span>Created by</span><span></span></div>
      <div class="tbody" id="tbody">${couponRows()}</div>
    </div>
  </div>`;
function couponRows() {
  const { q, status } = state.coupons;
  const list = D.coupons.map((c, i) => ({ ...c, i })).filter((c) => (!q || (c.name + c.code).toLowerCase().includes(q.toLowerCase())) && (status === 'All' || (status === 'Active') === c.active));
  if (!list.length) return `<div class="empty-row">No coupons match.</div>`;
  return list.map((c) => `<div class="trow clickable" ${CPN_COLS} data-a="couponOpen" data-v="${c.i}">
    <span class="cell-name"><span class="stack"><span class="t">${esc(c.name)}</span><span class="s">${esc(c.desc)}</span></span></span>
    <span>${c.pct}</span><span>${c.code}</span><span><span class="status${c.active ? '' : ' off'}">${c.active ? 'Active' : 'Inactive'}</span></span>
    <span>${c.duration}</span><span>${c.by}</span>
    <span class="row-actions"><button class="icon-btn sm" data-a="couponCopy" data-v="${c.i}" aria-label="Duplicate">${ic('copy')}</button><button class="icon-btn sm" data-a="couponOpen" data-v="${c.i}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn sm" data-a="couponDel" data-v="${c.i}" aria-label="Delete">${ic('delete')}</button></span></div>`).join('');
}
function couponModal() {
  const c = state.coupon.data, isNew = state.coupon.i == null;
  const tab = state.modalTab || 'Details';
  const body = tab === 'Details' ? `
    <div class="field"><label>Discount Name</label><input class="input sm" value="${esc(c.name)}" placeholder="e.g. Military discount"></div>
    <div class="field"><label>Description</label><textarea class="input" rows="3">${esc(c.desc)}</textarea></div>
    <div class="row"><div class="field" style="flex:0 0 155px"><label>Discount %</label><span class="input-group"><input value="${parseInt(c.pct) || ''}" style="width:70px;text-align:center"><select><option>%</option><option>$</option></select></span></div>
      <div class="field"><label>Discount Code</label><input class="input sm" value="${esc(c.code)}"></div></div>
    <div class="row"><div class="field"><label>From</label><span class="input-group"><input value="${c.duration.split(' - ')[0] || ''}" style="flex:1"><span class="addon">${ic('calendar')}</span></span></div>
      <div class="field"><label>To</label><span class="input-group"><input value="${c.duration.split(' - ')[1] || ''}" style="flex:1"><span class="addon">${ic('calendar')}</span></span></div></div>
    <div class="card pcard" style="gap:12px;padding:16px"><span class="bold">Apply discount to:</span>
      <span class="opt${on(state.couponSplit === 'sales')}" data-a="couponSplit" data-v="sales"><span class="radio${on(state.couponSplit === 'sales')}">${ic('check')}</span>Sales Dept. Profit</span>
      <span class="opt${on(state.couponSplit === 'multi')}" data-a="couponSplit" data-v="multi"><span class="radio${on(state.couponSplit === 'multi')}">${ic('check')}</span>Distributed across multiple departments</span>
      ${state.couponSplit === 'multi' ? `<div class="row" style="gap:24px">${['Parts Dept. Profit', 'Sales Dept. Profit', 'Service Dept. Profit'].map((l) => `<div class="field"><label>${l}</label><span class="input-group"><input value="33.00" style="flex:1"><span class="addon">${ic('percent')}</span></span></div>`).join('')}</div>` : ''}
    </div>`
    : `<span class="b12 bold">Discount applies to ${226 + state.coupon.parts.length * 18} parts</span>
    <div class="card" style="padding:12px 12px 4px">
      <label class="search" style="width:100%;border-radius:8px;margin-bottom:4px"><input data-enter="addPart" placeholder="Add a part"><button class="icon-btn sm" data-a="addPart" aria-label="Add part">${ic('add')}</button></label>
      <div class="trow" style="grid-template-columns:1fr auto 32px;min-height:44px;border-bottom:1px solid var(--border-primary);padding:0"><span class="bold">All TRD accessories</span><span class="secondary">226 parts</span><button class="icon-btn sm" aria-label="Remove" data-a="nip" data-v="Removing groups">${ic('delete')}</button></div>
      ${state.coupon.parts.map((p, i) => `<div class="trow" style="grid-template-columns:1fr 32px;min-height:44px;border-bottom:1px solid var(--border-primary);padding:0"><span class="bold">${esc(p)}</span><button class="icon-btn sm" data-a="delPart" data-v="${i}" aria-label="Remove">${ic('delete')}</button></div>`).join('')}
    </div>`;
  return `<div class="m-head"><div><span class="status${c.active ? '' : ' off'}">${c.active ? 'Active' : 'Inactive'}</span><h2 style="margin-top:8px">${esc(c.name || 'New Coupon')}</h2></div>
    <button class="icon-btn dark" data-a="closeAll" aria-label="Close">${ic('close')}</button></div>
    <div class="tabs">${['Details', 'Applicable parts'].map((t) => `<button class="tab${on(tab === t)}" data-a="modalTab" data-v="${t}">${t}</button>`).join('')}</div>
    <div class="m-body">${body}</div>
    <div class="m-foot no-rule"><button class="btn btn-outline btn-lg" data-a="closeAll">Cancel</button><button class="btn btn-brand btn-lg" data-a="couponSave">${isNew ? 'Create' : 'Save'}</button></div>`;
}

/* ---------- Orders ---------- */
const ORD_COLS = 'style="grid-template-columns:48px 155px 98px 98px 80px 186px 196px 105px 1fr;column-gap:0;padding:0 16px"';
SCREENS.orders = () => pageHeader({ title: 'Orders', actions: `<button class="btn btn-outline" data-a="export">Export</button>` }) + `
  <div class="content">
    <div class="toolbar">
      <label class="search">${ic('search')}<input data-search="orders" placeholder="Search" value="${esc(state.orders.q)}"></label>
      <button class="chip on" data-a="nip" data-v="Date picker">Created: 3/24/2026 ${ic('chevronDown')}</button>
      <button class="chip" data-a="nip" data-v="Type filter">Type ${ic('chevronDown')}</button>
      <button class="chip${on(state.orders.status)}" data-a="ordersStatus">${state.orders.status || 'Status'} ${ic('chevronDown')}</button>
      <button class="chip" data-a="nip" data-v="Category filter">Category ${ic('chevronDown')}</button>
    </div>
    <div class="table">
      <div class="trow thead" ${ORD_COLS}><span></span><span>Order &amp; Customer</span><span>Date</span><span>Type</span><span>Duration</span><span>Status</span><span>Sales Consultant</span><span>Retail</span><span>Comm</span></div>
      <div class="tbody" id="tbody">${orderRows()}</div>
    </div>
  </div>`;
function orderRows() {
  const { q, status, checked, selected } = state.orders;
  const list = D.orders.filter((o) => (!q || (o.id + o.customer + o.consultant).toLowerCase().includes(q.toLowerCase())) && (!status || o.status === status));
  if (!list.length) return `<div class="empty-row">No orders match.</div>`;
  return list.map((o) => `<div class="trow clickable${selected === o.id ? ' selected' : ''}" ${ORD_COLS} data-a="orderRow" data-v="${o.id}">
    <span><span class="check${on(checked.has(o.id))}" data-a="orderCheck" data-v="${o.id}" role="checkbox" aria-checked="${checked.has(o.id)}">${ic('check')}</span></span>
    <span class="cell-name"><span class="stack"><span class="t">${o.id}</span><span class="s">${o.customer}</span></span></span>
    <span>${o.date}</span><span>${o.type}</span><span>${o.duration}</span>
    <span><button class="select sm" style="width:170px;text-align:left" data-a="rowStatus" data-kind="order" data-v="${o.id}">${o.status}</button></span>
    <span>${o.consultant}</span><span>${o.retail}</span><span>${o.comm}</span></div>`).join('');
}

/* ---------- Addendums ---------- */
const ADD_COLS = 'style="grid-template-columns:192px 98px 92px 80px 80px 139px 159px 87px 1fr;column-gap:0;padding:0 16px"';
SCREENS.addendums = () => pageHeader({
  title: 'Addendums',
  actions: `<button class="btn btn-outline" data-a="export">Export</button><button class="btn btn-brand" data-a="editModal" data-v="newAddendum">New Addendum</button>`,
}) + `
  <div class="content">
    <div class="toolbar">
      <label class="search">${ic('search')}<input data-search="adds" placeholder="Search" value="${esc(state.adds.q)}"></label>
      <button class="chip" data-a="nip" data-v="Created filter">Created ${ic('chevronDown')}</button>
      <button class="chip${on(state.adds.status)}" data-a="addsStatus">${state.adds.status || 'Status'} ${ic('chevronDown')}</button>
      <button class="chip" data-a="nip" data-v="Category filter">Category ${ic('chevronDown')}</button>
      <button class="chip" data-a="nip" data-v="Timeframe filter">Timeframe ${ic('chevronDown')}</button>
    </div>
    <div class="table">
      <div class="trow thead" ${ADD_COLS}><span>Addendum &amp; Customer</span><span>Date</span><span>Duration</span><span>Stock#</span><span>MSRP</span><span>Status</span><span>SalesPerson</span><span>Retail</span><span>Comm</span></div>
      <div class="tbody" id="tbody">${addRows()}</div>
    </div>
  </div>`;
function addRows() {
  const { q, status, selected } = state.adds;
  const list = D.addendums.filter((a) => (!q || (a.id + a.customer + a.stock).toLowerCase().includes(q.toLowerCase())) && (!status || a.status === status));
  if (!list.length) return `<div class="empty-row">No addendums match.</div>`;
  return list.map((a) => `<div class="trow clickable${selected === a.id ? ' selected' : ''}" ${ADD_COLS} data-a="addRow" data-v="${a.id}">
    <span class="cell-name"><span class="stack"><span class="t">${a.id}</span><span class="s">${a.customer}</span></span></span>
    <span>${a.date}</span><span>${a.duration}</span><span>${a.stock}</span><span>${a.msrp}</span>
    <span><button class="select sm" style="width:96px;text-align:left" data-a="rowStatus" data-kind="addendum" data-v="${a.id}">${a.status}</button></span>
    <span>${a.sales}</span><span>${a.retail}</span><span>${a.comm}</span></div>`).join('');
}

/* ---------- Quick view rail (orders + addendums) ---------- */
function recordRail(kind, id) {
  const rec = kind === 'order' ? D.orders.find((o) => o.id === id) : D.addendums.find((a) => a.id === id);
  const statuses = kind === 'order' ? D.orderStatuses : D.addendumStatuses;
  const tab = state.railTab;
  const c = D.customer, v = D.vehicle;
  let body = '';
  if (tab === 'Details') {
    body = `<div class="panel-card" style="margin-top:12px"><div class="h20" style="margin-bottom:14px">${rec.customer}</div>
      <dl class="meta-grid" style="grid-template-columns:100px 1fr;font-size:14px;row-gap:12px;margin:0">
        <dt>Phone</dt><dd>${c.phone}</dd><dt>Email</dt><dd>${c.email}</dd><dt>Address</dt><dd>${c.address}</dd></dl>
      <div class="divider" style="margin:14px 0"></div>
      <dl class="meta-grid" style="grid-template-columns:100px 1fr;font-size:14px;margin:0"><dt>Salesperson</dt><dd>${c.salesperson}</dd></dl></div>
      ${vehicleCard()}
      <div class="panel-card"><div class="h20" style="margin-bottom:12px">Product list (3)</div>
        ${[0, 1, 2].map(() => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border-primary)"><span class="stack"><span class="bold">Rear Hatch Cargo Lamps</span><span class="b12 muted">Qty 1</span></span><span>165.00</span></div>`).join('')}
        <div class="bold" style="text-align:right;margin-top:12px">Total: $1,230.33</div></div>`;
  } else body = tab === 'Notes' ? notesTab() : historyTab(kind, rec.status);
  return `<div class="rail-head" style="align-items:center"><div class="grow" style="font-size:24px;font-weight:600">${rec.id}</div>
      <button class="icon-btn outline" data-a="openRecord" data-kind="${kind}" data-v="${rec.id}" aria-label="Open full page">${ic('newWindow')}</button>
      <button class="icon-btn outline" data-a="closeAll" aria-label="Close">${ic('close')}</button></div>
    <div style="padding:0 20px 8px"><button class="select" style="text-align:left" data-a="rowStatus" data-kind="${kind}" data-v="${rec.id}" data-rail="1">${rec.status}</button></div>
    <div class="tabs" style="padding:0 20px">${['Details', 'Notes', 'History'].map((t) => `<button class="tab${on(tab === t)}" data-a="railTab" data-v="${t}">${t}${t !== 'Details' ? '<i class="dot"></i>' : ''}</button>`).join('')}</div>
    <div class="rail-body" style="background:#fff">${body}</div>`;
}
function vehicleCard() {
  const v = D.vehicle;
  return `<div class="panel-card">
    <div class="vehicle-img"><span class="swatches"><i style="background:#2b3a6b"></i><i style="background:#1d1d1d"></i></span><img src="${v.img}" alt="${v.model}"></div>
    <div class="meta-line"><span>${v.stock}</span><i class="vr" style="height:12px"></i><span>${v.vin}</span></div>
    <div class="h20" style="margin-top:6px">${v.model}</div><div class="b16 secondary">${v.trim}</div>
    <dl class="meta-grid"><dt>Internal RO#</dt><dd>${v.ro}</dd><dt>TCUV Cert#</dt><dd>${v.tcuv}</dd></dl></div>`;
}
// "Sent to N users" toggle + recipient list (shared by note and history cards)
function sentTo(key, list) {
  if (!list || !list.length) return '';
  const open = state.sentOpen.has(key);
  return `<div class="sent-list"><button class="sent-btn" data-a="toggleSent" data-v="${key}" aria-expanded="${open}">Sent to ${list.length} user${list.length === 1 ? '' : 's'} ${ic(open ? 'chevronDown' : 'chevronRight')}</button>
    ${open ? list.map((e) => `<a href="mailto:${e}" onclick="return false">${e}</a>`).join('') : ''}</div>`;
}
function notesTab() {
  const fresh = state.notes.filter((n) => n.isNew).length;
  return `<div class="rail-list">
    <div class="list-head"><h3 class="h20">Notes</h3>${fresh ? `<span class="muted">${fresh} new</span>` : ''}</div>
    <div class="add-note"><div class="field mention-field"><label for="noteInput">Add a note</label><textarea class="input" id="noteInput" rows="3" placeholder="Type @ to notify someone"
        role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="mnList"></textarea>
        <div class="ta-list" id="mnList" role="listbox" hidden></div></div>
      <button class="btn btn-dark btn-sm" data-a="addNote">Add note</button></div>
    <div class="divider"></div>
    ${state.notes.map((n, i) => `<div class="log-card">
      <div class="top"><div class="stack gap-4" style="flex:1;min-width:0"><span class="h16">${esc(n.who)}</span><span class="b12 muted">${n.when}</span></div>
        ${n.isNew ? '<span class="badge-new">NEW</span>' : `<button class="icon-btn sm" data-a="noteMenu" data-v="${i}" aria-label="Note options">${ic('more')}</button>`}</div>
      <p class="b12 secondary">${noteHtml(n.text)}</p>
      ${sentTo('note-' + n.id, mentionedEmails(n.text))}</div>`).join('')}
  </div>`;
}
function historyTab(kind, recStatus) {
  const status = recStatus || (kind === 'order' ? state.orderStatus : state.addendumStatus);
  const items = [
    ...state.notes.filter((n) => n.isNew).map((n) => ({ id: 'h-' + n.id, title: 'Note sent', meta: `${n.when} by ${n.who}`, body: n.text, sent: mentionedEmails(n.text) })),
    { id: 'h-status', title: `Status changed to ${status}`, meta: '3:30PM, 04/24/2026 by George Lakey', body: `${kind === 'order' ? 'Order' : 'Addendum'} moved to ${status}. The sales consultant was notified automatically.` },
    { id: 'h-vehicle', title: 'Vehicle details changed', meta: '1:12PM, 04/23/2026 by Manny Demarcuez', body: 'Model # updated to 1234 / 0143. Exterior color set to 0089 and interior color to 4444.' },
    { id: 'h-created', title: `${kind === 'order' ? 'Order' : 'Addendum'} created`, meta: '12:48PM, 04/23/2026 by Manny Demarcuez', body: 'Created from a customer presentation with 3 accessories.' },
  ];
  return `<div class="rail-list"><div class="list-head"><h3 class="h20">History</h3></div>
    ${items.map((h) => `<div class="log-card"><div class="stack gap-4"><span class="h16">${esc(h.title)}</span><span class="b12 muted">${esc(h.meta)}</span></div>
      <p class="b12 secondary">${noteHtml(h.body)}</p>${sentTo(h.id, h.sent)}</div>`).join('')}</div>`;
}

/* ---------- @mentions in notes ---------- */
// Team members tagged in a note (in the order they appear)
const mentionedPeople = (text) => D.team
  .map((p) => ({ p, i: text.indexOf('@' + p.name) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).map((x) => x.p);
const mentionedEmails = (text) => mentionedPeople(text).map((p) => p.email);
// Note text with tagged names highlighted
function noteHtml(text) {
  let html = esc(text);
  mentionedPeople(text).forEach((p) => { html = html.split('@' + esc(p.name)).join(`<span class="mention">@${esc(p.name)}</span>`); });
  return html;
}
const initials = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2);
const mn = { results: [], active: 0, start: -1 };
// The "@query" being typed just before the caret, or null
function mentionQuery(el) {
  const before = el.value.slice(0, el.selectionStart);
  const m = before.match(/(^|\s)@([A-Za-z]*(?: [A-Za-z]*)?)$/);
  return m ? { q: m[2], start: before.length - m[2].length - 1 } : null;
}
function mnUpdate(el) {
  const list = stage.querySelector('#mnList');
  const hit = mentionQuery(el);
  if (!hit) return mnClose();
  const q = hit.q.toLowerCase().trim();
  mn.start = hit.start;
  mn.results = D.team.filter((p) => !q || p.name.toLowerCase().startsWith(q) || p.name.toLowerCase().split(' ').some((w) => w.startsWith(q)))
    .sort((a, b) => (q && b.name.toLowerCase().startsWith(q)) - (q && a.name.toLowerCase().startsWith(q))) // first-name matches first
    .slice(0, 6);
  if (!mn.results.length) return mnClose();
  mn.active = 0;
  list.innerHTML = `<div class="ta-head">${q ? 'People' : 'Notify someone'}</div>` + mn.results.map((p, i) => {
    const words = p.name.split(' ');
    const name = q ? words.map((w) => (w.toLowerCase().startsWith(q) ? `<b>${esc(w.slice(0, q.length))}</b>${esc(w.slice(q.length))}` : esc(w))).join(' ') : esc(p.name);
    return `<button class="ta-item${i === 0 ? ' active' : ''}" role="option" id="mn-${i}" aria-selected="${i === 0}" data-a="mnPick" data-v="${i}">
      <span class="avatar" style="background:hsl(${(p.name.charCodeAt(0) * 37 + p.name.length * 11) % 360} 35% 42%)">${initials(p.name)}</span>
      <span class="stack" style="min-width:0"><span class="n">${name}</span><span class="b12 muted">${esc(p.role)} · ${esc(p.email)}</span></span></button>`;
  }).join('');
  list.hidden = false;
  el.setAttribute('aria-expanded', 'true'); el.setAttribute('aria-activedescendant', 'mn-0');
}
function mnMove(d) {
  mn.active = (mn.active + d + mn.results.length) % mn.results.length;
  stage.querySelectorAll('#mnList .ta-item').forEach((b, i) => { b.classList.toggle('active', i === mn.active); b.setAttribute('aria-selected', i === mn.active); if (i === mn.active) b.scrollIntoView({ block: 'nearest' }); });
  stage.querySelector('#noteInput').setAttribute('aria-activedescendant', 'mn-' + mn.active);
}
function mnClose() { const l = stage.querySelector('#mnList'); if (l) l.hidden = true; stage.querySelector('#noteInput')?.setAttribute('aria-expanded', 'false'); }
function mnPick(i) {
  const el = stage.querySelector('#noteInput'), p = mn.results[i];
  if (!el || !p) return;
  const end = el.selectionStart, insert = '@' + p.name + ' ';
  el.value = el.value.slice(0, mn.start) + insert + el.value.slice(end);
  const caret = mn.start + insert.length;
  el.focus(); el.setSelectionRange(caret, caret);
  mnClose();
}
stage.addEventListener('input', (e) => { if (e.target.id === 'noteInput') mnUpdate(e.target); });
stage.addEventListener('click', (e) => { if (e.target.id === 'noteInput') mnUpdate(e.target); });
stage.addEventListener('focusout', (e) => { if (e.target.id === 'noteInput') setTimeout(() => { if (document.activeElement?.id !== 'noteInput') mnClose(); }, 150); });
stage.addEventListener('mousedown', (e) => { if (e.target.closest('#mnList .ta-item')) e.preventDefault(); });
stage.addEventListener('keydown', (e) => {
  if (e.target.id !== 'noteInput' || stage.querySelector('#mnList')?.hidden !== false) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); mnMove(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); mnMove(-1); }
  else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); mnPick(mn.active); }
  else if (e.key === 'Escape') { e.stopPropagation(); mnClose(); }
});

/* ---------- Order / addendum detail ---------- */
function recordDetail(kind) {
  const isOrder = kind === 'order';
  const id = state.id || (isOrder ? '3164314' : '3164314');
  const statuses = isOrder ? D.orderStatuses : D.addendumStatuses;
  const status = isOrder ? state.orderStatus : state.addendumStatus;
  const lines = state.lines[kind];
  const COLS = 'style="grid-template-columns:95px 186px 59px 82px 87px 108px 108px 1fr 32px;column-gap:0;padding:0 8px"';
  const tab = state.panelTab;
  const right = tab === 'Details' ? `
      <div class="panel-card"><div class="h20" style="margin-bottom:12px">${D.customer.name}</div>
        <div class="contact"><span class="item">${ic('phone')}${D.customer.phone}</span><span class="item">${ic('email')}${D.customer.email}</span><span class="item">${ic('pin')}${D.customer.address}</span></div></div>
      ${vehicleCard()}
      <div class="panel-card"><div style="display:flex;gap:12px;margin-bottom:12px"><span class="bold">Salesperson</span><span class="secondary">${D.customer.salesperson}</span></div>
        <button class="btn btn-ghost btn-block" data-a="alertModal">Send alert</button></div>`
    : tab === 'Notes' ? notesTab() : historyTab(kind);
  return pageHeader({
    title: isOrder ? `Order# ${id}` : `Addendum #${id}`,
    back: isOrder ? 'orders' : 'addendums',
    sub: isOrder ? '' : 'Created 3/30/2026 · Processed 4/01/2026',
    after: `<button class="select bold" style="width:${isOrder ? 280 : 186}px;text-align:left;margin-left:12px" data-a="detailStatus" data-kind="${kind}">${status}</button>`,
    actions: `<button class="btn btn-outline" data-a="export">Export ${ic('chevronDown')}</button><button class="btn btn-dark" data-a="editModal" data-v="${kind}">Edit</button>`,
  }) + `
  <div class="split">
    <div class="left"><div class="order-card">
      <div class="top"><span class="h16">${lines.length} Product${lines.length === 1 ? '' : 's'}</span><button class="btn btn-dark" data-a="addMenu">Add ${ic('add')}</button></div>
      <div class="trow thead" ${COLS}><span>Complete${isOrder ? '' : 'd'}</span><span>Product</span><span>QTY</span><span>DEL TYPE</span><span>Prod. Type</span><span>Total</span><span>Coupon</span><span>COMM</span><span></span></div>
      ${isOrder || state.addRowOpen ? typeahead() : ''}
      <div class="tbody">${lines.map((l, i) => `<div class="trow line-item" ${COLS} style="min-height:64px">
        <span style="display:flex;align-items:center;gap:8px"><span class="check" data-a="check">${ic('check')}</span>${l.img
          ? `<img class="thumb" src="${l.img}" alt="" style="width:54px;height:38px;background:#fff;border:1px solid var(--border-primary)">`
          : '<span class="thumb ph" style="width:54px;height:38px" aria-hidden="true"></span>'}</span>
        <span class="stack" style="min-width:0"><span class="bold" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(l.name)}</span><span class="s b12 muted" style="font-size:11px">${esc(l.sku)}</span></span>
        <span><input class="qty" value="${l.qty}" aria-label="Quantity"></span><span>Installed</span><span>Owed</span>
        <span><input class="money" value="${isOrder ? '$11,127.00' : '$12,327.00'}" aria-label="Total"></span>
        <span><input class="money" value="${isOrder ? '$11,127.00' : ''}" aria-label="Coupon"></span>
        <span>$100</span><button class="icon-btn sm" data-a="delLine" data-v="${i}" aria-label="Remove">${ic('delete')}</button></div>`).join('') || '<div class="empty-row">No products yet. Use Add to attach one.</div>'}</div>
    </div></div>
    <div class="right">
      ${isOrder ? '' : `<div style="padding:20px 20px 4px" class="field"><label>Addendum template</label><select class="select">${['Standard', 'Certified Pre-Owned', 'Dealer Installed'].map((t) => `<option>${t}</option>`).join('')}</select></div>`}
      <div class="tabs" style="margin-bottom:16px">${['Details', 'Notes', 'History'].map((t) => `<button class="tab${on(tab === t)}" data-a="panelTab" data-v="${t}">${t}${t !== 'Details' ? '<i class="dot"></i>' : ''}</button>`).join('')}</div>
      ${right}
    </div>
  </div>`;
}
SCREENS.order = () => recordDetail('order');
SCREENS.addendum = () => recordDetail('addendum');

/* ---------- Edit order / addendum modal ---------- */
function editModal(kind) {
  const isNew = kind === 'newAddendum';
  const title = isNew ? 'New Addendum' : kind === 'order' ? 'Edit Order #3164314' : 'Edit Addendum #3164314';
  const tab = state.modalTab || 'Customer';
  const f = (label, val, req = true, ph) => `<div class="field"><label>${label}${req ? '<span class="req">*</span>' : ''}</label><input class="input" value="${isNew ? '' : val}" placeholder="${ph || label}"></div>`;
  const ed = state.edit;
  const chips = (key, list) => list.map((c) => `<button class="sel-chip${on(ed[key].has(c))}" data-a="editChip" data-k="${key}" data-v="${c}">${c}</button>`).join('');
  const colors = (key, list) => `<div style="display:flex;flex-wrap:wrap;gap:16px 28px;align-items:center">
    <span class="opt${on(ed[key] === 'Any')}" data-a="editColor" data-k="${key}" data-v="Any"><span class="radio${on(ed[key] === 'Any')}">${ic('check')}</span>Any Color</span>
    ${list.map(([code, hex]) => `<span class="opt${on(ed[key] === code)}" data-a="editColor" data-k="${key}" data-v="${code}"><span class="swatch${on(ed[key] === code)}" style="background-color:${hex}"></span>${code}</span>`).join('')}</div>`;
  const body = tab === 'Customer' ? `
    <div class="row">${f('First Name', '', true, 'First Name')}${f('Last Name', '', true, 'Last Name')}</div>
    <div class="row">${f('Phone', '915 269 5372')}${f('Email', 'asdas@gmail.com')}</div>
    ${f('Address', '', false, ' ')}
    <div class="field"><label>Sales Consultant</label><select class="select"><option>Sales Consultant</option><option>Manny Demarcuez</option><option>Vernedrea Williams</option><option>George Lakey</option></select></div>`
    : `<div class="row"><div class="field" style="flex:0 0 155px"><label class="bold" style="color:#000">Model Year</label><select class="select" style="height:56px">${['2026', '2025', '2024'].map((y) => `<option${!isNew && y === '2024' ? ' selected' : ''}>${y}</option>`).join('')}</select></div>
      <div class="field"><label class="bold" style="color:#000">Model Name</label><select class="select" style="height:56px">${['RAV-4', 'Camry', 'Corolla', 'Tacoma', 'Tundra'].map((m) => `<option>${m}</option>`).join('')}</select></div></div>
    <div class="field"><label class="bold" style="color:#000">Model #</label><div class="card" style="padding:16px 20px;display:flex;gap:8px;flex-wrap:wrap">${chips('models', ['1234', '0143', '04123', '04124', '04125', '04126', '04127'])}</div></div>
    <div class="h20" style="margin-top:8px">Color Options</div>
    <div class="card stack gap-16" style="padding:24px 32px">
      <div class="h16">Exterior Colors</div><span class="secondary">Must Have (Select only 1)</span>
      ${colors('ext', [['0089', '#e8e8e8'], ['01G3', '#5b5e63'], ['08W2', '#9fb4c9'], ['3U5', '#8c2b33']])}
      <div class="divider"></div>
      <div class="h16">Interior Colors</div><span class="secondary">Must Have (Select only 1)</span>
      ${colors('int', [['4444', '#1d1d1d'], ['4412', '#8a7560'], ['0012', '#c9c0b0']])}
    </div>
    <div class="h20" style="margin-top:8px">FIOs</div>
    <div class="card stack gap-12" style="padding:20px 32px">
      <label class="opt" data-a="check"><span class="check">${ic('check')}</span>NO FIOs</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${chips('fios', ['Any FIOs', 'FE', '3P', 'RB', 'SS', 'PC'])}</div></div>`;
  return `<div class="m-head"><h2>${title}</h2><button class="icon-btn dark" data-a="closeAll" aria-label="Close">${ic('close')}</button></div>
    <div class="tabs">${['Customer', 'Vehicle'].map((t) => `<button class="tab${on(tab === t)}" data-a="modalTab" data-v="${t}">${t}</button>`).join('')}</div>
    <div class="m-body">${body}</div>
    <div class="m-foot"><button class="btn btn-outline btn-lg" data-a="closeAll">Cancel</button><button class="btn btn-brand btn-lg" data-a="editSave" data-v="${kind}">${isNew ? 'Create' : 'Save'}</button></div>`;
}
function alertModal() {
  return `<div class="m-head"><h2>Send an alert</h2><button class="icon-btn dark" data-a="closeAll" aria-label="Close">${ic('close')}</button></div>
    <div class="m-body" style="min-height:0">
      <div class="field"><label>Note to send</label><textarea class="input" rows="5">Default</textarea></div>
      <div class="field"><label>Send to</label><div class="stack gap-12" id="recipients">${recipientRow()}</div></div>
      <button class="link-btn" data-a="addRecipient">${ic('add')} Add recipient</button>
    </div>
    <div class="m-foot"><button class="btn btn-outline btn-lg" data-a="closeAll">Cancel</button><button class="btn btn-brand btn-lg" data-a="sendAlert">Send</button></div>`;
}
const recipientRow = () => `<div class="row" style="gap:32px"><select class="select"><option>Role</option><option>User</option></select><select class="select"><option>Sales Person</option><option>Sales Manager</option><option>Parts Manager</option><option>Service Advisor</option></select></div>`;

/* ---------- Analytics ---------- */
SCREENS.analytics = () => {
  const genuine = 1231231, after = 2333231, pct = genuine / (genuine + after);
  const r = 42, C = 2 * Math.PI * r;
  const kv = (rows) => `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const selects = [['Summary scope', ['All dealers', 'Wilson Toyota']], ['Region', ['All Regions', 'Gulf States']], ['District', ['All Regions', 'District 1', 'District 2']], ['Timeframe', ['MTD', 'QTD', 'YTD']], ['Report type', ['All orders', 'Presentations']], ['Brand', ['Toyota', 'Lexus']], ['Distributor', ['TMNA', 'GST']]];
  const stats = kv([['Parts (Count / $)', '35%'], ['Parts Dept. Profit', '$1,400'], ['Avg. Labor (Hours / $)', '$1,400'], ['Sales Department Profit', '$1,400'], ['Avg. Commission', '$1,400']]);
  return pageHeader({
    title: 'Analytics',
    after: `<div class="header-tabs"><button class="tab on">Summaries</button><button class="tab" data-a="nip" data-v="Product Stats">Product Stats</button></div>`,
    actions: `<button class="btn btn-dark" data-a="export">Export ${ic('chevronDown')}</button>`,
  }).replace('class="page-header"', 'class="page-header" style="padding-top:0;padding-bottom:0;height:72px"') + `
  <div class="filters-bar">${selects.map(([l, o]) => `<div class="field"><label>${l}</label><select class="select" data-a="anFilter" style="width:auto;min-width:${l.length > 10 ? 158 : 112}px">${o.map((x) => `<option>${x}</option>`).join('')}</select></div>`).join('')}</div>
  <div class="content" style="padding:0">
    <div class="an-grid" id="an-grid">
      <div class="an-col"><h3 class="h20">Revenue &amp; Profit</h3>
        <div class="card an-card">
          <svg width="150" height="150" viewBox="0 0 100 100" style="display:block;margin:0 auto" role="img" aria-label="Toyota Genuine ${Math.round(pct * 100)}%, Aftermarket ${100 - Math.round(pct * 100)}%">
            <circle cx="50" cy="50" r="${r}" fill="none" stroke="#58595b" stroke-width="16"/>
            <circle cx="50" cy="50" r="${r}" fill="none" stroke="#eb0a1e" stroke-width="16" stroke-dasharray="${(C * pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>
          </svg>
          <div class="legend"><span><i style="background:#eb0a1e"></i>Toyota Genuine - $1,231,231</span><span><i style="background:#58595b"></i>Aftermarket - $2,333,231</span></div>
          ${kv([['Total opportunities', '1,400'], ['Abandoned presentations', '1,111'], ['Total Presentations', '1,400'], ['Total Orders', '1,400'], ['Total Genuine Accessory Rev.', '$1,400'], ['Aftermarket Accessory Rev.', '$1,400'], ['Total Revenue', '$1,400'], ['Est. Dealer Profit', '$1,400']])}
        </div></div>
      <div class="an-col"><h3 class="h20">Department performance</h3>
        <div class="card an-card">
          <div class="dept"><div class="h16" style="margin-bottom:10px">Parts Dept.</div>${kv([['Parts Sales', '$132,123,1231'], ['Est. Profit', '$567,543'], ['Parts Sold', '1,400']])}</div>
          <div class="dept"><div class="h16" style="margin-bottom:10px">Service Dept.</div>${kv([['Labor ($)', '$132,123,1231'], ['Labor Hours', '4,323'], ['Avg. Labor Rate', '$135'], ['Est. Profit', '$432,232,123']])}</div>
          <div class="dept"><div class="h16" style="margin-bottom:10px">Sales Dept.</div>${kv([['Est. Profit', '$132,123,321'], ['Commissions', '4,323']])}</div>
        </div></div>
      <div class="an-col"><h3 class="h20">Performance Indicators</h3>
        <div class="card an-card"><div class="bold" style="text-align:right;margin-bottom:10px">All Dealers</div>${kv([['Closing Ratio', '35%'], ['Avg Revenue per Presentation', '$1,400'], ['Avg Revenue per Order', '$1,400'], ['Avg Duration of Presentation', '$1,400']])}</div>
        <h3 class="h20">Order Stats</h3><div class="card an-card">${stats}</div>
        <h3 class="h20">Presentation Stats</h3><div class="card an-card">${stats}</div>
      </div>
    </div>
  </div>`;
};

/* ============================================================= ACTIONS */
const A = {
  nav: (el) => go(el.dataset.v),
  back: (el) => back(el.dataset.v),
  nip: (el) => notInPrototype(el.dataset.v),
  closeAll, closeTop,
  modalBackdrop: (el, e) => { if (e.target === el) closeAll(); },
  toggleNav: () => { state.navCollapsed = !state.navCollapsed; stage.classList.toggle('nav-collapsed', state.navCollapsed); },
  navGroup: (el) => { const k = el.dataset.v; state.navOpen.has(k) ? state.navOpen.delete(k) : state.navOpen.add(k); renderNav(); },
  pick: (el) => { const cb = popCb; closeTop(); cb && cb(el.dataset.v); },
  pickMulti: (el) => { el.querySelector('.check').classList.toggle('on'); popCb && popCb(el.dataset.v, true); },
  toggle: (el) => el.querySelector('.switch').classList.toggle('on'),
  check: (el) => (el.classList.contains('check') ? el : el.querySelector('.check')).classList.toggle('on'),
  export: (el) => openPopover(el, menu(exportMenu), (v) => toast(`${v} — done (demo)`), { alignRight: true }),
  print: () => toast('Sent to printer (demo)'),

  // Dashboard
  statRange: (el) => openPopover(el, menu(Object.values(D.statRanges).map((r) => r.label), D.statRanges[state.statRange].label), (v) => {
    state.statRange = Object.keys(D.statRanges).find((k) => D.statRanges[k].label === v); render(); pulseStats();
  }),
  refreshStats: () => { pulseStats(); toast('Stats refreshed'); },
  feedType: (el) => { state.feed[el.dataset.v] = !state.feed[el.dataset.v]; el.classList.toggle('on'); $('#feed').innerHTML = feedRows(); },
  feedWho: (el) => openPopover(el, menu(['All salesmen', 'George Lakey', 'Manny Demarcuez'], state.feed.who || 'All salesmen'), (v) => {
    state.feed.who = v === 'All salesmen' ? null : v; render();
  }),
  feedGo: (el) => {
    const t = D.activity[+el.dataset.v].target;
    if (t.route === 'products') { go('products'); state.prod.selected = t.product; $('#tbody').innerHTML = prodRows(); openRail(productRail(t.product)); }
    else go(t.route, '3164314');
  },

  // Products
  prodRow: (el, e) => {
    if (e.target.closest('[data-a="togglePkg"]')) return;
    state.prod.selected = el.dataset.v; $('#tbody').innerHTML = prodRows(); openRail(productRail(el.dataset.v));
  },
  togglePkg: () => { state.prod.expanded = !state.prod.expanded; $('#tbody').innerHTML = prodRows(); },
  openProduct: (el) => { state.carousel = 0; go('product', el.dataset.v); },
  prodCat: (el) => openPopover(el, `<button class="mi${on(!state.prod.cats.size)}" data-a="pick" data-v="__all"><span class="check${on(!state.prod.cats.size)}">${ic('check')}</span>All</button>` + checkMenu(D.productCategories, state.prod.cats), (v, multi) => {
    if (v === '__all') state.prod.cats.clear(); else state.prod.cats.has(v) ? state.prod.cats.delete(v) : state.prod.cats.add(v);
    refreshProducts(!multi);
  }),
  prodType: (el) => openPopover(el, `<button class="mi" data-a="pick" data-v="__all"><span class="check${on(!state.prod.types.size)}">${ic('check')}</span>All</button>` + checkMenu(D.productTypes, state.prod.types), (v, multi) => {
    if (v === '__all') state.prod.types.clear(); else state.prod.types.has(v) ? state.prod.types.delete(v) : state.prod.types.add(v);
    refreshProducts(!multi);
  }),
  prodPuc: (el) => openPopover(el, menu(['All', 'Standard Price', 'Priced Under Cost'], state.prod.puc), (v) => { state.prod.puc = v; refreshProducts(true); }),
  prodFit: (el) => openPopover(el, `<div class="h16">Vehicle fit</div>
      <div class="field"><label>Year</label><select class="select" id="fitYear"><option>Any</option><option>2026</option><option>2025</option><option selected>2024</option></select></div>
      <div class="field"><label>Model</label><select class="select" id="fitModel"><option>Any</option><option selected>Prius Prime</option><option>RAV4</option><option>Tacoma</option><option>Camry</option></select></div>
      <div class="row" style="gap:16px"><div class="field"><label>Trim</label><select class="select"><option>Trim Level</option><option>LE</option><option>XLE</option></select></div>
        <div class="field"><label>Driveline</label><select class="select"><option>Driveline</option><option>FWD</option><option>AWD</option></select></div></div>
      <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn btn-sm btn-outline" data-a="fitClear">Clear</button><button class="btn btn-sm btn-dark" data-a="fitApply">Apply</button></div>`, null, { cls: 'form' }),
  fitApply: () => { const y = $('#fitYear').value, m = $('#fitModel').value; state.prod.fit = [y, m].filter((x) => x !== 'Any').join(' ') || 'Any'; closeTop(); refreshProducts(true); },
  fitClear: () => { state.prod.fit = 'Any'; closeTop(); refreshProducts(true); },
  clearProd: () => { Object.assign(state.prod, { q: '', puc: 'All', fit: 'Any' }); state.prod.cats.clear(); state.prod.types.clear(); render(); },
  carousel: (el) => { state.carousel = (state.carousel + +el.dataset.v + 3) % 3; render(); },
  fit: (el) => { const n = +el.dataset.v; state.fitOpen.has(n) ? state.fitOpen.delete(n) : state.fitOpen.add(n); el.classList.toggle('open'); },
  addImage: () => { state.form.image = true; const f = captureForm(); render(); restoreForm(f); toast('Image uploaded'); },
  removeImage: () => { state.form.image = false; const f = captureForm(); render(); restoreForm(f); },
  createProduct: () => {
    const name = $('[name="name"]').value.trim() || 'New Custom Product';
    const sku = $('[name="sku"]').value.trim() || 'CST-NEW-0001';
    D.products.unshift({ ...product('p-tint'), id: 'p-' + Date.now(), name, sku, img: state.form.image ? 'assets/img/window-tint.jpg' : 'assets/img/roof-rack.jpg', type: 'Custom', puc: false });
    state.form.image = false; state.stack = []; go('products', null, { push: false }); toast(`“${name}” added`);
  },
  saveProduct: () => { go('product', 'p-tint', { push: false }); state.stack = [['products', null]]; toast('Changes saved'); },

  // Pricing
  pricingMode: (el) => { state.pricingMode = el.dataset.v; render(); },
  commissionMode: (el) => { state.commissionMode = el.dataset.v; render(); },
  addRule: () => { state.rules.push({ scope: 'Product', detail: 'PT944-48260-C0' }); state.ruleCount++; render(); toast('Rule added'); },
  delRule: (el) => { state.rules.splice(+el.dataset.v, 1); state.ruleCount--; render(); toast('Rule deleted'); },
  addBreakpoint: () => { state.breakpoints.push({ from: '$25,000', pct: '12', cap: '$15,000', applies: 'Entire order' }); render(); },
  delBreakpoint: (el) => { state.breakpoints.splice(+el.dataset.v, 1); render(); },
  capApplies: (el) => { state.breakpoints[+el.dataset.i].applies = el.dataset.v; render(); },

  // Coupons
  couponStatus: (el) => openPopover(el, menu(['All', 'Active', 'Inactive'], state.coupons.status), (v) => { state.coupons.status = v; render(); }),
  couponOpen: (el, e) => { e.stopPropagation(); const i = +el.dataset.v; openCoupon(i, { ...D.coupons[i] }); },
  couponNew: () => openCoupon(null, { name: '', desc: '', pct: '', code: '', active: true, duration: ' - ', by: 'Aurora Borealis' }),
  couponCopy: (el, e) => { e.stopPropagation(); const c = D.coupons[+el.dataset.v]; D.coupons.splice(+el.dataset.v + 1, 0, { ...c, name: c.name + ' (copy)', code: c.code + '-2' }); $('#tbody').innerHTML = couponRows(); toast('Coupon duplicated'); },
  couponDel: (el, e) => { e.stopPropagation(); const [c] = D.coupons.splice(+el.dataset.v, 1); $('#tbody').innerHTML = couponRows(); toast(`“${c.name}” deleted`); },
  couponSplit: (el) => { state.couponSplit = el.dataset.v; refreshModal(couponModal()); },
  addPart: () => { const inp = layer().querySelector('[data-enter="addPart"]'); const v = inp.value.trim(); if (!v) return inp.focus(); state.coupon.parts.unshift(v); refreshModal(couponModal()); },
  delPart: (el) => { state.coupon.parts.splice(+el.dataset.v, 1); refreshModal(couponModal()); },
  couponSave: () => {
    const m = layer().querySelector('.modal');
    if ((state.modalTab || 'Details') === 'Details') {
      const [name, , code] = [...m.querySelectorAll('.m-body input.input')].map((i) => i.value);
      const desc = m.querySelector('textarea').value; const pct = m.querySelector('.input-group input').value;
      Object.assign(state.coupon.data, { name: name || 'Untitled coupon', desc, code: (code || 'NEW').toUpperCase(), pct: (pct || '0') + '%' });
    }
    if (state.coupon.i == null) D.coupons.unshift({ ...state.coupon.data, duration: '05/01/26 - 06/01/26' }); else D.coupons[state.coupon.i] = state.coupon.data;
    closeAll(); render(); toast(state.coupon.i == null ? 'Coupon created' : 'Coupon saved');
  },
  modalTab: (el) => { state.modalTab = el.dataset.v; refreshModal(state.modalKind === 'coupon' ? couponModal() : editModal(state.modalKind)); },

  // Orders & addendums
  ordersStatus: (el) => openPopover(el, menu(['All statuses', ...D.orderStatuses], state.orders.status || 'All statuses'), (v) => { state.orders.status = v === 'All statuses' ? null : v; render(); }),
  addsStatus: (el) => openPopover(el, menu(['All statuses', ...D.addendumStatuses], state.adds.status || 'All statuses'), (v) => { state.adds.status = v === 'All statuses' ? null : v; render(); }),
  orderCheck: (el, e) => { e.stopPropagation(); const id = el.dataset.v; const s = state.orders.checked; s.has(id) ? s.delete(id) : s.add(id); el.classList.toggle('on'); },
  orderRow: (el, e) => { if (e.target.closest('[data-a="orderCheck"],[data-a="rowStatus"]')) return; state.orders.selected = el.dataset.v; state.railTab = 'Details'; $('#tbody').innerHTML = orderRows(); openRail(recordRail('order', el.dataset.v), 372); },
  addRow: (el, e) => { if (e.target.closest('[data-a="rowStatus"]')) return; state.adds.selected = el.dataset.v; state.railTab = 'Details'; $('#tbody').innerHTML = addRows(); openRail(recordRail('addendum', el.dataset.v), 372); },
  rowStatus: (el, e) => {
    e.stopPropagation();
    const kind = el.dataset.kind, id = el.dataset.v;
    const rec = (kind === 'order' ? D.orders : D.addendums).find((r) => r.id === id);
    openPopover(el, menu(kind === 'order' ? D.orderStatuses : D.addendumStatuses, rec.status), (v) => {
      rec.status = v;
      stage.querySelectorAll(`[data-a="rowStatus"][data-v="${id}"]`).forEach((b) => (b.textContent = v));
      toast(`${kind === 'order' ? 'Order' : 'Addendum'} ${id} moved to ${v}`);
    });
  },
  railTab: (el) => { state.railTab = el.dataset.v; const k = state.route === 'orders' ? 'order' : 'addendum'; refreshRail(recordRail(k, k === 'order' ? state.orders.selected : state.adds.selected)); },
  openRecord: (el) => go(el.dataset.kind, '3164314'),
  detailStatus: (el) => {
    const kind = el.dataset.kind; const key = kind === 'order' ? 'orderStatus' : 'addendumStatus';
    openPopover(el, menu(kind === 'order' ? D.orderStatuses : D.addendumStatuses, state[key]), (v) => { state[key] = v; el.textContent = v; toast(`Status changed to ${v}`); });
  },
  panelTab: (el) => { state.panelTab = el.dataset.v; render(); },
  addMenu: (el) => openPopover(el, menu(['Add Standard Product', 'Add Product not in catalogue', 'Add We Owe']), (v) => {
    if (v === 'Add Standard Product') { state.addRowOpen = true; render(); $('#taInput').focus(); taUpdate(); } else notInPrototype(v);
  }, { alignRight: true }),
  taPick: (el) => taAdd(el.dataset.v),
  mnPick: (el) => mnPick(+el.dataset.v),
  delLine: (el) => { state.lines[state.route].splice(+el.dataset.v, 1); render(); },
  addNote: () => {
    const inp = stage.querySelector('#noteInput'); const v = inp?.value.trim();
    if (!v) return inp?.focus();
    state.notes.unshift({ id: Date.now(), who: 'Aurora Borealis', when: 'Just now', text: v, isNew: true });
    const n = mentionedEmails(v).length;
    refreshNotesView('Notes'); toast(n ? `Note added and sent to ${n} user${n === 1 ? '' : 's'}` : 'Note added');
  },
  toggleSent: (el) => { const k = el.dataset.v; state.sentOpen.has(k) ? state.sentOpen.delete(k) : state.sentOpen.add(k); refreshNotesView(); },
  noteMenu: (el) => openPopover(el, menu(['Copy text', 'Delete note']), (v) => {
    const i = +el.dataset.v;
    if (v === 'Delete note') { state.notes.splice(i, 1); refreshNotesView(); toast('Note deleted'); } else toast('Note copied');
  }, { alignRight: true }),
  editModal: (el) => {
    state.modalKind = el.dataset.v; state.modalTab = null;
    state.edit = { models: new Set(['1234', '0143']), fios: new Set(['FE']), ext: '0089', int: '4444' };
    openModal(editModal(el.dataset.v));
  },
  editChip: (el) => { const s = state.edit[el.dataset.k]; s.has(el.dataset.v) ? s.delete(el.dataset.v) : s.add(el.dataset.v); el.classList.toggle('on'); },
  editColor: (el) => { state.edit[el.dataset.k] = el.dataset.v; refreshModal(editModal(state.modalKind)); },
  editSave: (el) => {
    const k = el.dataset.v; closeAll();
    if (k === 'newAddendum') { go('addendum', '3164314'); toast('Addendum created'); }
    else if (state.route === 'addendums') go('addendum', '3164314');
    else toast(k === 'order' ? 'Order updated' : 'Addendum updated');
  },
  alertModal: () => openModal(alertModal(), 'alert'),
  addRecipient: () => $('#recipients').insertAdjacentHTML('beforeend', recipientRow()),
  sendAlert: () => { closeAll(); toast(`Alert sent to ${D.customer.salesperson}`); },

  // Analytics
  anFilter: () => {},
};

function openCoupon(i, data) {
  state.coupon = { i, data, parts: ['Rear Hatch Cargo Lamps', 'Rear Hatch Cargo Lamps', 'Rear Hatch Cargo Lamps', 'Rear Hatch Cargo Lamps'] };
  state.modalKind = 'coupon'; state.modalTab = null; state.couponSplit = 'multi';
  openModal(couponModal());
}
// Re-render whichever Notes/History view is showing (the side panel or the detail page's right column).
function refreshNotesView(tab) {
  if (layer().querySelector('.rail')) A.railTab({ dataset: { v: tab || state.railTab } });
  else { if (tab) state.panelTab = tab; render(); }
}
function pulseStats() { stage.querySelectorAll('[data-stat]').forEach((c) => { c.classList.remove('updating'); void c.offsetWidth; c.classList.add('updating'); }); }
// Overlays live in #layer, outside #main, so re-rendering keeps an open multi-select popover in place.
function refreshProducts() { render(); }
function captureForm() { return [...stage.querySelectorAll('.form-card input, .form-card textarea')].map((i) => i.value); }
function restoreForm(vals) { const els = stage.querySelectorAll('.form-card input, .form-card textarea'); els.forEach((e, n) => { if (vals[n] !== undefined) e.value = vals[n]; }); }

/* ============================================================= EVENTS */
stage.addEventListener('click', (e) => {
  // An open side panel closes when the page behind it is clicked (a row click then opens its own panel).
  if (layer().querySelector('.rail') && !e.target.closest('#layer, select')) closeAll();
  const el = e.target.closest('[data-a]');
  if (!el || !stage.contains(el)) return;
  const fn = A[el.dataset.a];
  if (!fn) return;
  if (el.tagName === 'LABEL') e.preventDefault();
  fn(el, e);
});
// Every native <select> opens the app's dropdown menu instead of the browser's list.
function openSelectMenu(sel) {
  const opts = [...sel.options];
  const html = opts.map((o, i) => `<button class="mi${on(i === sel.selectedIndex)}" data-a="pick" data-v="${i}">${esc(o.text)}</button>`).join('');
  sel.classList.add('open');
  openPopover(sel, html, (i) => {
    sel.selectedIndex = +i;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // drop the "open" state however the menu closes
  const mo = new MutationObserver(() => { if (!layer().querySelector('.popover')) { sel.classList.remove('open'); mo.disconnect(); } });
  mo.observe(layer(), { childList: true });
}
stage.addEventListener('mousedown', (e) => {
  const sel = e.target.closest('select');
  if (!sel || !stage.contains(sel)) return;
  e.preventDefault();
  sel.focus();
  openSelectMenu(sel);
});
stage.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' && [' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); openSelectMenu(e.target); }
});
stage.addEventListener('change', (e) => {
  if (e.target.matches('[data-a="anFilter"]')) {
    stage.querySelectorAll('.an-card').forEach((c) => { c.classList.remove('updating'); void c.offsetWidth; c.classList.add('updating'); });
    toast(`Showing ${e.target.value}`);
  }
});
/* ---------- Type-ahead "Add standard product" search ---------- */
const ta = { results: [], active: -1 };
function typeahead() {
  return `<div class="ta">
    <label class="add-row">${ic('add')}<input id="taInput" placeholder="Add standard product" autocomplete="off"
      role="combobox" aria-expanded="false" aria-controls="taList" aria-autocomplete="list"></label>
    <div class="ta-list" id="taList" role="listbox" hidden></div></div>`;
}
function hilite(text, q) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return esc(text);
  return esc(text.slice(0, i)) + `<b>${esc(text.slice(i, i + q.length))}</b>` + esc(text.slice(i + q.length));
}
function taUpdate() {
  const input = $('#taInput'), list = $('#taList');
  if (!input || !list) return;
  const q = input.value.trim(), ql = q.toLowerCase();
  ta.results = q
    ? D.products.filter((p) => p.type !== 'Package' && (p.name.toLowerCase().includes(ql) || p.sku.toLowerCase().includes(ql))).slice(0, 6)
    : D.products.filter((p) => p.type === 'Standard').slice(0, 5);
  ta.active = q && ta.results.length ? 0 : -1;
  list.innerHTML = `<div class="ta-head">${q ? `${ta.results.length || 'No'} matching part${ta.results.length === 1 ? '' : 's'}` : 'Popular parts'}</div>` +
    (ta.results.length ? ta.results.map((p, i) => `<button class="ta-item${i === ta.active ? ' active' : ''}" role="option" id="ta-${i}" aria-selected="${i === ta.active}" data-a="taPick" data-v="${p.id}">
        ${p.img ? `<img src="${p.img}" alt="">` : '<span class="ph"></span>'}
        <span class="stack" style="min-width:0"><span class="n">${hilite(p.name, q)}</span><span class="b12 muted">${hilite(p.sku, q)}</span></span>
        <span class="enter">${i === ta.active ? 'Enter ↵' : ''}</span></button>`).join('')
      : `<div class="ta-empty">Try a part name like “liner” or a number like “PT944”.</div>`);
  list.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  input.setAttribute('aria-activedescendant', ta.active >= 0 ? 'ta-' + ta.active : '');
}
function taMove(d) {
  if (!ta.results.length) return;
  ta.active = (ta.active + d + ta.results.length) % ta.results.length;
  $('#taList').querySelectorAll('.ta-item').forEach((b, i) => {
    b.classList.toggle('active', i === ta.active); b.setAttribute('aria-selected', i === ta.active);
    b.querySelector('.enter').textContent = i === ta.active ? 'Enter ↵' : '';
    if (i === ta.active) b.scrollIntoView({ block: 'nearest' });
  });
  $('#taInput').setAttribute('aria-activedescendant', 'ta-' + ta.active);
}
function taClose() { const l = $('#taList'); if (l) l.hidden = true; $('#taInput')?.setAttribute('aria-expanded', 'false'); }
function taAdd(id) {
  const p = product(id), k = state.route;
  state.lines[k].push({ name: p.name, sku: p.sku, img: p.img, qty: 1 });
  render();
  $('#taInput')?.focus(); // ready for the next part
  toast(`${p.name} added`);
}
stage.addEventListener('focusin', (e) => { if (e.target.id === 'taInput') taUpdate(); });
stage.addEventListener('focusout', (e) => { if (e.target.id === 'taInput') setTimeout(() => { if (document.activeElement?.id !== 'taInput') taClose(); }, 150); });
stage.addEventListener('mousedown', (e) => { if (e.target.closest('.ta-item')) e.preventDefault(); }); // keep focus in the box
stage.addEventListener('keydown', (e) => {
  if (e.target.id !== 'taInput') return;
  if (e.key === 'ArrowDown') { e.preventDefault(); if ($('#taList').hidden) taUpdate(); else taMove(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); taMove(-1); }
  else if (e.key === 'Escape') { e.stopPropagation(); taClose(); }
  else if (e.key === 'Enter') {
    e.preventDefault();
    const pick = ta.results[ta.active >= 0 ? ta.active : 0];
    if (pick && e.target.value.trim()) taAdd(pick.id);
    else if (e.target.value.trim()) toast('No matching parts');
  }
});
stage.addEventListener('input', (e) => {
  if (e.target.id === 'taInput') return taUpdate();
  const k = e.target.dataset.search;
  if (!k) return;
  state[k].q = e.target.value;
  $('#tbody').innerHTML = { prod: prodRows, orders: orderRows, adds: addRows, coupons: couponRows }[k]();
});
stage.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.dataset.enter) { e.preventDefault(); A[e.target.dataset.enter](); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && layer()?.lastElementChild) closeTop(); });

/* ============================================================= SCALE + BOOT */
function fit() {
  const vw = window.innerWidth, vh = window.innerHeight;
  scale = Math.min(vw / W, vh / H);
  const x = (vw - W * scale) / 2, y = (vh - H * scale) / 2;
  stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}
window.addEventListener('resize', fit);

shell();
const [r0, id0] = location.hash.replace(/^#\/?/, '').split('/');
go(ROUTES[r0] ? r0 : 'dashboard', id0 || null, { push: false });
fit();
