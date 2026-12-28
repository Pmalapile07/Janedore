/* ============================================================
   CART DATA LAYER — single source of truth is S.cart
   All shared calculations live here so renderCartPage() and checkout
   never duplicate logic.
   ============================================================ */

function loadCartFromStorage() { try { const saved = localStorage.getItem('janedore_cart'); if (saved) S.cart = JSON.parse(saved); } catch(e) { S.cart = []; } restoreCheckoutHold(); }
function saveCartToStorage() {
  try {
    localStorage.setItem('janedore_cart', JSON.stringify(fullCart()));
    if (S.cartHeld && S.cartHeld.length) localStorage.setItem(CART_HELD_KEY, JSON.stringify(S.cartHeld.map(cartLineKey)));
    else localStorage.removeItem(CART_HELD_KEY);
  } catch(e) {}
  scheduleBagSync();
}

/* ============================================================
   CHOOSING WHAT TO CHECK OUT — the same as the app's bag: items are
   grouped by brand, each brand and item has a tick box, and up to
   CART_BRAND_LIMIT brands go to checkout at a time. Unticked items stay
   in the bag: while checkout is open they're set aside in S.cartHeld
   (S.cart is then only what's being bought, so every total, delivery
   and the order itself use just those), and come back once the bag is
   opened again, something is added, or the order is paid.
   The ticks are kept in this browser under the app's own key.
   ============================================================ */
const CART_SELECTION_KEY = 'janedore_cart_brand_selection_v1';
const CART_HELD_KEY = 'janedore_cart_held_v1';
const CART_BRAND_LIMIT = 3;
let _cartSelectionNote = '';

function fullCart() { return (S.cart || []).concat(S.cartHeld || []); }
function cartLineKey(item) { return [item && item.productId || '', item && item.variantIndex || 0, item && item.size || 'OS', item && item.color || 'Default'].join('::'); }
function cartBrandKey(item) { return String(item && (item.vendorId || item.brand) || 'unknown-brand').trim().toLowerCase(); }
function cartBrandLabel(item) { return typeof cardBrandName === 'function' ? cardBrandName(item && item.brand || 'Independent brand') : String(item && item.brand || ''); }

// After a reload mid-payment (PayFast sends the customer back here), the
// items set aside are set aside again, so a paid order leaves them in
// the bag.
function restoreCheckoutHold() {
  let keys = [];
  try { keys = JSON.parse(localStorage.getItem(CART_HELD_KEY) || '[]'); } catch (e) {}
  if (!Array.isArray(keys) || !keys.length) return;
  const all = fullCart();
  S.cartHeld = all.filter(i => keys.includes(cartLineKey(i)));
  S.cart = all.filter(i => !keys.includes(cartLineKey(i)));
}
function releaseCheckoutHold() {
  if (!S.cartHeld || !S.cartHeld.length) return;
  S.cart = fullCart();
  S.cartHeld = [];
  saveCartToStorage();
}
// Paid: what was bought leaves the bag, what was set aside stays.
function finishCheckoutHold() {
  S.cart = (S.cartHeld || []).slice();
  S.cartHeld = [];
}

function cartSelectionState(items) {
  const groups = [];
  items.forEach(item => {
    const key = cartBrandKey(item);
    let g = groups.find(x => x.key === key);
    if (!g) { g = { key, label: cartBrandLabel(item), items: [] }; groups.push(g); }
    g.items.push(item);
  });
  let saved = null;
  try { const raw = localStorage.getItem(CART_SELECTION_KEY); if (raw !== null) saved = JSON.parse(raw); } catch (e) {}
  const valid = new Set(items.map(cartLineKey));
  const selected = new Set(Array.isArray(saved) ? saved.filter(k => valid.has(k)) : []);
  if (saved === null) groups.slice(0, CART_BRAND_LIMIT).forEach(g => g.items.forEach(i => selected.add(cartLineKey(i))));
  // Never more than the limit of brands.
  let brands = 0;
  groups.forEach(g => {
    if (!g.items.some(i => selected.has(cartLineKey(i)))) return;
    if (++brands > CART_BRAND_LIMIT) g.items.forEach(i => selected.delete(cartLineKey(i)));
  });
  const selectedBrands = new Set(groups.filter(g => g.items.some(i => selected.has(cartLineKey(i)))).map(g => g.key));
  return { groups, selected, selectedBrands };
}
function saveCartSelection(selected) {
  try { localStorage.setItem(CART_SELECTION_KEY, JSON.stringify(Array.from(selected))); } catch (e) {}
}
function cartSelectedItems() {
  const st = cartSelectionState(S.cart);
  return S.cart.filter(i => st.selected.has(cartLineKey(i)));
}
const CART_LIMIT_NOTE = 'You can select up to 3 brands at a time. Deselect another brand to continue.';
function toggleCartBrand(brandKey) {
  const st = cartSelectionState(S.cart);
  const g = st.groups.find(x => x.key === brandKey);
  if (!g) return;
  const allOn = g.items.every(i => st.selected.has(cartLineKey(i)));
  if (!allOn && !st.selectedBrands.has(brandKey) && st.selectedBrands.size >= CART_BRAND_LIMIT) { _cartSelectionNote = CART_LIMIT_NOTE; renderCartPage(); return; }
  g.items.forEach(i => allOn ? st.selected.delete(cartLineKey(i)) : st.selected.add(cartLineKey(i)));
  _cartSelectionNote = '';
  saveCartSelection(st.selected);
  renderCartPage();
}
function toggleCartItem(lineKey) {
  const item = S.cart.find(i => cartLineKey(i) === lineKey);
  if (!item) return;
  const st = cartSelectionState(S.cart);
  const on = st.selected.has(lineKey);
  if (!on && !st.selectedBrands.has(cartBrandKey(item)) && st.selectedBrands.size >= CART_BRAND_LIMIT) { _cartSelectionNote = CART_LIMIT_NOTE; renderCartPage(); return; }
  on ? st.selected.delete(lineKey) : st.selected.add(lineKey);
  _cartSelectionNote = '';
  saveCartSelection(st.selected);
  renderCartPage();
}
// Something just added joins its brand if that brand is ticked, or is
// ticked if there's room for another brand, as in the app.
function selectAddedCartItem(item) {
  const st = cartSelectionState(S.cart);
  if (st.selectedBrands.has(cartBrandKey(item)) || st.selectedBrands.size < CART_BRAND_LIMIT) {
    st.selected.add(cartLineKey(item));
    saveCartSelection(st.selected);
  }
}
function cartTickHtml(on, partial, label, onclick) {
  return `<button type="button" class="cart-tick${on ? ' is-on' : ''}${partial ? ' is-partial' : ''}" aria-pressed="${on}" aria-label="${(on ? 'Deselect ' : 'Select ') + escapeHTML(label)}" onclick="${escapeHTML(onclick)}"><i class="ph ${on ? 'ph-check' : (partial ? 'ph-minus' : '')}" aria-hidden="true"></i></button>`;
}

/* ============================================================
   ACCOUNT CART SYNC — one bag across the website and Capacitor app.
   Guests remain local-only. Signed-in customers sync through their
   own customers/{uid}.cart document field.
   ============================================================ */
let _cartSyncedUid = null;
let _cartAccountUnsubscribe = null;
let _cartAccountSyncTimer = null;

function cartSyncLines(items) {
  return (Array.isArray(items) ? items : []).map(function(item) {
    return {
      productId: String(item.productId || ''),
      variantIndex: Math.max(0, Number(item.variantIndex) || 0),
      size: String(item.size || 'OS'),
      qty: Math.max(1, Math.min(99, Math.floor(Number(item.qty) || 1)))
    };
  }).filter(function(item) { return !!item.productId; });
}

function cartSyncSignature(items) {
  return JSON.stringify(cartSyncLines(items).sort(function(a, b) {
    return (a.productId + '|' + a.variantIndex + '|' + a.size)
      .localeCompare(b.productId + '|' + b.variantIndex + '|' + b.size);
  }));
}

function hydrateAccountCart(items) {
  return cartSyncLines(items).map(function(item) {
    const product = getCartProduct(item.productId);
    if (!product) return null;
    const variant = getCartVariant(product, item.variantIndex);
    return {
      productId: item.productId,
      variantIndex: item.variantIndex,
      size: item.size,
      qty: item.qty,
      name: sanitizeHTML(product.name),
      brand: sanitizeHTML(product.brand),
      price: product.price,
      salePrice: product.salePrice,
      color: sanitizeHTML(variant.color || 'Default'),
      thumbnail: getProductThumbnail(product, item.variantIndex)
    };
  }).filter(Boolean);
}

function scheduleCartAccountSync() {
  const user = firebase.auth().currentUser;
  if (!user || user.isAnonymous || _cartSyncedUid !== user.uid) return;
  clearTimeout(_cartAccountSyncTimer);
  _cartAccountSyncTimer = setTimeout(function() {
    const currentUser = firebase.auth().currentUser;
    if (!currentUser || currentUser.isAnonymous || currentUser.uid !== _cartSyncedUid) return;
    const lines = cartSyncLines(fullCart());
    db.collection('customers').doc(currentUser.uid).set({
      cart: lines,
      cartUpdatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true }).catch(function(err) {
      console.warn('[CART] Could not sync bag to account:', err.message);
    });
  }, 350);
}

async function syncCartOnLogin(uid) {
  if (_cartSyncedUid === uid) return;
  if (_cartAccountUnsubscribe) {
    _cartAccountUnsubscribe();
    _cartAccountUnsubscribe = null;
  }
  clearTimeout(_cartAccountSyncTimer);

  // If Firebase switches directly between accounts, never merge the
  // previous customer's local mirror into the next customer's bag.
  if (_cartSyncedUid && _cartSyncedUid !== uid) {
    S.cart = [];
    S.cartHeld = [];
    try { localStorage.removeItem('janedore_cart'); } catch (e) {}
  }

  await window.productsReady;
  const user = firebase.auth().currentUser;
  if (!user || user.isAnonymous || user.uid !== uid) return;

  try {
    const ref = db.collection('customers').doc(uid);
    const doc = await ref.get();
    const remoteLines = cartSyncLines(doc.exists ? doc.data().cart : []);
    releaseCheckoutHold();
    const localLines = cartSyncLines(S.cart);
    const merged = new Map();

    // A line present in both device storage and the account is one bag
    // line, not two purchases. Keep the greater quantity to avoid
    // duplicating a bag when the same account opens on another device.
    remoteLines.concat(localLines).forEach(function(line) {
      const key = line.productId + '|' + line.variantIndex + '|' + line.size;
      const previous = merged.get(key);
      if (!previous || line.qty > previous.qty) merged.set(key, line);
    });

    const mergedLines = Array.from(merged.values());
    S.cart = hydrateAccountCart(mergedLines);
    saveCartToStorage();
    _cartSyncedUid = uid;

    const mergedSignature = cartSyncSignature(S.cart);
    if (mergedSignature !== cartSyncSignature(remoteLines)) {
      await ref.set({
        cart: cartSyncLines(S.cart),
        cartUpdatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }

    updateBadges();
    if (S.currentPage === 'cart') renderCartPage();

    // Keep the open website and app in step when the other one changes
    // the same customer's bag.
    _cartAccountUnsubscribe = ref.onSnapshot(function(snapshot) {
      const activeUser = firebase.auth().currentUser;
      if (!activeUser || activeUser.isAnonymous || activeUser.uid !== _cartSyncedUid || !snapshot.exists) return;
      if (snapshot.metadata && snapshot.metadata.hasPendingWrites) return;
      const incoming = cartSyncLines(snapshot.data().cart);
      if (cartSyncSignature(incoming) === cartSyncSignature(fullCart())) return;
      S.cartHeld = [];
      S.cart = hydrateAccountCart(incoming);
      saveCartToStorage();
      updateBadges();
      renderCartPage();
    }, function(err) {
      console.warn('[CART] Account bag listener failed:', err.message);
    });
  } catch (err) {
    console.warn('[CART] Could not sync bag with account:', err.message);
  }
}

function clearCartOnLogout() {
  if (!_cartSyncedUid) return;
  clearTimeout(_cartAccountSyncTimer);
  if (_cartAccountUnsubscribe) {
    _cartAccountUnsubscribe();
    _cartAccountUnsubscribe = null;
  }
  _cartSyncedUid = null;
  S.cart = [];
  S.cartHeld = [];
  try { localStorage.removeItem('janedore_cart'); localStorage.removeItem(CART_HELD_KEY); } catch (e) {}
  updateBadges();
  renderCartPage();
}

// ---------- Bag reminders (server.js /api/bag) ----------
// Once we know the shopper's email (signed in, or typed at checkout), the
// bag's products, sizes and quantities are sent to the server, which emails
// one reminder if it's left unpaid for 3 hours. /cart?bag=ID (the link in
// that email) refills an empty bag on any device.
let _bagSyncTimer = null;
let _bagSyncedSig = '';
function bagReminderEmail() {
  try { const u = firebase.auth().currentUser; if (u && !u.isAnonymous && u.email) return u.email; } catch (e) {}
  try { return localStorage.getItem('janedore_checkout_email') || ''; } catch (e) { return ''; }
}
function bagReminderId() {
  let id = '';
  try { id = localStorage.getItem('janedore_bag_id') || ''; } catch (e) {}
  if (!/^[a-f0-9]{24}$/.test(id)) {
    const bytes = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem('janedore_bag_id', id); } catch (e) {}
  }
  return id;
}
function scheduleBagSync() {
  clearTimeout(_bagSyncTimer);
  _bagSyncTimer = setTimeout(syncBagToServer, 3000);
}
function syncBagToServer() {
  const email = String(bagReminderEmail() || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  const items = fullCart().map(i => ({ productId: i.productId, variantIndex: i.variantIndex || 0, size: i.size, qty: i.qty }));
  const sig = email.toLowerCase() + '|' + JSON.stringify(items);
  if (sig === _bagSyncedSig) return;
  fetch('/api/bag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bagId: bagReminderId(), email, items }) })
    .then(res => { if (res.ok) _bagSyncedSig = sig; })
    .catch(() => {});
}
// The email typed at checkout counts as soon as it's entered.
document.addEventListener('change', e => {
  if (!e.target || e.target.id !== 'checkout-email') return;
  const email = String(e.target.value || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  try { localStorage.setItem('janedore_checkout_email', email); } catch (err) {}
  scheduleBagSync();
});
// Called once products have loaded (app.js). Refills an empty bag from a
// reminder link; a bag that already has items is left as it is.
function restoreBagFromLink() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('bag');
  if (!id) return;
  params.delete('bag');
  const qs = params.toString();
  history.replaceState(null, null, window.location.pathname + (qs ? '?' + qs : ''));
  if (!/^[a-f0-9]{24}$/.test(id)) return;
  fetch('/api/bag/' + id).then(res => res.ok ? res.json() : null).then(data => {
    if (!data || !Array.isArray(data.items)) return;
    try { localStorage.setItem('janedore_bag_id', id); } catch (e) {}
    if (!S.cart.length) {
      data.items.forEach(it => {
        if (!PRODUCTS.some(p => p.id === it.productId)) return;
        S.productVariantSelections[it.productId] = it.variantIndex || 0;
        addToCart(it.productId, it.size, it.qty);
      });
      if (typeof hideAddedToCartToast === 'function') hideAddedToCartToast();
    }
    if (S.currentPage !== 'cart') navigateTo('cart');
  }).catch(() => {});
}
function cleanCartOrphans() { S.cart = S.cart.filter(item => PRODUCTS.some(p => p.id === item.productId)); saveCartToStorage(); }

// --- HTML Sanitizer ---
function sanitizeHTML(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function sanitizeDiscountCode(code) {
  if (!code) return '';
  // Allow only letters, numbers, underscores, and hyphens (3-20 chars)
  const sanitized = code.replace(/[^A-Za-z0-9_-]/g, '').substring(0, 20);
  return sanitized.toUpperCase();
}

// --- Discount state ---
let appliedDiscount = null;
const DISCOUNTS_REF = firebase.firestore().collection('discounts');

function loadAppliedDiscount() {
  try {
    const saved = localStorage.getItem('janedore_applied_discount');
    if (saved) {
      appliedDiscount = JSON.parse(saved);
      // Sanitize the code when loading from storage
      if (appliedDiscount && appliedDiscount.code) {
        appliedDiscount.code = sanitizeDiscountCode(appliedDiscount.code);
      }
    }
  } catch(e) { appliedDiscount = null; }
}

function saveAppliedDiscount() {
  try {
    if (appliedDiscount) localStorage.setItem('janedore_applied_discount', JSON.stringify(appliedDiscount));
    else localStorage.removeItem('janedore_applied_discount');
  } catch(e) {}
}

// --- Product/variant lookup (safe against deleted products) ---
function getCartProduct(productId) { return PRODUCTS.find(p => p.id === productId); }
function getCartVariant(product, variantIndex) { return (product?.variants || [])[variantIndex] ?? {}; }

// --- Stock re-check at cart time ---
// addToCart()/changeQty() only check stock at the moment they run — an
// item already sitting in the cart never gets re-checked again, so if
// it sells out (someone else buys the last one, or admin zeroes it)
// while it's just sitting there, the cart showed no sign of it at all;
// the only thing that ever caught it was placeOrder()'s Firestore
// transaction, deep at the end of checkout, after the customer had
// already filled in their whole address. This re-checks live stock for
// each line wherever the cart is rendered instead, so it shows up right
// where the problem actually is.
function getCartItemStock(item) {
  const product = getCartProduct(item.productId);
  if (!product) return 0;
  return getVariantSizeStock(product, item.variantIndex, item.size);
}
function cartHasSoldOutItem() {
  return S.cart.some(item => getCartItemStock(item) <= 0);
}
function handleCheckoutClick() {
  const chosen = cartSelectedItems();
  if (!chosen.length) { _cartSelectionNote = 'Select at least one item to continue to checkout.'; renderCartPage(); return; }
  if (chosen.some(item => getCartItemStock(item) <= 0)) {
    alert('Please remove sold-out items from your bag to continue to checkout.');
    return;
  }
  // Only the ticked items go to checkout; the rest wait in the bag.
  const keys = new Set(chosen.map(cartLineKey));
  S.cartHeld = S.cart.filter(i => !keys.has(cartLineKey(i)));
  S.cart = chosen;
  saveCartToStorage();
  // Start immediately on the customer's tap; checkout keeps it moving while
  // saved-address delivery options are fetched in the background.
  if (typeof window.startNavigationLoadProgress === 'function') {
    window.startNavigationLoadProgress();
  }
  navigateTo('checkout');
}

// --- Per-item helpers ---
function getCartItemThumbnail(item) {
  if (item.thumbnail && item.thumbnail !== PLACEHOLDER_IMAGE) return item.thumbnail;
  if (!item.productId) return PLACEHOLDER_IMAGE;
  return getProductThumbnail(getCartProduct(item.productId), item.variantIndex);
}
// Live product price when the catalogue has loaded (so a price change in
// admin reaches bags that already hold the item), the price saved with the
// cart line otherwise. Same sale rule as hasSalePrice() and the server.
function getCartItemUnitPrice(item) {
  const product = PRODUCTS.find(p => p.id === item.productId);
  if (product) return hasSalePrice(product) ? Number(product.salePrice) : (Number(product.price) || 0);
  return item.salePrice ?? item.price ?? 0;
}
function getCartItemLineTotal(item) { return getCartItemUnitPrice(item) * item.qty; }

// --- Aggregate cart calculations ---
function getCartTotalQty() { return S.cart.reduce((a, i) => a + i.qty, 0); }
function getCartSubtotal() { return S.cart.reduce((a, i) => a + getCartItemLineTotal(i), 0); }

// --- Discount calculations ---
function getDiscountAmount() {
  if (!appliedDiscount) return 0;
  const subtotal = getCartSubtotal();
  
  switch(appliedDiscount.type) {
    case 'percentage':
      // Rounded to the cent, as server.js priceOrder() charges it.
      return Math.round(subtotal * appliedDiscount.value) / 100;
    case 'fixed_amount':
      return Math.min(appliedDiscount.value, subtotal);
    case 'free_shipping':
      return 0; // Free shipping handled separately
    case 'buy_x_get_y':
      return calculateBuyXGetYDiscount();
    default:
      return 0;
  }
}

function calculateBuyXGetYDiscount() {
  const totalItems = getCartTotalQty();
  if (totalItems < appliedDiscount.value) return 0;
  
  // Find cheapest item in cart
  let cheapestPrice = Infinity;
  S.cart.forEach(item => {
    const unitPrice = getCartItemUnitPrice(item);
    if (unitPrice < cheapestPrice) cheapestPrice = unitPrice;
  });
  
  return cheapestPrice || 0;
}

function getCartTotalAfterDiscount() {
  const subtotal = getCartSubtotal();
  const discountAmount = getDiscountAmount();
  return Math.max(0, subtotal - discountAmount);
}

const SHIPPING_FEE = 0; // Bob Go rates are calculated at checkout; no fixed R150 fee.
// Free delivery is each brand's own offer (Admin > Brands, or the brand's
// own profile: vendor.freeDeliveryOffer): on its orders over a minimum,
// delivery is free and the brand pays it, whatever it costs. Every
// product of that brand qualifies. The brand pays for it, not Janedore. Mirrors server.js
// priceOrder(), which is what actually gets charged.
const HOUSE_VENDOR_ID = 'vendor-janedore';
function isHouseProduct(p) {
  return !!p && (!p.vendorId || p.vendorId === HOUSE_VENDOR_ID || String(p.brand || '').trim().toUpperCase() === 'JANEDORE');
}
function productVendor(p) {
  if (!p) return null;
  const vid = isHouseProduct(p) ? HOUSE_VENDOR_ID : p.vendorId;
  return (S.vendors || []).find(v => v.id === vid) || null;
}
// { minimum }, or null.
function freeDeliveryOffer(p) {
  const o = (productVendor(p) || {}).freeDeliveryOffer;
  const minimum = Number(o && o.minimum);
  return minimum > 0 ? { minimum } : null;
}
// The Free delivery badge and collection.
function isFreeDeliveryProduct(p) { return !!freeDeliveryOffer(p); }
function deliveryBadge(p) { return isFreeDeliveryProduct(p) ? 'FREE DELIVERY' : ''; }
// "Free delivery on NIRIUS CO orders over R500."
function freeDeliveryText(p) {
  const o = freeDeliveryOffer(p);
  if (!o) return '';
  const v = productVendor(p) || {};
  return 'Free delivery on ' + (v.brand || v.name || p.brand || '') + ' orders over ' + formatPrice(o.minimum) + '.';
}

// A brand Super Admin approved for collection (vendor.collectionOffer):
// { area, hours }, or null. The customer can collect that brand's items
// for free instead of delivery (checkout); the address is emailed once
// the order is ready. Mirrors server.js collectionOfferOf().
function collectionOffer(p) {
  const o = (productVendor(p) || {}).collectionOffer;
  return o && o.area ? { area: String(o.area), hours: String(o.hours || '') } : null;
}
function collectionText(p) {
  const o = collectionOffer(p);
  if (!o) return '';
  const v = productVendor(p) || {};
  return 'Free collection from ' + (v.brand || v.name || p.brand || '') + ' in ' + o.area + '.';
}
// Brands the customer chose to collect from at checkout (vendor ids).
const COLLECT_KEY = 'janedore_collect';
function collectChoices() {
  try { return JSON.parse(sessionStorage.getItem(COLLECT_KEY) || '[]'); } catch (e) { return []; }
}
function setCollectChoice(vendorId, collect) {
  const list = collectChoices().filter(v => v !== vendorId);
  if (collect) list.push(vendorId);
  try { sessionStorage.setItem(COLLECT_KEY, JSON.stringify(list)); } catch (e) {}
}

// Brands that share a warehouse (Admin > Brands, vendor.warehouse) ship
// together, so they're one package with one fee. Mirrors server.js
// shippingPackageKey().
function shippingPackageKey(product, item) {
  const house = isHouseProduct(product || item);
  const vid = house ? HOUSE_VENDOR_ID : ((product && product.vendorId) || 'unknown');
  const vendor = (S.vendors || []).find(v => v.id === vid);
  const warehouse = vendor && String(vendor.warehouse || '').trim().toLowerCase();
  return warehouse ? 'warehouse:' + warehouse : vid;
}

// One package per brand (or per shared warehouse); JANEDORE's own stock
// travels as one package.
function getCartShipments() {
  const groups = new Map();
  S.cart.forEach(item => {
    const product = getCartProduct(item.productId);
    const key = shippingPackageKey(product, item);
    const brand = (product && product.brand) || item.brand || 'JANEDORE';
    if (!groups.has(key)) groups.set(key, { key, brand, brands: [], vendorIds: [], warehouse: key.startsWith('warehouse:'), subtotal: 0, eligible: true, minimum: 0, collectOffer: null });
    const g = groups.get(key);
    if (!g.brands.includes(brand)) g.brands.push(brand);
    const vid = isHouseProduct(product || item) ? HOUSE_VENDOR_ID : ((product && product.vendorId) || 'unknown');
    if (!g.vendorIds.includes(vid)) g.vendorIds.push(vid);
    g.collectOffer = collectionOffer(product);
    g.subtotal += getCartItemLineTotal(item);
    // A package shared by several brands (one warehouse) qualifies only if
    // all of them offer it, at the highest minimum.
    const offer = freeDeliveryOffer(product);
    if (!offer) g.eligible = false;
    else g.minimum = Math.max(g.minimum, offer.minimum);
  });
  const codeFree = !!(appliedDiscount && appliedDiscount.type === 'free_shipping');
  const chosen = collectChoices();
  return [...groups.values()].map(g => {
    // Collection: one brand's own package (not a shared warehouse) that
    // offers it. Same rule as server.js priceOrder().
    const canCollect = !g.warehouse && g.vendorIds.length === 1 && !!g.collectOffer;
    const collect = canCollect && chosen.includes(g.vendorIds[0]);
    const reached = g.eligible && g.subtotal >= g.minimum;
    const free = codeFree || reached;
    const fee = free || collect ? 0 : SHIPPING_FEE;
    return Object.assign(g, { brand: g.brands.join(' & '), free, fee, canCollect, collect, deliveryFee: free ? 0 : SHIPPING_FEE, remaining: g.eligible && !reached && !codeFree && !collect ? g.minimum - g.subtotal : 0 });
  });
}

function getCartShippingStatus() {
  const shipments = getCartShipments();
  const fee = shipments.reduce((a, s) => a + s.fee, 0);
  return { shipments, packages: Math.max(1, shipments.length), fee, freeShipping: shipments.length > 0 && fee === 0 };
}

// The product card's main badge (getCardBadges()), and the sale price in
// red, on bag and checkout items. Thumbnails here are too small for two
// badges; free delivery has its own line (cartFreeDeliveryHtml()). The
// card's SOLD OUT badge also shows when just this item's size has sold
// out.
function cartBadgesHtml(item) {
  const product = getCartProduct(item.productId);
  const badges = getCartItemStock(item) <= 0 ? ['SOLD OUT']
    : product && typeof getCardBadges === 'function' ? getCardBadges(product).slice(0, 1) : [];
  return badges.length ? `<div class="product-badge-stack cart-badge-stack">${badges.map(b => `<span class="product-badge ${badgeClass(b)}">${sanitizeHTML(b)}</span>`).join('')}</div>` : '';
}
// "Pre-order · Est. dispatch 15 Mar" under the brand on bag, checkout and
// confirmation lines. Order lines carry the flag the server stamped
// (priceOrder(), server.js); bag lines read the live product.
function cartItemPreorderDate(item) {
  if (typeof item.preorder === 'boolean') return item.preorder ? (item.preorderShipDate || '') : null;
  const product = getCartProduct(item.productId);
  return product && isPreorderProduct(product) ? (product.preorderShipDate || '') : null;
}
// "Free delivery" tag on bag and checkout lines, only when the bag mixes
// free-delivery brands with others (all-free or none-free bags say it in
// the delivery bar instead). Never on product cards or product pages.
function cartHasMixedDelivery() {
  const shipments = getCartShipments();
  return shipments.some(s => s.eligible) && shipments.some(s => !s.eligible);
}
function cartFreeDeliveryHtml(item, mixed) {
  const product = getCartProduct(item.productId);
  if (!mixed || !freeDeliveryOffer(product)) return '';
  // Free, or the minimum still to reach.
  const pkg = getCartShipments().find(s => s.key === shippingPackageKey(product, item));
  const text = !pkg || pkg.free ? 'Free delivery' : 'Free delivery over ' + formatPrice(pkg.minimum);
  return '<div class="cart-item-free">' + text + '</div>';
}
function cartPreorderHtml(item) {
  const date = cartItemPreorderDate(item);
  if (date === null) return '';
  const when = date ? preorderShipText(date, true) : '';
  return `<div class="cart-item-preorder">Pre-order${when ? ' · Est. dispatch ' + escapeHTML(when) : ''}</div>`;
}
function cartHasPreorder() { return S.cart.some(item => cartItemPreorderDate(item) !== null); }

function cartItemOnSale(item) {
  const product = getCartProduct(item.productId);
  return !!product && typeof hasSalePrice === 'function' && hasSalePrice(product);
}

function cartHasMultipleTypes() {
  const types = new Set(S.cart.map(i => getCartProduct(i.productId)?.category).filter(Boolean));
  return types.size > 1;
}
function hasSunglassesInCart() { return S.cart.some(item => getCartProduct(item.productId)?.category === 'sunglasses'); }
function pouchAlreadyInCart() { return S.cart.some(item => item.productId === 'janedore-leather-pouch'); }

function truncateNameTwoWords(name) {
  if (!name) return '';
  const words = name.trim().split(/\s+/);
  if (words.length <= 2) return name;
  return words.slice(0, 2).join(' ') + '…';
}

/* ============================================================
   MUTATIONS — every mutation goes through commitCartChange()
   so localStorage, the badge, the drawer, and the full page
   are always kept in sync, no matter which view is open.
   ============================================================ */

// Colour and size pickers on each bag item, built like the quantity one,
// so a customer can switch without going back to the product page.
// They always show (even with one choice) so customers can see what
// they have. Choices that are sold out are listed but can't be picked.
function cartVariantPickersHtml(item, itemSize) {
  const product = getCartProduct(item.productId);
  const key = escapeHTML(escapeJSString(cartLineKey(item)));
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const vi = item.variantIndex || 0;
  let html = '';
  const variants = (product && product.variants) || [];
  if (variants.length) {
    const opts = variants.map((v, i) => {
      const inStock = (product.sizes || ['OS']).some(sz => getVariantSizeStock(product, i, sz) > 0);
      const label = escapeHTML(v.color && v.color !== 'Default' ? v.color : (item.color && item.color !== 'Default' ? item.color : 'Option ' + (i + 1)));
      return `<option value="${i}"${i === vi ? ' selected' : ''}${!inStock && i !== vi ? ' disabled' : ''}>${label}${inStock ? '' : ' (sold out)'}</option>`;
    }).join('');
    html += `<label class="cart-item-qty cart-item-variant">Colour:<select onchange="changeCartVariant('${key}',Number(this.value),null)" aria-label="Colour">${opts}</select>${arrow}</label>`;
  }
  const sizes = ((product && product.sizes) || []).filter(sz => sz !== 'OS');
  if (sizes.length) {
    const opts = sizes.map(sz => {
      const inStock = getVariantSizeStock(product, vi, sz) > 0;
      return `<option value="${escapeHTML(sz)}"${sz === item.size ? ' selected' : ''}${!inStock && sz !== item.size ? ' disabled' : ''}>${escapeHTML(sz)}${inStock ? '' : ' (sold out)'}</option>`;
    }).join('');
    html += `<label class="cart-item-qty cart-item-variant">Size:<select onchange="changeCartVariant('${key}',null,this.value)" aria-label="Size">${opts}</select>${arrow}</label>`;
  } else if (itemSize && itemSize !== 'OS') {
    html += `<span class="cart-item-size">Size: <strong>${itemSize}</strong></span>`;
  }
  return html;
}

// Switch a bag item to another colour and/or size. A new colour keeps the
// size if it's in stock in that colour, otherwise takes the first size
// that is. If the bag already holds that exact item, the two join up.
// The quantity is capped at what's in stock, and the item stays ticked
// for checkout if it was.
function changeCartVariant(lineKey, newVi, newSize) {
  const item = S.cart.find(i => cartLineKey(i) === lineKey);
  const product = item && getCartProduct(item.productId);
  if (!item || !product) return;
  const vi = newVi === null || newVi === undefined ? (item.variantIndex || 0) : newVi;
  const sizes = product.sizes && product.sizes.length ? product.sizes : ['OS'];
  let size = newSize || item.size || sizes[0];
  if (getVariantSizeStock(product, vi, size) <= 0) {
    const firstInStock = sizes.find(sz => getVariantSizeStock(product, vi, sz) > 0);
    if (!firstInStock) { alert('That option is sold out.'); renderCartPage(); return; }
    size = firstInStock;
  }
  if (vi === (item.variantIndex || 0) && size === item.size) return;
  const selection = cartSelectionState(S.cart);
  const wasChosen = selection.selected.has(lineKey);
  const variant = getCartVariant(product, vi);
  const stock = getVariantSizeStock(product, vi, size);
  const twin = S.cart.find(i => i !== item && i.productId === item.productId && (i.variantIndex || 0) === vi && i.size === size);
  const wanted = item.qty + (twin ? twin.qty : 0);
  if (twin) {
    twin.qty = Math.min(stock, twin.qty + item.qty);
    S.cart.splice(S.cart.indexOf(item), 1);
  } else {
    item.variantIndex = vi;
    item.size = size;
    item.color = sanitizeHTML(variant.color || 'Default');
    item.thumbnail = getProductThumbnail(product, vi);
    item.qty = Math.min(item.qty, stock);
  }
  const target = twin || item;
  if (target.qty < 1) target.qty = 1;
  if (target.qty < wanted) alert('Only ' + stock + ' left in this option. We’ve updated the quantity in your bag.');
  selection.selected.delete(lineKey);
  if (wasChosen) selection.selected.add(cartLineKey(target));
  saveCartSelection(selection.selected);
  commitCartChange();
}

function commitCartChange() {
  saveCartToStorage();
  scheduleCartAccountSync();
  updateBadges();
  renderCartPage();
}

function addToCart(productId, size, qty) {
  releaseCheckoutHold();
  const q = (qty && qty > 0) ? qty : 1;
  const product = getCartProduct(productId);
  if (!product || isProductSoldOut(product)) return;
  const vi = S.productVariantSelections[productId] ?? 0;
  const variant = getCartVariant(product, vi);
  const resolvedSize = size || product.sizes[0] || 'OS';
  const existing = S.cart.find(i => i.productId === productId && i.size === resolvedSize && i.variantIndex === vi);

  // Stock is tracked per size within each color — cap against what's
  // actually left for this exact combination, not just the product as a
  // whole, and account for however many of it are already sitting in
  // the cart so a second click can't add past what's really available.
  const available = getVariantSizeStock(product, vi, resolvedSize);
  const room = available - (existing ? existing.qty : 0);
  if (room <= 0) {
    alert((product.name || 'This item') + ' (' + resolvedSize + ') is out of stock.');
    return;
  }
  const addQty = Math.min(q, room);
  if (addQty < q) alert('Only ' + available + ' of ' + (product.name || 'this item') + ' (' + resolvedSize + ') remaining. We’ve added the available quantity to your bag.');

  if (existing) existing.qty += addQty;
  else {
    const added = { productId, variantIndex: vi, size: resolvedSize, qty: addQty, name: sanitizeHTML(product.name), brand: sanitizeHTML(product.brand), price: product.price, salePrice: product.salePrice, color: sanitizeHTML(variant.color || 'Default'), thumbnail: getProductThumbnail(product, vi) };
    selectAddedCartItem(added);
    S.cart.push(added);
  }
  if (typeof lastConfirmedOrderNumber !== 'undefined' && lastConfirmedOrderNumber) {
    lastConfirmedOrderNumber = null;
    sessionStorage.removeItem('janedore_last_order_number');
  }
  commitCartChange();
  showAddedToCartToast();
}

// "Added to bag" bar: stays where the customer is (no cart panel), with a
// strip along its top that shrinks to nothing; the bar leaves when it
// does. Adding again while it's showing restarts the countdown. Removing
// an item from the bag uses the same bar, with an Undo.
const ADDED_TOAST_MS = 3000;
let _addedToastTimer = null;
let _toastUndo = null;
function showAddedToCartToast(text, icon, undo) {
  let toast = document.getElementById('added-to-cart-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'added-to-cart-toast';
    toast.className = 'added-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML =
      '<div class="added-toast-progress"></div>' +
      '<i class="ph ph-check-circle added-toast-icon" aria-hidden="true"></i>' +
      '<span class="added-toast-text">Added to bag</span>' +
      '<button type="button" class="added-toast-undo">Undo</button>' +
      '<button type="button" class="added-toast-close" aria-label="Dismiss"><i class="ph ph-x"></i></button>';
    toast.querySelector('.added-toast-close').addEventListener('click', hideAddedToCartToast);
    toast.querySelector('.added-toast-undo').addEventListener('click', () => {
      const fn = _toastUndo;
      hideAddedToCartToast();
      if (fn) fn();
    });
    document.body.appendChild(toast);
  }
  toast.querySelector('.added-toast-text').textContent = text || 'Added to bag';
  // 'favorite' is the wishlist heart (heartIconHtml, wishlist.js); the
  // rest are Phosphor icons.
  const iconEl = toast.querySelector('.added-toast-icon');
  if (iconEl) iconEl.outerHTML = icon === 'favorite' ? heartIconHtml(false, 'added-toast-icon')
    : '<i class="ph ' + (icon || 'ph-check-circle') + ' added-toast-icon" aria-hidden="true"></i>';
  _toastUndo = typeof undo === 'function' ? undo : null;
  toast.querySelector('.added-toast-undo').style.display = _toastUndo ? '' : 'none';
  // Sit just above the product page's sticky Add to bag bar when it's there.
  const sticky = document.getElementById('sticky-add-bar');
  toast.style.bottom = (sticky ? sticky.getBoundingClientRect().height : 0) + 16 + 'px';

  // Restart the shrinking strip from full width.
  const progress = toast.querySelector('.added-toast-progress');
  progress.style.transition = 'none';
  progress.style.transform = 'scaleX(1)';
  void progress.offsetWidth;
  progress.style.transition = 'transform ' + ADDED_TOAST_MS + 'ms linear';
  progress.style.transform = 'scaleX(0)';

  toast.classList.add('show');
  clearTimeout(_addedToastTimer);
  _addedToastTimer = setTimeout(hideAddedToCartToast, ADDED_TOAST_MS);
}
function hideAddedToCartToast() {
  clearTimeout(_addedToastTimer);
  _toastUndo = null;
  const toast = document.getElementById('added-to-cart-toast');
  if (toast) toast.classList.remove('show');
}

function removeFromCart(productId, size, vi) {
  const index = S.cart.findIndex(i => i.productId === productId && i.size === size && i.variantIndex === vi);
  if (index < 0) return;
  const [removed] = S.cart.splice(index, 1);
  commitCartChange();
  // Undo puts the line back where it was, unless it's already back.
  showAddedToCartToast('Removed from bag', 'ph-trash', () => {
    if (S.cart.some(i => i.productId === removed.productId && i.size === removed.size && i.variantIndex === removed.variantIndex)) return;
    S.cart.splice(Math.min(index, S.cart.length), 0, removed);
    commitCartChange();
  });
}

function changeQty(productId, size, delta, vi) {
  const item = S.cart.find(i => i.productId === productId && i.size === size && i.variantIndex === vi);
  if (!item) return;
  const nq = item.qty + delta;
  if (nq <= 0) { removeFromCart(productId, size, vi); return; }
  if (delta > 0) {
    const product = getCartProduct(productId);
    const available = product ? getVariantSizeStock(product, vi, size) : nq;
    if (nq > available) { alert('Only ' + available + ' left in stock.'); return; }
  }
  item.qty = nq; commitCartChange();
}

function addPouchToCart() {
  const pouch = getCartProduct('janedore-leather-pouch');
  if (pouch) addToCart('janedore-leather-pouch', 'OS');
}

/* ============================================================
   DISCOUNT CODE APPLICATION
   ============================================================ */

// inputId: the bag's box by default, or one of checkout's two code boxes.
function applyPromoCode(inputId) {
  inputId = inputId || 'cart-promo-input';
  const input = document.getElementById(inputId);
  if (!input) return;
  
  // Sanitize the code before processing
  const code = sanitizeDiscountCode(input.value);
  
  if (!code) {
    showPromoMessage(inputId, 'Please enter a valid discount code.', 'error');
    return;
  }

  const subtotal = getCartSubtotal();

  // Checked on the server (server.js /api/discounts/lookup): shoppers
  // can't read the discounts collection, so codes can't be listed.
  fetch('/api/discounts/lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
    .then(function(res) {
      return res.json().catch(function() { return {}; }).then(function(data) {
        if (!res.ok) throw new Error(data.error || 'We couldn’t verify this code. Please try again.');
        return data;
      });
    }).then(function(data) {
    if (!data.found) {
      showPromoMessage(inputId, 'This discount code is not valid.', 'error');
      return;
    }

    const discount = data.discount;

    // Check if discount is active
    if (!discount.active) {
      showPromoMessage(inputId, 'This discount is no longer active', 'error');
      return;
    }

    // Check date validity
    const now = new Date();
    if (discount.startDate && new Date(discount.startDate) > now) {
      showPromoMessage(inputId, 'This discount is not yet active', 'error');
      return;
    }
    if (discount.endDate && new Date(discount.endDate) < now) {
      showPromoMessage(inputId, 'This discount has expired', 'error');
      return;
    }

    // Check usage limit
    if (discount.usageLimit !== null && discount.usageLimit !== undefined) {
      if ((discount.usageCount || 0) >= discount.usageLimit) {
        showPromoMessage(inputId, 'This discount has reached its usage limit', 'error');
        return;
      }
    }

    // Check minimum purchase
    if (discount.minimumPurchase && subtotal < discount.minimumPurchase) {
      showPromoMessage(inputId, 'A minimum spend of ' + formatPrice(discount.minimumPurchase) + ' applies to this code.', 'error');
      return;
    }

    // Apply the discount (store sanitized values)
    appliedDiscount = {
      id: discount.id,
      code: sanitizeDiscountCode(discount.code),
      type: sanitizeHTML(discount.type),
      value: Number(discount.value) || 0,
      description: sanitizeHTML(getDiscountDescription(discount))
    };

    saveAppliedDiscount();
    showPromoMessage(inputId, 'Discount applied: ' + appliedDiscount.description, 'success');
    renderCartPage();
    refreshCheckoutTotals();

  }).catch(function(err) {
    console.error('[APPLY_DISCOUNT]', err);
    showPromoMessage(inputId, 'This code could not be applied. Please try again.', 'error');
  });
}

function removePromoCode() {
  appliedDiscount = null;
  saveAppliedDiscount();
  
  ['cart-promo-input', 'checkout-promo-input-2', 'checkout-promo-input-3'].forEach(id => {
    const input = document.getElementById(id);
    if (input) input.value = '';
  });
  document.querySelectorAll('.cart-promo-message').forEach(el => el.remove());

  renderCartPage();
  refreshCheckoutTotals();
}

// Checkout shows the same totals as the bag; refresh them after a code
// is applied or removed from either page.
function refreshCheckoutTotals() {
  if (typeof renderCheckoutSummary === 'function') renderCheckoutSummary();
}

function getDiscountDescription(discount) {
  switch(discount.type) {
    case 'percentage':
      return discount.value + '% off';
    case 'fixed_amount':
      return formatPrice(discount.value) + ' off';
    case 'free_shipping':
      return 'Free delivery';
    case 'buy_x_get_y':
      return 'Buy ' + discount.value + ' Get 1 Free';
    default:
      return 'Discount';
  }
}

function showPromoMessage(inputId, message, type) {
  // Remove existing message
  document.querySelectorAll('.cart-promo-message').forEach(el => el.remove());

  const input = document.getElementById(inputId);
  if (!input) return;

  const msgDiv = document.createElement('div');
  msgDiv.className = 'cart-promo-message';
  msgDiv.textContent = message; // textContent is safe - no HTML injection
  msgDiv.style.cssText = `
    margin-top: 8px;
    font-size: 12px;
    font-weight: 500;
    color: ${type === 'success' ? '#166534' : '#dc2626'};
    display: block;
  `;

  // Below the whole input + Apply row, not squeezed in beside the button.
  (input.closest('.cart-code-row') || input).insertAdjacentElement('afterend', msgDiv);

  // Auto-remove after 4 seconds
  setTimeout(function() {
    if (msgDiv.parentNode) msgDiv.remove();
  }, 4000);
}

function recordDiscountUsage() {
  if (!appliedDiscount || !appliedDiscount.id) return Promise.resolve();

  return DISCOUNTS_REF.doc(appliedDiscount.id).update({
    usageCount: firebase.firestore.FieldValue.increment(1)
  }).catch(function(err) {
    console.error('[RECORD_DISCOUNT_USAGE]', err);
  });
}

/* ============================================================
   RENDER — drawer and full page. Markup/classes are unchanged
   from the original; only the calculations behind them are
   now shared via the helpers above.
   ============================================================ */

function toggleCartPromoCode() {
  const fields = document.getElementById('cart-code-fields');
  const button = document.querySelector('.cart-code-toggle');
  if (!fields || !button) return;
  fields.hidden = false;
  button.hidden = true;
}

function renderCartPage() {
  if (!DOM.cartPageContent) return;
  releaseCheckoutHold();
  // The logo-only header (cart.css) applies only while the bag has items;
  // an empty bag keeps the full header so the customer can browse on.
  DOM.cartPageContent.classList.toggle('is-empty', !S.cart.length);

  if (!S.cart.length) {
    // Recently viewed first; fall back to newest arrivals so the slider
    // is never empty for a first-time visitor.
    const recent = S.recentlyViewed.filter(p => p && p.status === 'active');
    const useRecent = recent.length >= 2;
    const picks = (useRecent ? recent : newestActiveProducts()).slice(0, 8);
    DOM.cartPageContent.innerHTML = `<div class="cart-empty">
      <i class="ph ph-bag-simple cart-empty-icon" aria-hidden="true"></i>
      <div class="cart-empty-title">Your bag is empty</div>
      <button class="cart-empty-btn" onclick="navigateTo('products')">Continue shopping</button>
    </div>${cartSliderHtml(useRecent ? 'Recently viewed' : 'New arrivals', picks)}`;
    if (picks.length) initSliderLeadingTracking('cart-slider-grid');
    return;
  }

  // Totals, delivery and the button count only the ticked items.
  const selection = cartSelectionState(S.cart);
  const wholeBag = S.cart;
  S.cart = wholeBag.filter(i => selection.selected.has(cartLineKey(i)));
  const finalTotal = getCartTotalAfterDiscount();
  const shipping = getCartShippingStatus();
  const selectedSubtotal = getCartSubtotal();
  const discountAmount = getDiscountAmount();
  const nothingChosen = !S.cart.length;
  const hasSoldOut = cartHasSoldOutItem();
  S.cart = wholeBag;
  const eligible = shipping.shipments.filter(s => s.eligible);
  const pending = eligible.find(s => s.remaining > 0);
  // Only shown when a brand in the bag offers free delivery. Free delivery
  // is per brand, so a bag that mixes in other brands names the brand.
  const mixed = eligible.length > 0 && eligible.length < shipping.shipments.length;
  const names = list => list.map(s => sanitizeHTML(s.brand)).join(' and ');
  const bannerText = pending
    ? `Add ${formatPrice(pending.remaining)} more from ${sanitizeHTML(pending.brand)} to get <strong>free delivery</strong>.`
    : eligible.length
      ? (mixed ? `Your ${names(eligible)} items qualify for <strong>free delivery</strong>.` : 'Your order qualifies for <strong>free delivery</strong>.')
      : '';
  let html = `${bannerText ? `<div class="cart-delivery-banner"><i class="ph ph-truck" aria-hidden="true"></i><span>${bannerText}</span></div>` : ''}<div class="cart-cards"><div class="cart-main-col">`;
  html += `<div class="cart-selection-count">${selection.selectedBrands.size} ${selection.selectedBrands.size === 1 ? 'brand' : 'brands'} selected</div>`;
  if (_cartSelectionNote) html += `<p class="cart-selection-note" role="status">${escapeHTML(_cartSelectionNote)}</p>`;

  selection.groups.forEach(group => {
  const onCount = group.items.filter(i => selection.selected.has(cartLineKey(i))).length;
  html += `<div class="cart-brand-head">${cartTickHtml(onCount === group.items.length, onCount > 0 && onCount < group.items.length, group.label, `toggleCartBrand('${escapeJSString(group.key)}')`)}<span class="cart-brand-name">${escapeHTML(group.label)}</span><span class="cart-brand-count">${group.items.length} ${group.items.length === 1 ? 'item' : 'items'}</span></div>`;
  group.items.forEach(item => {
    const chosen = selection.selected.has(cartLineKey(item));
    const thumbnail = getCartItemThumbnail(item);
    const itemName = sanitizeHTML(item.name || '');
    const itemBrand = sanitizeHTML(item.brand || '');
    const itemColor = sanitizeHTML(item.color || '');
    const itemSize = sanitizeHTML(item.size || '');
    const productId = sanitizeHTML(item.productId || '');
    const stock = getCartItemStock(item);
    const soldOut = stock <= 0;
    const wished = S.wishlist.some(w => w.id === item.productId);
    const maxQty = Math.max(item.qty, Math.min(10, stock));
    let qtyOptions = '';
    for (let n = 1; n <= maxQty; n++) qtyOptions += `<option value="${n}"${n === item.qty ? ' selected' : ''}>${n}</option>`;

    html += `<div class="cart-card cart-item${soldOut ? ' sold-out' : ''}${chosen ? '' : ' is-unselected'}">
      <div class="cart-item-top">
        <button type="button" class="cart-item-img" style="background-image:url('${thumbnail}');" onclick="goToProduct('${productId}')" aria-label="View ${itemName}">${cartBadgesHtml(item)}</button>
        <div class="cart-item-info">
          <button type="button" class="cart-item-name" onclick="goToProduct('${productId}')">${itemName}</button>
          <div class="cart-item-brand">${itemBrand}${itemColor && itemColor !== 'Default' ? ' · ' + itemColor : ''}</div>
          ${cartPreorderHtml(item)}${cartFreeDeliveryHtml(item, mixed)}
        </div>
        <div class="cart-item-actions">
          <button class="cart-item-icon-btn${wished ? ' wished' : ''}" type="button" data-wish-id="${productId}" onclick="toggleWish('${productId}',this)" aria-label="Save to wishlist">${heartIconHtml(wished)}</button>
          <button class="cart-item-icon-btn" type="button" onclick="removeFromCart('${productId}','${itemSize}',${item.variantIndex})" aria-label="Remove from bag"><i class="ph ph-x"></i></button>
          ${cartTickHtml(chosen, false, item.name || 'item', `toggleCartItem('${escapeJSString(cartLineKey(item))}')`)}
        </div>
      </div>
      <div class="cart-item-attrs">
        <label class="cart-item-qty">Quantity:
          <select onchange="setCartQty('${productId}','${itemSize}',${item.variantIndex},this.value)"${soldOut ? ' disabled' : ''} aria-label="Quantity">${qtyOptions}</select>
          <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </label>
        ${cartVariantPickersHtml(item, itemSize)}
      </div>
      <div class="cart-item-bottom">
        ${(getCartProduct(item.productId) || {}).noReturns === true ? '<span class="cart-item-returns is-final-sale">Final sale: no returns or exchanges</span>' : '<span class="cart-item-returns">Exchange or return within 14 days of delivery</span>'}
        <span class="cart-item-price${cartItemOnSale(item) ? ' is-sale' : ''}">${formatPrice(getCartItemLineTotal(item))}</span>
      </div>
    </div>`;
  });
  });

  if (hasSunglassesInCart() && !pouchAlreadyInCart()) {
    const pouch = getCartProduct('janedore-leather-pouch');
    if (pouch) html += `<div class="cart-card cart-addon-item"><div class="cart-addon-img" style="background-image:url('${getProductThumbnail(pouch)}');"></div><div class="cart-addon-info"><div class="cart-addon-title">ADD-ON</div><div class="cart-addon-name">${sanitizeHTML(pouch.name)}</div><div class="cart-addon-price">${formatPrice(pouch.price)}</div></div><button class="cart-addon-btn" onclick="addPouchToCart();">Add</button></div>`;
  }

  // Items above, code and totals below on phones; side by side on
  // laptops (desktop.css), where these two wrappers become columns.
  html += `</div><div class="cart-summary-col">`;
  html += `<div class="cart-card cart-code">
    <div class="cart-code-heading">
      <span class="cart-card-title">Apply a code</span>
      <button class="cart-code-toggle" type="button" onclick="toggleCartPromoCode()" aria-label="Add a promo code" aria-expanded="false" aria-controls="cart-code-fields"><i class="ph ph-plus" aria-hidden="true"></i></button>
    </div>
    <div class="cart-code-fields" id="cart-code-fields" hidden>
      <label class="cart-code-label" for="cart-promo-input">Enter a promo code</label>
      <div class="cart-code-row">
        <input id="cart-promo-input" type="text" placeholder="Enter code" autocomplete="off" autocapitalize="characters" onkeydown="if(event.key==='Enter')applyPromoCode()">
        <button type="button" onclick="applyPromoCode()">Apply</button>
      </div>
    </div>
  </div>`;

  html += `<div class="cart-card cart-totals">
    <div class="cart-totals-head"><span>Total to pay</span><span>${formatPrice(finalTotal + shipping.fee)}</span></div>
    <div class="cart-totals-row"><span>Subtotal</span><span>${formatPrice(selectedSubtotal)}</span></div>
    ${appliedDiscount ? `<div class="cart-totals-row discount"><span>Discount (${sanitizeHTML(appliedDiscount.code)}) <button class="cart-page-remove-discount" onclick="removePromoCode()" aria-label="Remove discount">×</button></span><span>-${formatPrice(discountAmount)}</span></div>` : ''}
    <div class="cart-totals-row"><span>Delivery fee${shipping.packages > 1 ? ` (${shipping.packages} packages)` : ''}</span><span>${'Calculated at checkout'}</span></div>
    <button class="cart-checkout-btn"${hasSoldOut || nothingChosen ? ' disabled' : ''} onclick="handleCheckoutClick()">Proceed to checkout</button>
  </div></div></div>`;
  const inspired = cartInspiredProducts();
  html += cartSliderHtml('Inspired by your bag', inspired);
  DOM.cartPageContent.innerHTML = html;
  if (inspired.length) initSliderLeadingTracking('cart-slider-grid');
}

function newestActiveProducts() {
  return merchandiseProducts(PRODUCTS.filter(p => p.status === 'active'), undefined, 'newest');
}

// Same brand or category as what's already in the bag (never the bag's own
// items), topped up with the newest arrivals if that's not enough.
function cartInspiredProducts() {
  const inCart = new Set(S.cart.map(i => i.productId));
  const cartProducts = S.cart.map(i => getCartProduct(i.productId)).filter(Boolean);
  const brands = new Set(cartProducts.map(p => p.brand).filter(Boolean));
  const cats = new Set(cartProducts.map(p => p.category).filter(Boolean));
  const active = PRODUCTS.filter(p => p.status === 'active' && !inCart.has(p.id));
  const related = merchandiseProducts(active.filter(p => brands.has(p.brand) || cats.has(p.category)));
  const picks = related.slice(0, 8);
  for (const p of newestActiveProducts()) {
    if (picks.length >= 8) break;
    if (!inCart.has(p.id) && !picks.includes(p)) picks.push(p);
  }
  return picks;
}

// Horizontal product slider used on both cart states and the empty
// wishlist (#wish-slider-grid there); #cart-slider-grid
// shares the New arrivals slider rules in product-grid.css.
function cartSliderHtml(title, products, gridId) {
  if (!products.length) return '';
  return `<section class="cart-suggestions">
    <div class="cart-suggestions-title">${title}</div>
    <div class="product-grid" id="${gridId || 'cart-slider-grid'}">${products.map(p => productCardHome(p)).join('')}</div>
  </section>`;
}

// Quantity dropdown on the cart page — capped at what's actually in stock
// for that exact color/size, same rule changeQty() applies.
function setCartQty(productId, size, vi, value) {
  const item = S.cart.find(i => i.productId === productId && i.size === size && i.variantIndex === vi);
  if (!item) return;
  const product = getCartProduct(productId);
  const available = product ? getVariantSizeStock(product, vi, size) : Number(value);
  const qty = Math.max(1, Math.min(Number(value) || 1, available || 1));
  if (qty < Number(value)) alert('Only ' + available + ' left in stock.');
  item.qty = qty;
  commitCartChange();
}

// The cart is a normal page (#page-cart, /cart), not a slide-out panel.
function openCart() { hideAddedToCartToast(); navigateTo('cart'); }

function updateBadges() {
  const cc = fullCart().reduce((a, i) => a + i.qty, 0);
  if (DOM.cartBadge) { DOM.cartBadge.style.display = cc > 0 ? "flex" : "none"; DOM.cartBadge.textContent = cc; }
  if (DOM.wishBadge) { DOM.wishBadge.style.display = S.wishlist.length > 0 ? "flex" : "none"; DOM.wishBadge.textContent = S.wishlist.length; }
}

// Initialize discount from storage on page load
loadAppliedDiscount();

// Header progress circles (index.html .checkout-steps; styled in cart.css):
// 1 Bag · 2 Checkout · 3 Payment. Derived from what's actually on screen
// so every path into a checkout view (PayFast return, retries, a reload
// on the confirmation) is covered without each one remembering to call it.
function updateCheckoutSteps() {
  const steps = document.querySelectorAll('.checkout-step');
  if (!steps.length) return;
  const shown = (id) => { const el = document.getElementById(id); return !!el && getComputedStyle(el).display !== 'none'; };
  let current = 0, doneUpTo = 0;
  if (document.getElementById('page-checkout')?.classList.contains('active')) {
    // PayFast itself isn't a step: once the customer is back from it
    // (confirming or confirmed), all three circles are done.
    if (shown('checkout-confirmation-view') || shown('checkout-confirming-view')) doneUpTo = 3;
    else if (shown('checkout-payment-view')) { doneUpTo = 2; current = 3; }
    else { doneUpTo = 1; current = 2; }
  } else if (document.getElementById('page-cart')?.classList.contains('active')) {
    current = 1;
  }
  // Tappable: the steps either side of the current one, never skipping
  // (bag ↔ checkout ↔ payment). Going forward to payment still checks the
  // details form first. Nothing is tappable once the customer is back
  // from PayFast — going back then could create a duplicate order.
  const clickable = current === 1 ? [2] : current === 2 ? [1, 3] : current === 3 ? [2] : [];
  steps.forEach(step => {
    const n = Number(step.dataset.step);
    step.classList.toggle('is-done', n <= doneUpTo);
    step.classList.toggle('is-current', n === current);
    const canClick = clickable.includes(n);
    step.classList.toggle('is-clickable', canClick);
    if (canClick) { step.setAttribute('role', 'button'); step.tabIndex = 0; }
    else { step.removeAttribute('role'); step.removeAttribute('tabindex'); }
  });
}
function goToCheckoutStep(step) {
  if (!step || !step.classList.contains('is-clickable')) return;
  const onCheckout = document.getElementById('page-checkout')?.classList.contains('active');
  if (step.dataset.step === '1') openCart();
  else if (step.dataset.step === '2') { if (onCheckout) showCheckoutStep(2); else handleCheckoutClick(); }
  else if (step.dataset.step === '3') goToPaymentStep();
}
(function watchCheckoutSteps() {
  const observer = new MutationObserver(updateCheckoutSteps);
  const cartPage = document.getElementById('page-cart');
  const checkoutPage = document.getElementById('page-checkout');
  if (cartPage) observer.observe(cartPage, { attributes: true, attributeFilter: ['class'] });
  // subtree here: checkout switches between its form / confirming /
  // confirmation views with inline display styles.
  if (checkoutPage) observer.observe(checkoutPage, { attributes: true, attributeFilter: ['class', 'style'], subtree: true });
  const bar = document.querySelector('.checkout-steps');
  if (bar) {
    bar.addEventListener('click', (e) => goToCheckoutStep(e.target.closest('.checkout-step')));
    bar.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goToCheckoutStep(e.target.closest('.checkout-step')); }
    });
  }
  updateCheckoutSteps();
})();
