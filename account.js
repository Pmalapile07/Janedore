/* ============================================================
   MY ACCOUNT: /account, /account/{section} and /account/orders/{JD-number}
   Rendered into #account-loaded (index.html) by navigateToAccount()
   (login.js). /account is a list like the navigation menu (Account info,
   Orders, Returns & exchanges, Wallet, Wishlist, Waitlist, Reviews) with
   Sign out; each opens its own page at /account/{section}. An order opens
   its own page with the same packages, steps and tracking as Track Your
   Order (track-order.js), plus delivery and payment details.
   ============================================================ */

S.accountTab = '';
let _accountOrders = null;   // paid/cancelled orders, newest first
let _accountProfile = null;
let _accountNeedsVerify = false;  // customers/{uid}
let _accountUid = null;
let _accountServices = null;  // { returns, exchanges } from /api/account/returns-exchanges

function accountUser() {
  const user = firebase.auth().currentUser;
  return user && !user.isAnonymous ? user : null;
}

function accountRoot() { return document.getElementById('account-loaded'); }

// From the URL: /account/orders/JD-123456 opens that order.
function accountOrderFromPath() {
  const m = window.location.pathname.match(/^\/account\/orders\/([^\/]+)\/?$/);
  return m ? decodeURIComponent(m[1]) : null;
}

const ACCOUNT_SECTIONS = {
  info: 'Account info', orders: 'Orders', returns: 'Returns & exchanges', wallet: 'Wallet', waitlist: 'Waitlist', reviews: 'Reviews'
};

// From the URL: /account/orders, /account/info and so on.
function accountSectionFromPath() {
  const m = window.location.pathname.match(/^\/account\/([a-z]+)\/?$/);
  return m && ACCOUNT_SECTIONS[m[1]] ? m[1] : '';
}

async function renderAccountPage() {
  const el = accountRoot();
  const user = accountUser();
  if (!el || !user) return;
  if (_accountUid !== user.uid) { _accountOrders = null; _accountProfile = null; _accountUid = user.uid; }

  const orderNumber = accountOrderFromPath();
  if (orderNumber) return renderAccountOrder(orderNumber);

  const section = accountSectionFromPath();
  S.accountTab = section;
  // Picks up a link tapped in another tab or on another device, so the
  // reminder goes away as soon as the email is confirmed.
  if (!section && !user.emailVerified) {
    await user.reload().catch(() => {});
    if (user.emailVerified) await user.getIdToken(true).catch(() => {});
    if (accountUser() !== user || accountSectionFromPath() !== section) return;
  }
  if (!section) {
    const first = (user.displayName || (_accountProfile && _accountProfile.name) || '').trim().split(/\s+/)[0];
    const row = (label, onclick) => `<button type="button" class="jd-list-row" onclick="${onclick}"><span>${label}</span><i class="ph ph-caret-right" aria-hidden="true"></i></button>`;
    el.innerHTML = `<section class="account-page">
      <h1 class="account-heading">${first ? 'Hi, ' + escapeHTML(first) : 'My account'}</h1>
      <p class="account-hello">${escapeHTML(user.email || '')}</p>
      ${user.emailVerified ? '' : `<div class="track-notice account-verify">Please confirm your email address. We sent a link to ${escapeHTML(user.email || '')}. <span class="track-link" onclick="sendAccountVerification(this)">Resend email</span></div>`}
      <nav class="jd-list" aria-label="My account">
        ${row('Account info', "openAccountSection('info')")}
        ${row('Orders', "openAccountSection('orders')")}
        ${row('Returns &amp; exchanges', "openAccountSection('returns')")}
        ${row('Wallet', "openAccountSection('wallet')")}
        ${row('Wishlist', "navigateTo('wishlist')")}
        ${row('Waitlist', "openAccountSection('waitlist')")}
        ${row('Reviews', "openAccountSection('reviews')")}
      </nav>
      <button type="button" class="account-outline-btn account-signout-btn" onclick="handleLogout()">Sign out</button>
      <button type="button" class="account-delete-link" onclick="openDeleteAccount()">Delete account</button>
      <button type="button" class="account-help-link" onclick="navigateToContentPage('customer-care')"><i class="ph ph-question" aria-hidden="true"></i><span>Customer care</span></button>
    </section>`;
    return;
  }

  el.innerHTML = `<section class="account-page">
    <button type="button" class="account-back" onclick="openAccountSection('')"><i class="ph ph-arrow-left" aria-hidden="true"></i> My account</button>
    <h1 class="account-heading account-section-heading">${ACCOUNT_SECTIONS[section]}</h1>
    <div id="account-tab-body"><div class="account-loading-skeleton" aria-label="Loading account section" aria-busy="true"><i></i><i></i><i></i><i></i></div></div>
  </section>`;
  if (section === 'orders') renderAccountOrders();
  else if (section === 'info') renderAccountProfile();
  else if (section === 'returns') renderAccountReturns();
  else if (section === 'wallet') renderAccountWallet();
  else if (section === 'waitlist') renderAccountWaitlist();
  else renderAccountReviews();
}

// '' is the account list itself.
function openAccountSection(section) {
  history.pushState(null, null, '/account' + (section ? '/' + section : ''));
  renderAccountPage();
  resetScrollToTop();
}

// Kept for older calls.
function setAccountTab(tab) { openAccountSection(tab === 'profile' ? 'info' : tab); }

// ---------- Orders ----------

async function loadAccountOrders() {
  if (_accountOrders) return _accountOrders;
  const user = accountUser();
  // Orders placed while signed in are found by account. Orders placed with
  // this email as a guest are only shown once the email is verified
  // (firestore.rules), so nobody can sign up with someone else's email and
  // see their orders. Single-field queries (no orderBy), so no composite
  // index is needed; sorted here instead. Unpaid orders that never went
  // through are left out.
  if (!user.emailVerified) {
    await user.reload().catch(() => {});
    if (user.emailVerified) await user.getIdToken(true).catch(() => {});
  }
  _accountNeedsVerify = !user.emailVerified;
  const queries = [db.collection('orders').where('customerId', '==', user.uid).limit(100).get()];
  if (user.emailVerified) queries.push(db.collection('orders').where('customerEmail', '==', (user.email || '').trim().toLowerCase()).limit(100).get());
  const snaps = await Promise.all(queries);
  const byId = {};
  snaps.forEach(snap => snap.docs.forEach(d => { byId[d.id] = Object.assign({ id: d.id }, d.data()); }));
  const seconds = (o) => (o.createdAt && o.createdAt.seconds) || (o.createdAt ? new Date(o.createdAt).getTime() / 1000 : 0);
  // Orders from a deleted account (account-api.js) stay hidden, even in an
  // account made later with the same email.
  _accountOrders = Object.values(byId)
    .filter(o => !o.accountDeletedAt)
    .filter(o => o.paymentStatus === 'paid' || o.paymentStatus === 'refund_pending' || accountOrderCancelled(o))
    .sort((a, b) => seconds(b) - seconds(a));
  return _accountOrders;
}

function accountOrderCancelled(o) {
  return ['cancelled', 'refunded'].includes(String(o.status || '').toLowerCase()) || o.paymentStatus === 'refunded';
}
function accountOrderRefunded(o) {
  return o.paymentStatus === 'refunded' || String(o.status || '').toLowerCase() === 'refunded';
}

function accountOrderDate(o) {
  const ts = o.createdAt;
  if (!ts) return null;
  return ts.seconds ? new Date(ts.seconds * 1000).toISOString() : new Date(ts).toISOString();
}

// Same packages as server.js orderShipments(): one per brand, plus one
// for that brand's pre-orders, with tracking from vendorTracking.
function accountOrderPackages(order) {
  const vt = order.vendorTracking || {};
  const vendorIds = Array.isArray(order.vendorIds) ? order.vendorIds : [];
  const map = new Map();
  (order.items || []).forEach(item => {
    const vid = item.vendorId || null;
    const pre = !!item.preorder;
    const key = (vid || '__none__') + (pre ? '__preorder' : '');
    if (!map.has(key)) map.set(key, { vendorId: vid, preorder: pre, brand: item.brand || 'JANEDORE', items: [], shipBy: null });
    const g = map.get(key);
    g.items.push(item);
    if (pre && item.preorderShipDate && (!g.shipBy || item.preorderShipDate > g.shipBy)) g.shipBy = item.preorderShipDate;
  });
  return [...map.values()]
    .filter(g => !vendorIds.length || (g.vendorId && vendorIds.includes(g.vendorId)))
    .map(g => {
      const entry = g.vendorId ? (vt[g.vendorId] || {}) : null;
      const t = g.vendorId ? (g.preorder ? (entry.preorder || {}) : entry) : { trackingNumber: order.trackingNumber, courier: order.courier };
      // Collected from the brand (order.collectFrom): no tracking number.
      const collect = (order.collectFrom || []).includes(g.vendorId || 'vendor-janedore');
      const c = collect ? ((order.collection || {})[(g.vendorId || 'vendor-janedore') + (g.preorder ? '__preorder' : '')] || {}) : {};
      return Object.assign(g, { shipped: !!t.trackingNumber, trackingNumber: t.trackingNumber || '', courier: t.courier || '', shippedAt: t.addedAt || null,
        collect, readyAt: c.readyAt || null, collectedAt: c.collectedAt || null });
    });
}

function accountOrderStatus(o) {
  if (o.paymentStatus === 'refund_pending') return { label: 'Refund in progress', cls: '' };
  if (accountOrderRefunded(o)) return { label: 'Refunded', cls: '' };
  if (accountOrderCancelled(o)) return { label: 'Cancelled', cls: '' };
  const pk = accountOrderPackages(o);
  const shipped = pk.filter(p => p.shipped).length;
  const status = String(o.status || '').toLowerCase();
  const allCollect = pk.length > 0 && pk.every(p => p.collect);
  if (status === 'delivered') return { label: allCollect ? 'Collected' : 'Delivered', cls: 'delivered' };
  if (allCollect && pk.every(p => p.readyAt)) return { label: 'Ready to collect', cls: 'shipped' };
  if (pk.length && shipped === pk.length) return { label: 'Shipped', cls: 'shipped' };
  if (shipped) return { label: 'Partially shipped', cls: 'shipped' };
  if (status === 'shipped') return { label: 'Shipped', cls: 'shipped' };
  if (status === 'packed') return { label: 'Packed', cls: '' };
  if (pk.length && pk.every(p => p.preorder)) return { label: 'Pre-order', cls: '' };
  return { label: 'Processing', cls: '' };
}

async function renderAccountOrders() {
  const body = document.getElementById('account-tab-body');
  let orders;
  try { orders = await loadAccountOrders(); }
  catch (e) {
    console.error('[ACCOUNT_ORDERS]', e);
    if (body) body.innerHTML = '<p class="account-note">We couldn’t load your orders. Please refresh the page and try again.</p>';
    return;
  }
  if (!body || S.accountTab !== 'orders') return;
  const verify = _accountNeedsVerify ? `<div class="track-notice account-verify">Placed an order as a guest with this email address? <span class="track-link" onclick="sendAccountVerification(this)">Verify your email</span> to see it here.</div>` : '';
  if (!orders.length) {
    body.innerHTML = verify + `<div class="cart-empty account-empty">
      <i class="ph ph-package cart-empty-icon" aria-hidden="true"></i>
      <div class="cart-empty-title">No orders yet</div>
      <div class="wish-empty-sub">When you place an order, it will appear here.</div>
      <button class="cart-empty-btn" onclick="navigateTo('products')">Start shopping</button>
    </div>`;
    return;
  }
  body.innerHTML = verify + orders.map(o => {
    const status = accountOrderStatus(o);
    const items = o.items || [];
    const count = items.reduce((a, i) => a + (Number(i.qty) || 1), 0);
    const thumbs = items.slice(0, 4).map(item => {
      const product = PRODUCTS.find(p => p.id === item.productId);
      const thumb = product ? getProductThumbnail(product, item.variantIndex) : PLACEHOLDER_IMAGE;
      return `<span class="account-thumb" style="background-image:url('${escapeForCssUrl(thumb)}')"></span>`;
    }).join('') + (items.length > 4 ? `<span class="account-thumb more">+${items.length - 4}</span>` : '');
    const num = o.orderNumber || o.id;
    return `<button type="button" class="account-order" onclick="openAccountOrder('${escapeJSString(num)}')">
      <span class="account-order-top"><span class="account-order-num">Order ${escapeHTML(num)}</span><span class="track-pill${status.cls ? ' ' + status.cls : ''}">${status.label}</span></span>
      <span class="account-order-meta">${escapeHTML(trackDate(accountOrderDate(o), true))} · ${count} ${count === 1 ? 'item' : 'items'} · ${formatPrice(o.total || 0)}</span>
      <span class="account-order-thumbs">${thumbs}</span>
      <span class="account-order-view">View order <i class="ph ph-caret-right" aria-hidden="true"></i></span>
    </button>`;
  }).join('');
}

function openAccountOrder(orderNumber) {
  history.pushState(null, null, '/account/orders/' + encodeURIComponent(orderNumber));
  renderAccountOrder(orderNumber);
  resetScrollToTop();
}

function backToAccountOrders() {
  openAccountSection('orders');
}

async function renderAccountOrder(orderNumber) {
  const el = accountRoot();
  if (!el) return;
  el.innerHTML = '<section class="account-page"><div class="account-page-skeleton" aria-label="Loading account" aria-busy="true"><i></i><i></i><i></i><i></i><i></i></div></section>';
  let order = null;
  try { order = (await loadAccountOrders()).find(o => (o.orderNumber || o.id) === orderNumber) || null; }
  catch (e) { console.error('[ACCOUNT_ORDER]', e); }
  if (accountOrderFromPath() !== orderNumber) return;
  const back = `<button type="button" class="account-back" onclick="backToAccountOrders()"><i class="ph ph-arrow-left" aria-hidden="true"></i> All orders</button>`;
  if (!order) {
    el.innerHTML = `<section class="account-page">${back}<p class="account-note">We couldn’t find this order in your account.</p></section>`;
    return;
  }

  const packages = accountOrderPackages(order).map(p => Object.assign({}, p, {
    items: p.items.map(i => ({ productId: i.productId, variantIndex: i.variantIndex || 0, name: i.name, size: i.size, color: i.color, qty: i.qty || 1 }))
  }));
  const tracking = trackResultHtml({
    orderNumber: order.orderNumber || order.id,
    createdAt: accountOrderDate(order),
    paid: ['paid', 'refund_pending'].includes(order.paymentStatus) || accountOrderRefunded(order),
    refundPending: order.paymentStatus === 'refund_pending',
    refunded: accountOrderRefunded(order),
    cancelled: accountOrderCancelled(order) && !accountOrderRefunded(order),
    status: String(order.status || 'pending').toLowerCase(),
    packages
  }, { hideAnother: true });

  const collecting = [...new Set(packages.filter(p => p.collect).map(p => p.brand))];
  const address = [order.shippingAddress, [order.suburb, order.city, order.province].filter(Boolean).join(', '), [order.postalCode, order.country].filter(Boolean).join(', ')]
    .filter(Boolean).map(escapeHTML).join('<br>');
  const discount = Number(order.discountAmount) || 0;
  const shipping = Number(order.shipping) || 0;
  el.innerHTML = `<section class="account-page">
    ${back}
    ${tracking}
    ${packages.some(p => !p.collect) ? `<div class="track-card account-detail">
      <div class="account-detail-title">Delivery details</div>
      <div class="account-detail-text"><strong>${escapeHTML(order.customerName || '')}</strong><br>${address}${order.customerPhone ? '<br>' + escapeHTML(order.customerPhone) : ''}</div>
    </div>` : ''}
    ${collecting.length ? `<div class="track-card account-detail">
      <div class="account-detail-title">Collection</div>
      <div class="account-detail-text">You’re collecting from ${collecting.map(escapeHTML).join(' and ')}. The collection address, opening hours and your collection code are emailed to you when it’s ready.</div>
    </div>` : ''}
    <div class="track-card account-detail">
      <div class="account-detail-title">Payment summary</div>
      <div class="account-row big"><span>Total paid</span><span>${formatPrice(order.total || 0)}</span></div>
      ${accountOrderRefunded(order) ? `<div class="account-row"><span>Refunded</span><span>-${formatPrice(order.refundAmount || order.total || 0)}</span></div>` : ''}
      <div class="account-row"><span>Subtotal</span><span>${formatPrice(order.subtotal || 0)}</span></div>
      ${discount > 0 ? `<div class="account-row"><span>Discount${order.discountCode ? ' (' + escapeHTML(order.discountCode) + ')' : ''}</span><span>-${formatPrice(discount)}</span></div>` : ''}
      <div class="account-row"><span>Delivery fee${new Set(packages.map(p => p.brand)).size > 1 ? ' (' + new Set(packages.map(p => p.brand)).size + ' packages)' : ''}</span><span>${shipping ? formatPrice(shipping) : 'Free'}</span></div>
      <div class="account-row"><span>Payment method</span><span>${order.paymentProvider === 'paystack' ? 'Paystack' : 'PayFast'}</span></div>
    </div>
    ${order.paymentStatus === 'paid' && packages.some(p => p.shipped || p.collectedAt) ? `<button type="button" class="account-outline-btn account-return-btn" onclick="startAccountReturn('${escapeJSString(order.orderNumber || order.id)}')">Return items</button>
      <button type="button" class="account-outline-btn account-return-btn" onclick="startAccountExchange('${escapeJSString(order.orderNumber || order.id)}')">Exchange items</button>` : ''}
    <p class="account-help">Need help with this order? <span class="track-link" onclick="navigateToContentPage('customer-care')">Contact customer care</span> and quote order ${escapeHTML(order.orderNumber || order.id)}.</p>
  </section>`;
}

// Opens Log a return with this order already filled in.
function startAccountReturn(orderNumber) {
  history.pushState(null, null, '/pages/log-a-return?order=' + encodeURIComponent(orderNumber));
  navigateToContentPage('log-a-return', true);
}

// Opens Exchange an item with this order already filled in.
function startAccountExchange(orderNumber) {
  history.pushState(null, null, '/pages/exchange-an-item?order=' + encodeURIComponent(orderNumber));
  navigateToContentPage('exchange-an-item', true);
}

// ---------- Profile ----------

async function loadAccountProfile() {
  if (_accountProfile) return _accountProfile;
  const doc = await db.collection('customers').doc(accountUser().uid).get();
  _accountProfile = doc.exists ? (doc.data() || {}) : {};
  return _accountProfile;
}

async function renderAccountProfile() {
  const body = document.getElementById('account-tab-body');
  const user = accountUser();
  let p = {};
  try { p = await loadAccountProfile(); } catch (e) { console.warn('[ACCOUNT_PROFILE]', e.message); }
  if (!body || S.accountTab !== 'info') return;
  const usesPassword = (user.providerData || []).some(x => x && x.providerId === 'password');
  const usesGoogle = (user.providerData || []).some(x => x && x.providerId === 'google.com');
  const field = (id, label, value, attrs) => `<label class="track-label" for="${id}">${label}</label><input class="track-input" id="${id}" value="${escapeHTML(value || '')}" ${attrs || ''}>`;
  body.innerHTML = `<form class="account-form" onsubmit="saveAccountProfile(event)" novalidate>
    <div class="account-section-title">Personal details</div>
    ${field('acc-name', 'Full name', p.name || user.displayName, 'autocomplete="name" required')}
    ${field('acc-phone', 'Phone number', p.phone, 'type="tel" inputmode="numeric" minlength="10" maxlength="10" pattern="0(6[0-9]|7[1-9]|8[1-4])[0-9]{7}" autocomplete="tel" placeholder="0821234567"')}
    <label class="track-label" for="acc-email">Email address</label>
    <input class="track-input" id="acc-email" value="${escapeHTML(user.email || '')}" disabled>
    <p class="account-note">To change your email address, please contact customer care.</p>

    <div class="account-section-title">Default delivery address</div>
    <button type="button" class="account-outline-btn" id="acc-use-location" data-jd-use-location="acc">Use my current location</button>
    <p id="acc-location-status" class="account-note account-location-note" aria-live="polite">Or enter your delivery address below. Address data © OpenStreetMap contributors.</p>
    ${field('acc-address', 'Street address', p.address, 'autocomplete="street-address" placeholder="House number and street name"')}
    ${field('acc-suburb', 'Suburb / local area', p.suburb, 'autocomplete="address-level3" placeholder="e.g. Hatfield"')}
    <div class="account-form-row">
      <div>${field('acc-city', 'City', p.city, 'autocomplete="address-level2" placeholder="Johannesburg"')}</div>
      <div>${field('acc-province', 'Province', p.province, 'autocomplete="address-level1" list="jd-sa-provinces" placeholder="Choose a province"')}</div>
    </div>
    ${field('acc-postal', 'Postal code', p.postalCode, 'inputmode="numeric" maxlength="4" autocomplete="postal-code" placeholder="2000"')}
    <datalist id="jd-sa-provinces"><option>Eastern Cape</option><option>Free State</option><option>Gauteng</option><option>KwaZulu-Natal</option><option>Limpopo</option><option>Mpumalanga</option><option>Northern Cape</option><option>North West</option><option>Western Cape</option></datalist>
    <p class="account-note">Used to pre-fill your details at checkout.</p>
    <div class="track-error" id="acc-error" role="alert"></div>
    <button type="submit" class="track-btn" id="acc-save">Save changes</button>
  </form>

  <div class="account-section-title">Sign-in &amp; security</div>
  ${usesPassword ? `<p class="account-note">We’ll email you a secure link to set a new password.</p>
    <button type="button" class="account-outline-btn" id="acc-password" onclick="sendAccountPasswordReset()">Change password</button>` : ''}
  ${usesGoogle ? `<p class="account-note">You’re signed in with your Google account.</p>` : ''}`;
}

async function saveAccountProfile(e) {
  e.preventDefault();
  const user = accountUser();
  const val = (id) => (document.getElementById(id)?.value || '').trim();
  const err = document.getElementById('acc-error');
  const btn = document.getElementById('acc-save');
  const name = val('acc-name');
  err.style.display = 'none';
  if (!name) { err.textContent = 'Please enter your full name.'; err.style.display = 'block'; return; }
  const phoneResult = window.JDValidation.validatePhone(val('acc-phone'), false);
  if (!phoneResult.ok) { err.textContent = phoneResult.message; err.style.display = 'block'; return; }
  const addressResult = window.JDValidation.validateAddress({
    street: val('acc-address'), suburb: val('acc-suburb'), city: val('acc-city'),
    province: val('acc-province'), postalCode: val('acc-postal')
  }, false);
  if (!addressResult.ok) { err.textContent = addressResult.message; err.style.display = 'block'; return; }
  const data = {
    name, phone: phoneResult.phone,
    address: addressResult.address ? addressResult.address.street : '',
    suburb: addressResult.address ? addressResult.address.suburb : '',
    city: addressResult.address ? addressResult.address.city : '',
    province: addressResult.address ? addressResult.address.province : '',
    postalCode: addressResult.address ? addressResult.address.postalCode : ''
  };
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    const token = await user.getIdToken();
    const response = await fetch('/api/account/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(data)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'We couldn’t save your details. Please try again.');
    if (name !== user.displayName) await user.updateProfile({ displayName: name });
    _accountProfile = Object.assign({}, _accountProfile, data);
    if (typeof showAddedToCartToast === 'function') showAddedToCartToast('Your details have been saved', 'ph-check-circle');
  } catch (ex) {
    console.error('[ACCOUNT_SAVE]', ex);
    err.textContent = ex.message || 'We couldn’t save your details. Please try again.';
    err.style.display = 'block';
  } finally {
    btn.disabled = false; btn.textContent = 'Save changes';
  }
}

async function sendAccountPasswordReset() {
  const user = accountUser();
  const btn = document.getElementById('acc-password');
  if (!user || !btn) return;
  btn.disabled = true;
  try {
    await firebase.auth().sendPasswordResetEmail(user.email, { url: window.location.origin + '/login' });
    btn.textContent = 'Link sent';
    if (typeof showAddedToCartToast === 'function') showAddedToCartToast('Password link sent to ' + user.email, 'ph-envelope-simple');
  } catch (e) {
    btn.disabled = false;
    if (typeof showAddedToCartToast === 'function') showAddedToCartToast('We couldn’t complete your request. Please try again.', 'ph-warning-circle');
  }
}

// ---------- Returns & exchanges, Wallet, Waitlist ----------

// GET/POST to an /api/account/* endpoint as the signed-in customer.
async function accountApi(path, method) {
  const token = await accountUser().getIdToken();
  const res = await fetch(path, { method: method || 'GET', headers: { 'Authorization': 'Bearer ' + token } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'We couldn’t complete your request. Please try again.');
  return data;
}

const ACCOUNT_SERVICE_STATUS = {
  submitted: ['Under review', ''], approved: ['Approved', 'shipped'], received: ['Item received', 'shipped'], declined: ['Not approved', 'cancelled'],
  refund_pending: ['Refund in progress', 'shipped'], refunded: ['Refunded', 'delivered'], dispatched: ['Replacement dispatched', 'delivered'], closed: ['Closed', 'cancelled']
};

async function renderAccountReturns() {
  const body = document.getElementById('account-tab-body');
  let data = _accountServices;
  if (!data) {
    try { data = _accountServices = await accountApi('/api/account/returns-exchanges'); }
    catch (e) {
      if (body && S.accountTab === 'returns') body.innerHTML = `<p class="account-note">${escapeHTML(e.message)}</p>`;
      return;
    }
  }
  if (!body || S.accountTab !== 'returns') return;
  const card = (x, kind) => {
    const st = ACCOUNT_SERVICE_STATUS[x.status] || [x.status, ''];
    const slug = kind === 'return' ? 'log-a-return?return=' : 'exchange-an-item?exchange=';
    const names = (x.items || []).map(i => trackPlainText(i.name) + (kind === 'exchange' && (i.wantSize || i.wantColor) ? ' for ' + [i.wantColor, i.wantSize && i.wantSize !== 'OS' ? 'size ' + i.wantSize : ''].filter(Boolean).join(', ') : '')).join(', ');
    return `<button type="button" class="account-order" onclick="openAccountService('${escapeJSString(slug + encodeURIComponent(x.number))}')">
      <span class="account-order-top"><span class="account-order-num">${kind === 'return' ? 'Return' : 'Exchange'} ${escapeHTML(x.number)}</span><span class="track-pill${st[1] ? ' ' + st[1] : ''}">${escapeHTML(st[0])}</span></span>
      <span class="account-order-meta">Order ${escapeHTML(x.orderNumber || '')}${x.createdAt ? ' · ' + escapeHTML(trackDate(x.createdAt, true)) : ''}</span>
      <span class="account-order-meta">${escapeHTML(names)}</span>
      <span class="account-order-view">View status <i class="ph ph-caret-right" aria-hidden="true"></i></span>
    </button>`;
  };
  const list = data.returns.map(x => card(x, 'return')).concat(data.exchanges.map(x => card(x, 'exchange')));
  body.innerHTML = `<nav class="jd-list account-service-list" aria-label="Returns and exchanges">
      <button type="button" class="jd-list-row" onclick="navigateToContentPage('log-a-return')"><span>Start a return</span><i class="ph ph-caret-right" aria-hidden="true"></i></button>
      <button type="button" class="jd-list-row" onclick="navigateToContentPage('exchange-an-item')"><span>Exchange an item</span><i class="ph ph-caret-right" aria-hidden="true"></i></button>
    </nav>
    ${list.length ? `<div class="account-section-title">Your returns and exchanges</div>${list.join('')}`
      : `<p class="account-note account-empty-note">You have no returns or exchanges. Items may be returned or exchanged within 14 days of delivery.</p>`}`;
}

function openAccountService(path) {
  history.pushState(null, null, '/pages/' + path);
  navigateToContentPage(path.split('?')[0], true);
}

function renderAccountWallet() {
  const body = document.getElementById('account-tab-body');
  if (!body || S.accountTab !== 'wallet') return;
  body.innerHTML = `<div class="cart-empty account-empty">
    <i class="ph ph-wallet cart-empty-icon" aria-hidden="true"></i>
    <div class="cart-empty-title">Your wallet is coming soon</div>
    <div class="wish-empty-sub">Gift card and store credit balances will appear here once they’re available.</div>
  </div>`;
}

// Entries joined signed in, as a guest on this device (its claim codes,
// product-detail.js postWaitlist, which link them to this account), and
// under this email once it's verified (waitlist-api.js).
async function renderAccountWaitlist() {
  const body = document.getElementById('account-tab-body');
  const user = accountUser();
  if (user && !user.emailVerified) {
    await user.reload().catch(() => {});
    if (user.emailVerified) await user.getIdToken(true).catch(() => {});
  }
  const claims = typeof waitlistClaims === 'function' ? waitlistClaims() : [];
  let items;
  try {
    items = (await accountApi('/api/account/waitlist' + (claims.length ? '?claims=' + claims.join(',') : ''))).items || [];
    // Linked to this account now, so this device no longer needs them.
    if (claims.length) { try { localStorage.removeItem(WAITLIST_CLAIMS_KEY); } catch (e) {} }
  }
  catch (e) {
    if (body && S.accountTab === 'waitlist') body.innerHTML = `<p class="account-note">${escapeHTML(e.message)}</p>`;
    return;
  }
  if (!body || S.accountTab !== 'waitlist') return;
  const verify = user && !user.emailVerified ? `<div class="track-notice account-verify">Joined a waitlist with this email address on another device? <span class="track-link" onclick="sendAccountVerification(this)">Verify your email</span> to see it here.</div>` : '';
  if (!items.length) {
    body.innerHTML = verify + `<div class="cart-empty account-empty">
      <i class="ph ph-bell cart-empty-icon" aria-hidden="true"></i>
      <div class="cart-empty-title">Your waitlist is empty</div>
      <div class="wish-empty-sub">Join the waitlist for a sold-out size on its product page, and we’ll notify you when it becomes available.</div>
    </div>`;
    return;
  }
  body.innerHTML = verify + items.map(w => {
    const product = PRODUCTS.find(p => p.id === w.productId);
    const thumb = product ? getProductThumbnail(product, w.variantIndex) : PLACEHOLDER_IMAGE;
    const meta = [w.brand, w.color && w.color !== 'Default' ? w.color : '', w.size && w.size !== 'OS' ? 'Size ' + w.size : ''].filter(Boolean).map(escapeHTML).join(' · ');
    return `<div class="track-item account-waitlist-item" id="wl-${escapeHTML(w.id)}">
      <div class="track-item-img"${product ? ` onclick="goToProduct('${escapeJSString(product.id)}')"` : ''} style="background-image:url('${escapeForCssUrl(thumb)}')"></div>
      <div class="track-item-info"><div class="track-item-name">${escapeHTML(trackPlainText(w.name || (product && product.name) || ''))}</div>
        <div class="track-item-meta">${meta}</div>
        <div class="track-item-meta">${w.status === 'notified' ? 'Back in stock. We’ve notified you by email.' : 'Waiting for restock'}</div>
        <button type="button" class="track-link account-waitlist-remove" onclick="removeAccountWaitlist('${escapeJSString(w.id)}', this)">Remove</button>
      </div>
    </div>`;
  }).join('');
}

async function removeAccountWaitlist(id, el) {
  if (el) el.disabled = true;
  try {
    await accountApi('/api/account/waitlist/' + encodeURIComponent(id) + '/remove', 'POST');
    renderAccountWaitlist();
  } catch (e) {
    if (el) el.disabled = false;
    if (typeof showAddedToCartToast === 'function') showAddedToCartToast(e.message, 'ph-warning-circle');
  }
}

// ---------- Reviews ----------

async function renderAccountReviews() {
  const body = document.getElementById('account-tab-body');
  const user = accountUser();
  let reviews = [];
  // Their own reviews, matched by account or verified email on the
  // server (reviews-api.js); reviewers' emails are never public.
  try {
    const res = await fetch('/api/account/reviews', { headers: { Authorization: 'Bearer ' + await user.getIdToken() } });
    const data = await res.json();
    reviews = (data.items || []).map(r => Object.assign({}, r, { createdAt: r.createdAt ? { seconds: Math.floor(r.createdAt / 1000) } : null }));
  } catch (e) { console.warn('[ACCOUNT_REVIEWS]', e.message); }
  if (!body || S.accountTab !== 'reviews') return;
  if (!reviews.length) {
    body.innerHTML = `<div class="cart-empty account-empty">
      <i class="ph ph-star cart-empty-icon" aria-hidden="true"></i>
      <div class="cart-empty-title">No reviews yet</div>
      <div class="wish-empty-sub">Reviews you leave on products will appear here.</div>
    </div>`;
    return;
  }
  body.innerHTML = reviews.map(r => {
    const product = PRODUCTS.find(p => p.id === r.productId);
    const rating = Math.max(0, Math.min(5, Number(r.rating) || 0));
    const date = r.createdAt && r.createdAt.seconds ? trackDate(new Date(r.createdAt.seconds * 1000).toISOString(), true) : '';
    return `<div class="track-card account-review">
      ${product ? `<div class="account-review-product" onclick="goToProduct('${escapeJSString(product.id)}')">${escapeHTML(product.name || '')}</div>` : ''}
      <div class="account-stars" aria-label="${rating} out of 5">${Array.from({ length: 5 }, (_, i) => `<i class="${i < rating ? 'ph-fill' : 'ph'} ph-star" aria-hidden="true"></i>`).join('')}</div>
      ${r.text ? `<p class="account-review-text">${escapeHTML(r.text)}</p>` : ''}
      ${typeof reviewPhotosHtml === 'function' ? reviewPhotosHtml(r, '') : ''}
      ${date || r.city ? `<div class="account-order-meta">${[r.city, date].filter(Boolean).map(escapeHTML).join(' · ')}</div>` : ''}
    </div>`;
  }).join('');
}

// ---------- Delete account ----------
// A confirmation pop-up, then /api/account/delete (account-api.js), which
// deletes the profile and personal data and keeps (hidden) the records
// the law requires. This device's saved details go too.

function openDeleteAccount() {
  closeDeleteAccount();
  const wrap = document.createElement('div');
  wrap.id = 'account-delete-backdrop';
  wrap.onclick = closeDeleteAccount;
  wrap.innerHTML = `<div class="account-delete-modal" role="dialog" aria-modal="true" aria-labelledby="account-delete-title" onclick="event.stopPropagation()">
      <h2 class="account-delete-title" id="account-delete-title">Delete your account?</h2>
      <p>Your profile and personal data will be deleted where legally permitted. Past orders and transaction records may be retained for legal, accounting, refunds, disputes and fraud prevention.</p>
      <p>You will lose access to your account and order history.</p>
      <p>Please read our <span class="track-link" onclick="closeDeleteAccount();navigateToContentPage('privacy-policy')">Privacy &amp; POPIA</span> before proceeding.</p>
      <p class="account-delete-ask">Are you sure you want to continue?</p>
      <p class="track-error" id="account-delete-error" role="alert"></p>
      <button type="button" class="account-delete-confirm" id="account-delete-confirm" onclick="confirmDeleteAccount()">Delete account</button>
      <button type="button" class="account-outline-btn account-delete-cancel" onclick="closeDeleteAccount()">Cancel</button>
    </div>`;
  document.body.appendChild(wrap);
  if (typeof lockPageScroll === 'function') lockPageScroll();
}

function closeDeleteAccount() {
  const wrap = document.getElementById('account-delete-backdrop');
  if (!wrap) return;
  wrap.remove();
  if (typeof unlockPageScroll === 'function') unlockPageScroll();
}

async function confirmDeleteAccount() {
  const btn = document.getElementById('account-delete-confirm');
  const err = document.getElementById('account-delete-error');
  const user = accountUser();
  if (!user || !btn) return;
  btn.disabled = true;
  btn.textContent = 'Deleting…';
  try {
    const res = await fetch('/api/account/delete', { method: 'POST', headers: { 'Authorization': 'Bearer ' + await user.getIdToken(true) } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (err) {
        err.textContent = data.error || 'We couldn’t delete your account. Please try again.';
        err.style.display = 'block';
      }
      // An old sign-in: sign in again, then come back to delete.
      if (data.reauth) { btn.disabled = false; btn.textContent = 'Sign in again'; btn.onclick = () => { closeDeleteAccount(); handleLogout(); }; }
      else { btn.disabled = false; btn.textContent = 'Delete account'; }
      return;
    }
    ['janedore_checkout_email', 'janedore_wishlist', 'janedore_recent_searches', 'janedore_waitlist_contact', 'janedore_waitlist_claims',
      'janedore_my_orders', 'janedore_bag_id', 'janedore_chat_email', 'janedore_chat_name'].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    S.wishlist = [];
    if (typeof updateBadges === 'function') updateBadges();
    closeDeleteAccount();
    await firebase.auth().signOut().catch(() => {});
    clearAccountCache();
    navigateTo('home');
    showAddedToCartToast('Your account has been deleted', 'ph-check-circle');
  } catch (e) {
    if (err) { err.textContent = 'We couldn’t delete your account. Please try again.'; err.style.display = 'block'; }
    btn.disabled = false;
    btn.textContent = 'Delete account';
  }
}

// A different customer signing in on this device starts clean.
function sendAccountVerification(el) {
  const user = accountUser();
  if (!user) return;
  if (el) el.style.pointerEvents = 'none';
  requestVerificationEmail(user).then(() => {
    showAddedToCartToast('Verification email sent to ' + user.email);
  }).catch(e => {
    if (el) el.style.pointerEvents = '';
    showAddedToCartToast(e && e.code === 'auth/too-many-requests' ? 'Please wait a few minutes before trying again' : 'We couldn’t send the email. Please try again.');
  });
}

function clearAccountCache() { _accountOrders = null; _accountProfile = null; _accountUid = null; _accountServices = null; S.accountTab = ''; }
