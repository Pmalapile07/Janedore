// Search, the same as the app's (app-preview app.js appOpenSearch()):
// a full page with back, the field and its scan button. It opens on what
// was last typed, as the app does.
// focus() must run synchronously inside the click handler, not after a
// setTimeout delay — mobile Safari only opens the keyboard automatically
// when focus happens within the same call stack as the user's tap.
// Search is a page of its own, as in the app: the site's header stays at
// the top (its search bar swapped for search's back arrow and field) and
// every other page is hidden while it's open, so the page scrolls as a
// whole and nothing shows through behind the browser's own bars.
// focus() must run synchronously inside the click handler, not after a
// setTimeout delay — mobile Safari only opens the keyboard automatically
// when focus happens within the same call stack as the user's tap.
let _searchReturnScroll = 0;

function openSearch() {
  if (!DOM.searchOverlay.classList.contains('open')) _searchReturnScroll = window.scrollY;
  document.body.classList.add('search-open');
  DOM.searchOverlay.classList.add('open');
  // Search's back arrow and field go inside the header itself while it's
  // open, so header and field are one bar that sticks as one (two
  // separate sticky bars drifted apart on iPhone).
  const nav = document.getElementById('main-nav');
  const head = document.querySelector('.search-overlay-header');
  if (nav && head && head.parentNode !== nav) nav.appendChild(head);
  window.scrollTo(0, 0);
  DOM.searchInput.focus({ preventScroll: true });
  handleSearch(DOM.searchInput.value || '');
}

// Closing after typing something that found results counts as a search,
// so it's in Recent searches next time. Opening a product, brand or page
// from the results closes search too (every navigation calls this), so
// that counts as well.
function closeSearch() {
  if (DOM.searchOverlay.classList.contains('open')) rememberTypedSearch();
  DOM.searchOverlay.classList.remove('open');
  document.body.classList.remove('search-open');
  const head = document.querySelector('.search-overlay-header');
  if (head && head.parentNode !== DOM.searchOverlay) DOM.searchOverlay.insertBefore(head, DOM.searchOverlay.firstChild);
}

// The back arrow (and Escape): back to the page as it was, where it was
// scrolled to.
function closeSearchBack() {
  const wasOpen = DOM.searchOverlay.classList.contains('open');
  closeSearch();
  if (wasOpen) window.scrollTo(0, _searchReturnScroll);
}

// ==================== RECENT SEARCHES ====================
// What the customer searched for: typed words, and brands, products and
// categories they opened from search. Newest first, at most
// RECENT_SEARCH_MAX. Guests keep them in this browser (localStorage).
// Signed-in customers also keep them on customers/{uid}.recentSearches,
// so they follow them to any device; synced by login.js's auth listener
// (syncRecentSearchesOnLogin/clearRecentSearchesOnLogout), same as the
// wishlist (wishlist.js).
const RECENT_SEARCH_KEY = 'janedore_recent_searches';
const RECENT_SEARCH_MAX = 10;
let _recentSearchesSyncedUid = null;

function loadRecentSearches() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_SEARCH_KEY) || '[]');
    return Array.isArray(list) ? list.filter(e => e && e.type && e.label) : [];
  } catch (e) { return []; }
}

function saveRecentSearches(list) {
  try { localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(list)); } catch (e) {}
  syncRecentSearchesToAccount(list);
}

function recentSearchKey(e) { return e.type + ':' + String(e.value || e.label).toLowerCase(); }

function addRecentSearch(entry) {
  const key = recentSearchKey(entry);
  const list = [entry].concat(loadRecentSearches().filter(e => recentSearchKey(e) !== key)).slice(0, RECENT_SEARCH_MAX);
  saveRecentSearches(list);
  logSearchTerm(entry.label);
}

// Counts towards Trending searches (server.js /api/search-log, which
// ignores anything not sold here). keepalive: opening a result navigates
// away straight after.
function logSearchTerm(term) {
  try {
    fetch('/api/search-log', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ term }) }).catch(() => {});
  } catch (e) {}
}

function removeRecentSearch(index) {
  const list = loadRecentSearches();
  list.splice(index, 1);
  saveRecentSearches(list);
  renderSearchDefault();
}

function clearRecentSearches() {
  saveRecentSearches([]);
  renderSearchDefault();
}

// Fire-and-forget; no-op for guests and chat's anonymous sessions.
function syncRecentSearchesToAccount(list) {
  const user = firebase.auth().currentUser;
  if (!user || user.isAnonymous) return;
  db.collection('customers').doc(user.uid).set({ recentSearches: list }, { merge: true }).catch(function (err) {
    console.warn('[SEARCH] Could not save recent searches to account:', err.message);
  });
}

// Once per sign-in: the account's searches first, then any made in this
// browser before signing in, so nothing is lost either way.
async function syncRecentSearchesOnLogin(uid) {
  if (_recentSearchesSyncedUid === uid) return;
  try {
    const doc = await db.collection('customers').doc(uid).get();
    const remote = (doc.exists && Array.isArray(doc.data().recentSearches)) ? doc.data().recentSearches.filter(e => e && e.type && e.label) : [];
    const seen = new Set();
    const merged = remote.concat(loadRecentSearches()).filter(e => {
      const key = recentSearchKey(e);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, RECENT_SEARCH_MAX);
    try { localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(merged)); } catch (e) {}
    _recentSearchesSyncedUid = uid;
    if (merged.length !== remote.length) syncRecentSearchesToAccount(merged);
  } catch (e) {
    console.warn('[SEARCH] Could not load recent searches from account:', e.message);
  }
}

// The account keeps its searches; this browser forgets them so the next
// person using it doesn't see them.
function clearRecentSearchesOnLogout() {
  if (!_recentSearchesSyncedUid) return;
  _recentSearchesSyncedUid = null;
  try { localStorage.removeItem(RECENT_SEARCH_KEY); } catch (e) {}
}

// ==================== RESULTS ====================
// As in the app: while typing, the categories whose name has what's
// typed (as pills), then Brands (rows with their logo) and Products (the
// usual cards). Before anything's typed: Recent searches.

function searchBrandName(v) { return String(v.name || v.brandName || v.brand || ''); }
function searchBrandDisplay(name) { return typeof cardBrandName === 'function' ? cardBrandName(name) : name; }

function searchBrandRowsHtml(vendors) {
  const rows = vendors.slice().sort((a, b) => searchBrandName(a).localeCompare(searchBrandName(b))).map(v => {
    const slug = String(v.slug || v.id || '');
    const logo = /^https:\/\//i.test(String(v.logoUrl || '').trim()) ? v.logoUrl.trim() : '';
    return `<button type="button" class="search-brand-row" onclick="openSearchBrand('${escapeJSString(slug)}')">` +
      `<span class="search-brand-logo" aria-hidden="true">${logo ? `<img src="${escapeHTML(logo)}" alt="" loading="lazy">` : ''}</span>` +
      `<span class="search-brand-name">${escapeHTML(searchBrandDisplay(searchBrandName(v)))}</span>` +
      `<i class="ph-thin ph-caret-right search-brand-chevron" aria-hidden="true"></i></button>`;
  }).join('');
  return rows ? `<div class="search-brand-list">${rows}</div>` : '';
}

function searchProductsHtml(products) {
  return products.length ? `<div class="search-results-title">Products</div><div class="search-results-grid">${products.map(p => productCard(p)).join('')}</div>` : '';
}

function searchCategoryOptions(v) {
  const found = new Map();
  const add = name => { const n = String(name || '').trim(); const k = n.toLowerCase(); if (n && k.includes(v) && !found.has(k)) found.set(k, n); };
  if (window.JDTaxonomy) JDTaxonomy.DEPARTMENTS.forEach(d => d.categories.forEach(c => add(c.name)));
  PRODUCTS.forEach(p => { if (p.status === 'active' && p.category) add(JDTaxonomy.label(p.category)); });
  return [...found.values()].sort((a, b) => a.localeCompare(b));
}

function getSearchResults(v) {
  return PRODUCTS.filter(p => p.status === 'active' && [
    p.name, p.brand, p.category, p.category && JDTaxonomy.label(p.category), p.description
  ].some(f => String(f || '').toLowerCase().includes(v)));
}

function getSearchBrands(v) {
  return (S.vendors || []).filter(x => searchBrandName(x).trim().toLowerCase().includes(v));
}

function handleSearch(val) {
  const v = String(val || '').trim().toLowerCase();
  if (!v) { renderSearchDefault(); return; }
  const products = getSearchResults(v);
  const brands = getSearchBrands(v);
  const categories = searchCategoryOptions(v);
  const categoryHtml = categories.length ? `<div class="search-category-pills">${categories.map(c => `<button type="button" class="collection-category-pill" onclick="openSearchCategory(this.textContent)">${escapeHTML(c)}</button>`).join('')}</div>` : '';
  const brandHtml = brands.length ? `<div class="search-results-title">Brands</div>${searchBrandRowsHtml(brands)}` : '';
  DOM.searchBody.innerHTML = categoryHtml + brandHtml + searchProductsHtml(products) +
    (!categories.length && !brands.length && !products.length ? '<p class="search-empty">No results found. Try another search.</p>' : '');
}

// A category pill searches for it, as in the app, and is kept in Recent
// searches.
function openSearchCategory(label) {
  addRecentSearch({ type: 'category', label: label, value: label });
  DOM.searchInput.value = label;
  handleSearch(label);
}

function openSearchQuery(label) {
  DOM.searchInput.value = label;
  handleSearch(label);
}

function openSearchBrand(slug) {
  const vendor = (S.vendors || []).find(x => String(x.slug || x.id) === String(slug));
  addRecentSearch({ type: 'brand', label: vendor ? searchBrandName(vendor) : slug, value: slug });
  navigateToVendor(slug);
}

// Opening a product from search keeps it in Recent searches (the card's
// own click opens it).
document.addEventListener('click', function (event) {
  const card = event.target.closest('#search-body .product-card');
  if (!card || event.target.closest('.product-card-heart')) return;
  const onclick = card.getAttribute('onclick') || '';
  const m = onclick.match(/goToProduct\('([^']+)'\)/);
  const product = m && PRODUCTS.find(p => p.id === m[1]);
  if (product) addRecentSearch({ type: 'product', label: product.name || '', value: product.id });
}, true);

// What was typed, as a recent search. A brand's exact name is kept as
// that brand, so it shows as the brand next time.
function rememberTypedSearch() {
  const typed = (DOM.searchInput.value || '').trim();
  if (typed.length < 2) return;
  const v = typed.toLowerCase();
  if (!getSearchResults(v).length && !getSearchBrands(v).length && !searchCategoryOptions(v).length) return;
  // A category opened from search is already saved as one; don't save
  // its name again as typed words.
  if (loadRecentSearches().some(e => e.type === 'category' && String(e.label).toLowerCase() === v)) return;
  const vendor = (S.vendors || []).find(x => searchBrandName(x).toLowerCase() === v);
  addRecentSearch(vendor ? { type: 'brand', label: searchBrandName(vendor), value: vendor.slug || vendor.id } : { type: 'query', label: typed });
}

// Enter in the search box.
function submitSearch() { rememberTypedSearch(); DOM.searchInput.blur(); }

// Before anything's typed, as in the app: Recent searches with Clear —
// categories and typed words as pills, then the brands and products
// opened from search.
function renderSearchDefault() {
  const recent = loadRecentSearches();
  if (!recent.length) { DOM.searchBody.innerHTML = '<p class="search-empty">Start typing to search products and brands.</p>'; return; }
  const categories = recent.filter(e => e.type === 'category');
  const queries = recent.filter(e => e.type === 'query' && !categories.some(c => String(c.label).toLowerCase() === String(e.label).toLowerCase()));
  const brands = recent.filter(e => e.type === 'brand').map(e => (S.vendors || []).find(v => String(v.slug || v.id) === String(e.value)) || { name: e.label, slug: e.value });
  const products = recent.filter(e => e.type === 'product').map(e => PRODUCTS.find(p => p.id === e.value && p.status === 'active')).filter(Boolean);
  const pills = (list, cls, fn) => list.length ? `<div class="search-recent-pills">${list.map(e => `<button type="button" class="${cls}" onclick="${fn}(this.textContent)">${escapeHTML(e.label)}</button>`).join('')}</div>` : '';
  DOM.searchBody.innerHTML = `<div class="search-section-head"><span class="search-section-title">Recent searches</span><button type="button" class="search-clear-btn" onclick="clearRecentSearches()">Clear</button></div>` +
    pills(categories, 'collection-category-pill', 'openSearchQuery') +
    pills(queries, 'search-recent-query', 'openSearchQuery') +
    (brands.length ? `<div class="search-results-title">Brands</div>${searchBrandRowsHtml(brands)}` : '') +
    searchProductsHtml(products);
}

// ==================== SCAN CODE ====================
// The same as the app's scanner (app-preview app.js appOpenQRScan()):
// the camera reads a Janedore QR code (a brand, product or other page)
// or a product's barcode and opens it. The reader (ZXing) is only
// loaded the first time the scanner opens.

let _scanStream = null, _scanReader = null, _scanControls = null, _scanRequest = 0, _scanActive = false, _zxingPromise = null;

function loadScanReader() {
  if (window.ZXingBrowser) return Promise.resolve();
  if (!_zxingPromise) {
    _zxingPromise = new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = 'https://unpkg.com/@zxing/browser@0.1.5/umd/zxing-browser.min.js';
      tag.onload = resolve;
      tag.onerror = () => { _zxingPromise = null; reject(new Error('Scanner failed to load')); };
      document.head.appendChild(tag);
    });
  }
  return _zxingPromise;
}

function scanEl(id) { return document.getElementById(id); }
function scanStatus(text) { const s = scanEl('scan-camera-status'); if (s) s.textContent = text; }

function openScan() {
  const view = scanEl('scan-view');
  if (!view || !view.hidden) return;
  view.hidden = false;
  document.body.classList.add('scan-open');
  document.body.style.overflow = 'hidden';
  history.pushState({ scan: true }, '', location.pathname + location.search + '#scan');
  startScanCamera();
}

function closeScan(fromHistory) {
  const view = scanEl('scan-view');
  stopScanCamera();
  if (!view || view.hidden) return;
  view.hidden = true;
  document.body.classList.remove('scan-open');
  document.body.style.overflow = '';
  if (!fromHistory && location.hash === '#scan') history.back();
}
window.addEventListener('popstate', function () { if (location.hash !== '#scan') closeScan(true); });

function stopScanDetection() {
  _scanActive = false;
  if (_scanControls) { try { _scanControls.stop(); } catch (e) {} _scanControls = null; }
}

function stopScanCamera() {
  _scanRequest++;
  stopScanDetection();
  if (_scanStream) { _scanStream.getTracks().forEach(t => t.stop()); _scanStream = null; }
  const video = scanEl('scan-camera-video');
  if (video) { video.pause(); video.srcObject = null; }
  const frame = scanEl('scan-camera-frame');
  if (frame) frame.classList.remove('is-live');
}

function scanAgain() {
  const result = scanEl('scan-result');
  if (result) result.hidden = true;
  startScanCamera();
}

async function startScanCamera() {
  const video = scanEl('scan-camera-video');
  const frame = scanEl('scan-camera-frame');
  if (!video || !frame) return;
  stopScanCamera();
  const request = _scanRequest;
  frame.classList.remove('is-live', 'has-error');
  scanStatus('Starting camera…');
  const result = scanEl('scan-result');
  if (result) result.hidden = true;
  const fail = text => { frame.classList.add('has-error'); scanStatus(text); };
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    fail('Camera access needs a secure connection and a supported browser.');
    return;
  }
  try { await loadScanReader(); } catch (e) { fail('The scanner could not load. Check your internet connection and try again.'); return; }
  if (request !== _scanRequest) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (request !== _scanRequest || scanEl('scan-view').hidden) { stream.getTracks().forEach(t => t.stop()); return; }
    _scanStream = stream;
    video.muted = true; video.playsInline = true; video.srcObject = stream;
    await video.play();
    _scanReader = _scanReader || new window.ZXingBrowser.BrowserMultiFormatReader();
    _scanActive = true;
    scanStatus('Point your camera at a brand QR code or product barcode.');
    const controls = await _scanReader.decodeFromStream(stream, video, decoded => {
      if (!_scanActive || request !== _scanRequest || !decoded) return;
      const format = decoded.getBarcodeFormat ? decoded.getBarcodeFormat() : null;
      const isQr = !!(window.ZXingBrowser.BarcodeFormat && format === window.ZXingBrowser.BarcodeFormat.QR_CODE);
      showScanResult(decoded.getText ? decoded.getText() : '', isQr);
    });
    if (request !== _scanRequest || scanEl('scan-view').hidden) { controls.stop(); return; }
    _scanControls = controls;
    frame.classList.add('is-live');
  } catch (error) {
    if (request !== _scanRequest) return;
    stopScanCamera();
    const name = error && error.name;
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') fail('Camera access is blocked. Allow the camera for Janedore in your browser settings, then try again.');
    else if (name === 'NotFoundError') fail('No camera was found on this device.');
    else if (name === 'NotReadableError' || name === 'AbortError') fail('The camera could not be opened. Close other apps using the camera, then try again.');
    else fail('The camera could not be started. Check your camera permission and try again.');
  }
}

function showScanResult(value, isQr) {
  stopScanDetection();
  const result = scanEl('scan-result');
  result.querySelector('.scan-result-label').textContent = isQr ? 'QR code detected' : 'Product barcode detected';
  scanEl('scan-result-value').textContent = isQr ? 'Opening the matching brand or page…' : 'Looking for this product on Janedore…';
  scanEl('scan-again').hidden = true;
  result.hidden = false;
  if (isQr) openScannedLink(value); else openScannedBarcode(value);
}

function scanNoMatch(message) {
  const result = scanEl('scan-result');
  result.querySelector('.scan-result-label').textContent = 'No match found';
  scanEl('scan-result-value').textContent = message;
  scanEl('scan-again').hidden = false;
  result.hidden = false;
}

// Leaves the scanner (and search) and opens what was scanned.
function scanOpen(fn) {
  closeScan(true);
  if (location.hash === '#scan') history.replaceState(null, '', location.pathname + location.search);
  closeSearch();
  fn();
}

async function openScannedLink(value) {
  let url;
  try {
    url = new URL(String(value || '').trim(), location.origin);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
  } catch (e) { scanNoMatch('This QR code is not a valid Janedore link.'); return; }
  const host = url.hostname.toLowerCase();
  if (!(host === location.hostname.toLowerCase() || host === 'janedore.co.za' || host.endsWith('.janedore.co.za'))) {
    scanNoMatch('This QR code does not belong to a Janedore brand or page.');
    return;
  }
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts.length === 2 && parts[0].toLowerCase() === 'brands') { scanOpen(() => navigateToVendor(parts[1])); return; }
  if (parts.length === 2 && parts[0].toLowerCase() === 'products') {
    let product = findProductBySlug(parts[1]);
    if (!product) {
      try {
        const snap = await db.collection('products').where('slug', '==', parts[1]).limit(1).get();
        if (!snap.empty) product = { id: snap.docs[0].id };
      } catch (e) {}
    }
    if (product) { scanOpen(() => goToProduct(product.id)); return; }
    scanNoMatch('We couldn’t find that product. Please check the QR code and try again.');
    return;
  }
  const hashId = url.hash.startsWith('#product/') ? decodeURIComponent(url.hash.slice(9)) : '';
  if (hashId) { scanOpen(() => goToProduct(hashId)); return; }
  scanOpen(() => location.assign(url.pathname + url.search + url.hash));
}

async function openScannedBarcode(value) {
  const code = String(value || '').replace(/\s+/g, '').trim();
  if (!/^\d{8,14}$/.test(code)) { scanNoMatch('This barcode format is not supported. Please try another product barcode.'); return; }
  let product = PRODUCTS.find(p => String(p.barcode || '') === code);
  if (!product) {
    try {
      const snap = await db.collection('products').where('barcode', '==', code).limit(1).get();
      if (!snap.empty) product = { id: snap.docs[0].id };
    } catch (e) { scanNoMatch('We couldn’t search for this product right now. Please try again.'); return; }
  }
  if (product) scanOpen(() => goToProduct(product.id));
  else scanNoMatch('We couldn’t find this product on Janedore.');
}
