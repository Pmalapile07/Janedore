// Restore the customer's Firebase session before deciding which opening screen to show.
const appFirebaseConfig = {
  apiKey: "AIzaSyBjtD9j-jKHtjMVmI2ENxy0T3ts9uf2JNI",
  // Our own domains serve Firebase's sign-in pages (server.js), so Google
  // shows janedore.co.za rather than the firebaseapp.com address.
  authDomain: /^(app\.)?janedore\.co\.za$/.test(location.hostname) ? location.hostname : "janedore-9f035.firebaseapp.com",
  projectId: "janedore-9f035",
  storageBucket: "janedore-9f035.firebasestorage.app",
  messagingSenderId: "571299748651",
  appId: "1:571299748651:web:01463a772d47b39cc4036e"
};
if (!firebase.apps.length) firebase.initializeApp(appFirebaseConfig);
const appAuth = firebase.auth();
const welcomeScreen = document.getElementById('app-welcome');

function showAppHome() {
  document.body.classList.remove('app-launch-welcome');
  if (welcomeScreen) welcomeScreen.hidden = true;
  // Reveal the app after the animated brand mark has finished drawing.
  appAlignNavIndicator();
}

window.setTimeout(showAppHome, 2500);


const nav = document.querySelector('.bottom-nav');
const navItems = [...document.querySelectorAll('.nav-item')];
const appFavoritesResetKey = 'janedore-app-favorites-reset-v1';
try {
  if (!localStorage.getItem(appFavoritesResetKey)) {
    localStorage.removeItem('janedore-app-wishlist-v1');
    localStorage.removeItem('janedore-app-favorite-brands-v1');
    localStorage.setItem(appFavoritesResetKey, '1');
  }
} catch (error) {}
const appWishlistStorageKey = 'janedore_wishlist';
const appLegacyWishlistStorageKey = 'janedore-app-wishlist-v1';
let appWishlistProductIds = new Set();
try {
  const sharedWishlist = JSON.parse(localStorage.getItem(appWishlistStorageKey) || '[]');
  const legacyWishlist = JSON.parse(localStorage.getItem(appLegacyWishlistStorageKey) || '[]');
  const savedIds = [
    ...(Array.isArray(sharedWishlist) ? sharedWishlist : []),
    ...(Array.isArray(legacyWishlist) ? legacyWishlist : [])
  ].map(String).filter(Boolean);
  appWishlistProductIds = new Set(savedIds);
  localStorage.setItem(appWishlistStorageKey, JSON.stringify([...appWishlistProductIds]));
  localStorage.removeItem(appLegacyWishlistStorageKey);
} catch (error) {}
function appUpdateWishlistIndicator() {
  const count = appWishlistProductIds.size;
  const badge = document.querySelector('.nav-wishlist-count');
  if (badge) {
    // The count shows as a number, the same as the website's header.
    badge.textContent = String(count);
    badge.hidden = count < 1;
  }
  const button = navItems.find(item => item.dataset.tab === 'Wishlist');
  if (button) button.setAttribute('aria-label', count ? 'Favorites, ' + count + (count === 1 ? ' saved item' : ' saved items') : 'Favorites');
}
// A saved product shows a filled heart everywhere except on the Favorites
// page, where the button becomes a plus that adds the product to the bag.
const APP_HEART_PLUS_SVG = '<svg class="app-heart-plus" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path fill="currentColor" d="M440-498.15Zm0 350.61-66.31-61q-92.38-85.38-152.77-145.27-60.38-59.88-96.34-106.84-35.96-46.97-50.27-86.05Q60-585.79 60-628.85q0-82.3 55.5-139.42 55.5-57.11 137.19-57.11 55.85 0 103.58 27.84Q404-769.69 440-716q40.46-55.92 86.84-82.65 46.37-26.73 100.49-26.73 74.4 0 126.23 51.15 51.82 51.15 61.13 124.54h-44q-7.07-55.39-45.54-92.85Q686.69-780 627.31-780q-50.23 0-93.46 30.04t-73.7 89.34h-41.3q-29.85-58.69-72.96-89.03-43.1-30.35-93.2-30.35-64.07 0-105.69 43.35-41.61 43.34-41.61 107.8 0 37.85 15.11 74.27 15.12 36.43 52.73 83.3Q210.85-424.4 276-361.66t164 153.97q32.38-29.77 60.12-54.39 27.73-24.61 54.96-49l5.09 4.94q5.09 4.93 10.91 10.75 5.81 5.83 10.9 10.76l5.1 4.94q-26.62 24-54.47 48.42-27.84 24.42-60.84 54.81L440-147.54ZM721.92-290v-127.31H594.61v-45.38h127.31V-590h45.39v127.31h127.3v45.38h-127.3V-290h-45.39Z"/></svg>';
function appWishlistButtonOnFavoritesPage(button) {
  return !!(button && button.closest('#app-favorite-products'));
}
function appSetWishlistButtonState(button, active) {
  if (!button) return;
  const onFavorites = appWishlistButtonOnFavoritesPage(button);
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', onFavorites && active ? 'Add to bag or remove from favorites' : (active ? 'Remove from favorites' : 'Add to favorites'));
  // On Favorites, one heart-with-plus icon (Material Symbols heart_plus,
  // Apache 2.0) opens a choice: add to bag, or remove from favorites.
  if (onFavorites && active) {
    button.innerHTML = APP_HEART_PLUS_SVG;
  } else {
    if (!button.querySelector('i')) button.innerHTML = '<i aria-hidden="true"></i>';
    button.querySelector('i').className = active ? 'ph-fill ph-heart-straight' : 'ph-thin ph-heart-straight';
  }
  button.classList.toggle('is-wishlisted', active);
  button.classList.toggle('is-favorites-add', onFavorites && active);
}
function appUpdateWishlistCardIndicators(root = document) {
  const cards = [];
  if (root.matches && root.matches('.app-new-in-card[data-product-id]')) cards.push(root);
  if (root.querySelectorAll) cards.push(...root.querySelectorAll('.app-new-in-card[data-product-id]'));
  cards.forEach(card => {
    const button = card.querySelector('.app-new-in-wishlist');
    if (!button) return;
    appSetWishlistButtonState(button, appWishlistProductIds.has(String(card.dataset.productId || '')));
  });
}

function appToggleWishlistProduct(productId) {
  const id = String(productId || '');
  if (!id) return false;
  const next = !appWishlistProductIds.has(id);
  if (next) appWishlistProductIds.add(id);
  else appWishlistProductIds.delete(id);
  try { localStorage.setItem(appWishlistStorageKey, JSON.stringify([...appWishlistProductIds])); } catch (error) {}
  appSyncWishlistToAccount();
  appUpdateWishlistIndicator();
  appUpdateWishlistCardIndicators();
  appUpdateProductImageWishlist();
  if (typeof appRenderFavoritesPage === 'function') appRenderFavoritesPage();
  // Start watching a newly saved product for back in stock and price drops.
  if (next && typeof appNotifyCheckFavourites === 'function') appNotifyCheckFavourites();
  return next;
}
appUpdateWishlistIndicator();
appUpdateWishlistCardIndicators();
if (document.body && window.MutationObserver) {
  const wishlistCardObserver = new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType === 1) appUpdateWishlistCardIndicators(node);
    }));
  });
  wishlistCardObserver.observe(document.body, {childList:true,subtree:true});
}
const navIndicator = document.querySelector('.nav-indicator');

function moveNavIndicator(item) {
  if (!nav || !item || !navIndicator) return;
  const navRect = nav.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const x = itemRect.left - navRect.left + (itemRect.width - navIndicator.offsetWidth) / 2;
  nav.style.setProperty('--indicator-x', `${x}px`);
}

function appAlignNavIndicator() {
  const align = () => {
    const selected = navItems.find(item => item.classList.contains('selected')) || navItems[0];
    if (selected && nav && nav.getBoundingClientRect().width > 0) moveNavIndicator(selected);
  };
  requestAnimationFrame(() => requestAnimationFrame(align));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(align).catch(() => {});
}

const initialNavItem = navItems.find(item => item.classList.contains('selected')) || navItems[0];
appAlignNavIndicator();
window.addEventListener('resize', () => {
  moveNavIndicator(navItems.find(item => item.classList.contains('selected')));
});

const tabViews = [...document.querySelectorAll('.app-tab-content[data-view]')];
let appActiveTab = initialNavItem ? initialNavItem.dataset.tab : 'Home';
// Scroll history lives only for the current app runtime. A refresh or relaunch
// starts clean, while tab navigation within this runtime still restores positions.
const appTabMemories = new Map();
let appCollectionMemory = {type:'all-products',scrollY:0};
// Remember the exact tab screen and scroll position that opened the current collection.
let appCollectionReturn = null;
if (!appCollectionMemory.type) appCollectionMemory.type = 'all-products';
// Each bottom tab owns its last screen and its own scroll position.
// Screens are restored independently: tab root, collection, or product detail.
let appHomeScreen = 'home';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let appScrollRestoreToken = 0;

function appPersistScrollMemories() {
  // Intentionally memory-only: never carry scroll history across refreshes or launches.
}

function appRestoreScrollPosition(scrollY) {
  const targetY = Math.max(0, Number(scrollY) || 0);
  const token = ++appScrollRestoreToken;
  window.scrollTo({top:targetY,behavior:'instant'});
  if (targetY > 0) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (token !== appScrollRestoreToken) return;
      window.scrollTo({top:targetY,behavior:'instant'});
    }));
  }
}

function appDefaultTabMemory() {
  return {screen:'tab',scrollY:0,productId:null,productScrollY:0,productReturnToCollection:false,collectionScrollY:0};
}

function appSaveCurrentTabMemory() {
  // Search is a temporary foreground page; never let it overwrite the tab
  // screen that Search was opened from.
  const searchView = document.getElementById('app-search-view');
  if (searchView && !searchView.hidden) return;
  if (!appActiveTab) return;
  const memory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
  const collectionPage = document.getElementById('app-shop-page');
  if (appProductView && !appProductView.hidden) {
    // Product is the foreground screen even if its parent Shop directory's
    // CSS state is still present behind it.
    memory.screen = 'product';
    memory.productId = appCurrentProduct && appCurrentProduct.id
      ? String(appCurrentProduct.id)
      : (appRenderedProductId || memory.productId || null);
    memory.productScrollY = window.scrollY;
    memory.productReturnToCollection = !!appProductReturnToCollection;
  } else if (collectionPage && !collectionPage.hidden) {
    memory.screen = 'collection';
    memory.collectionScrollY = window.scrollY;
    if (appActiveTab === 'Home') {
      appCollectionMemory.scrollY = window.scrollY;
      appHomeScreen = 'collection';
    }
  } else if (appActiveTab === 'Shop' && document.body.classList.contains('app-shop-brands-open')) {
    memory.screen = 'brands';
    memory.scrollY = window.scrollY;
  } else if (appActiveTab === 'Shop' && document.body.classList.contains('app-shop-browse-open')) {
    memory.screen = 'browse-directory';
    memory.scrollY = window.scrollY;
  } else {
    memory.screen = 'tab';
    memory.scrollY = window.scrollY;
    memory.productId = null;
    memory.productScrollY = 0;
    memory.productReturnToCollection = false;
  }
  appTabMemories.set(appActiveTab,memory);
  appPersistScrollMemories();
}

let appScrollSaveQueued = false;
window.addEventListener('scroll', () => {
  if (appScrollSaveQueued) return;
  appScrollSaveQueued = true;
  requestAnimationFrame(() => {
    appScrollSaveQueued = false;
    // Scrolling Search must not be recorded as the underlying tab's state.
    const searchView = document.getElementById('app-search-view');
    if (searchView && !searchView.hidden) return;
    if (appCartView && !appCartView.hidden) return;
    const memory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
    const collectionPage = document.getElementById('app-shop-page');
    if (appProductView && !appProductView.hidden) {
      memory.screen = 'product';
      memory.productId = appCurrentProduct && appCurrentProduct.id ? String(appCurrentProduct.id) : (appRenderedProductId || memory.productId || null);
      memory.productScrollY = window.scrollY;
      memory.productReturnToCollection = !!appProductReturnToCollection;
    } else if (collectionPage && !collectionPage.hidden) {
      memory.screen = 'collection';
      memory.collectionScrollY = window.scrollY;
      appCollectionMemory.scrollY = window.scrollY;
      if (memory.collectionState) {
        memory.collectionState.category = appHomeSelectedCategory;
        memory.collectionState.activeCategory = appShopPillActiveCategory;
        memory.collectionState.gender = appShopBrowseGender;
        memory.collectionState.title = appShopCollectionTitleOverride;
        memory.collectionState.sortMode = appShopSortMode;
        memory.collectionState.subcategoryFilter = appShopSubcategoryFilter;
        memory.collectionState.brandFilter = appShopBrandFilter;
        memory.collectionState.refineFilters = {...appShopRefineFilters};
      }
      if (appActiveTab === 'Home') appHomeScreen = 'collection';
    } else if (appActiveTab === 'Shop' && document.body.classList.contains('app-shop-brands-open')) {
      memory.screen = 'brands';
      memory.scrollY = window.scrollY;
    } else if (appActiveTab === 'Shop' && document.body.classList.contains('app-shop-browse-open')) {
      memory.screen = 'browse-directory';
      memory.scrollY = window.scrollY;
    } else {
      memory.screen = 'tab';
      memory.scrollY = window.scrollY;
    }
    appTabMemories.set(appActiveTab,memory);
    appPersistScrollMemories();
  });
});

let appShopDirectoryKey = '';
const appShopDirectoryTitles = {'new-in':'New In',women:'Women',men:'Men',kids:'Kids',homeware:'Homeware',shoes:'Shoes',bags:'Bags',accessories:'Accessories',jewelry:'Jewellery',beauty:'Beauty',parfum:'Fragrances',lifestyle:'Lifestyle',activewear:'Activewear',streetwear:'Streetwear'};
function appUpdateHeaderTitle(tabName) {
  const header = document.querySelector('.app-header-top');
  const logo = header?.querySelector('.app-logo');
  const pageTitle = header?.querySelector('.app-page-title');
  const backButton = document.getElementById('app-shop-brands-back');
  const searchLabel = document.getElementById('app-search-label');
  if (!logo || !pageTitle) return;
  const brandDirectoryOpen = document.body.classList.contains('app-shop-brands-open');
  const browseDirectoryOpen = document.body.classList.contains('app-shop-browse-open');
  const directoryOpen = brandDirectoryOpen || browseDirectoryOpen;
  document.body.classList.toggle('app-search-qr-visible', tabName === 'Home' || tabName === 'Shop' || tabName === 'Discover');
  document.body.classList.toggle('app-account-active', tabName === 'Account');
  document.body.classList.toggle('app-favorites-active', tabName === 'Wishlist');
  if (searchLabel) {
    searchLabel.textContent = brandDirectoryOpen ? 'Search brands' : (browseDirectoryOpen ? 'Browse categories' : 'Search products and brands');
    searchLabel.setAttribute('aria-label', searchLabel.textContent);
  }
  const pageTitles = {Shop:brandDirectoryOpen?'A–Z Brands':(browseDirectoryOpen?(appShopDirectoryTitles[appShopDirectoryKey]||'Shop'):'Shop'),Discover:'Brands',Wishlist:'Favorites'};
  const isPageTitle = Object.prototype.hasOwnProperty.call(pageTitles, tabName);
  logo.hidden = isPageTitle;
  pageTitle.hidden = !isPageTitle;
  if (backButton) {
    backButton.hidden = !directoryOpen;
    // As on the brand page: the back arrow sits on the search line, and the
    // page title stays at the top left.
    const searchRow = document.querySelector('.app-header .app-search-row');
    if (directoryOpen && searchRow && backButton.parentElement !== searchRow) searchRow.prepend(backButton);
    else if (!directoryOpen && backButton.parentElement !== header) header.insertBefore(backButton, pageTitle);
    if (searchRow) searchRow.classList.toggle('has-back', directoryOpen);
  }
  pageTitle.textContent = isPageTitle ? pageTitles[tabName] : '';
  header.setAttribute('aria-label', isPageTitle ? pageTitles[tabName] : 'JANEDORE');
}

// Apply the initial tab's header state on page load, not only after navigation.
appUpdateHeaderTitle(appActiveTab);

function appSelectNavigationTab(tabName, activeButton) {
  appUpdateHeaderTitle(tabName);
  navItems.forEach(item => {
    const active = item === activeButton;
    item.classList.toggle('selected', active);
    if (active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');

    // Keep each navigation icon in Phosphor Regular (the existing "ph" class).
    // Changing tabs must never downgrade it to Thin or Fill.
  });
  moveNavIndicator(activeButton);
}

// Page-navigation layer: show a tab's remembered page. This does not own
// the bottom navigation's selected state.
function appShowTabPage(tabName) {
  if (appSearchView && !appSearchView.hidden) {
    appSearchView.hidden = true;
    document.body.classList.remove('app-search-open');
    appSearchPreviousPage = null;
    if (location.hash === '#search') history.replaceState(null, '', location.pathname + location.search);
  }
  appProductReturnToSearch = false;
  appProductReturnToCart = false;
  appProductReturnToCollection = false;
  // Scroll-driven bottom-nav hiding is valid only on Product and Cart.
  document.body.classList.remove('app-product-nav-hidden');
  appProductLastScrollY = 0;
  const cartView = document.getElementById('app-cart-view');
  if (cartView && !cartView.hidden) {
    cartView.hidden = true;
    document.body.classList.remove('app-cart-open');
  }
  const collectionPage = document.getElementById('app-shop-page');
  if (collectionPage) collectionPage.hidden = true;
  appActiveTab = tabName;
  // The A–Z Brands header back button belongs only to the Shop directory.
  // Clear its state before any Home/other-tab restoration branch can return early.
  if (tabName !== 'Shop') { document.body.classList.remove('app-shop-brands-open','app-shop-browse-open'); appShopDirectoryKey = ''; }
  const memory = appTabMemories.get(tabName) || appDefaultTabMemory();
  appTabMemories.set(tabName,memory);
  if (location.hash.startsWith('#product/') || location.hash === '#bag') {
    history.replaceState(null, '', location.pathname + location.search);
  }
  appProductView.hidden = true;
  document.body.classList.remove('app-product-open');
  const header = document.querySelector('.app-header');
  if (header) header.hidden = tabName === 'Account';
  const purchaseRow = document.getElementById('app-product-sticky-bar');
  if (purchaseRow) purchaseRow.hidden = true;
  tabViews.forEach(view => { view.hidden = view.dataset.view !== tabName; });
  if (tabName === 'Account') { appRenderAccountPage(); appRefreshEmailVerified(); }
  if (tabName === 'Wishlist') {
    appRenderFavoritesPage();
    appShopLoadProducts().then(() => appRenderFavoritesPage());
  }

  // Shop uses its own static category landing grid. The separate
  // all-products catalogue remains a Home destination and stays hidden on Shop.
  if (collectionPage) collectionPage.hidden = true;

  // Restore the exact Shop surface that was open before leaving the tab.
  // Back/tab switching must not silently replace a directory with the landing grid.
  if (tabName === 'Shop') {
    const shopGrid = document.querySelector('.app-shop-category-grid');
    const shopBrandsDirectory = document.getElementById('app-shop-brands-directory');
    const shopBrowseDirectory = document.getElementById('app-shop-browse-directory');
    const showBrands = memory.screen === 'brands';
    const showBrowse = memory.screen === 'browse-directory';
    document.body.classList.toggle('app-shop-brands-open', showBrands);
    document.body.classList.toggle('app-shop-browse-open', showBrowse);
    appShopDirectoryKey = showBrowse ? (memory.directoryKey || '') : '';
    if (shopGrid) shopGrid.hidden = showBrands || showBrowse || memory.screen === 'collection' || memory.screen === 'product';
    if (shopBrandsDirectory) shopBrandsDirectory.hidden = !showBrands;
    if (shopBrowseDirectory) {
      shopBrowseDirectory.hidden = !showBrowse;
      if (showBrowse && appShopDirectoryKey) shopBrowseDirectory.innerHTML = appBuildShopBrowseDirectoryHTML(appShopDirectoryKey);
    }
    appUpdateHeaderTitle('Shop');

    // A Shop tab can be several levels deep: directory → collection → product.
    // Restore the last child screen instead of always exposing the landing grid.
    if (memory.screen === 'product' && memory.productId) {
      const returnToCollection = !!memory.productReturnToCollection;
      const productScrollY = memory.productScrollY || 0;
      const state = memory.collectionState || {};
      if (returnToCollection) {
        appHomeSelectedCategory = state.category || 'all';
        appShopPillActiveCategory = state.activeCategory || appHomeSelectedCategory;
        appShopBrowseGender = state.gender || 'all';
        appShopCollectionTitleOverride = state.title || '';
        appShopSortMode = state.sortMode || 'featured';
        appShopSubcategoryFilter = state.subcategoryFilter || 'all';
        appShopBrandFilter = state.brandFilter || 'all';
        if (state.refineFilters) appShopRefineFilters = {...state.refineFilters};
        if (state.returnPage) appCollectionReturn = {...state.returnPage};
      }
      appOpenProduct(String(memory.productId), false).then(() => {
        appProductReturnToCollection = returnToCollection;
        const restoredMemory = appTabMemories.get('Shop') || memory;
        restoredMemory.productReturnToCollection = returnToCollection;
        appTabMemories.set('Shop', restoredMemory);
        appRestoreScrollPosition(productScrollY);
      });
      return;
    }
    if (memory.screen === 'collection') {
      const state = memory.collectionState || {};
      if (shopBrowseDirectory) shopBrowseDirectory.hidden = true;
      document.body.classList.remove('app-shop-browse-open','app-shop-brands-open');
      appOpenHomeCollection(state.category || 'all', false, {
        gender:state.gender || 'all',
        sortMode:state.sortMode || 'featured',
        collectionTitle:state.title || ''
      });
      appShopRestorePillState(state.category || 'all', state.activeCategory || state.category || 'all', false);
      appShopSubcategoryFilter = state.subcategoryFilter || appShopSubcategoryFilter;
      appShopBrandFilter = state.brandFilter || appShopBrandFilter;
      appShopSortMode = state.sortMode || appShopSortMode;
      if (state.refineFilters) appShopRefineFilters = {...state.refineFilters};
      if (state.returnPage) appCollectionReturn = {...state.returnPage};
      appShopRenderProducts();
      appRestoreScrollPosition(memory.collectionScrollY || 0);
      return;
    }
    appRestoreScrollPosition(memory.scrollY || 0);
    return;
  }

  // Restore the Home collection only when returning to Home.
  if (tabName === 'Home' && memory.screen === 'collection' && collectionPage) {
    tabViews.forEach(view => { view.hidden = true; });
    collectionPage.hidden = false;
    if (header) header.hidden = true;
    if (tabName === 'Home') appHomeScreen = 'collection';
    appRestoreScrollPosition(tabName === 'Home'
      ? (appCollectionMemory.scrollY || memory.collectionScrollY || 0)
      : (memory.collectionScrollY || 0));
    return;
  }

  if (tabName !== 'Shop' && memory.screen === 'product' && memory.productId) {
    const productId = String(memory.productId);
    const productScrollY = memory.productScrollY || 0;
    const returnToCollection = !!memory.productReturnToCollection;
    appOpenProduct(productId, false);
    appProductReturnToCollection = returnToCollection;
    memory.productReturnToCollection = returnToCollection;
    appTabMemories.set(tabName,memory);
    appPersistScrollMemories();
    appRestoreScrollPosition(productScrollY);
    return;
  }

  if (tabName === 'Home') appHomeScreen = 'home';
  document.body.classList.remove('app-shop-brands-open');
  appUpdateHeaderTitle(tabName);
  const shopGrid = document.querySelector('.app-shop-category-grid');
  const shopBrandsDirectory = document.getElementById('app-shop-brands-directory');
  const shopBrowseDirectory = document.getElementById('app-shop-browse-directory');
  if (shopGrid) shopGrid.hidden = false;
  if (shopBrandsDirectory) shopBrandsDirectory.hidden = true;
  if (shopBrowseDirectory) shopBrowseDirectory.hidden = true;
  appRestoreScrollPosition(memory.scrollY || 0);
}

// Page-navigation layer: coordinates page transitions and asks the state
// manager to save/restore page state. The bottom-nav click handler does not
// contain any of this routing logic.
function appNavigateToTab(tabName, activeButton) {
  if (tabName === 'Cart') {
    // Save the current Home → collection → product journey before Cart
    // temporarily takes over the screen. Returning to Home can then restore
    // the same product, its source collection, and both scroll positions.
    if (appCartView && appCartView.hidden) appSaveCurrentTabMemory();
    appCartOpen();
    return;
  }
  const cartView = document.getElementById('app-cart-view');
  if (cartView && !cartView.hidden) {
    appShowTabPage(tabName);
    return;
  }
  const collectionPage = document.getElementById('app-shop-page');
  if (tabName === appActiveTab && (!appProductView || appProductView.hidden) && (!collectionPage || collectionPage.hidden)) return;
  appSaveCurrentTabMemory();
  appShowTabPage(tabName);
}

navItems.forEach(button => {
  button.addEventListener('click', () => {
    const qrScanView = document.getElementById('app-qr-scan-view');
    if (qrScanView && !qrScanView.hidden) appCloseQRScan(false);
    const tabName = button.dataset.tab;
    const reselectingTab = button.classList.contains('selected');

    if (reselectingTab && tabName !== 'Cart') {
      // Tapping an already-selected tab again returns it to its root screen
      // and clears that tab's remembered subpage and scroll position.
      const resetMemory = appDefaultTabMemory();
      appTabMemories.set(tabName, resetMemory);
      if (tabName === 'Home') {
        appCollectionMemory.scrollY = 0;
        const allCategory = appCategoryStrip && appCategoryStrip.querySelector('.app-category[data-category="all"]');
        if (allCategory) appSelectHomeCategory(allCategory);
      }
      appPersistScrollMemories();
      appSelectNavigationTab(tabName, button);
      appShowTabPage(tabName);
      window.scrollTo({top:0,behavior:'instant'});
      return;
    }

    appSelectNavigationTab(tabName, button);
    appNavigateToTab(tabName, button);
  });
});

const headerCartButton = document.getElementById('app-header-cart');
if (headerCartButton) headerCartButton.addEventListener('click', () => {
  if (appCartView && appCartView.hidden) appSaveCurrentTabMemory();
  appCartOpen();
});


// The app reads the shared homepage hero and category tiles from the
// same Firestore content managed in Admin. The labels below are placeholders
// only until categories have been added in Admin > Categories.
fetch('/api/app-homepage', { headers: { Accept: 'application/json' } })
  .then(response => {
    if (!response.ok) throw new Error('Homepage content unavailable');
    return response.json();
  })
  .then(content => {
    window.appNewsletterCopy = content.newsletter || null;
    // The Account tab's cover uses the same image as the newsletter pop-up
    // (Admin > Homepage > Newsletter image, else the hero image).
    appSetAccountCover(content.newsletter && content.newsletter.imageUrl);
    const image = document.getElementById('app-home-hero-image');
    if (image && content.heroImageUrl) image.src = content.heroImageUrl;
    appSetHeroVideo(content.heroVideoUrl);
    const welcomeImage = document.getElementById('app-welcome-image');
    if (welcomeImage && content.heroImageUrl) {
      const welcomeImageUrl = String(content.heroImageUrl);
      const welcomeImagePreload = new Image();
      welcomeImagePreload.onload = () => {
        const safeWelcomeImageUrl = welcomeImageUrl.replace(/["\\]/g, '');
        const backgroundValue = 'url("' + safeWelcomeImageUrl + '")';
        document.documentElement.style.setProperty('--app-welcome-background', backgroundValue);
        if (welcomeScreen) welcomeScreen.style.backgroundImage = backgroundValue;
        welcomeImage.src = welcomeImageUrl;
        try { localStorage.setItem('janedore_app_welcome_image', welcomeImageUrl); } catch (_) {}
      };
      welcomeImagePreload.onerror = () => {
        // Keep the last successfully cached welcome image if the new image fails.
      };
      welcomeImagePreload.src = welcomeImageUrl;
    }

    // Use the exact heading and CTA configured for the main website hero.
    const heroHeading = document.getElementById('app-home-hero-heading');
    const heroButton = document.getElementById('app-home-hero-button');
    if (heroHeading) heroHeading.textContent = content.heroHeading || '';
    if (heroButton) {
      heroButton.textContent = content.heroButtonText || '';
      const link = content.heroButtonLink || { type: 'products' };
      const value = String(link.value || '').trim();
      const destinations = {
        home: '/',
        products: '/shop',
        sale: '/sale',
        category: value ? '/collections/' + encodeURIComponent(value) : '/shop',
        collection: value ? '/collections/' + encodeURIComponent(value) : '/shop',
        vendor: value ? '/brands/' + encodeURIComponent(value) : '/brands',
        product: value ? '/products/' + encodeURIComponent(value) : '/shop',
        page: value ? '/pages/' + encodeURIComponent(value) : '/',
        url: /^https:\/\//i.test(value) ? value : '/shop'
      };
      if (link.type === 'products') {
        heroButton.href = '#all-products';
        heroButton.addEventListener('click', function(event) {
          event.preventDefault();
          appOpenHomeCollection();
        });
      } else {
        heroButton.href = destinations[link.type] || '/shop';
      }
      if (link.type === 'url' && /^https:\/\//i.test(value)) {
        heroButton.target = '_blank';
        heroButton.rel = 'noopener';
      }
    }

    const strip = document.querySelector('.app-category-list');
    if (!strip) return;
    // All is the default full-home view; departments follow it in order.
    const categoryOrder = [
      { name: 'All', slug: 'all' },
      { name: 'Women', slug: 'women' },
      { name: 'Men', slug: 'men' },
      { name: 'Kids', slug: 'kids' },
      { name: 'Homeware', slug: 'homeware' }
    ];
    const configuredCategories = Array.isArray(content.categories) ? content.categories : [];
    const categories = categoryOrder.map(category => {
      const configured = configuredCategories.find(item =>
        String(item.name || '').trim().toLowerCase() === category.name.toLowerCase()
      );
      return configured ? { ...configured, name: category.name, slug: category.slug } : category;
    });

    strip.replaceChildren();
    categories.forEach(category => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'app-category app-shop-category-pill' + (category.slug === 'all' ? ' is-selected' : '');
      item.dataset.category = category.slug;
      item.setAttribute('aria-pressed', String(category.slug === 'all'));
      item.textContent = category.name;
      strip.appendChild(item);
    });
  })
  .catch(error => console.warn('[APP HOME] Could not load shared homepage content:', error.message));


// Homepage category navigation switches the Home content only. It never
// opens the Shop collection or changes the selected bottom-navigation tab.
const appCategoryStrip = document.querySelector('.app-category-list');
const appHomeView = document.querySelector('.app-tab-content[data-view="Home"]');
function appRenderHomeCategory(category) {
  if (!appHomeView) return;
  const selectedCategory = category || 'all';
  const isAllHome = selectedCategory === 'all';
  const allSections = [...appHomeView.querySelectorAll(':scope > section:not(.app-category-strip):not(.app-category-home)')];

  // All is the full homepage. Every other category opens its own empty
  // category home for now, while keeping the shared header, search and
  // category selector available.
  allSections.forEach(section => { section.hidden = !isAllHome; });

  const categoryHome = document.getElementById('app-category-home');
  if (categoryHome) {
    categoryHome.hidden = isAllHome;
    categoryHome.dataset.category = selectedCategory;
    const selectedItem = appCategoryStrip && appCategoryStrip.querySelector('.app-category[data-category="' + selectedCategory + '"]');
    const categoryName = selectedItem ? selectedItem.textContent.trim() : selectedCategory;
    categoryHome.setAttribute('aria-label', categoryName + ' home');

    // Homepage category destinations remain separate from the Shop
    // Brands directory. Category-specific Home content can be added later.
    categoryHome.innerHTML = '';
  }
}

function appSelectHomeCategory(item) {
  if (!item) return;
  appHomeSelectedCategory = item.dataset.category || 'all';
  appCategoryStrip.querySelectorAll('.app-category').forEach(categoryItem => {
    const selected = categoryItem === item;
    categoryItem.classList.toggle('is-selected', selected);
    categoryItem.setAttribute('aria-pressed', String(selected));
  });
  appRenderHomeCategory(appHomeSelectedCategory);
}
if (appCategoryStrip) {
  appCategoryStrip.addEventListener('click', event => {
    const item = event.target.closest('.app-category[data-category]');
    if (item) appSelectHomeCategory(item);
  });
  appCategoryStrip.addEventListener('keydown', event => {
    const item = event.target.closest('.app-category[data-category]');
    if (item && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      appSelectHomeCategory(item);
    }
  });
}

// App card wishlist affordance: keep taps on the heart separate from product-card taps.
const appFavoriteProducts = document.getElementById('app-favorite-products');
if (appFavoriteProducts) {
  appFavoriteProducts.addEventListener('click', event => {
    if (event.target.closest('.app-new-in-wishlist')) return;
    const card = event.target.closest('.app-new-in-card[data-product-id]');
    if (card) appOpenProduct(card.dataset.productId);
  });
  appFavoriteProducts.addEventListener('keydown', event => {
    if (event.target.closest('.app-new-in-wishlist')) return;
    const card = event.target.closest('.app-new-in-card[data-product-id]');
    if (!card || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    appOpenProduct(card.dataset.productId);
  });
}

document.addEventListener('click', event => {
  const button = event.target.closest('.app-new-in-wishlist');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  const card = button.closest('[data-product-id]');
  const productId = card && card.dataset.productId;
  if (!productId) return;
  // On the Favorites page the plus adds the saved product to the bag.
  if (appWishlistButtonOnFavoritesPage(button) && appWishlistProductIds.has(String(productId))) {
    appFavoriteChoiceOpen(productId);
    return;
  }
  const active = appToggleWishlistProduct(productId);
  appSetWishlistButtonState(button, active);
  appShowAddedToast(active ? 'Added to favorites' : 'Removed from favorites', active ? 'ph-heart' : 'ph-heart-break', 'wishlist');
});

// Keep both Discover brand-slider indicators in sync with horizontal scrolling.
document.querySelectorAll('.app-discover-section').forEach(section => {
  const track = section.querySelector('.app-discover-brand-track');
  const progressBar = section.querySelector('.app-discover-progress');
  const fill = progressBar && progressBar.querySelector('.app-new-in-progress-fill');
  if (!track || !progressBar || !fill) return;
  const updateProgress = () => {
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const thumbRatio = track.scrollWidth > 0 ? Math.min(1, track.clientWidth / track.scrollWidth) : 1;
    const travel = Math.max(0, progressBar.clientWidth * (1 - thumbRatio));
    const progress = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
    fill.style.width = (thumbRatio * 100) + '%';
    fill.style.transform = 'translateX(' + (travel * progress) + 'px)';
    progressBar.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  };
  track.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);
  requestAnimationFrame(updateProgress);
});

// New In uses the same live Firestore products as the website homepage.
fetch('/api/app-new-in', { headers: { Accept: 'application/json' } })
  .then(response => {
    if (!response.ok) throw new Error('New In products unavailable');
    return response.json();
  })
  .then(data => {
    const track = document.getElementById('app-new-in-track');
    if (!track) return;
    const products = Array.isArray(data.products) ? data.products : [];
    products.forEach(product => { if (product && product.id) appProductCache.set(String(product.id), product); });
    if (!products.length) {
      track.innerHTML = '<p class="app-new-in-empty">New pieces will appear here soon.</p>';
      return;
    }
    const escapeText = value => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    track.innerHTML = products.map(product => appHomepageProductCardHTML(product)).join('');
    const progress = document.getElementById('app-new-in-progress');
    const fill = progress && progress.querySelector('.app-new-in-progress-fill');
    if (progress && fill) {
      const updateNewInProgress = () => {
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        const visibleRatio = track.scrollWidth > 0 ? Math.min(1, track.clientWidth / track.scrollWidth) : 1;
        const travel = Math.max(0, progress.clientWidth * (1 - visibleRatio));
        const position = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
        progress.hidden = maxScroll <= 1;
        fill.style.width = (visibleRatio * 100) + '%';
        fill.style.transform = 'translateX(' + (travel * position) + 'px)';
        progress.setAttribute('aria-valuenow', String(Math.round(position * 100)));
      };
      track.addEventListener('scroll', updateNewInProgress, { passive: true });
      window.addEventListener('resize', updateNewInProgress);
      requestAnimationFrame(updateNewInProgress);
    }
  })
  .catch(error => {
    const track = document.getElementById('app-new-in-track');
    if (track) track.innerHTML = '<p class="app-new-in-empty">New In is temporarily unavailable.</p>';
    console.warn('[APP NEW IN] Could not load shared products:', error.message);
  });


// Keep every homepage product rail's scroll-position indicator in sync.
function appUpdateHomeProductRailProgress() {
  document.querySelectorAll('.app-home-product-progress').forEach(progress => {
    const track = progress.previousElementSibling;
    const fill = progress.querySelector('.app-new-in-progress-fill');
    if (!track || !fill) return;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const visibleRatio = track.scrollWidth > 0
      ? Math.min(1, track.clientWidth / track.scrollWidth)
      : 1;
    const travel = Math.max(0, progress.clientWidth * (1 - visibleRatio));
    const position = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
    progress.hidden = maxScroll <= 1;
    fill.style.width = (visibleRatio * 100) + '%';
    fill.style.transform = 'translateX(' + (travel * position) + 'px)';
    progress.setAttribute('aria-valuenow', String(Math.round(position * 100)));
  });
}
function appInitHomeProductRailProgress() {
  document.querySelectorAll('.app-home-product-progress').forEach(progress => {
    const track = progress.previousElementSibling;
    if (!track || track.dataset.scrollProgressBound === 'true') return;
    track.dataset.scrollProgressBound = 'true';
    track.addEventListener('scroll', appUpdateHomeProductRailProgress, { passive: true });
  });
  appUpdateHomeProductRailProgress();
}
appInitHomeProductRailProgress();
window.addEventListener('resize', appUpdateHomeProductRailProgress);

// The Brands directory uses the same active vendor records as the main
// website's /brands page. Each entry opens the real JANEDORE brand profile.
let appBrandDirectoryData = [];
let appBrandDirectoryLoaded = false;
let appBrandDirectoryLoading = null;

function appBrandEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[char]));
}

// Brand names are written with only a first capital ("Nirius co"), the
// same as the website's product cards (collection.js cardBrandName()).
function appFormatBrandDisplayName(value) {
  const name = String(value == null ? '' : value).trim().toLocaleLowerCase();
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
}

function appBuildBrandDirectoryHTML(brands, includeIndex = true) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
  const groups = {};
  (brands || []).slice().sort((a, b) => {
    const aName = a.name || a.brandName || a.brand || '';
    const bName = b.name || b.brandName || b.brand || '';
    return aName.localeCompare(bName);
  }).forEach(brand => {
    const name = String(brand.name || brand.brandName || brand.brand || '').trim();
    if (!name) return;
    const first = name.charAt(0).toUpperCase();
    const letter = /^[A-Z]$/.test(first) ? first : '#';
    (groups[letter] = groups[letter] || []).push(brand);
  });

  const list = letters.filter(letter => groups[letter]).map(letter => {
    const items = groups[letter].map(brand => {
      const name = appFormatBrandDisplayName(brand.name || brand.brandName || brand.brand || '');
      const slug = String(brand.slug || brand.id || '');
      const logoUrl = /^https?:\/\//i.test(String(brand.logoUrl || '').trim()) ? String(brand.logoUrl).trim() : '';
      const logo = '<span class="app-brands-az-logo" aria-hidden="true">' +
        (logoUrl ? '<img src="' + appBrandEscape(logoUrl) + '" alt="" loading="lazy">' : '') +
        '</span>';
      return '<li><a href="/brands/' + encodeURIComponent(slug) + '" data-brand-link data-brand-slug="' + appBrandEscape(slug) + '">' + logo +
        '<span class="app-brands-az-name">' + appBrandEscape(name) + '</span>' +
        '<i class="ph-thin ph-caret-right app-brands-az-chevron" aria-hidden="true"></i></a></li>';
    }).join('');
    return '<section class="app-brands-az-group" id="app-brands-letter-' + letter + '"><h2>' +
      letter + '</h2><ul>' + items + '</ul></section>';
  }).join('');

  const index = letters.map(letter => {
    if (!groups[letter]) return '<span class="app-brands-az-letter is-disabled" aria-disabled="true">' + letter + '</span>';
    return '<a class="app-brands-az-letter is-available" href="#app-brands-letter-' + letter +
      '" data-brand-letter="' + letter + '">' + letter + '</a>';
  }).join('');

  return (list ? '<div class="app-brands-az-list">' + list + '</div>' :
    '<p class="app-brands-loading">No brands are currently available.</p>') +
    (includeIndex ? '<nav class="app-brands-az-index" aria-label="Jump to brand letter">' + index + '</nav>' : '');
}

function appPreloadBrandDirectory() {
  if (appBrandDirectoryLoaded) return Promise.resolve(appBrandDirectoryData);
  if (appBrandDirectoryLoading) return appBrandDirectoryLoading;

  // Fetch active vendors during app startup so A–Z is ready before it is opened.
  appBrandDirectoryLoading = appProductDb.collection('vendors')
    .where('status', '==', 'active').get()
    .then(snapshot => {
      appBrandDirectoryData = snapshot.docs.map(doc => Object.assign({id:doc.id}, doc.data()))
        .filter(brand => String(brand.name || brand.brandName || brand.brand || '').trim());
      appBrandDirectoryLoaded = true;
      const directory = document.getElementById('app-shop-brands-directory');
      if (directory && !directory.hidden) {
        directory.innerHTML = appBuildBrandDirectoryHTML(appBrandDirectoryData);
      }
      return appBrandDirectoryData;
    })
    .catch(error => {
      console.warn('[APP BRANDS] Could not preload A–Z directory:', error.message);
      const directory = document.getElementById('app-shop-brands-directory');
      if (directory && !directory.hidden) {
        directory.innerHTML = '<p class="app-brands-loading">Brands are temporarily unavailable. Please try again.</p>';
      }
      return null;
    })
    .finally(() => { appBrandDirectoryLoading = null; });
  return appBrandDirectoryLoading;
}

function appLoadBrandDirectory(directory) {
  if (!directory) return;
  if (appBrandDirectoryLoaded) {
    directory.innerHTML = appBuildBrandDirectoryHTML(appBrandDirectoryData);
    return Promise.resolve(appBrandDirectoryData);
  }
  // A–Z uses the startup request; it never starts a second fetch on navigation.
  return appPreloadBrandDirectory().then(brands => {
    if (appBrandDirectoryLoaded) {
      directory.innerHTML = appBuildBrandDirectoryHTML(appBrandDirectoryData);
    }
    return brands;
  });
}

// Load the live vendor directory when the customer opens Shop → Brands.
document.addEventListener('click', event => {
  const back = event.target.closest('#app-shop-brands-back');
  if (back) {
    if (document.body.classList.contains('app-shop-browse-open')) {
      // Return to the Shop screen immediately before this directory in navigation history.
      if (history.state && history.state.appShopDirectory) {
        history.back();
      } else {
        appCloseShopDirectory();
      }
      return;
    }
    const grid = document.querySelector('.app-shop-category-grid');
    const directory = document.getElementById('app-shop-brands-directory');
    const browseDirectory = document.getElementById('app-shop-browse-directory');
    if (grid) grid.hidden = false;
    if (directory) directory.hidden = true;
    if (browseDirectory) browseDirectory.hidden = true;
    document.body.classList.remove('app-shop-brands-open','app-shop-browse-open');
    appShopDirectoryKey = '';
    appUpdateHeaderTitle('Shop');
    window.scrollTo({top:0,behavior:'instant'});
    return;
  }
  const tile = event.target.closest('.app-shop-brands-tile');
  if (tile) {
    const grid = document.querySelector('.app-shop-category-grid');
    const directory = document.getElementById('app-shop-brands-directory');
    if (!grid || !directory) return;
    grid.hidden = true;
    directory.hidden = false;
    document.body.classList.add('app-shop-brands-open');
    appLoadBrandDirectory(directory);
    appUpdateHeaderTitle('Shop');
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  const browseItem = event.target.closest('#app-shop-browse-directory [data-shop-collection]');
  if (browseItem) {
    appOpenHomeCollection(browseItem.dataset.shopCollection, true, {
      gender:browseItem.dataset.shopGender || 'all',
      sortMode:browseItem.dataset.shopSort || 'featured',
      collectionTitle:(appShopDirectoryTitles[appShopDirectoryKey] || 'Shop') + ', ' + (browseItem.dataset.shopLabel || browseItem.textContent.trim())
    });
    return;
  }
  const letterLink = event.target.closest('.app-brands-az-index a[data-brand-letter]');
  if (letterLink) {
    event.preventDefault();
    const searchView = letterLink.closest('#app-search-view');
    const target = searchView
      ? searchView.querySelector('#app-brands-letter-' + letterLink.dataset.brandLetter)
      : document.getElementById('app-brands-letter-' + letterLink.dataset.brandLetter);
    if (target && searchView) {
      const body = searchView.querySelector('#app-search-view-body');
      if (body) body.scrollTo({top:target.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 12,behavior:'smooth'});
    } else if (target) {
      window.scrollTo({top:target.getBoundingClientRect().top + window.scrollY - 112,behavior:'smooth'});
    }
  }
});

// Load active brands for discovery, recently viewed history and Favorites.
const appBrandFavoritesKey = 'janedore-app-favorite-brands-v1';
const appRecentBrandsKey = 'janedore-app-recent-brands-v1';
let appDiscoverBrands = [];
function appReadBrandStorage(key) {
  try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch (_) { return []; }
}
function appWriteBrandStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}
function appBrandName(brand) {
  return String(brand && (brand.name || brand.brandName || brand.brand) || 'Brand').trim();
}
function appBrandSlug(brand) {
  return String(brand && (brand.slug || brand.id) || '');
}
function appBrandRowHTML(brand) {
  const name = appBrandName(brand);
  const slug = appBrandSlug(brand);
  const logo = /^https?:\/\//i.test(String(brand.logoUrl || '').trim()) ? String(brand.logoUrl).trim() : '';
  const favorite = appReadBrandStorage(appBrandFavoritesKey).some(item => String(item.slug) === slug);
  const category = String(brand.category || brand.primaryCategory || 'Independent brand');
  return '<section class="app-discover-brand-unit" data-brand-slug="' + appBrandEscape(slug) + '">' +
    '<article class="app-discover-brand-row">' +
      '<a class="app-discover-brand-row-main" href="/brands/' + encodeURIComponent(slug) + '" data-brand-link>' +
        '<span class="app-brands-az-logo app-discover-brand-row-image">' + (logo ? '<img src="' + appBrandEscape(logo) + '" alt="" loading="lazy">' : '<span>' + appBrandEscape(name.charAt(0).toUpperCase()) + '</span>') + '</span>' +
        '<span class="app-discover-brand-row-copy"><strong>' + appBrandEscape(name) + '</strong><small>' + appBrandEscape(category) + '</small></span>' +
      '</a>' +
      '<button class="app-discover-brand-heart" type="button" data-brand-favorite="' + appBrandEscape(slug) + '" aria-label="' + (favorite ? 'Remove ' : 'Add ') + appBrandEscape(name) + (favorite ? ' from favorites' : ' to favorites') + '" aria-pressed="' + String(favorite) + '"><i class="' + (favorite ? 'ph-fill' : 'ph') + ' ph-heart-straight" aria-hidden="true"></i></button>' +
    '</article>' +
    '<div class="app-discover-brand-products" aria-label="' + appBrandEscape(name) + ' products"><div class="app-new-in-track" data-brand-product-track="' + appBrandEscape(slug) + '"><p class="app-new-in-empty">Loading products…</p></div></div>' +
  '</section>';
}
function appRenderBrandProductSliders() {
  const containers = document.querySelectorAll('.app-discover-brand-products');
  if (!containers.length || !appShopProducts.length) return;
  containers.forEach(container => {
    const track = container.querySelector('[data-brand-product-track]');
    if (!track) return;
    const unit = container.closest('[data-brand-slug]');
    const brand = appDiscoverBrands.find(item => appBrandSlug(item) === unit?.dataset.brandSlug) ||
      appBrandDirectoryData.find(item => appBrandSlug(item) === unit?.dataset.brandSlug) ||
      appReadBrandStorage(appRecentBrandsKey).find(item => String(item.slug) === unit?.dataset.brandSlug) ||
      appReadBrandStorage(appBrandFavoritesKey).find(item => String(item.slug) === unit?.dataset.brandSlug);
    const brandName = appBrandName(brand || {name:unit?.dataset.brandSlug || ''}).toLowerCase();
    const products = appShopProducts.filter(product => String(product.brand || product.vendorName || '').trim().toLowerCase() === brandName);
    if (!products.length) {
      track.innerHTML = '<p class="app-new-in-empty">No products from this brand yet.</p>';
      return;
    }
    track.innerHTML = products.slice(0, 10).map(product => {
      const id = String(product.id || '');
      const name = product.name || product.title || 'Product';
      const regular = Number(product.price) || 0;
      const salePrice = Number(product.salePrice);
      const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regular;
      const badge = Number(product.stock) <= 0 ? 'Sold out' : (sale ? 'Sale' : '');
      const image = appProductImages(product)[0] || product.imageUrl || '';
      const price = sale
        ? '<span class="app-new-in-sale-price">R' + appFormatPriceAmount(salePrice) + '</span><span class="app-new-in-old-price">R' + appFormatPriceAmount(regular) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regular, salePrice) + '</span>'
        : '<span>R' + appFormatPriceAmount(regular) + '</span>';
      return '<article class="app-new-in-card' + (Number(product.stock) <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + appProductEscape(id) + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(name) + '">' +
        '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + badge + '</span>' : '') + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(name) + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
        '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(product.brand || product.vendorName || '')) + '</div>' +
        '<div class="app-new-in-name">' + appProductEscape(name) + '</div>' +
        '<div class="app-new-in-price">' + price + '</div></article>';
    }).join('');
  });
}

function appRenderRecentBrands() {
  const target = document.getElementById('app-discover-recent-brands');
  if (!target) return;
  const recent = appReadBrandStorage(appRecentBrandsKey);
  target.innerHTML = recent.length ? recent.map(appBrandRowHTML).join('') : '<p class="app-new-in-empty">Brands you view will appear here.</p>';
}

// Favorites presents saved products and brands as stacked editorial sections.
const appFavoritesProductsPanel = document.getElementById('app-favorites-products-panel');
const appFavoritesBrandsPanel = document.getElementById('app-favorites-brands-panel');
const appFavoritesEmptyState = document.getElementById('app-favorites-empty');
function appRenderFavoritesPage() {
  const productIds = [...appWishlistProductIds];
  const products = productIds
    .map(id => appProductCache.get(String(id)) || appShopProducts.find(item => String(item.id) === String(id)))
    .filter(Boolean);
  const brands = appReadBrandStorage(appBrandFavoritesKey);
  const waitingForProducts = !appShopLoaded && productIds.length > 0;
  const hasProducts = products.length > 0;
  const hasBrands = brands.length > 0;
  if (appFavoritesProductsPanel) appFavoritesProductsPanel.hidden = !hasProducts;
  if (appFavoritesBrandsPanel) appFavoritesBrandsPanel.hidden = !hasBrands;
  if (appFavoritesEmptyState) appFavoritesEmptyState.hidden = waitingForProducts || hasProducts || hasBrands;
  if (waitingForProducts && appFavoritesProductsPanel) appFavoritesProductsPanel.hidden = false;
  if (waitingForProducts) {
    const target = document.getElementById('app-favorite-products');
    if (target) target.innerHTML = '<p class="app-new-in-empty">Loading your favorites...</p>';
  } else {
    appRenderFavoriteProducts();
  }
  appRenderFavoriteBrands();
  const page = document.querySelector('.app-favorites-page');
  if (page) page.classList.toggle('is-empty', !waitingForProducts && !hasProducts && !hasBrands);
}
function appRenderFavoriteProducts() {
  const target = document.getElementById('app-favorite-products');
  if (!target) return;
  const products = [...appWishlistProductIds]
    .map(id => appProductCache.get(String(id)) || appShopProducts.find(item => String(item.id) === String(id)))
    .filter(Boolean);
  // Use the same complete product-card renderer as the other product rails.
  target.innerHTML = products.map(product => appHomepageProductCardHTML(product)).join('');
  appUpdateWishlistCardIndicators(target);
}
function appRenderFavoriteBrands() {
  const target = document.getElementById('app-favorite-brands');
  if (!target) return;
  const favorites = appReadBrandStorage(appBrandFavoritesKey);
  target.innerHTML = favorites.map(appBrandRowHTML).join('');
}
function appRecordRecentlyViewedBrand(brand) {
  if (!brand) return;
  const slug = appBrandSlug(brand);
  if (!slug) return;
  const recent = appReadBrandStorage(appRecentBrandsKey).filter(item => String(item.slug) !== slug);
  recent.unshift({id:brand.id || slug,slug,name:appBrandName(brand),logoUrl:brand.logoUrl || '',category:brand.category || brand.primaryCategory || ''});
  appWriteBrandStorage(appRecentBrandsKey, recent.slice(0, 12));
  appRenderRecentBrands();
}
document.addEventListener('click', event => {
  const favoriteButton = event.target.closest('[data-brand-favorite]');
  if (favoriteButton) {
    event.preventDefault();
    event.stopPropagation();
    const slug = favoriteButton.dataset.brandFavorite;
    const brand = appDiscoverBrands.find(item => appBrandSlug(item) === slug) || appBrandDirectoryData.find(item => appBrandSlug(item) === slug) || appReadBrandStorage(appRecentBrandsKey).find(item => String(item.slug) === slug);
    if (!brand) return;
    const favorites = appReadBrandStorage(appBrandFavoritesKey);
    const exists = favorites.some(item => String(item.slug) === slug);
    const next = exists ? favorites.filter(item => String(item.slug) !== slug) : [{id:brand.id || slug,slug,name:appBrandName(brand),logoUrl:brand.logoUrl || '',category:brand.category || brand.primaryCategory || ''}, ...favorites];
    appWriteBrandStorage(appBrandFavoritesKey, next);
    appRenderFavoritesPage();
    document.querySelectorAll('[data-brand-favorite="' + CSS.escape(slug) + '"]').forEach(button => {
      button.setAttribute('aria-pressed', String(!exists));
      button.setAttribute('aria-label', (!exists ? 'Remove ' : 'Add ') + appBrandName(brand) + (!exists ? ' from favorites' : ' to favorites'));
      const icon = button.querySelector('i');
      if (icon) icon.className = (!exists ? 'ph-fill' : 'ph') + ' ph-heart-straight';
    });
    return;
  }
  const brandLink = event.target.closest('[data-brand-link]');
  if (brandLink) {
    const slug = brandLink.closest('[data-brand-slug]')?.dataset.brandSlug;
    const brand = appDiscoverBrands.find(item => appBrandSlug(item) === slug) || appReadBrandStorage(appRecentBrandsKey).find(item => String(item.slug) === slug);
    if (brand) appRecordRecentlyViewedBrand(brand);
  }
  if (event.target.closest('#app-discover-open-az')) {
    const shopTab = navItems.find(item => item.dataset.tab === 'Shop');
    if (shopTab) shopTab.click();
    window.setTimeout(() => document.querySelector('.app-shop-brands-tile')?.click(), 60);
  }
});
document.addEventListener('click', event => {
  const card = event.target.closest('.app-discover-brand-products .app-new-in-card[data-product-id]');
  if (!card || event.target.closest('.app-new-in-wishlist')) return;
  event.preventDefault();
  event.stopPropagation();
  appOpenProduct(card.dataset.productId);
});
document.addEventListener('keydown', event => {
  const card = event.target.closest('.app-discover-brand-products .app-new-in-card[data-product-id]');
  if (!card || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  event.stopPropagation();
  appOpenProduct(card.dataset.productId);
});
appRenderRecentBrands();
appRenderFavoriteBrands();

fetch('/api/app-brands', { headers: { Accept: 'application/json' } })
  .then(response => {
    if (!response.ok) throw new Error('Brands unavailable');
    return response.json();
  })
  .then(data => {
    const grid = document.getElementById('app-shop-brand-grid');
    const brands = Array.isArray(data.brands) ? data.brands : [];
    appDiscoverBrands = brands;
    const discover = document.getElementById('app-discover-brands');
    if (discover) discover.innerHTML = brands.length
      ? brands.map(appBrandRowHTML).join('')
      : '<p class="app-new-in-empty">Brands will appear here soon.</p>';
    appRenderRecentBrands();
    appRenderFavoriteBrands();
    appRenderBrandProductSliders();
    if (!grid) return;
    if (!brands.length) {
      grid.innerHTML = '<p class="app-new-in-empty">Brands will appear here soon.</p>';
      return;
    }
    grid.innerHTML = brands.map(brand => {
      const image = brand.heroImageUrl || brand.logoUrl || '';
      const style = image ? ' style="background-image:url(&quot;' + appBrandEscape(image) + '&quot;)"' : '';
      const logo = brand.logoUrl ? '<img src="' + appBrandEscape(brand.logoUrl) + '" alt="" loading="lazy">' : '';
      return '<div class="app-shop-brand-card"><div class="app-shop-brand-image"' + style + '>' + logo + '</div></div>';
    }).join('');
  })
  .catch(error => {
    const grid = document.getElementById('app-shop-brand-grid');
    const discover = document.getElementById('app-discover-brands');
    if (grid) grid.innerHTML = '<p class="app-new-in-empty">Brands are temporarily unavailable.</p>';
    if (discover) discover.innerHTML = '<p class="app-new-in-empty">Brands are temporarily unavailable.</p>';
    console.warn('[APP BRANDS] Could not load brands:', error.message);
  });




// APP PRODUCT PAGE: live product cards open a focused in-app detail view.
const appProductView = document.getElementById('app-product-view');
const appProductDb = firebase.firestore();
// Start fetching A–Z brand data as soon as the app initializes.
appPreloadBrandDirectory();
const appProductCache = new Map();
const appProductLoads = new Map();

let appHomeSelectedCategory = 'all';
let appShopBrowseGender = 'all';
let appShopCollectionTitleOverride = '';
const appShopProducts = [];
function appRenderFavoriteProducts() {
  const target = document.getElementById('app-favorite-products');
  if (!target) return;
  const savedIds = [...appWishlistProductIds];
  if (!appShopLoaded && savedIds.length) {
    target.innerHTML = '<p class="app-new-in-empty">Loading your favorites...</p>';
    return;
  }
  const products = savedIds
    .map(id => appProductCache.get(String(id)) || appShopProducts.find(item => String(item.id) === String(id)))
    .filter(Boolean);
  if (!products.length) {
    target.innerHTML = '<div class="app-favorites-empty"><h2>Your favorites are empty.</h2><p>Looking for brands and products you previously saved? Sign in to pick up where you left off.</p><a class="app-favorites-signin-button" href="/login?returnTo=%2Fapp-preview%2F">Sign in</a></div>';
    appUpdateWishlistCardIndicators(target);
    return;
  }
  target.innerHTML = products.map(product => {
    const id = String(product.id || '');
    const image = appProductImages(product)[0] || product.imageUrl || '';
    const name = product.name || product.title || 'Product';
    const regularPrice = Number(product.price) || 0;
    const salePrice = Number(product.salePrice);
    const onSale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regularPrice;
    const price = onSale
      ? '<span class="app-new-in-sale-price">R' + appFormatPriceAmount(salePrice) + '</span><span class="app-new-in-old-price">R' + appFormatPriceAmount(regularPrice) + '</span>'
      : '<span>R' + appFormatPriceAmount(regularPrice) + '</span>';
    const badge = Number(product.stock) <= 0 ? 'Sold out' : (onSale ? 'Sale' : '');
    return '<article class="app-new-in-card' + (Number(product.stock) <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + appProductEscape(id) + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(name) + '">' +
      '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + badge + '</span>' : '') + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(name) + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Remove from favorites" aria-pressed="true"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
      '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(product.brand || product.vendorName || '')) + '</div>' +
      '<div class="app-new-in-name">' + appProductEscape(name) + '</div>' +
      '<div class="app-new-in-price">' + price + '</div></article>';
  }).join('');
  appUpdateWishlistCardIndicators(target);
}
let appShopLoaded = false;
let appShopLoading = null;
let appShopSortMode = 'featured';
let appShopSortWasSelected = false;
let appShopRefineSortTouched = false;
let appShopRefineSortCleared = false;
let appShopBrandFilter = 'all';
let appShopRefineFilters = {department:'all',category:'all',subcategory:'all',brands:[],sizes:[],colours:[],materials:[],minPrice:'39',maxPrice:'10000'};
let appShopRefineDraft = null;
let appShopRefineSortDraft = 'featured';

let appShopSubcategoryFilter = 'all';
let appShopPillActiveCategory = 'all';

// Product cards show the product name without a repeated category/type suffix.
// The stored product name remains unchanged; this only affects the card label.
function appHomepageProductCardHTML(product, extraClass = '') {
  const id = String(product && product.id || '');
  const name = appDisplayProductCardName(product);
  const regularPrice = Number(product && product.price) || 0;
  const salePrice = product && product.salePrice == null || product && product.salePrice === '' ? NaN : Number(product.salePrice);
  const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regularPrice;
  const stock = Number(product && product.stock);
  const badge = stock <= 0
    ? 'Sold out'
    : (String(product && product.badge || '').trim().toLowerCase() === 'pre-order'
      ? 'Pre-order'
      : sale
        ? 'Sale'
        : (product && product.badge && !['new','sale','sold out','sold','free delivery'].includes(String(product.badge).toLowerCase())
          ? String(product.badge).trim()
          : 'New'));
  const price = sale
    ? '<span class="app-new-in-sale-price">R' + appProductEscape(appFormatPriceAmount(salePrice)) + '</span><span class="app-new-in-old-price">R' + appProductEscape(appFormatPriceAmount(regularPrice)) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regularPrice, salePrice) + '</span>'
    : '<span>R' + appProductEscape(appFormatPriceAmount(regularPrice)) + '</span>';
  const productImageCandidates = appProductImages(product);
  const image = productImageCandidates.find(url => typeof url === 'string' && /^https:\/\//i.test(url)) || '';
  return '<article class="app-new-in-card' + (extraClass ? ' ' + extraClass : '') + (stock <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + appProductEscape(id) + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(name) + '">' +
    '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + appProductEscape(badge) + '</span>' : '') + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(name) + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
    '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(product && (product.brand || product.vendorName) || '')) + '</div>' +
    '<div class="app-new-in-name">' + appProductEscape(name) + '</div>' +
    '<div class="app-new-in-price">' + price + '</div></article>';
}

function appDisplayProductCardName(product) {
  const name = String(product && (product.name || product.title) || 'Product').trim();
  const slug = String(product && product.category || '').trim().toLowerCase();
  const suffixes = {
    perfume: ['perfumes', 'perfume'],
    parfum: ['fragrances', 'fragrance', 'perfumes', 'perfume'],
    diffusers: ['stick diffusers', 'diffusers'],
    'home-fragrance': ['stick diffusers', 'diffusers', 'home fragrance']
  };
  const candidates = [...(suffixes[slug] || [])]
    .map(value => value.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const cleanName = name.replace(/[.!?]+$/, '').trim();
  for (const suffix of candidates) {
    const start = cleanName.length - suffix.length;
    if (start > 0 && cleanName.slice(start).toLowerCase() === suffix.toLowerCase() && /\s/.test(cleanName[start - 1])) {
      return cleanName.slice(0, start).trim();
    }
  }
  return name;
}

function appShopBaseProducts() {
  const selectedCategory = String(appHomeSelectedCategory || 'all').toLowerCase();
  const taxonomy = window.JDTaxonomy;
  return appShopProducts.filter(product => {
    if (appShopBrowseGender === 'women' || appShopBrowseGender === 'men') {
      if (taxonomy ? !taxonomy.forGender(product, appShopBrowseGender) : String(product.gender || 'women') !== appShopBrowseGender) return false;
    }
    const productCategory = String(product.category || '').toLowerCase();
    const productDepartment = String(product.department || product.productType || '').toLowerCase();
    const department = taxonomy ? taxonomy.departmentOf(productCategory) : null;
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'sale') {
      const price = Number(product.price) || 0;
      const salePrice = Number(product.salePrice);
      return Number.isFinite(salePrice) && salePrice > 0 && salePrice < price;
    }
    if (selectedCategory === 'new-in') return true;
    if (selectedCategory === 'gift-cards') return false;
    if (selectedCategory === 'lifestyle' || selectedCategory === 'streetwear') return false;
    if (selectedCategory === 'women' || selectedCategory === 'men') {
      return !taxonomy || taxonomy.forGender(product, selectedCategory);
    }
    if (taxonomy && taxonomy.department(selectedCategory)) {
      return department === selectedCategory || productCategory === selectedCategory || productDepartment === selectedCategory;
    }
    if (taxonomy && taxonomy.category(selectedCategory)) {
      let current = taxonomy.category(productCategory);
      while (current) {
        if (current.slug === selectedCategory) return true;
        current = current.parent ? taxonomy.category(current.parent) : null;
      }
    }
    const aliases = {fragrances:'parfum', fragrance:'parfum', jewellery:'jewelry'};
    const target = aliases[selectedCategory] || selectedCategory;
    return productCategory === target || productDepartment === target;
  });
}

function appShopProductInDepartment(product, departmentSlug) {
  const taxonomy = window.JDTaxonomy;
  const category = String(product.category || '').toLowerCase();
  const productDepartment = String(product.department || product.productType || '').toLowerCase();
  return !!(taxonomy && taxonomy.departmentOf(category) === departmentSlug) ||
    category === departmentSlug || productDepartment === departmentSlug;
}

function appShopProductInCategory(product, categorySlug) {
  const taxonomy = window.JDTaxonomy;
  let current = taxonomy && taxonomy.category(String(product.category || '').toLowerCase());
  while (current) {
    if (current.slug === categorySlug) return true;
    current = current.parent ? taxonomy.category(current.parent) : null;
  }
  return String(product.category || '').toLowerCase() === categorySlug;
}

function appShopRestorePillState(category, activeCategory, pushHistory) {
  appHomeSelectedCategory = String(category || 'all').toLowerCase();
  appShopPillActiveCategory = String(activeCategory || appHomeSelectedCategory).toLowerCase();
  appShopSubcategoryFilter = appShopPillActiveCategory === appHomeSelectedCategory
    ? 'all'
    : 'category:' + appShopPillActiveCategory;
  const collectionName = document.getElementById('app-shop-collection-name');
  if (collectionName) {
    const key = appShopPillActiveCategory;
    const labels = {'all':'all products','new-in':'new in','sale':'sale','gift-cards':'gift cards','parfum':'fragrances','jewelry':'jewellery'};
    const label = labels[key] || (window.JDTaxonomy ? window.JDTaxonomy.label(key) : key.replace(/[-_]+/g, ' '));
    collectionName.textContent = label;
    const hint = collectionName.closest('.app-shop-search-hint');
    if (hint) hint.setAttribute('aria-label', 'Search ' + label);
  }
  if (pushHistory) {
    history.pushState({appCollection:true,category:appHomeSelectedCategory,activeCategory:appShopPillActiveCategory,gender:appShopBrowseGender,sortMode:appShopSortMode}, '', location.pathname + location.search + '#collection/' + encodeURIComponent(appHomeSelectedCategory) + '/' + encodeURIComponent(appShopPillActiveCategory));
  }
  appShopRenderProducts();
}

function appShopRenderCollectionPills(baseProducts) {
  const container = document.getElementById('app-shop-category-pills');
  const taxonomy = window.JDTaxonomy;
  if (!container || !taxonomy || !Array.isArray(taxonomy.DEPARTMENTS)) return;
  const rootSlug = String(appHomeSelectedCategory || 'all').toLowerCase();
  const activeSlug = String(appShopPillActiveCategory || rootSlug).toLowerCase();
  const allToggle = document.getElementById('app-shop-all-toggle');
  if (allToggle) allToggle.classList.toggle('is-selected', rootSlug === 'all' && appShopSubcategoryFilter === 'all');
  const categories = taxonomy.DEPARTMENTS.flatMap(department => department.categories);
  const childrenOf = slug => categories.filter(category => category.parent === slug);
  const options = [];
  const isBroadCollection = ['all','sale','new-in','women','men'].includes(rootSlug);

  if (isBroadCollection) {
    taxonomy.DEPARTMENTS.forEach(department => {
      options.push({type:'department',slug:department.slug,name:department.name});
      department.categories.filter(category => !category.parent).forEach(category => {
        options.push({type:childrenOf(category.slug).length ? 'collection' : 'category',slug:category.slug,name:category.name});
      });
    });
  } else {
    const rootDepartment = taxonomy.department(rootSlug);
    const rootCategory = taxonomy.category(rootSlug);
    if (rootDepartment) {
      options.push({type:'department',slug:rootSlug,name:rootDepartment.name});
    } else if (rootCategory) {
      options.push({type:childrenOf(rootSlug).length ? 'collection' : 'category',slug:rootSlug,name:rootCategory.name});
    }

    // Keep the selected parent visible while moving down the taxonomy tree.
    const activeCategory = taxonomy.category(activeSlug);
    const ancestors = [];
    let parentSlug = activeCategory && activeCategory.parent;
    while (parentSlug && parentSlug !== rootSlug) {
      const parent = taxonomy.category(parentSlug);
      if (!parent) break;
      ancestors.unshift(parent);
      parentSlug = parent.parent;
    }
    ancestors.forEach(category => {
      if (!options.some(option => option.slug === category.slug)) {
        options.push({type:childrenOf(category.slug).length ? 'collection' : 'category',slug:category.slug,name:category.name});
      }
    });
    if (activeSlug !== rootSlug && activeCategory && !options.some(option => option.slug === activeSlug)) {
      options.push({type:childrenOf(activeSlug).length ? 'collection' : 'category',slug:activeSlug,name:activeCategory.name});
    }
    childrenOf(activeSlug).forEach(category => {
      if (!options.some(option => option.slug === category.slug)) {
        options.push({type:childrenOf(category.slug).length ? 'collection' : 'category',slug:category.slug,name:category.name});
      }
    });
    if (rootDepartment) {
      rootDepartment.categories.filter(category => !category.parent).forEach(category => {
        if (!options.some(option => option.slug === category.slug)) {
          options.push({type:childrenOf(category.slug).length ? 'collection' : 'category',slug:category.slug,name:category.name});
        }
      });
    }
  }

  container.replaceChildren();
  options.forEach(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'app-shop-category-pill' + ((option.slug === rootSlug || option.slug === activeSlug) ? ' is-selected' : '');
    button.dataset.appCategoryFilter = option.type + ':' + option.slug;
    button.textContent = option.name;
    button.setAttribute('aria-pressed', String(option.slug === rootSlug || option.slug === activeSlug));
    container.appendChild(button);
  });
}

function appShopRefineDepartmentOptions() {
  return [
    ['women','Women'],['men','Men'],['kids','Kids'],['homeware','Homeware']
  ];
}
function appShopRefineProductDepartment(product) {
  const taxonomy = window.JDTaxonomy;
  const category = String(product.category || '').toLowerCase();
  return taxonomy ? (taxonomy.departmentOf(category) || String(product.department || '').toLowerCase()) : String(product.department || '').toLowerCase();
}
function appShopRefineMatches(product, filters, sortMode) {
  const taxonomy = window.JDTaxonomy;
  const department = filters.department;
  if (department === 'women' || department === 'men') {
    if (taxonomy && !taxonomy.forGender(product, department)) return false;
    if (!taxonomy && String(product.gender || 'women') !== department) return false;
    if (['kids','homeware'].includes(appShopRefineProductDepartment(product))) return false;
  } else if (department !== 'all' && appShopRefineProductDepartment(product) !== department) return false;
  const category = filters.subcategory !== 'all' ? filters.subcategory : filters.category;
  if (category !== 'all' && !appShopProductInCategory(product, category)) return false;
  if (filters.brands.length && !filters.brands.includes(String(product.brand || product.vendorName || '').trim())) return false;
  if (filters.sizes.length && !(Array.isArray(product.sizes) && product.sizes.some(size => filters.sizes.includes(String(size))))) return false;
  if (filters.colours.length) {
    const productColours = (Array.isArray(product.variants) ? product.variants : []).map(v => String(v.color || v.colour || '').trim());
    if (!productColours.some(colour => filters.colours.includes(colour))) return false;
  }
  if (filters.materials && filters.materials.length) {
    const rawMaterials=[product.material,product.materials,...(Array.isArray(product.variants)?product.variants.map(v=>v.material||v.materials):[])];
    const productMaterials=rawMaterials.flatMap(value=>Array.isArray(value)?value:String(value||'').split(/[,|]/)).map(value=>String(value).trim()).filter(Boolean);
    if(!productMaterials.some(material=>filters.materials.includes(material)))return false;
  }
  const regular = Number(product.price) || 0;
  const sale = Number(product.salePrice);
  const price = sale > 0 && sale < regular ? sale : regular;
  if (filters.minPrice !== '' && price < Number(filters.minPrice)) return false;
  if (filters.maxPrice !== '' && price > Number(filters.maxPrice)) return false;
  return true;
}
function appShopRefineRenderChoices(baseProducts) {
  const filters=appShopRefineDraft||appShopRefineFilters,taxonomy=window.JDTaxonomy;
  const makeList=(id,values,selected,attr)=>{
    const root=document.getElementById(id);if(!root)return;
    root.innerHTML=values.map(value=>{
      const active=selected.includes(value.value);
      return '<button type="button" class="app-refine-check-row'+(active?' is-selected':'')+'" data-refine-'+attr+'="'+appProductEscape(value.value)+'" aria-pressed="'+active+'"><span>'+appProductEscape(value.label)+'</span><span class="app-refine-check-box" aria-hidden="true"><i class="ph-thin ph-check"></i></span></button>';
    }).join('')||'<p class="app-refine-no-options">No options available</p>';
  };
  makeList('app-refine-departments',appShopRefineDepartmentOptions().map(([value,label])=>({value,label})),filters.department==='all'?[]:[filters.department],'department');
  const categoryList=document.getElementById('app-refine-category-list'),subAccordion=document.getElementById('app-refine-subcategory-accordion'),subList=document.getElementById('app-refine-subcategory-list');
  let roots=[],children=[];
  if(taxonomy){
    const departments=taxonomy.DEPARTMENTS.filter(d=>{
      if(filters.department==='kids'||filters.department==='homeware')return d.slug===filters.department;
      if(filters.department==='women'||filters.department==='men')return !['kids','homeware'].includes(d.slug);
      return true;
    });
    departments.forEach(d=>d.categories.filter(c=>!c.parent).forEach(c=>roots.push({value:c.slug,label:c.name})));
    const parent=taxonomy.category(filters.category),parentDepartment=parent&&taxonomy.department(parent.department);
    children=parentDepartment?parentDepartment.categories.filter(c=>c.parent===filters.category).map(c=>({value:c.slug,label:c.name})):[];
  }
  if(categoryList)categoryList.innerHTML=roots.map(item=>{
    const active=filters.category===item.value;
    return '<button type="button" class="app-refine-check-row'+(active?' is-selected':'')+'" data-refine-category="'+appProductEscape(item.value)+'" aria-pressed="'+active+'"><span>'+appProductEscape(item.label)+'</span><span class="app-refine-check-box" aria-hidden="true"><i class="ph-thin ph-check"></i></span></button>';
  }).join('')||'<p class="app-refine-no-options">No categories available</p>';
  if(subAccordion&&subList){
    subAccordion.hidden=false;
    subList.innerHTML=children.length?children.map(item=>{
      const active=filters.subcategory===item.value;
      return '<button type="button" class="app-refine-check-row'+(active?' is-selected':'')+'" data-refine-subcategory="'+appProductEscape(item.value)+'" aria-pressed="'+active+'"><span>'+appProductEscape(item.label)+'</span><span class="app-refine-check-box" aria-hidden="true"><i class="ph-thin ph-check"></i></span></button>';
    }).join(''):'<p class="app-refine-no-options">Choose a category to see subcategories</p>';
  }
  const brands=[...new Set(baseProducts.map(p=>String(p.brand||p.vendorName||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  makeList('app-refine-brands',brands.map(v=>({value:v,label:v})),filters.brands,'brand');
  const sizes=[...new Set(baseProducts.flatMap(p=>Array.isArray(p.sizes)?p.sizes:[]).map(String).filter(v=>v&&v!=='OS'))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  makeList('app-refine-sizes',sizes.map(v=>({value:v,label:v})),filters.sizes,'size');
  const colours=[...new Set(baseProducts.flatMap(p=>(Array.isArray(p.variants)?p.variants:[]).map(v=>String(v.color||v.colour||'').trim())).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  makeList('app-refine-colours',colours.map(v=>({value:v,label:v})),filters.colours,'colour');
  const materials=[...new Set(baseProducts.flatMap(p=>[p.material,p.materials,...(Array.isArray(p.variants)?p.variants.map(v=>v.material||v.materials):[])].flatMap(value=>Array.isArray(value)?value:String(value||'').split(/[,|]/)).map(v=>String(v).trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b));
  makeList('app-refine-materials',materials.map(v=>({value:v,label:v})),filters.materials||[],'material');
  const sortChoices=[['featured','Featured'],['newest','Newest'],['price-low','Price: low to high'],['price-high','Price: high to low']];
  makeList('app-refine-sort',sortChoices.map(([value,label])=>({value,label})),[appShopRefineSortDraft],'sort');
  const setSummary=(id,values)=>{const node=document.getElementById(id);if(node)node.textContent=values.filter(Boolean).join(' · ');};
  const departmentLabels={women:'Women',men:'Men',kids:'Kids',homeware:'Homeware'};
  const categoryLabel=roots.find(item=>item.value===filters.category)?.label;
  const subcategoryLabel=children.find(item=>item.value===filters.subcategory)?.label;
  setSummary('app-refine-department-summary',filters.department==='all'?[]:[departmentLabels[filters.department]||filters.department]);
  setSummary('app-refine-category-summary',categoryLabel?[categoryLabel]:[]);
  setSummary('app-refine-subcategory-summary',subcategoryLabel?[subcategoryLabel]:[]);
  setSummary('app-refine-brand-summary',filters.brands||[]);
  setSummary('app-refine-size-summary',filters.sizes||[]);
  setSummary('app-refine-colour-summary',filters.colours||[]);
  setSummary('app-refine-material-summary',filters.materials||[]);
  setSummary('app-refine-sort-summary',appShopRefineSortDraft==='featured'?[]:[(sortChoices.find(choice=>choice[0]===appShopRefineSortDraft)||[])[1]]);
  const minInput=document.getElementById('app-refine-price-min'),maxInput=document.getElementById('app-refine-price-max'),minRange=document.getElementById('app-refine-price-min-range'),maxRange=document.getElementById('app-refine-price-max-range'),label=document.getElementById('app-refine-price-label');
  const minValue=Math.max(39,Math.min(10000,Number(filters.minPrice)||39)),maxValue=Math.max(minValue,Math.min(10000,Number(filters.maxPrice)||10000));
  if(minInput)minInput.value=String(minValue);if(maxInput)maxInput.value=String(maxValue);
  if(minRange){minRange.min='39';minRange.max='10000';minRange.step='1';minRange.value=String(minValue)}
  if(maxRange){maxRange.min='39';maxRange.max='10000';maxRange.step='1';maxRange.value=String(maxValue)}
  if(label)label.textContent='R'+minValue.toLocaleString('en-ZA')+' – R'+maxValue.toLocaleString('en-ZA');
  appShopRefineUpdateRangeFill();appShopRefineUpdateCount(baseProducts);
}
function appShopRefineUpdateRangeFill(){
  const minRange=document.getElementById('app-refine-price-min-range'),maxRange=document.getElementById('app-refine-price-max-range'),fill=document.getElementById('app-refine-range-fill');
  if(!minRange||!maxRange||!fill)return;
  const min=Number(minRange.min),max=Number(minRange.max),span=max-min,left=((Number(minRange.value)-min)/span)*100,right=((Number(maxRange.value)-min)/span)*100;
  fill.style.left=left+'%';fill.style.width=Math.max(0,right-left)+'%';
}
function appShopRefineUpdateCount(baseProducts) {
  const button=document.getElementById('app-refine-apply');
  if(!button)return;
  const filters=appShopRefineDraft||appShopRefineFilters;
  const count=baseProducts.filter(p=>appShopRefineMatches(p,filters,appShopRefineSortDraft)).length;
  button.textContent='Show '+count+' results';
}
function appShopRefineOpen() {
  const sheet=document.getElementById('app-shop-refine-menu'),backdrop=document.getElementById('app-shop-refine-backdrop');
  if(!sheet||!backdrop)return;
  appShopRefineDraft={...appShopRefineFilters,brands:[...appShopRefineFilters.brands],sizes:[...appShopRefineFilters.sizes],colours:[...appShopRefineFilters.colours],materials:[...(appShopRefineFilters.materials||[])]};
  appShopRefineSortDraft=appShopSortMode;
  appShopRefineSortTouched=false;appShopRefineSortCleared=false;
  appShopRefineRenderChoices(appShopBaseProducts());
  sheet.hidden=false;backdrop.hidden=false;
  requestAnimationFrame(()=>{sheet.classList.add('is-open');backdrop.classList.add('is-visible')});
  document.body.classList.add('app-refine-open');
}
function appShopRefineClose() {
  const sheet=document.getElementById('app-shop-refine-menu'),backdrop=document.getElementById('app-shop-refine-backdrop'),toggle=document.getElementById('app-shop-refine-toggle');
  if(sheet){sheet.classList.remove('is-open');setTimeout(()=>{if(!sheet.classList.contains('is-open'))sheet.hidden=true},260)}
  if(backdrop){backdrop.classList.remove('is-visible');setTimeout(()=>{if(!backdrop.classList.contains('is-visible'))backdrop.hidden=true},260)}
  if(toggle)toggle.setAttribute('aria-expanded','false');
  document.body.classList.remove('app-refine-open');
}
function appShopDate(product) {
  const value = product && product.createdAt;
  if (value && typeof value.toMillis === 'function') return value.toMillis();
  if (value && typeof value.toDate === 'function') return value.toDate().getTime();
  const parsed = Date.parse(value || product.created_at || '');
  return Number.isFinite(parsed) ? parsed : 0;
}
function appShopUpdateSortPill() {
  const label=document.getElementById('app-shop-sort-label');
  if(!label)return;
  const names={featured:'Featured',newest:'Newest','price-low':'Price: low to high','price-high':'Price: high to low'};
  label.textContent=appShopSortWasSelected?(names[appShopSortMode]||'Sort'):'Sort';
  document.querySelectorAll('[data-shop-sort-option]').forEach(option=>{
    const selected=option.dataset.shopSortOption===appShopSortMode;
    option.classList.toggle('is-selected',selected);
    option.setAttribute('aria-pressed',String(selected));
  });
}
function appShopSortOpen() {
  const sheet=document.getElementById('app-shop-sort-menu'),backdrop=document.getElementById('app-shop-sort-backdrop');
  if(!sheet||!backdrop)return;
  appShopUpdateSortPill();sheet.hidden=false;backdrop.hidden=false;
  requestAnimationFrame(()=>{sheet.classList.add('is-open');backdrop.classList.add('is-visible')});
  document.body.classList.add('app-sort-open');
}
function appShopSortClose() {
  const sheet=document.getElementById('app-shop-sort-menu'),backdrop=document.getElementById('app-shop-sort-backdrop');
  if(sheet){sheet.classList.remove('is-open');setTimeout(()=>{if(!sheet.classList.contains('is-open'))sheet.hidden=true},220)}
  if(backdrop){backdrop.classList.remove('is-visible');setTimeout(()=>{if(!backdrop.classList.contains('is-visible'))backdrop.hidden=true},220)}
  document.body.classList.remove('app-sort-open');
}
function appShopRenderProducts() {
  appShopUpdateSortPill();
  const grid = document.getElementById('app-shop-product-grid');
  if (!grid) return;
  const selectedCategory = String(appHomeSelectedCategory || 'all').toLowerCase();
  const baseProducts = appShopBaseProducts();
  appShopRenderCollectionPills(baseProducts);
  // Bring the active category to the leading edge while keeping All, Featured
  // and Filter in the same horizontal scroll track.
  const pillScroll = document.querySelector('.app-shop-pill-scroll');
  const activePill = [...document.querySelectorAll('#app-shop-category-pills .app-shop-category-pill')]
    .find(pill => (pill.dataset.appCategoryFilter || '').split(':').slice(1).join(':') === appShopPillActiveCategory);
  if (pillScroll && activePill) {
    requestAnimationFrame(() => {
      if (!pillScroll.isConnected || !activePill.isConnected) return;
      const scrollRect = pillScroll.getBoundingClientRect();
      const pillRect = activePill.getBoundingClientRect();
      const targetLeft = pillScroll.scrollLeft + pillRect.left - scrollRect.left - 12;
      pillScroll.scrollTo({left:Math.max(0,targetLeft),behavior:'smooth'});
    });
  }
  // Refine sheet choices are rendered when the sheet opens.
  let products = baseProducts.slice();

  if (appShopSubcategoryFilter !== 'all') {
    const parts = appShopSubcategoryFilter.split(':');
    const type = parts[0];
    const slug = parts.slice(1).join(':');
    products = products.filter(product => type === 'department'
      ? appShopProductInDepartment(product, slug)
      : appShopProductInCategory(product, slug));
  }
  if (appShopBrandFilter !== 'all') {
    products = products.filter(product => String(product.brand || product.vendorName || '').trim() === appShopBrandFilter);
  }
  products = products.filter(product => appShopRefineMatches(product, appShopRefineFilters, appShopSortMode));

  if (appShopSortMode === 'newest' || (appShopSortMode === 'featured' && selectedCategory === 'new-in')) {
    products.sort((a,b) => appShopDate(b)-appShopDate(a));
  } else if (appShopSortMode === 'price-low') {
    products.sort((a,b) => (Number(a.salePrice) > 0 && Number(a.salePrice) < Number(a.price) ? Number(a.salePrice) : Number(a.price)) -
      (Number(b.salePrice) > 0 && Number(b.salePrice) < Number(b.price) ? Number(b.salePrice) : Number(b.price)));
  } else if (appShopSortMode === 'price-high') {
    products.sort((a,b) => (Number(b.salePrice) > 0 && Number(b.salePrice) < Number(b.price) ? Number(b.salePrice) : Number(b.price)) -
      (Number(a.salePrice) > 0 && Number(a.salePrice) < Number(a.price) ? Number(a.salePrice) : Number(a.price)));
  }

  if (!products.length) {
    grid.innerHTML = '<p class="app-new-in-empty">No products available in this collection yet.</p>';
    return;
  }
  grid.innerHTML = products.map(product => {
    const regular = Number(product.price) || 0;
    const salePrice = Number(product.salePrice);
    const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regular;
    const badge = Number(product.stock) <= 0 ? 'Sold out' : (sale ? 'Sale' : '');
    const image = appProductImages(product)[0] || product.imageUrl || '';
    const price = sale
      ? '<span class="app-new-in-sale-price">R' + appFormatPriceAmount(salePrice) + '</span><span class="app-new-in-old-price">R' + appFormatPriceAmount(regular) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regular, salePrice) + '</span>'
      : '<span>R' + appFormatPriceAmount(regular) + '</span>';
    return '<article class="app-new-in-card' + (Number(product.stock) <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + appProductEscape(product.id) + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(product.name || product.title || 'Product') + '">' +
      '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + badge + '</span>' : '') + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(product.name || product.title || 'Product') + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
      '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(product.brand || product.vendorName || '')) + '</div>' +
      '<div class="app-new-in-name">' + appProductEscape(appDisplayProductCardName(product)) + '</div>' +
      '<div class="app-new-in-price">' + price + '</div></article>';
  }).join('');
}
const appShopPillBar = document.querySelector('.app-shop-pill-bar');
if (appShopPillBar) {
  appShopPillBar.addEventListener('click', event => {
    const sortToggle=event.target.closest('#app-shop-sort-toggle');
    if(sortToggle){appShopSortOpen();sortToggle.setAttribute('aria-expanded','true');return;}
    const refineToggle=event.target.closest('#app-shop-refine-toggle');
    if(refineToggle){appShopRefineOpen();refineToggle.setAttribute('aria-expanded','true');return;}
    const categoryChoice=event.target.closest('[data-app-category-filter]');
    if(categoryChoice){
      const selected=categoryChoice.dataset.appCategoryFilter||'all';
      if(selected==='all')appShopRestorePillState('all','all',true);
      else{const parts=selected.split(':'),type=parts[0],slug=parts.slice(1).join(':');if(type==='department')appShopRestorePillState(slug,slug,true);else{const root=appHomeSelectedCategory;const nextRoot=(['all','sale','new-in','women','men'].includes(root)||root==='all')?slug:root;appShopRestorePillState(nextRoot,slug,true);}}
    }
  });
}
const sortSheet=document.getElementById('app-shop-sort-menu');
const sortBackdrop=document.getElementById('app-shop-sort-backdrop');
const sortClose=()=>{appShopSortClose();document.getElementById('app-shop-sort-toggle')?.setAttribute('aria-expanded','false');};
document.getElementById('app-shop-sort-close')?.addEventListener('click',sortClose);
sortBackdrop?.addEventListener('click',sortClose);
sortSheet?.addEventListener('click',event=>{
  const option=event.target.closest('[data-shop-sort-option]');if(!option)return;
  appShopSortMode=option.dataset.shopSortOption;appShopSortWasSelected=true;
  appShopSortClose();document.getElementById('app-shop-sort-toggle')?.setAttribute('aria-expanded','false');
  appShopRenderProducts();
});
const refineSheet=document.getElementById('app-shop-refine-menu');
const refineBackdrop=document.getElementById('app-shop-refine-backdrop');
const refineClose=()=>appShopRefineClose();
document.getElementById('app-shop-refine-close')?.addEventListener('click',refineClose);
refineBackdrop?.addEventListener('click',refineClose);
refineSheet?.addEventListener('click',event=>{
  const department=event.target.closest('[data-refine-department]');
  if(department){const selected=department.dataset.refineDepartment;appShopRefineDraft.department=appShopRefineDraft.department===selected?'all':selected;appShopRefineDraft.category='all';appShopRefineDraft.subcategory='all';appShopRefineRenderChoices(appShopBaseProducts());return;}
  const category=event.target.closest('[data-refine-category]');
  if(category){const selected=category.dataset.refineCategory;appShopRefineDraft.category=appShopRefineDraft.category===selected?'all':selected;appShopRefineDraft.subcategory='all';appShopRefineRenderChoices(appShopBaseProducts());return;}
  const subcategory=event.target.closest('[data-refine-subcategory]');
  if(subcategory){const selected=subcategory.dataset.refineSubcategory;appShopRefineDraft.subcategory=appShopRefineDraft.subcategory===selected?'all':selected;appShopRefineRenderChoices(appShopBaseProducts());return;}
  const choice=event.target.closest('[data-refine-brand],[data-refine-size],[data-refine-colour],[data-refine-material],[data-refine-sort]');
  if(choice){
    const attr=choice.hasAttribute('data-refine-brand')?'brands':choice.hasAttribute('data-refine-size')?'sizes':choice.hasAttribute('data-refine-colour')?'colours':choice.hasAttribute('data-refine-material')?'materials':'sort';
    const dataKey=attr==='brands'?'brand':attr==='sizes'?'size':attr==='colours'?'colour':attr==='materials'?'material':'sort',value=choice.getAttribute('data-refine-'+dataKey);
    if(attr==='sort'){appShopRefineSortDraft=value;appShopRefineSortTouched=true;appShopRefineSortCleared=false;}
    else{const list=appShopRefineDraft[attr]||(appShopRefineDraft[attr]=[]),index=list.indexOf(value);if(index>=0)list.splice(index,1);else list.push(value);}
    appShopRefineRenderChoices(appShopBaseProducts());return;
  }
});
const syncRefinePrice=(source)=>{
  const minInput=document.getElementById('app-refine-price-min'),maxInput=document.getElementById('app-refine-price-max'),minRange=document.getElementById('app-refine-price-min-range'),maxRange=document.getElementById('app-refine-price-max-range');
  let min=Math.max(39,Math.min(10000,Math.round(Number(minInput.value)||89))),max=Math.max(39,Math.min(10000,Math.round(Number(maxInput.value)||10000)));
  if(min>max){if(source==='min')max=min;else min=max;}
  minInput.value=String(min);maxInput.value=String(max);minRange.value=String(min);maxRange.value=String(max);
  appShopRefineDraft.minPrice=String(min);appShopRefineDraft.maxPrice=String(max);
  const label=document.getElementById('app-refine-price-label');if(label)label.textContent='R'+min.toLocaleString('en-ZA')+' – R'+max.toLocaleString('en-ZA');
  appShopRefineUpdateRangeFill();appShopRefineUpdateCount(appShopBaseProducts());
};
['app-refine-price-min','app-refine-price-max'].forEach(id=>document.getElementById(id)?.addEventListener('change',()=>syncRefinePrice(id.endsWith('min')?'min':'max')));
['app-refine-price-min-range','app-refine-price-max-range'].forEach(id=>document.getElementById(id)?.addEventListener('input',()=>{
  const minRange=document.getElementById('app-refine-price-min-range'),maxRange=document.getElementById('app-refine-price-max-range');
  if(Number(minRange.value)>Number(maxRange.value)){if(id.endsWith('min-range'))maxRange.value=minRange.value;else minRange.value=maxRange.value;}
  document.getElementById('app-refine-price-min').value=minRange.value;document.getElementById('app-refine-price-max').value=maxRange.value;
  appShopRefineDraft.minPrice=minRange.value;appShopRefineDraft.maxPrice=maxRange.value;
  const label=document.getElementById('app-refine-price-label');if(label)label.textContent='R'+Number(minRange.value).toLocaleString('en-ZA')+' – R'+Number(maxRange.value).toLocaleString('en-ZA');
  appShopRefineUpdateRangeFill();appShopRefineUpdateCount(appShopBaseProducts());
}));
document.getElementById('app-refine-clear')?.addEventListener('click',()=>{
  appShopRefineDraft={department:'all',category:'all',subcategory:'all',brands:[],sizes:[],colours:[],materials:[],minPrice:'39',maxPrice:'10000'};
  appShopRefineSortDraft='featured';appShopRefineSortTouched=true;appShopRefineSortCleared=true;appShopRefineRenderChoices(appShopBaseProducts());
});
document.getElementById('app-refine-apply')?.addEventListener('click',()=>{
  appShopRefineFilters={...appShopRefineDraft,brands:[...appShopRefineDraft.brands],sizes:[...appShopRefineDraft.sizes],colours:[...appShopRefineDraft.colours],materials:[...(appShopRefineDraft.materials||[])]};
  appShopSortMode=appShopRefineSortDraft; if(appShopRefineSortTouched)appShopSortWasSelected=!appShopRefineSortCleared; appShopBrandFilter='all';
  appShopRefineClose();appShopRenderProducts();
});
const refineDrag=document.getElementById('app-shop-refine-drag-zone');
if(refineDrag&&refineSheet){
  let startY=0,currentY=0,dragging=false;
  refineDrag.addEventListener('pointerdown',event=>{startY=event.clientY;currentY=startY;dragging=true;refineSheet.classList.add('is-dragging');refineDrag.setPointerCapture(event.pointerId)});
  refineDrag.addEventListener('pointermove',event=>{if(!dragging)return;currentY=event.clientY;const delta=Math.max(0,currentY-startY);refineSheet.style.setProperty('--refine-drag-y',delta+'px')});
  const finish=()=>{if(!dragging)return;dragging=false;refineSheet.classList.remove('is-dragging');const delta=currentY-startY;refineSheet.style.removeProperty('--refine-drag-y');if(delta>100)appShopRefineClose()};
  refineDrag.addEventListener('pointerup',finish);refineDrag.addEventListener('pointercancel',finish);
}
// Handle product selection directly inside the All Products collection grid.
// Keep wishlist taps independent from opening the product detail screen.
const appShopProductGrid = document.getElementById('app-shop-product-grid');
if (appShopProductGrid) {
  appShopProductGrid.addEventListener('click', event => {
    const card = event.target.closest('.app-new-in-card[data-product-id]');
    if (!card || !appShopProductGrid.contains(card) || event.target.closest('.app-new-in-wishlist')) return;
    event.preventDefault();
    event.stopPropagation();
    appOpenProduct(card.dataset.productId);
  });
  appShopProductGrid.addEventListener('keydown', event => {
    const card = event.target.closest('.app-new-in-card[data-product-id]');
    if (!card || !appShopProductGrid.contains(card) || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    event.stopPropagation();
    appOpenProduct(card.dataset.productId);
  });
}
function appRenderHomeProductSections() {
  const sectionIds = [
    'app-bestsellers-track',
    'app-shop-clothing-track',
    'app-shop-accessories-track',
    'app-based-on-habits-track',
    'app-shop-kids-track',
    'app-shop-skincare-track',
    'app-shop-makeup-track'
  ];
  if (!appShopProducts.length) return;
  const escape = value => appProductEscape(value == null ? '' : value);
  const renderCard = product => {
    const id = String(product.id || '');
    const name = product.name || product.title || 'Product';
    const regular = Number(product.price) || 0;
    const salePrice = Number(product.salePrice);
    const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regular;
    const badge = Number(product.stock) <= 0 ? 'Sold out' : (sale ? 'Sale' : '');
    const image = appProductImages(product)[0] || product.imageUrl || '';
    const price = sale
      ? '<span class="app-new-in-sale-price">R' + escape(appFormatPriceAmount(salePrice)) + '</span><span class="app-new-in-old-price">R' + escape(appFormatPriceAmount(regular)) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regular, salePrice) + '</span>'
      : '<span>R' + escape(appFormatPriceAmount(regular)) + '</span>';
    return '<article class="app-new-in-card' + (Number(product.stock) <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + escape(id) + '" role="button" tabindex="0" aria-label="View ' + escape(name) + '">' +
      '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + badge + '</span>' : '') + (image ? '<img src="' + escape(image) + '" alt="' + escape(name) + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
      '<div class="app-new-in-brand">' + escape(appFormatBrandName(product.brand || product.vendorName || '')) + '</div>' +
      '<div class="app-new-in-name">' + escape(name) + '</div>' +
      '<div class="app-new-in-price">' + price + '</div></article>';
  };
  const cards = appShopProducts.map(renderCard).join('');
  sectionIds.forEach(id => {
    const track = document.getElementById(id);
    if (track) track.innerHTML = cards;
  });
  const homewareTrack = document.getElementById('app-shop-homeware-track');
  if (homewareTrack) {
    const homewareProducts = appShopProducts.filter(product => appShopProductInDepartment(product, 'homeware'));
    homewareTrack.innerHTML = homewareProducts.length
      ? homewareProducts.map(renderCard).join('')
      : '<p class="app-new-in-empty">Homeware products will appear here.</p>';
  }
  appInitHomeProductRailProgress();
}
async function appShopLoadProducts() {
  if (appShopLoaded) return Promise.resolve();
  if (appShopLoading) return appShopLoading;
  const grid = document.getElementById('app-shop-product-grid');
  appShopLoading = appProductDb.collection('products').where('status', '==', 'active').get()
    .then(snapshot => {
      appShopProducts.splice(0, appShopProducts.length, ...snapshot.docs.map(doc => Object.assign({id:doc.id}, doc.data())));
      appShopProducts.forEach(product => appProductCache.set(String(product.id), product));
      const brands = [...new Set(appShopProducts.map(p => String(p.brand || p.vendorName || '').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
      const categories = [...new Set(appShopProducts.map(p => String(p.category || p.department || '').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
      const brandSelect = document.getElementById('app-shop-brand-filter');
      const categorySelect = document.getElementById('app-shop-category-filter');
      if (brandSelect) brandSelect.innerHTML = '<option value="all">All brands</option>' + brands.map(v=>'<option value="' + appProductEscape(v) + '">' + appProductEscape(v) + '</option>').join('');
      if (categorySelect) categorySelect.innerHTML = '<option value="all">All categories</option>' + categories.map(v=>'<option value="' + appProductEscape(v) + '">' + appProductEscape(v) + '</option>').join('');
      appShopLoaded = true;
      appShopRenderProducts();
      appRenderFavoriteProducts();
      appRenderHomeProductSections();
      appRenderBrandProductSliders();
    })
    .catch(error => {
      if (grid) grid.innerHTML = '<p class="app-new-in-empty">Products are temporarily unavailable.</p>';
      console.warn('[APP SHOP] Could not load products:', error.message);
    })
    .finally(() => { appShopLoading = null; });
  return appShopLoading;
}
// Wishlist account sync mirrors the main website's customers/{uid}.wishlist behaviour.
let appWishlistSyncedUid = null;
let appWishlistSyncInProgress = false;

function appSyncWishlistToAccount() {
  const user = appAuth.currentUser;
  if (!user || user.isAnonymous || appWishlistSyncInProgress) return;
  appProductDb.collection('customers').doc(user.uid).set({
    wishlist: [...appWishlistProductIds],
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }, {merge:true}).catch(error => {
    console.warn('[APP WISHLIST] Could not save to account:', error.message);
  });
}

async function appSyncWishlistOnLogin(uid) {
  if (!uid || appWishlistSyncedUid === uid || appWishlistSyncInProgress) return;
  appWishlistSyncInProgress = true;
  try {
    await appShopLoadProducts();
    const customerRef = appProductDb.collection('customers').doc(uid);
    const customerSnapshot = await customerRef.get();
    const remoteIds = customerSnapshot.exists && Array.isArray(customerSnapshot.data().wishlist)
      ? customerSnapshot.data().wishlist.map(String).filter(Boolean)
      : [];
    const localIds = [...appWishlistProductIds];
    const mergedIds = [...new Set(remoteIds.concat(localIds))];
    appWishlistProductIds = new Set(mergedIds);
    try { localStorage.setItem(appWishlistStorageKey, JSON.stringify(mergedIds)); } catch (error) {}
    appWishlistSyncedUid = uid;
    if (mergedIds.length !== remoteIds.length) {
      await customerRef.set({
        wishlist: mergedIds,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, {merge:true});
    }
    appUpdateWishlistIndicator();
    appUpdateWishlistCardIndicators();
    appRenderFavoriteProducts();
  } catch (error) {
    console.warn('[APP WISHLIST] Could not sync with account:', error.message);
  } finally {
    appWishlistSyncInProgress = false;
  }
}

function appClearWishlistOnLogout() {
  if (!appWishlistSyncedUid) return;
  appWishlistSyncedUid = null;
  appWishlistProductIds = new Set();
  try { localStorage.setItem(appWishlistStorageKey, '[]'); } catch (error) {}
  appUpdateWishlistIndicator();
  appUpdateWishlistCardIndicators();
  appRenderFavoriteProducts();
}

// Account tab: the guest screen (sign in / create account) or the signed-in
// one. Removed with the old launch screen on 9 Dec while the Account tab
// still called it, so opening Account threw and stopped the rest of the tab
// switch (signed-in customers saw the guest screen).
function appRenderAccountPage() {
  const guest = document.getElementById('app-account-guest');
  const signedIn = document.getElementById('app-account-signed-in');
  if (!guest || !signedIn) return;
  const user = appAuth.currentUser;
  const isSignedIn = !!(user && !user.isAnonymous);
  guest.hidden = isSignedIn;
  signedIn.hidden = !isSignedIn;
  const name = user && (user.displayName || user.email || '');
  const label = document.getElementById('app-account-signed-in-label');
  if (label) label.textContent = name ? 'Signed in as ' + name : 'Your JANEDORE account';
  appRenderVerifyNote(user, isSignedIn);
  ['app-account-cover', 'app-account-cover-signed-in'].forEach(id => {
    const cover = document.getElementById(id);
    if (!cover || cover.dataset.imageApplied) return;
    try {
      const image = localStorage.getItem('janedore_app_welcome_image');
      if (image && /^https:\/\//i.test(image)) cover.style.backgroundImage = 'url("' + image.replace(/["\\]/g, '') + '")';
    } catch (_) {}
    cover.dataset.imageApplied = 'true';
  });
}

// Email confirmation reminder on the Account tab. Only email and password
// accounts need it (Google has already confirmed the address). Shopping and
// checkout are never blocked; confirming only unlocks guest orders placed
// with the same email (firestore.rules).
// Sends the "confirm your email" email from Janedore's own email (server.js),
// so it matches our other emails and links to our domain. Falls back to
// Firebase's own email if the server can't send it.
async function appRequestVerificationEmail(user, source) {
  try {
    const res = await fetch('/api/auth/send-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + await user.getIdToken() },
      body: JSON.stringify({ source: source || 'app' })
    });
    if (res.ok) return;
    if (res.status === 429) {
      const data = await res.json().catch(() => ({}));
      const error = new Error(data.error || 'Too many requests');
      error.code = 'auth/too-many-requests';
      throw error;
    }
  } catch (error) {
    if (error && error.code === 'auth/too-many-requests') throw error;
  }
  return user.sendEmailVerification();
}
function appNeedsEmailVerify(user) {
  return !!(user && !user.isAnonymous && !user.emailVerified && user.email &&
    (user.providerData || []).some(p => p && p.providerId === 'password'));
}
function appRenderVerifyNote(user, isSignedIn) {
  const note = document.getElementById('app-account-verify');
  if (!note) return;
  const show = isSignedIn && appNeedsEmailVerify(user);
  note.hidden = !show;
  if (!show) return;
  const email = note.querySelector('[data-verify-email]');
  if (email) email.textContent = user.email;
}
// Checks again whenever the Account tab is shown or the app comes back to
// the front, so the reminder goes away once the link has been tapped.
var appVerifyCheckAt = 0;
async function appRefreshEmailVerified() {
  const user = appAuth.currentUser;
  if (!appNeedsEmailVerify(user) || Date.now() - appVerifyCheckAt < 5000) return;
  appVerifyCheckAt = Date.now();
  try { await user.reload(); } catch (_) { return; }
  if (appAuth.currentUser !== user) return;
  if (user.emailVerified) await user.getIdToken(true).catch(() => {});
  appRenderAccountPage();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) appRefreshEmailVerified(); });
document.addEventListener('click', event => {
  const button = event.target.closest('[data-verify-resend]');
  if (!button) return;
  const user = appAuth.currentUser;
  if (!user) return;
  button.disabled = true;
  appRequestVerificationEmail(user).then(() => {
    button.textContent = 'Email sent';
  }).catch(error => {
    button.disabled = false;
    button.textContent = error && error.code === 'auth/too-many-requests' ? 'Try again in a few minutes' : 'Resend email';
  });
});

appAuth.onAuthStateChanged(user => {
  appAddressBookCache = null;
  appCheckoutSavedChoice = '';
  if (typeof appCheckoutActive !== 'undefined' && appCheckoutActive && appCheckoutStep === 2) appCheckoutRender();
  if (user && !user.isAnonymous) appSyncWishlistOnLogin(user.uid);
  else appClearWishlistOnLogout();
  appRenderAccountPage();
});

// Load the shared active product catalogue so each discovered brand can show its own products.
appShopLoadProducts();
function appOpenHomeCollection(category, pushHistory = true, browseOptions = {}) {
  appShopBrowseGender = browseOptions.gender || 'all';
  appShopCollectionTitleOverride = browseOptions.collectionTitle || '';
  appHomeSelectedCategory = category || 'all';
  appShopPillActiveCategory = appHomeSelectedCategory;
  appShopSubcategoryFilter = 'all';
  appShopBrandFilter = 'all';
  appShopSortMode = browseOptions.sortMode || 'featured';
  const collectionName = document.getElementById('app-shop-collection-name');
  if (collectionName) {
    const key = String(appHomeSelectedCategory).toLowerCase();
    const labels = {'all':'all products','new-in':'new in','sale':'sale','gift-cards':'gift cards','parfum':'fragrances','jewelry':'jewellery'};
    const label = labels[key] || (window.JDTaxonomy ? window.JDTaxonomy.label(key) : key.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()));
    collectionName.textContent = appShopCollectionTitleOverride || label;
    const searchHint = collectionName.closest('.app-shop-search-hint');
    if (searchHint) searchHint.setAttribute('aria-label', 'Search ' + label);
  }
  if (appProductView && !appProductView.hidden) appProductView.hidden = true;
  // Preserve the exact Shop directory that launched this collection.
  const shopDirectoryReturnKey = appActiveTab === 'Shop' && document.body.classList.contains('app-shop-browse-open')
    ? appShopDirectoryKey
    : '';
  // The directory is now the parent of the collection, not the foreground
  // page. Keep its key in appCollectionReturn and clear its visible-state flag.
  document.body.classList.remove('app-shop-browse-open','app-shop-brands-open');
  appSaveCurrentTabMemory();
  const sourceMemory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
  appCollectionReturn = {
    tabName: appActiveTab,
    memory: {...sourceMemory},
    shopDirectoryKey: shopDirectoryReturnKey
  };
  const collectionPage = document.getElementById('app-shop-page');
  if (!collectionPage) return;
  tabViews.forEach(view => { view.hidden = true; });
  collectionPage.hidden = false;
  const appHeader = document.querySelector('.app-header');
  if (appHeader) appHeader.hidden = true;
  appCollectionMemory.type = 'all-products';
  appCollectionMemory.category = appHomeSelectedCategory;
  appCollectionMemory.scrollY = 0;
  if (appActiveTab === 'Home') appHomeScreen = 'collection';
  const tabMemory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
  tabMemory.screen = 'collection';
  tabMemory.collectionScrollY = 0;
  tabMemory.collectionState = {
    category:appHomeSelectedCategory,
    activeCategory:appShopPillActiveCategory,
    gender:appShopBrowseGender,
    title:appShopCollectionTitleOverride,
    sortMode:appShopSortMode,
    subcategoryFilter:appShopSubcategoryFilter,
    brandFilter:appShopBrandFilter,
    refineFilters:{...appShopRefineFilters},
    returnPage:appCollectionReturn ? {...appCollectionReturn} : null
  };
  appTabMemories.set(appActiveTab,tabMemory);
  appPersistScrollMemories();
  if (pushHistory) {
    history.pushState(
      {appCollection:true, category:appHomeSelectedCategory, activeCategory:appShopPillActiveCategory, gender:appShopBrowseGender, sortMode:appShopSortMode},
      '',
      location.pathname + location.search + '#collection/' + encodeURIComponent(appHomeSelectedCategory)
    );
  }
  appShopLoadProducts();
  appShopRenderProducts();
  appRestoreScrollPosition(0);
}
function appRestoreCollectionReturn() {
  const destination = appCollectionReturn;
  appCollectionReturn = null;
  if (destination && destination.shopDirectoryKey) {
    // Replace the collection entry with its exact parent directory. This makes
    // the next Back action return to the Shop root, without skipping a level.
    const key = destination.shopDirectoryKey;
    // Restore the Shop root first so the collection view is actually hidden.
    appShowTabPage('Shop');
    history.replaceState(
      {appShopDirectory:true,key},
      '',
      location.pathname + location.search + '#shop/' + encodeURIComponent(key)
    );
    appOpenShopDirectory(key, false);
    return;
  }
  if (!destination || !destination.tabName) {
    appShowTabPage(appActiveTab || 'Home');
    return;
  }
  // Restore the page that opened this collection, not a hard-coded Home screen.
  appTabMemories.set(destination.tabName, {...destination.memory});
  const destinationButton = navItems.find(item => item.dataset.tab === destination.tabName);
  if (destinationButton) appSelectNavigationTab(destination.tabName, destinationButton);
  appShowTabPage(destination.tabName);
}
document.getElementById('app-shop-collection-back')?.addEventListener('click', () => {
  if (appCollectionReturn && appCollectionReturn.shopDirectoryKey) {
    appRestoreCollectionReturn();
    return;
  }
  if (history.state && history.state.appCollection) {
    history.back();
    return;
  }
  appRestoreCollectionReturn();
});

// Curated Shop directories. New In uses category groupings and sorts selected collections newest-first.
const appShopBrowseMenus = {
  'new-in':[
    ['All','new-in','all'],['Women','new-in','women'],['Men','new-in','men'],['Kids','kids','all'],
    ['Clothing','clothing','all'],['Shoes','shoes','all'],['Bags','bags','all'],['Accessories','accessories','all'],
    ['Jewellery','jewelry','all'],['Beauty','beauty','all'],['Fragrances','parfum','all'],['Homeware','homeware','all']
  ],
  women:[
    ['All','all','women'],['Clothing','clothing','women'],['Shoes','shoes','women'],['Bags','bags','women'],
    ['Accessories','accessories','women'],['Jewellery','jewelry','women'],['Beauty','beauty','women'],
    ['Fragrances','parfum','women'],['Activewear','activewear','women'],['Streetwear','streetwear','women']
  ],
  men:[
    ['All','all','men'],['Clothing','clothing','men'],['Shoes','shoes','men'],['Bags','bags','men'],
    ['Accessories','accessories','men'],['Jewellery','jewelry','men'],['Fragrances','parfum','men'],
    ['Activewear','activewear','men'],['Streetwear','streetwear','men']
  ],
  kids:[
    ['All','kids','all'],['Girls','girls','all'],['Boys','boys','all'],['Baby','baby','all'],
    ['Shoes','kids-shoes','all'],['Accessories','kids-accessories','all'],['Care','kids-care','all'],
    ['Nursery','nursery','all'],['Toys & play','toys-play','all']
  ],
  homeware:[['All','homeware','all'],['Tableware','tableware','all'],['Drinkware','drinkware','all'],['Kitchen','kitchen','all'],['Candles','candles','all'],['Home fragrance','home-fragrance','all'],['Décor','decor','all'],['Bedding','bedding','all'],['Bath & towels','bath','all'],['Cushions & throws','cushions','all'],['Lighting','lighting','all'],['Wall art','wall-art','all'],['Storage','storage','all']],
  shoes:[['All','shoes','all'],['Sneakers','sneakers','all'],['Heels','heels','all'],['Flats','flats','all'],['Boots','boots','all'],['Sandals','sandals','all'],['Slides','slides','all'],['Wedges','wedges','all'],['Loafers','loafers','all'],['Formal shoes','formal-shoes','all'],['Sports shoes','sports-shoes','all'],['Flip-flops','flip-flops','all']],
  bags:[['All','bags','all'],['Handbags','handbags','all'],['Shoulder bags','shoulder-bags','all'],['Crossbody bags','crossbody-bags','all'],['Tote bags','tote-bags','all'],['Clutches','clutches','all'],['Backpacks','backpacks','all'],['Travel bags','travel-bags','all'],['Laptop bags','laptop-bags','all']],
  accessories:[['All','accessories','all'],['Jewellery','jewelry','all'],['Sunglasses','sunglasses','all'],['Belts','belts','all'],['Hats & caps','hats','all'],['Scarves','scarves','all'],['Hair accessories','hair-accessories','all'],['Wallets & purses','wallets','all'],['Watches','watches','all']],
  jewelry:[['All','jewelry','all'],['Earrings','earrings','all'],['Necklaces','necklaces','all'],['Rings','rings','all'],['Bracelets','bracelets','all'],['Bangles','bangles','all'],['Anklets','anklets','all'],['Jewellery sets','jewelry-sets','all']],
  beauty:[['All','beauty','all'],['Fragrance','parfum','all'],['Skincare','skincare','all'],['Makeup','makeup','all'],['Hair care','hair-care','all'],['Bath & body','bath-body','all'],['Nails','nails','all'],['Beauty tools','beauty-tools','all']],
  parfum:[['All','parfum','all'],['Perfume','perfume','all'],['Body mists','body-mists','all'],['Home fragrance','home-fragrance','all']],
  lifestyle:[['All','lifestyle','all'],['Travel','travel','all'],['Wellness','wellness','all'],['Tech accessories','tech-accessories','all'],['Leisure','leisure','all']],
  activewear:[['All','activewear','all'],['Leggings','leggings','all'],['Joggers','joggers','all'],['Tops','tops','all'],['Sports shoes','sports-shoes','all']],
  streetwear:[['All','streetwear','all'],['T-shirts','t-shirts','all'],['Jeans','jeans','all'],['Joggers','joggers','all'],['Knitwear','knitwear','all'],['Jackets','jackets','all'],['Sneakers','sneakers','all'],['Hats & caps','hats','all']]
};
function appBuildShopBrowseDirectoryHTML(key) {
  const items = appShopBrowseMenus[key] || [];
  const sortMode = key === 'new-in' ? 'newest' : 'featured';
  if (!items.length) return '<p class="app-brands-loading">No categories are available.</p>';
  return '<div class="app-brands-az-list app-shop-browse-list"><ul>' + items.map(([label,slug,gender]) =>
    '<li><button type="button" data-shop-collection="' + appBrandEscape(slug) + '" data-shop-gender="' + appBrandEscape(gender || 'all') + '" data-shop-sort="' + sortMode + '" data-shop-label="' + appBrandEscape(label) + '"><span>' + appBrandEscape(label) + '</span><i class="ph-thin ph-caret-right app-brands-az-chevron" aria-hidden="true"></i></button></li>'
  ).join('') + '</ul></div>';
}
function appOpenShopDirectory(key, pushHistory = true) {
  const grid = document.querySelector('.app-shop-category-grid');
  const brandsDirectory = document.getElementById('app-shop-brands-directory');
  const browseDirectory = document.getElementById('app-shop-browse-directory');
  if (!grid || !browseDirectory) return;
  appShopDirectoryKey = key;
  const shopMemory = appTabMemories.get('Shop') || appDefaultTabMemory();
  shopMemory.screen = 'browse-directory';
  shopMemory.directoryKey = key;
  shopMemory.scrollY = 0;
  appTabMemories.set('Shop', shopMemory);
  grid.hidden = true;
  if (brandsDirectory) brandsDirectory.hidden = true;
  browseDirectory.hidden = false;
  browseDirectory.innerHTML = appBuildShopBrowseDirectoryHTML(key);
  document.body.classList.remove('app-shop-brands-open');
  document.body.classList.add('app-shop-browse-open');
  appUpdateHeaderTitle('Shop');
  if (pushHistory) history.pushState({appShopDirectory:true,key}, '', location.pathname + location.search + '#shop/' + encodeURIComponent(key));
  window.scrollTo({top:0,behavior:'instant'});
}
function appCloseShopDirectory() {
  const grid = document.querySelector('.app-shop-category-grid');
  const browseDirectory = document.getElementById('app-shop-browse-directory');
  if (grid) grid.hidden = false;
  if (browseDirectory) browseDirectory.hidden = true;
  document.body.classList.remove('app-shop-browse-open');
  appShopDirectoryKey = '';
  const shopMemory = appTabMemories.get('Shop') || appDefaultTabMemory();
  shopMemory.screen = 'tab';
  shopMemory.directoryKey = '';
  shopMemory.scrollY = 0;
  appTabMemories.set('Shop', shopMemory);
  appUpdateHeaderTitle('Shop');
  window.scrollTo({top:0,behavior:'instant'});
}

// Every Shop tile opens a directory or a direct destination. Brands keeps its A–Z directory.
document.querySelector('.app-shop-category-grid')?.addEventListener('click', event => {
  const tile = event.target.closest('.app-shop-category-tile, .app-shop-sale-tile, .app-shop-scent-tile, .app-shop-gift-cards');
  if (!tile) return;
  if (tile.classList.contains('app-shop-brands-tile')) return;
  const label = tile.querySelector('span')?.textContent?.trim() || tile.textContent.trim();
  const key = ({'New In':'new-in','Women':'women','Men':'men','Kids':'kids','Homeware':'homeware','Shoes':'shoes','Bags':'bags','Accessories':'accessories','Jewellery':'jewelry','Beauty':'beauty','Fragrances':'parfum','Lifestyle':'lifestyle','Activewear':'activewear','Streetwear':'streetwear','Offers':'sale','Gift Cards':'gift-cards'})[label];
  if (!key) return;
  event.preventDefault();
  if (appShopBrowseMenus[key]) appOpenShopDirectory(key);
  else appOpenHomeCollection(key);
});


async function appHandleProductBrandShare() {
  const product = appCurrentProduct;
  if (!product || !product.id) return;
  const productName = product.name || product.title || 'Product';
  const productUrl = new URL(window.location.href);
  productUrl.hash = 'product/' + encodeURIComponent(String(product.id));
  const shareData = {
    title: productName + ' | JANEDORE',
    text: 'Check out ' + productName + ' on JANEDORE.',
    url: productUrl.href
  };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') return;
    }
  }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(productUrl.href);
    } else {
      const temporaryInput = document.createElement('textarea');
      temporaryInput.value = productUrl.href;
      temporaryInput.setAttribute('readonly', '');
      temporaryInput.style.position = 'fixed';
      temporaryInput.style.opacity = '0';
      document.body.appendChild(temporaryInput);
      temporaryInput.select();
      const copied = document.execCommand('copy');
      temporaryInput.remove();
      if (!copied) throw new Error('Clipboard copy was unavailable');
    }
    if (typeof appShowAddedToast === 'function') appShowAddedToast('Product link copied', 'ph-check-circle');
    else window.alert('Product link copied: ' + productUrl.href);
  } catch (error) {
    window.prompt('Copy this product link:', productUrl.href);
  }
}
document.getElementById('app-product-brand-share')?.addEventListener('click', appHandleProductBrandShare);
document.getElementById('app-product-wishlist')?.addEventListener('click', event => {
  event.preventDefault();
  event.stopPropagation();
  const productId = appCurrentProduct && appCurrentProduct.id;
  if (productId) appToggleWishlistProduct(productId);
});

document.getElementById('app-product-search-back')?.addEventListener('click', () => appProductClose());

function appSetProductActionsTrigger() {}
function appSyncProductActionsTrigger() {}
function appCloseProductActionsMenu() {}
const appProductReviewsCache = new Map();
let appRenderedProductId = '';
let appCurrentProduct = null;

let appSelectedVariant = 0;
let appGalleryImages = [];

function appProductEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function appFormatBrandName(value) {
  return appFormatBrandDisplayName(value);
}
function appProductFormatMultiline(value) {
  let source = String(value == null ? '' : value).trim();
  if (!source) return '';

  // Product descriptions may already contain HTML, or may contain HTML
  // that was entity-escaped before it reached the app prototype.
  let parsed = null;
  for (let pass = 0; pass < 3; pass++) {
    parsed = new DOMParser().parseFromString(source, 'text/html');
    const decoded = parsed.body.textContent || '';
    if (parsed.body.childElementCount || decoded === source || !/<\/?(?:p|br|strong|b|em|i|u|ul|ol|li|h[2-4]|blockquote)\b[^>]*>/i.test(decoded)) break;
    source = decoded;
  }

  const allowed = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4', 'BLOCKQUOTE']);
  const blocked = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE']);
  const cleanNode = node => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.nodeValue || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE || blocked.has(node.tagName)) return null;
    const children = Array.from(node.childNodes).map(cleanNode).filter(Boolean);
    if (!allowed.has(node.tagName)) {
      const fragment = document.createDocumentFragment();
      children.forEach(child => fragment.appendChild(child));
      return fragment;
    }
    const clean = document.createElement(node.tagName.toLowerCase());
    children.forEach(child => clean.appendChild(child));
    return clean;
  };

  const container = document.createElement('div');
  Array.from(parsed.body.childNodes).map(cleanNode).filter(Boolean)
    .forEach(node => container.appendChild(node));

  // Plain-text descriptions remain plain text, with their line breaks kept.
  if (!container.querySelector('*')) {
    const paragraph = document.createElement('p');
    String(container.textContent || '').split(/\r?\n/).forEach((line, index) => {
      if (index) paragraph.appendChild(document.createElement('br'));
      paragraph.appendChild(document.createTextNode(line));
    });
    container.replaceChildren(paragraph);
  }
  return container.innerHTML;
}

let appReviewItems = [];
let appReviewSort = 'newest';
let appReviewProductId = '';

function appReviewTime(review) {
  return review && review.createdAt && typeof review.createdAt.toDate === 'function' ? review.createdAt.toDate().getTime() : 0;
}
function appReviewDate(timestamp) {
  const days = Math.max(0, Math.floor((Date.now() - timestamp) / 86400000));
  if (!days) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 7) return days + ' days ago';
  if (days < 14) return '1 week ago';
  if (days < 30) return Math.floor(days / 7) + ' weeks ago';
  if (days < 60) return '1 month ago';
  if (days < 365) return Math.floor(days / 30) + ' months ago';
  if (days < 730) return '1 year ago';
  return Math.floor(days / 365) + ' years ago';
}
function appReviewStars(rating) {
  return Array.from({length:5},(_,i)=>'<i class="'+(i<Math.round(rating)?'ph-fill':'ph')+' ph-star" aria-hidden="true"></i>').join('');
}
function appReviewInteraction(id) {
  try { return JSON.parse(localStorage.getItem('janedore_review_interactions') || '{}')[id] || {}; } catch (_) { return {}; }
}
function appReviewVisitorId() {
  const key='janedore_review_visitor';
  try {
    let id=localStorage.getItem(key);
    if(!id){id=window.crypto&&crypto.randomUUID?crypto.randomUUID():'jd-'+Date.now()+'-'+Math.random().toString(16).slice(2);localStorage.setItem(key,id);}
    return id;
  } catch (_) { return ''; }
}
function appRenderProductReviews(productId) {
  const box=document.getElementById('app-product-reviews');
  if(!box || appReviewProductId!==productId || !appCurrentProduct || appCurrentProduct.id!==productId) return;
  const reviews=appReviewItems;
  if(!reviews.length){box.innerHTML='<div class="product-reviews-empty"><p>There are no reviews for this product yet.</p></div>';return;}
  const average=reviews.reduce((sum,r)=>sum+(Number(r.rating)||0),0)/reviews.length;
  const ratings=reviews.map(r=>Math.max(1,Math.min(5,Math.round(Number(r.rating)||0))));
  const breakdown=[5,4,3,2,1].map(star=>{
    const amount=ratings.filter(r=>r===star).length;
    const width=Math.round(amount/reviews.length*100);
    return '<div class="product-review-breakdown-row"><span>'+star+' <i class="ph-thin ph-star" aria-hidden="true"></i></span><span class="product-review-breakdown-track"><span style="width:'+width+'%"></span></span><span>'+amount+'</span></div>';
  }).join('');
  const sorted=[...reviews].sort((a,b)=>{
    if(appReviewSort==='highest') return (Number(b.rating)||0)-(Number(a.rating)||0)||appReviewTime(b)-appReviewTime(a);
    if(appReviewSort==='lowest') return (Number(a.rating)||0)-(Number(b.rating)||0)||appReviewTime(b)-appReviewTime(a);
    return appReviewTime(b)-appReviewTime(a);
  });
  box.innerHTML='<section class="product-reviews-summary" aria-label="Customer rating summary"><div class="product-reviews-average"><strong>'+average.toFixed(1)+'</strong><span class="product-review-stars" aria-label="'+average.toFixed(1)+' out of 5">'+appReviewStars(average)+'</span><p>'+reviews.length+' customer review'+(reviews.length===1?'':'s')+'</p></div><div class="product-review-breakdown">'+breakdown+'</div></section>'+
    (reviews.length>1?'<div class="product-reviews-toolbar"><label for="app-product-review-sort">Sort by</label><select id="app-product-review-sort" onchange="appSortProductReviews(this.value)"><option value="newest">Most recent</option><option value="highest">Highest rating</option><option value="lowest">Lowest rating</option></select></div>':'')+
    '<div class="product-review-list">'+sorted.map(review=>{
      const date=appReviewTime(review)?appReviewDate(appReviewTime(review)):'';
      const author=String(review.name||'Anonymous').trim().toLocaleLowerCase('en-ZA').replace(/\b[a-z]/g,letter=>letter.toLocaleUpperCase('en-ZA'));
      const rating=Math.max(0,Math.min(5,Number(review.rating)||0));
      const verified=review.verified===true?'<span class="product-review-verified"><i class="ph-thin ph-check-circle" aria-hidden="true"></i> Verified purchase</span>':'';
      const featured=review.featured===true?'<span class="product-review-featured">Featured</span>':'';
      const photos=(Array.isArray(review.imageUrls)&&review.imageUrls.length?review.imageUrls:[review.imageUrl]).filter(u=>String(u||'').startsWith('https://res.cloudinary.com/'));
      const photoHtml=photos.length?'<div class="product-review-photos">'+photos.map(u=>'<img class="product-review-photo" src="'+appProductEscape(u)+'" alt="Photo from '+appProductEscape(author)+'" loading="lazy">').join('')+'</div>':'';
      const reply=review.vendorReply?'<div class="product-review-brand-reply"><span>Brand reply</span><p>'+appProductEscape(review.vendorReply)+'</p></div>':'';
      const interaction=appReviewInteraction(review.id||'');
      const vote=interaction.vote||'';
      const flagged=interaction.flagged===true;
      return '<article class="product-review-card"><div class="product-review-card-head"><div class="product-review-author-wrap"><div class="product-review-author-line"><p class="product-review-author">'+appProductEscape(author)+'</p>'+featured+'</div><div class="product-review-meta">'+(date?'<span class="product-review-date">'+date+'</span>':'')+verified+'</div></div></div>'+
        '<p class="product-review-stars" aria-label="'+rating+' out of 5">'+appReviewStars(rating)+'</p>'+
        (review.text?'<p class="product-review-text">'+appProductEscape(review.text)+'</p>':'')+
        (review.rewarded?'<p class="product-review-reward">Received a thank-you voucher for this review</p>':'')+photoHtml+reply+
        '<div class="product-review-actions"><span class="product-review-helpful-label">Was this helpful to you?</span><div class="product-review-votes">'+
        '<button type="button" class="product-review-action'+(vote==='helpful'?' is-selected':'')+'" '+(vote?'disabled':'')+' onclick="appSubmitReviewFeedback(\''+appProductEscape(review.id||'')+'\',true,this)" aria-label="Yes, helpful"><i class="ph-thin ph-thumbs-up"></i><span>'+(Number(review.helpfulCount)||0)+'</span></button>'+
        '<button type="button" class="product-review-action'+(vote==='notHelpful'?' is-selected':'')+'" '+(vote?'disabled':'')+' onclick="appSubmitReviewFeedback(\''+appProductEscape(review.id||'')+'\',false,this)" aria-label="No, not helpful"><i class="ph-thin ph-thumbs-down"></i><span>'+(Number(review.notHelpfulCount)||0)+'</span></button></div>'+
        '<button type="button" class="product-review-flag'+(flagged?' is-selected':'')+'" '+(flagged?'disabled':'')+' onclick="appFlagProductReview(\''+appProductEscape(review.id||'')+'\',this)"><i class="ph-thin ph-flag"></i><span>'+(flagged?'Review flagged':'Flag review')+'</span></button></div></article>';
    }).join('')+'</div>';
  const select=document.getElementById('app-product-review-sort');
  if(select) select.value=appReviewSort;
}
window.appSortProductReviews=function(value){if(!['newest','highest','lowest'].includes(value))return;appReviewSort=value;appRenderProductReviews(appReviewProductId);};
window.appSubmitReviewFeedback=async function(reviewId,helpful,button){
  const visitorId=appReviewVisitorId(); if(!visitorId)return alert('Please enable site storage to vote.');
  button.disabled=true;
  try{
    const response=await fetch('/api/reviews/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reviewId,helpful,visitorId})});
    const result=await response.json(); if(!response.ok)throw new Error(result.error||'Could not save your vote.');
    const saved=JSON.parse(localStorage.getItem('janedore_review_interactions')||'{}');saved[reviewId]=Object.assign({},saved[reviewId],{vote:helpful?'helpful':'notHelpful'});localStorage.setItem('janedore_review_interactions',JSON.stringify(saved));
    const review=appReviewItems.find(r=>r.id===reviewId);if(review){const key=helpful?'helpfulCount':'notHelpfulCount';review[key]=(Number(review[key])||0)+1;}
    appRenderProductReviews(appReviewProductId);
  }catch(error){button.disabled=false;alert(error.message);}
};
window.appFlagProductReview=async function(reviewId,button){
  const visitorId=appReviewVisitorId();if(!visitorId)return alert('Please enable site storage to report a review.');
  button.disabled=true;
  try{
    const response=await fetch('/api/reviews/flag',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reviewId,visitorId})});
    const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not report this review.');
    const saved=JSON.parse(localStorage.getItem('janedore_review_interactions')||'{}');saved[reviewId]=Object.assign({},saved[reviewId],{flagged:true});localStorage.setItem('janedore_review_interactions',JSON.stringify(saved));
    appRenderProductReviews(appReviewProductId);
  }catch(error){button.disabled=false;alert(error.message);}
};
async function appLoadProductReviews(productId){
  const box=document.getElementById('app-product-reviews');if(!box)return;
  appReviewProductId=productId;appReviewSort='newest';

  // Show previously fetched reviews immediately; refresh them quietly in the background.
  const cachedReviews=appProductReviewsCache.get(productId);
  if(cachedReviews){
    appReviewItems=cachedReviews;
    appRenderProductReviews(productId);
  }else{
    appReviewItems=[];
    box.innerHTML='';
  }

  try{
    const snap=await appProductDb.collection('reviews').where('productId','==',productId).limit(100).get();
    if(!appCurrentProduct||appCurrentProduct.id!==productId||appReviewProductId!==productId)return;
    const freshReviews=snap.docs.map(doc=>Object.assign({id:doc.id},doc.data())).sort((a,b)=>appReviewTime(b)-appReviewTime(a));
    appProductReviewsCache.set(productId,freshReviews);
    appReviewItems=freshReviews;
    appRenderProductReviews(productId);
  }catch(error){
    if(!cachedReviews&&appCurrentProduct&&appCurrentProduct.id===productId)box.textContent='Customer reviews are unavailable right now.';
  }
}

function appFormatPriceAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '';
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}
function appDiscountPercentage(regularPrice, salePrice) {
  const regular = Number(regularPrice);
  const sale = Number(salePrice);
  if (!Number.isFinite(regular) || !Number.isFinite(sale) || regular <= 0 || sale <= 0 || sale >= regular) return '';
  return Math.round((regular - sale) / regular * 100) + '%';
}
function appProductMoney(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? 'R' + appFormatPriceAmount(amount) : '';
}
function appProductGallery(product) {
  const images = [], owners = [];
  (Array.isArray(product.variants) ? product.variants : []).forEach((variant, variantIndex) => {
    const group = variant && variant.images || {};
    ['model','ghost','detail'].forEach(type => (Array.isArray(group[type]) ? group[type] : []).forEach(url => {
      if (typeof url === 'string' && /^https:\/\//i.test(url) && !images.includes(url)) { images.push(url); owners.push(variantIndex); }
    }));
  });
  if (!images.length) {
    const legacy = [];
    if (Array.isArray(product.images)) legacy.push(...product.images);
    if (Array.isArray(product.gallery)) legacy.push(...product.gallery);
    if (product.imageUrl) legacy.unshift(product.imageUrl);
    if (product.image) legacy.push(product.image);
    legacy.filter(url => typeof url === 'string' && /^https:\/\//i.test(url)).forEach(url => {
      if (!images.includes(url)) { images.push(url); owners.push(0); }
    });
  }
  return {images, owners};
}
function appProductImages(product) { return appProductGallery(product).images; }
function appProductSizeStock(product, variantIndex, size) {
  const map = product && product.stockByVariant && product.stockByVariant[variantIndex];
  if (!map || typeof map !== 'object') return Number(product && product.stock) || 0;
  return Number(map[size || 'OS']) || 0;
}
function appProductHasSizes(product) {
  return (Array.isArray(product && product.sizes) ? product.sizes : []).some(size => size !== 'OS');
}
let appProductQuantity = 1;
let appSelectedSize = null;
let appGalleryOwners = [];
function appRenderProductOptions(product, variantIndex) {
  const root = document.getElementById('app-product-options');
  if (!root) return;
  const sizes = (Array.isArray(product.sizes) ? product.sizes : []).filter(size => size !== 'OS');
  if (sizes.length && (!appSelectedSize || !sizes.includes(appSelectedSize))) {
    appSelectedSize = sizes.find(size => appProductSizeStock(product, variantIndex, size) > 0) || null;
  }
  const category = String(product.category || '').toLowerCase();
  const allowSoldOutShoeSelection = category === 'shoes' || category === 'kids-shoes';
  const sizeGuideCategories = new Set(['clothing','dresses','tops','shirts','t-shirts','knitwear','pants','bottoms','jeans','shorts','skirts','jackets','suits','sets','jumpsuits','activewear','swimwear','lingerie','shoes','girls','boys','baby','kids-shoes']);
  const showSizeGuide = category === 'sunglasses' || (sizes.length > 0 && sizeGuideCategories.has(category));
  const sizeHtml = sizes.length || showSizeGuide ? '<div class="app-product-sizes">' +
    (sizes.length ? '<div class="app-product-size-list">' + sizes.map(size => {
      const available = appProductSizeStock(product, variantIndex, size) > 0;
      return '<button type="button" class="app-product-size-button' + (appSelectedSize === size ? ' selected' : '') + (!available ? ' out-of-stock' : '') + '" data-app-size="' + appProductEscape(size) + '"' + (!available && !allowSoldOutShoeSelection ? ' disabled aria-disabled="true"' : '') + ' aria-label="' + appProductEscape(size + (!available ? ', sold out' : '')) + '">' + appProductEscape(size) + '</button>';
    }).join('') + '</div>' : '') + (showSizeGuide ? '<div class="app-product-size-guide"><svg class="app-product-size-guide-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none" aria-hidden="true"><rect x="16" y="80" width="224" height="96" rx="8" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"/><path d="M68 80v32M108 80v32M148 80v32M188 80v32" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"/></svg><span>Size guide</span></div>' : '') + '</div>' : '';
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const colourHtml = variants.length ? '<div class="app-product-colours' + (variants.length > 1 ? ' has-multiple-options' : '') + '"><div class="app-product-option-label">Options (' + variants.length + ')</div><div class="app-product-colour-list">' +
    variants.map((variant, index) => {
      const imgs = variant.images || {};
      const thumb = variant.swatchImage || [imgs.ghost,imgs.model,imgs.detail].map(list => Array.isArray(list) ? list[0] : '').find(Boolean) || '';
      const style = thumb && /^https:\/\//i.test(thumb) ? 'background-image:url(&quot;' + appProductEscape(thumb) + '&quot;)' : (variant.swatch ? 'background-color:' + appProductEscape(variant.swatch) : 'background-color:transparent');
      const label = variant.color || variant.colour || ('Colour ' + (index + 1));
      return '<button type="button" class="app-product-colour-swatch' + (index === variantIndex ? ' selected' : '') + '" data-app-variant="' + index + '" style="' + style + '" aria-label="' + appProductEscape(label) + '" title="' + appProductEscape(label) + '"></button>';
    }).join('') + '</div></div>' : '';
  root.innerHTML = sizeHtml + colourHtml;
  root.querySelectorAll('[data-app-size]').forEach(button => button.addEventListener('click', () => {
    appSelectedSize = button.dataset.appSize;
    appUpdateQuantityControls();
    appRenderProductOptions(product, appSelectedVariant);
  appUpdateQuantityControls();
    appUpdateProductStickyState();
  }));
  root.querySelectorAll('[data-app-variant]').forEach(button => button.addEventListener('click', () => appSelectProductVariant(Number(button.dataset.appVariant))));
}
function appSelectProductVariant(index) {
  if (!appCurrentProduct || !Number.isInteger(index) || index < 0 || index >= (appCurrentProduct.variants || []).length) return;
  appSelectedVariant = index;
  appSelectedSize = null;
  appRenderProductOptions(appCurrentProduct, index);
  appUpdateQuantityControls();
  appUpdateProductStickyState();
  const first = appGalleryOwners.findIndex(owner => owner === index);
  const track = document.getElementById('app-product-gallery-track');
  if (first >= 0 && track) track.scrollTo({left:first * track.clientWidth,behavior:'smooth'});
}
function appRenderProductStickyBar(product, regular, sale) {
  const bar = document.getElementById('app-product-sticky-bar');
  if (!bar) return;
  const unavailable = Number.isFinite(Number(product.stock)) && Number(product.stock) <= 0;
  const price = document.getElementById('app-product-price');
  bar.innerHTML = '<button class="app-product-sticky-add" id="app-product-sticky-add" type="button"' +
    (unavailable ? ' disabled' : '') +
    '><span class="app-product-sticky-label">' + (unavailable ? 'Sold out' : 'Add to bag') +
    '</span></button>';
  bar.hidden = false;
  document.getElementById('app-product-sticky-add').onclick = appAddCurrentProductToBag;
  appUpdateProductStickyState();
}
function appUpdateProductStickyState() {
  const bar = document.getElementById('app-product-sticky-bar');
  if (!bar || !appProductView || appProductView.hidden || !appCurrentProduct) return;
  const label = bar.querySelector('.app-product-sticky-label');
  const button = bar.querySelector('.app-product-sticky-add');
  const p = appCurrentProduct, hasSizes = appProductHasSizes(p);
  const selectedStock = appProductSizeStock(p, appSelectedVariant, appSelectedSize || 'OS');
  const noAvailableSize = hasSizes && !(p.sizes || []).filter(s => s !== 'OS').some(s => appProductSizeStock(p, appSelectedVariant, s) > 0);
  const soldOut = Number(p.stock) <= 0 || noAvailableSize || (!hasSizes && selectedStock <= 0);
  const needsSize = hasSizes && !appSelectedSize && !soldOut;
  const unavailable = soldOut || needsSize || (hasSizes && selectedStock <= 0);
  if (button) button.disabled = unavailable;
  if (label) label.textContent = soldOut || (hasSizes && selectedStock <= 0) ? 'Sold out' : (needsSize ? 'Select a size' : 'Add to bag');
  appUpdateProductImageWishlist();
}
function appProductCartItems() {
  try { return JSON.parse(localStorage.getItem('janedore_cart') || '[]'); } catch (_) { return []; }
}

const appCartSelectionStorageKey = 'janedore_cart_brand_selection_v1';
const appCartBrandSelectionLimit = 3;
let appCartSelectionFeedback = '';
function appCartBrandKey(item) {
  return String(item && (item.vendorId || item.brand) || 'unknown-brand').trim().toLowerCase();
}
function appCartBrandLabel(item) {
  return appFormatBrandName(String(item && item.brand || 'Independent brand').trim());
}
function appCartSelectionLineKey(item) {
  return [item && item.productId || '', item && item.variantIndex || 0, item && item.size || 'OS', item && item.color || 'Default'].join('::');
}
function appCartGetSelectionState(items) {
  const groups = new Map();
  (items || []).forEach(function(item, index) {
    const key = appCartBrandKey(item);
    if (!groups.has(key)) groups.set(key, {key:key, label:appCartBrandLabel(item), items:[]});
    groups.get(key).items.push({item:item,index:index,lineKey:appCartSelectionLineKey(item)});
  });
  let saved = null;
  try {
    const raw = localStorage.getItem(appCartSelectionStorageKey);
    if (raw !== null) saved = JSON.parse(raw);
  } catch (_) {}
  const validLines = new Set();
  groups.forEach(function(group) { group.items.forEach(function(entry) { validLines.add(entry.lineKey); }); });
  let selected = new Set(Array.isArray(saved) ? saved.filter(function(key) { return validLines.has(key); }) : []);
  if (saved === null) {
    let chosenBrands = 0;
    groups.forEach(function(group) {
      if (chosenBrands >= appCartBrandSelectionLimit) return;
      group.items.forEach(function(entry) { selected.add(entry.lineKey); });
      chosenBrands++;
    });
  }
  const selectedBrandKeys = [];
  groups.forEach(function(group) {
    if (group.items.some(function(entry) { return selected.has(entry.lineKey); })) selectedBrandKeys.push(group.key);
  });
  if (selectedBrandKeys.length > appCartBrandSelectionLimit) {
    const allowed = new Set(selectedBrandKeys.slice(0, appCartBrandSelectionLimit));
    groups.forEach(function(group) {
      if (!allowed.has(group.key)) group.items.forEach(function(entry) { selected.delete(entry.lineKey); });
    });
  }
  try { localStorage.setItem(appCartSelectionStorageKey, JSON.stringify(Array.from(selected))); } catch (_) {}
  const activeBrands = new Set();
  groups.forEach(function(group) {
    if (group.items.some(function(entry) { return selected.has(entry.lineKey); })) activeBrands.add(group.key);
  });
  return {groups:Array.from(groups.values()), selected:selected, selectedBrands:activeBrands};
}
function appCartSetSelection(items, selected) {
  try { localStorage.setItem(appCartSelectionStorageKey, JSON.stringify(Array.from(selected))); } catch (_) {}
  appCartSelectionFeedback = '';
  appRenderCart();
}
function appCartToggleBrandSelection(brandKey, shouldSelect) {
  const items = appProductCartItems();
  const state = appCartGetSelectionState(items);
  const group = state.groups.find(function(entry) { return entry.key === brandKey; });
  if (!group) return;
  const alreadySelected = state.selectedBrands.has(brandKey);
  if (shouldSelect && !alreadySelected && state.selectedBrands.size >= appCartBrandSelectionLimit) {
    appCartSelectionFeedback = 'You can select up to 3 brands at a time. Deselect another brand to continue.';
    appRenderCart();
    return;
  }
  group.items.forEach(function(entry) {
    if (shouldSelect) state.selected.add(entry.lineKey);
    else state.selected.delete(entry.lineKey);
  });
  appCartSetSelection(items, state.selected);
}
function appCartToggleItemSelection(index, shouldSelect) {
  const items = appProductCartItems();
  const item = items[index];
  if (!item) return;
  const state = appCartGetSelectionState(items);
  const lineKey = appCartSelectionLineKey(item);
  const brandKey = appCartBrandKey(item);
  if (shouldSelect && !state.selectedBrands.has(brandKey) && state.selectedBrands.size >= appCartBrandSelectionLimit) {
    appCartSelectionFeedback = 'You can select up to 3 brands at a time. Deselect another brand to continue.';
    appRenderCart();
    return;
  }
  if (shouldSelect) state.selected.add(lineKey);
  else state.selected.delete(lineKey);
  appCartSetSelection(items, state.selected);
}
// Select all picks every item, up to the 3-brand checkout limit: brands
// already chosen stay chosen and the rest are filled in bag order.
function appCartSelectAllTarget(state) {
  const brands = state.groups.filter(function(group) { return state.selectedBrands.has(group.key); })
    .concat(state.groups.filter(function(group) { return !state.selectedBrands.has(group.key); }))
    .slice(0, appCartBrandSelectionLimit);
  const target = new Set();
  brands.forEach(function(group) { group.items.forEach(function(entry) { target.add(entry.lineKey); }); });
  return target;
}
function appCartToggleSelectAll() {
  const items = appProductCartItems();
  const state = appCartGetSelectionState(items);
  const target = appCartSelectAllTarget(state);
  const everythingChosen = Array.from(target).every(function(key) { return state.selected.has(key); });
  if (everythingChosen) {
    appCartSetSelection(items, new Set());
    return;
  }
  appCartSetSelection(items, target);
  if (state.groups.length > appCartBrandSelectionLimit) {
    appCartSelectionFeedback = 'You can select up to 3 brands at a time, so 3 brands are selected.';
    appRenderCart();
  }
}
// Move to favorites or delete every selected item.
// With an index, acts on that one item (its own icons, no confirmation);
// without, on every selected item.
function appCartBulkAction(action, onlyIndex) {
  const items = appProductCartItems();
  const state = appCartGetSelectionState(items);
  const single = typeof onlyIndex === 'number';
  const isChosen = function(item, index) { return single ? index === onlyIndex : state.selected.has(appCartSelectionLineKey(item)); };
  const chosen = items.filter(isChosen);
  if (!chosen.length) return;
  const count = chosen.reduce(function(total, item) { return total + Math.max(1, Number(item.qty) || 1); }, 0);
  const label = count + (count === 1 ? ' item' : ' items');
  if (action === 'delete' && !single && !window.confirm('Remove ' + label + ' from your bag?')) return;
  if (action === 'favorites') {
    chosen.forEach(function(item) { if (item.productId) appWishlistProductIds.add(String(item.productId)); });
    try { localStorage.setItem(appWishlistStorageKey, JSON.stringify([...appWishlistProductIds])); } catch (error) {}
    appSyncWishlistToAccount();
    appUpdateWishlistIndicator();
    appUpdateWishlistCardIndicators();
    appUpdateProductImageWishlist();
    if (typeof appRenderFavoritesPage === 'function') appRenderFavoritesPage();
  }
  const remaining = items.filter(function(item, index) { return !isChosen(item, index); });
  localStorage.setItem('janedore_cart', JSON.stringify(remaining));
  if (typeof scheduleBagSync === 'function') scheduleBagSync();
  appCartSelectionFeedback = '';
  appCartNeedsRender = true;
  appUpdateCartIndicator();
  appRenderCart();
  if (action === 'favorites') appShowAddedToast(label + ' moved to favorites', 'ph-heart', 'wishlist');
  else appShowAddedToast(label + ' removed from your bag', 'ph-trash', 'cart');
}
// Products marked No returns or exchanges in admin (final sale).
function appProductIsFinalSale(product) { return !!(product && product.noReturns === true); }
function appRenderProductReturns(product) {
  const finalSale = appProductIsFinalSale(product);
  const note = document.getElementById('app-product-final-sale');
  if (note) note.hidden = !finalSale;
  const shipping = document.getElementById('app-product-shipping');
  if (!shipping) return;
  shipping.textContent = product.shippingReturns || 'Please see the delivery and returns information at checkout.';
  if (finalSale) {
    const line = document.createElement('p');
    line.innerHTML = '<strong>Final sale: no returns or exchanges.</strong> For hygiene reasons, this item can’t be returned or exchanged unless it arrives faulty.';
    shipping.prepend(line);
  }
}
const APP_ADDED_TOAST_MS = 3000;
let appAddedToastTimer = null;
function appShowAddedToast(message, icon, destination) {
  let toast = document.getElementById('app-added-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'app-added-toast';
    toast.className = 'app-added-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML = '<div class="app-added-toast-progress"></div>' +
      '<i class="ph-thin ph-check-circle app-added-toast-icon" aria-hidden="true"></i>' +
      '<span class="app-added-toast-text"></span>' +
      '<button type="button" class="app-added-toast-close" aria-label="Dismiss"><i class="ph-thin ph-x" aria-hidden="true"></i></button>';
    toast.addEventListener('click', event => {
      if (event.target.closest('.app-added-toast-close')) return;
      const target = toast.dataset.destination;
      appHideAddedToast();
      if (target === 'cart') appCartOpen();
      else if (target === 'wishlist') appOpenWishlistDestination();
    });
    toast.querySelector('.app-added-toast-close').addEventListener('click', event => { event.stopPropagation(); appHideAddedToast(); });
    document.body.appendChild(toast);
  }
  toast.querySelector('.app-added-toast-text').textContent = message || 'Added to bag';
  toast.dataset.destination = destination || (/wishlist/i.test(message || '') ? 'wishlist' : 'cart');
  const iconEl = toast.querySelector('.app-added-toast-icon');
  if (iconEl) iconEl.className = 'ph ' + (icon || 'ph-check-circle') + ' app-added-toast-icon';
  const progress = toast.querySelector('.app-added-toast-progress');
  progress.style.transition = 'none';
  progress.style.transform = 'scaleX(1)';
  void progress.offsetWidth;
  progress.style.transition = 'transform ' + APP_ADDED_TOAST_MS + 'ms linear';
  progress.style.transform = 'scaleX(0)';
  toast.classList.add('show');
  window.clearTimeout(appAddedToastTimer);
  appAddedToastTimer = window.setTimeout(appHideAddedToast, APP_ADDED_TOAST_MS);
}
function appOpenWishlistDestination() {
  appSaveCurrentTabMemory();
  const wishlistMemory = appTabMemories.get('Wishlist') || appDefaultTabMemory();
  wishlistMemory.screen = 'tab';
  wishlistMemory.scrollY = 0;
  wishlistMemory.productId = null;
  wishlistMemory.productScrollY = 0;
  wishlistMemory.productReturnToCollection = false;
  appTabMemories.set('Wishlist', wishlistMemory);
  appPersistScrollMemories();
  const wishlistButton = navItems.find(item => item.dataset.tab === 'Wishlist');
  if (wishlistButton) appSelectNavigationTab('Wishlist', wishlistButton);
  appShowTabPage('Wishlist');
  window.scrollTo({top:0,behavior:'instant'});
}
function appHideAddedToast() {
  window.clearTimeout(appAddedToastTimer);
  const toast = document.getElementById('app-added-toast');
  if (toast) toast.classList.remove('show');
}
function appUpdateCartIndicator() {
  const count = appProductCartItems().reduce((sum, item) => sum + Math.max(0, Number(item.qty) || 0), 0);
  const label = count ? 'Shopping bag, ' + count + (count === 1 ? ' item' : ' items') : 'Shopping bag';
  // Every bag count shows the number, the same as the website's header.
  document.querySelectorAll('.app-header-cart-count,.app-product-cart-count,.nav-cart-count').forEach(badge => {
    badge.textContent = String(count);
    badge.hidden = count < 1;
  });
  const cartButton = document.getElementById('app-header-cart');
  if (cartButton) cartButton.setAttribute('aria-label', label);
  const navCartButton = document.querySelector('.nav-item[data-tab="Cart"]');
  if (navCartButton) navCartButton.setAttribute('aria-label', label);
  const productHeaderCart = document.getElementById('app-product-header-cart');
  if (productHeaderCart) productHeaderCart.setAttribute('aria-label', label);
}
let appProductReturnToCart = false;
let appProductReturnToCollection = false;
let appProductReturnToSearch = false;
let appProductLastScrollY = 0;
let appProductScrollDirection = 0;
let appProductScrollDistance = 0;
window.addEventListener('scroll', () => {
  // Only Product and Cart own the hide-on-scroll navigation behaviour.
  const canHideNavigation =
    document.body.classList.contains('app-product-open') ||
    document.body.classList.contains('app-cart-open');
  const currentY = Math.max(0, window.scrollY || 0);
  if (!canHideNavigation) {
    document.body.classList.remove('app-product-nav-hidden', 'app-cart-nav-hidden', 'app-cart-compact');
    appProductLastScrollY = currentY;
    appProductScrollDirection = 0;
    appProductScrollDistance = 0;
    return;
  }
  const movement = currentY - appProductLastScrollY;
  appProductLastScrollY = currentY;
  if (currentY <= 12) {
    document.body.classList.remove('app-product-nav-hidden', 'app-cart-nav-hidden', 'app-cart-compact');
    appProductScrollDirection = 0;
    appProductScrollDistance = 0;
    return;
  }
  if (Math.abs(movement) < 0.5) return;
  const direction = movement > 0 ? 1 : -1;
  if (direction !== appProductScrollDirection) {
    appProductScrollDirection = direction;
    appProductScrollDistance = 0;
  }
  // Accumulate small native scroll events so the dock responds consistently
  // to slow swipes as well as fast flicks, on every direction change.
  appProductScrollDistance += Math.abs(movement);
  if (appProductScrollDistance >= 12) {
    document.body.classList.toggle('app-product-nav-hidden', direction > 0);
    if (document.body.classList.contains('app-cart-open')) {
      document.body.classList.toggle('app-cart-nav-hidden', direction > 0);
      document.body.classList.toggle('app-cart-compact', direction > 0);
      if (direction > 0 && appCartSummaryExpanded) appCartSetSummaryExpanded(false);
    } else {
      document.body.classList.remove('app-cart-nav-hidden');
    }
    appProductScrollDistance = 0;
  }
}, {passive:true});
function appShowProductView() {
  const cartView = document.getElementById('app-cart-view');
  appProductReturnToCart = !!(cartView && !cartView.hidden);
  if (cartView) cartView.hidden = true;
  document.body.classList.remove('app-cart-open');
  const stickyBar = document.getElementById('app-product-sticky-bar');
  if (stickyBar) stickyBar.hidden = true;
  // Keep the product detail as the only page surface while it is open.
  // The source collection remains remembered and is revealed by Back.
  document.body.classList.remove('app-product-nav-hidden');
  appProductLastScrollY = 0;
  const collectionPage = document.getElementById('app-shop-page');
  if (collectionPage) collectionPage.hidden = true;
  appProductView.hidden = false;
  document.body.classList.add('app-product-open');
  document.querySelectorAll('.app-tab-content').forEach(view => { view.hidden = true; });
  const header = document.querySelector('.app-header');
  const bottomNav = document.querySelector('.bottom-nav');
  if (header) header.hidden = true;
  if (bottomNav) bottomNav.hidden = false;
}
function appProductClose() {
  if (!appProductView || appProductView.hidden) return;
  if (appProductReturnToSearch) {
    appProductReturnToSearch = false;
    appProductView.hidden = true;
    const stickyBar = document.getElementById('app-product-sticky-bar');
    if (stickyBar) stickyBar.hidden = true;
    document.body.classList.remove('app-product-open','app-product-nav-hidden');
    appSearchView.hidden = false;
    document.body.classList.add('app-search-open');
    const header = document.querySelector('.app-header');
    if (header) header.hidden = true;
    const bottomNav = document.querySelector('.bottom-nav');
    if (bottomNav) bottomNav.hidden = false;
    if (location.hash.startsWith('#product/')) history.replaceState({appSearch:true}, '', location.pathname + location.search + '#search');
    if(appSearchBody)appSearchBody.scrollTop=appSearchScrollTop;
    return;
  }
  if (appProductReturnToCart) {
    appProductReturnToCart = false;
    appProductView.hidden = true;
    const stickyBar = document.getElementById('app-product-sticky-bar');
    if (stickyBar) stickyBar.hidden = true;
    document.body.classList.remove('app-product-open');
    const cartView = document.getElementById('app-cart-view');
    if (cartView) cartView.hidden = false;
    const header = document.querySelector('.app-header');
    const bottomNav = document.querySelector('.bottom-nav');
    if (header) header.hidden = true;
    if (bottomNav) bottomNav.hidden = false;
    document.body.classList.add('app-cart-open');
    if (location.hash.startsWith('#product/')) history.replaceState({appCart:true}, '', location.pathname + location.search + '#bag');
    appRenderCart();
    window.scrollTo({top:0,behavior:'instant'});
    return;
  }
  if (appProductReturnToCollection) {
    appProductReturnToCollection = false;
    const tabMemory = appTabMemories.get(appActiveTab) || {scrollY:0,productId:null,productScrollY:0};
    tabMemory.screen = 'collection';
    tabMemory.productId = null;
    tabMemory.productReturnToCollection = false;
    tabMemory.productScrollY = 0;
    tabMemory.collectionScrollY = Number(tabMemory.collectionScrollY) || Number(appCollectionMemory.scrollY) || 0;
    appTabMemories.set(appActiveTab, tabMemory);
    appPersistScrollMemories();
    appProductView.hidden = true;
    const stickyBar = document.getElementById('app-product-sticky-bar');
    if (stickyBar) stickyBar.hidden = true;
    document.body.classList.remove('app-product-open');
    tabViews.forEach(view => { view.hidden = true; });
    const collectionPage = document.getElementById('app-shop-page');
    if (collectionPage) collectionPage.hidden = false;
    const header = document.querySelector('.app-header');
    const bottomNav = document.querySelector('.bottom-nav');
    if (header) header.hidden = true;
    if (bottomNav) bottomNav.hidden = false;
    if (location.hash.startsWith('#product/')) history.replaceState(null, '', location.pathname + location.search);
    appRestoreScrollPosition(tabMemory.collectionScrollY);
    return;
  }
  const memory = appTabMemories.get(appActiveTab) || {scrollY:0,productId:null,productScrollY:0};
  memory.screen = 'tab';
  memory.productId = null;
  memory.productReturnToCollection = false;
  memory.productScrollY = 0;
  appTabMemories.set(appActiveTab,memory);
  appPersistScrollMemories();
  appProductView.hidden = true;
  const stickyBar = document.getElementById('app-product-sticky-bar');
  if (stickyBar) stickyBar.hidden = true;
  document.body.classList.remove('app-product-open');
  tabViews.forEach(view => { view.hidden = view.dataset.view !== appActiveTab; });
  const header = document.querySelector('.app-header');
  const bottomNav = document.querySelector('.bottom-nav');
  if (header) header.hidden = appActiveTab === 'Shop';
  if (bottomNav) bottomNav.hidden = false;
  if (location.hash.startsWith('#product/')) history.replaceState(null, '', location.pathname + location.search);
  appRestoreScrollPosition(memory.scrollY);
}
function appProductShowLoading() {
  appShowProductView();
  appRenderProductPageBadge(null);
  document.getElementById('app-product-gallery-track').innerHTML = '<div class="app-product-gallery-loading"></div>';
  document.getElementById('app-product-brand').textContent = '';
  document.getElementById('app-product-name').textContent = 'Loading product…';
  document.getElementById('app-product-price').textContent = '';
  document.getElementById('app-product-description').textContent = '';
}
function appProductBadgeLabel(product) {
  const regular = Number(product && product.price) || 0;
  const salePrice = product && product.salePrice == null ? NaN : Number(product.salePrice);
  const isSale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regular;
  if (Number(product && product.stock) <= 0) return 'Sold out';
  const configured = String(product && product.badge || '').trim();
  if (configured.toLowerCase() === 'pre-order') return 'Pre-order';
  if (isSale) return 'Sale';
  if (configured && !['new','sale','sold out','sold','free delivery'].includes(configured.toLowerCase())) return configured;
  return 'New';
}
function appRenderProductPageBadge(product) {
  const badge = document.getElementById('app-product-page-badge');
  if (!badge) return;
  const label = product ? appProductBadgeLabel(product) : '';
  badge.textContent = label;
  badge.hidden = !label;
  badge.classList.toggle('is-sale', label.toLowerCase() === 'sale');
}
async function appOpenProduct(productId, pushHistory = true) {
  const id = String(productId || '').trim();
  if (!id) return;
  let product = appProductCache.get(id) || null;
  if (product) appRecordRecentlyViewed(product);
  const openedFromCart = !!(document.getElementById('app-cart-view') && !document.getElementById('app-cart-view').hidden);
  const openedFromSearch = appProductReturnToSearch;
  const collectionPage = document.getElementById('app-shop-page');
  appProductReturnToCollection = !openedFromCart && !openedFromSearch && !!(collectionPage && !collectionPage.hidden);
  if (!openedFromCart && !openedFromSearch && appActiveTab) {
    const memory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
    memory.screen = 'product';
    memory.productId = id;
    memory.productScrollY = 0;
    memory.productReturnToCollection = appProductReturnToCollection;
    appTabMemories.set(appActiveTab,memory);
    appPersistScrollMemories();
  }
  // Do not persist this product as the active content of a bottom tab.
  // The product view is temporary; Back returns to its source page.
  appShowProductView();
  if (pushHistory) history.pushState({appProductId:id,appProductFromSearch:openedFromSearch}, '', '#product/' + encodeURIComponent(id));
  window.scrollTo({top:0,behavior:'instant'});
  // Paint the product card's already-loaded image and details immediately.
  // The full Firestore document is hydrated in the background below.
  if (product && appRenderedProductId !== id) {
    appCurrentProduct = product;
    appUpdateProductImageWishlist();
    appSyncProductActionsTrigger();
    appSelectedVariant = 0;
    appSelectedSize = null;
    const previewGallery = appProductGallery(product);
    appGalleryImages = previewGallery.images;
    appGalleryOwners = previewGallery.owners;
    const previewTrack = document.getElementById('app-product-gallery-track');
    previewTrack.innerHTML = appGalleryImages.length
      ? appGalleryImages.map((url,index) => '<div class="app-product-gallery-slide"><img src="' + appProductEscape(url) + '" alt="' + appProductEscape(product.name || product.title || 'Product image') + '" loading="' + (index ? 'lazy' : 'eager') + '"></div>').join('')
      : '<div class="app-product-gallery-slide app-product-gallery-empty"></div>';
    const previewDots = document.getElementById('app-product-gallery-dots');
    previewDots.innerHTML = appGalleryImages.length > 1 ? appGalleryImages.map((_,i) => '<span class="app-product-gallery-dot' + (!i?' active':'') + '"></span>').join('') : '';
    appRenderProductPageBadge(product);
    document.getElementById('app-product-brand').textContent = appFormatBrandDisplayName(product.brand || product.vendorName || '');
    document.getElementById('app-product-name').textContent = product.name || product.title || '';
    const previewPrice = Number(product.price) || 0;
    const previewSale = Number(product.salePrice);
    document.getElementById('app-product-price').innerHTML = Number.isFinite(previewSale) && previewSale > 0 && previewSale < previewPrice
      ? '<span class="app-product-sale-price">' + appProductMoney(previewSale) + '</span><s>' + appProductMoney(previewPrice) + '</s><span class="app-discount-percentage">' + appDiscountPercentage(previewPrice, previewSale) + '</span>'
      : appProductMoney(previewPrice);
    const stickyPrice = document.getElementById('app-product-sticky-price');
    if (stickyPrice) stickyPrice.innerHTML = document.getElementById('app-product-price').innerHTML;
    document.getElementById('app-product-description').innerHTML = appProductFormatMultiline(product.description || 'No description available.');
    appRenderProductReturns(product);
    appRenderProductOptions(product, 0);
    appUpdateQuantityControls();
    appRenderProductStickyBar(product, previewPrice, previewSale);
    appUpdateProductStickyState();
  }
  // Reopening the same product restores its rendered page immediately.
  // appShowProductView hides the sticky bar while switching views, so restore
  // it before returning to the already-rendered product.
  if (product && appRenderedProductId === id) {
    appUpdateProductImageWishlist();
    const stickyBar = document.getElementById('app-product-sticky-bar');
    if (stickyBar) stickyBar.hidden = false;
    appUpdateProductStickyState();
    return;
  }
  // List APIs can return abbreviated records. Always hydrate the product
  // detail from Firestore so Admin-managed sizes, stockByVariant and image
  // groups are present before rendering the app product page.
  // Do not replace the opening screen with a "Loading product" message.
  // A cached product is already visible; uncached products retain the page
  // shell until the detail document arrives.
  try {
    let load = appProductLoads.get(id);
    if (!load) {
      load = appProductDb.collection('products').doc(id).get();
      appProductLoads.set(id, load);
    }
    const snap = await load;
    if (snap.exists) {
      product = {...(product || {}), ...snap.data(), id:snap.id};
      appProductCache.set(id, product);
      appCartHydratedProductIds.add(id);
      appRecordRecentlyViewed(product);
    }
  } catch (error) {
    console.warn('[APP PRODUCT] Firestore detail lookup failed; using cached data:', error.message);
  } finally {
    appProductLoads.delete(id);
  }
  if (!product) {
    document.getElementById('app-product-name').textContent = 'This product is currently unavailable.';
    document.getElementById('app-product-description').textContent = 'Please go back and try another product.';
    return;
  }
  appCurrentProduct = product;
  appUpdateProductImageWishlist();
  appSyncProductActionsTrigger();
  appRenderedProductId = id;
  appSelectedVariant = 0;
  appSelectedSize = null;
  appProductQuantity = 1;
  const productGallery = appProductGallery(product);
  appGalleryImages = productGallery.images;
  appGalleryOwners = productGallery.owners;
  const gallery = document.getElementById('app-product-gallery-track');
  gallery.innerHTML = appGalleryImages.length
    ? appGalleryImages.map((url,index) => '<div class="app-product-gallery-slide"><img src="' + appProductEscape(url) + '" alt="' + appProductEscape(product.name || 'Product image') + '" loading="' + (index ? 'lazy' : 'eager') + '"></div>').join('')
    : '<div class="app-product-gallery-slide app-product-gallery-empty"></div>';
  const dots = document.getElementById('app-product-gallery-dots');
  dots.innerHTML = appGalleryImages.length > 1 ? appGalleryImages.map((_,i) => '<span class="app-product-gallery-dot' + (!i?' active':'') + '"></span>').join('') : '';
  appRenderProductPageBadge(product);
  gallery.onscroll = () => {
    const index = Math.round(gallery.scrollLeft / Math.max(1,gallery.clientWidth));
    [...dots.children].forEach((dot,i)=>dot.classList.toggle('active',i===index));
    const owner = appGalleryOwners[index];
    if (owner !== undefined && owner !== appSelectedVariant) {
      appSelectedVariant = owner;
      appSelectedSize = null;
      appRenderProductOptions(appCurrentProduct, appSelectedVariant);
      appUpdateProductStickyState();
    }
  };
  document.getElementById('app-product-brand').textContent = appFormatBrandDisplayName(product.brand || product.vendorName || '');
  document.getElementById('app-product-name').textContent = product.name || product.title || '';
  const regular = Number(product.price) || 0;
  const sale = Number(product.salePrice);
  document.getElementById('app-product-price').innerHTML = Number.isFinite(sale) && sale > 0 && sale < regular
    ? '<span class="app-product-sale-price">' + appProductMoney(sale) + '</span><s>' + appProductMoney(regular) + '</s><span class="app-discount-percentage">' + appDiscountPercentage(regular, sale) + '</span>'
    : appProductMoney(regular);
  appRenderProductOptions(product, appSelectedVariant);
  document.getElementById('app-product-description').innerHTML = appProductFormatMultiline(product.description || 'No description available.') +
    (product.compositionCare ? '<p><strong>Composition &amp; care</strong><br>' + appProductFormatMultiline(product.compositionCare) + '</p>' : '') +
    (product.measurements ? '<p><strong>Measurements</strong><br>' + appProductFormatMultiline(product.measurements) + '</p>' : '');
  appRenderProductReturns(product);
  appRenderProductStickyBar(product, regular, sale);

  // Load the complete active catalogue before choosing suggestions. The
  // initial Home feed only caches a small New In subset.
  await appShopLoadProducts();
  const activeProducts = appShopProducts.filter(item =>
    item && String(item.id) !== id && item.status === 'active'
  );
  const inStockProducts = activeProducts.filter(item => {
    const stockMap = item.stockByVariant;
    if (stockMap && typeof stockMap === 'object') {
      const quantities = Object.values(stockMap).flatMap(value =>
        value && typeof value === 'object' ? Object.values(value) : [value]
      );
      if (quantities.length) return quantities.some(quantity => Number(quantity) > 0);
    }
    return Number(item.stock) > 0;
  });
  const suggestionPool = inStockProducts.length ? inStockProducts : activeProducts;
  const currentBrand = String(product.brand || product.vendorName || '').trim();
  const sameBrand = suggestionPool.filter(item => String(item.brand || item.vendorName || '').trim() === currentBrand && currentBrand);
  const featured = suggestionPool.filter(item => item.featured && String(item.brand || item.vendorName || '').trim() !== currentBrand);
  const remaining = suggestionPool.filter(item => !item.featured && String(item.brand || item.vendorName || '').trim() !== currentBrand);
  const suggested = [...sameBrand, ...featured, ...remaining].slice(0,4);
  const suggestedSection = document.getElementById('app-product-related');
  const suggestedTrack = document.getElementById('app-product-related-track');
  if (suggested.length) {
    suggestedTrack.innerHTML = suggested.map(item => appHomepageProductCardHTML(item)).join('');
    suggestedSection.hidden = false;

  } else {
    suggestedSection.hidden = true;
    suggestedTrack.innerHTML = '';
  }
  const updateProductRailProgress = (track, progress) => {
    const fill = progress && progress.querySelector('.app-new-in-progress-fill');
    if (!track || !progress || !fill) return;
    const update = () => {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const visibleRatio = track.scrollWidth > 0 ? Math.min(1, track.clientWidth / track.scrollWidth) : 1;
      const travel = Math.max(0, progress.clientWidth * (1 - visibleRatio));
      const position = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
      progress.hidden = maxScroll <= 1;
      fill.style.width = (visibleRatio * 100) + '%';
      fill.style.transform = 'translateX(' + (travel * position) + 'px)';
      progress.setAttribute('aria-valuenow', String(Math.round(position * 100)));
    };
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    requestAnimationFrame(update);
  };
  updateProductRailProgress(
    suggestedTrack,
    document.getElementById('app-product-related-progress')
  );
  const frequentlyBoughtSection = document.getElementById('app-product-frequently-bought');
  const frequentlyBoughtTrack = document.getElementById('app-product-frequently-bought-track');
  if (frequentlyBoughtTrack) {
    // Until Janedore has enough order-history data for true purchase-pair
    // recommendations, fill this section with other real, available catalogue
    // products instead of leaving loading skeletons on the product page.
    const suggestedIds = new Set(suggested.map(item => String(item.id)));
    let frequentlyBoughtPool = suggestionPool.filter(item =>
      !suggestedIds.has(String(item.id))
    );
    if (frequentlyBoughtPool.length < 2) frequentlyBoughtPool = suggestionPool;
    const shuffledFrequentlyBought = [...frequentlyBoughtPool];
    for (let i = shuffledFrequentlyBought.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledFrequentlyBought[i], shuffledFrequentlyBought[j]] = [shuffledFrequentlyBought[j], shuffledFrequentlyBought[i]];
    }
    const frequentlyBought = shuffledFrequentlyBought.slice(0, 4);
    frequentlyBoughtTrack.innerHTML = frequentlyBought.map(item =>
      appHomepageProductCardHTML(item, 'app-product-frequently-bought-card')
    ).join('');
    if (frequentlyBoughtSection) frequentlyBoughtSection.hidden = frequentlyBought.length === 0;
    updateProductRailProgress(
      frequentlyBoughtTrack,
      document.getElementById('app-product-frequently-bought-progress')
    );
    appUpdateWishlistCardIndicators(frequentlyBoughtTrack);
  }
  appUpdateCartIndicator();
  appUpdateProductStickyState();
  await appLoadProductReviews(id);
}
document.addEventListener('click', event => {
  const card = event.target.closest('.app-new-in-card[data-product-id], .app-product-related-card[data-product-id]');
  if (card && !event.target.closest('.app-new-in-wishlist')) {
    event.preventDefault();
    appOpenProduct(card.dataset.productId);
    return;
  }
});
document.addEventListener('keydown', event => {
  const card = event.target.closest && event.target.closest('.app-new-in-card[data-product-id], .app-product-related-card[data-product-id]');
  if (card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); appOpenProduct(card.dataset.productId); }
});

/* Full-screen product image viewer with pinch and double-tap zoom. */
let appProductImageViewer = null;
function appOpenProductImageViewer(imageUrl, altText) {
  if (!imageUrl) return;
  if (!appProductImageViewer) {
    const viewer = document.createElement('div');
    viewer.className = 'app-product-image-viewer';
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-modal', 'true');
    viewer.setAttribute('aria-label', 'Full-screen product image');
    viewer.innerHTML = '<button type="button" class="app-product-image-viewer-close" aria-label="Close image"><i class="ph-thin ph-x" aria-hidden="true"></i></button><img class="app-product-image-viewer-image" alt="">';
    document.body.appendChild(viewer);
    appProductImageViewer = viewer;
    const image = viewer.querySelector('img');
    const close = () => {
      viewer.classList.remove('is-open');
      image.style.transform = '';
      image.dataset.scale = '1';
      image.dataset.x = '0';
      image.dataset.y = '0';
      document.body.classList.remove('app-product-image-viewer-open');
    };
    viewer.querySelector('.app-product-image-viewer-close').addEventListener('click', close);
    viewer.addEventListener('click', event => { if (event.target === viewer) close(); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && viewer.classList.contains('is-open')) close();
    });
    let startDistance = 0, startScale = 1, startX = 0, startY = 0, startMidX = 0, startMidY = 0;
    let lastTap = 0, dragStartX = 0, dragStartY = 0;
    const pointDistance = (a,b) => Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    const applyTransform = (scale,x,y) => {
      const nextScale = Math.max(1, Math.min(4, scale));
      image.dataset.scale = String(nextScale);
      image.dataset.x = String(nextScale === 1 ? 0 : x);
      image.dataset.y = String(nextScale === 1 ? 0 : y);
      image.style.transform = 'translate3d(' + (nextScale === 1 ? 0 : x) + 'px,' + (nextScale === 1 ? 0 : y) + 'px,0) scale(' + nextScale + ')';
    };
    image.addEventListener('touchstart', event => {
      if (event.touches.length === 2) {
        startDistance = pointDistance(event.touches[0],event.touches[1]);
        startScale = Number(image.dataset.scale || 1);
        startX = Number(image.dataset.x || 0);
        startY = Number(image.dataset.y || 0);
        startMidX = (event.touches[0].clientX + event.touches[1].clientX) / 2;
        startMidY = (event.touches[0].clientY + event.touches[1].clientY) / 2;
      } else if (event.touches.length === 1) {
        dragStartX = event.touches[0].clientX - Number(image.dataset.x || 0);
        dragStartY = event.touches[0].clientY - Number(image.dataset.y || 0);
        const now = Date.now();
        if (now - lastTap < 280) applyTransform(Number(image.dataset.scale || 1) > 1 ? 1 : 2,0,0);
        lastTap = now;
      }
    }, {passive:true});
    image.addEventListener('touchmove', event => {
      if (event.touches.length === 2 && startDistance) {
        event.preventDefault();
        const distance = pointDistance(event.touches[0],event.touches[1]);
        const midX = (event.touches[0].clientX + event.touches[1].clientX) / 2;
        const midY = (event.touches[0].clientY + event.touches[1].clientY) / 2;
        const scale = Math.max(1,Math.min(4,startScale * distance / startDistance));
        applyTransform(scale,startX + midX - startMidX,startY + midY - startMidY);
      } else if (event.touches.length === 1 && Number(image.dataset.scale || 1) > 1) {
        event.preventDefault();
        applyTransform(Number(image.dataset.scale || 1),event.touches[0].clientX-dragStartX,event.touches[0].clientY-dragStartY);
      }
    }, {passive:false});
    image.addEventListener('touchend', () => { startDistance = 0; });
    image.addEventListener('dblclick', event => {
      event.preventDefault();
      applyTransform(Number(image.dataset.scale || 1) > 1 ? 1 : 2,0,0);
    });
  }
  const image = appProductImageViewer.querySelector('img');
  image.src = imageUrl;
  image.alt = altText || 'Product image';
  image.dataset.scale = '1';
  image.dataset.x = '0';
  image.dataset.y = '0';
  image.style.transform = '';
  appProductImageViewer.classList.add('is-open');
  document.body.classList.add('app-product-image-viewer-open');
}
document.addEventListener('click', event => {
  const image = event.target.closest('.app-product-gallery-slide img');
  if (!image) return;
  event.preventDefault();
  event.stopPropagation();
  appOpenProductImageViewer(image.currentSrc || image.src, image.alt);
});

function appUpdateProductImageWishlist() {
  const button = document.getElementById('app-product-wishlist');
  if (!button) return;
  const productId = appCurrentProduct && appCurrentProduct.id ? String(appCurrentProduct.id) : '';
  const active = !!productId && appWishlistProductIds.has(productId);
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', active ? 'Remove from favorites' : 'Add to favorites');
  const icon = button.querySelector('i');
  if (icon) icon.className = active ? 'ph-fill ph-heart-straight' : 'ph-thin ph-heart-straight';
}


/* APP BAG — shares cart and discount storage with the website. */
const appCartView = document.getElementById('app-cart-view');
const appCartContent = document.getElementById('app-cart-content');
let appCartReturnTab = 'Home';
let appCartRenderVersion = 0;
let appCartNeedsRender = true;
let appCartPromoFeedback = null;
let appCartPromoPending = false;
let appCartSummaryExpanded = false;
let appCartPromoRequestVersion = 0;
let appAppliedDiscount = null;
const appCartVendorCache = new Map();
const appCartHydratedProductIds = new Set();
const appCartVendorLoads = new Map();

try {
  const savedDiscount = localStorage.getItem('janedore_applied_discount');
  if (savedDiscount) appAppliedDiscount = JSON.parse(savedDiscount);
} catch (_) { appAppliedDiscount = null; }

function appCartFormat(value) { return appProductMoney(value); }
function appCartSafeCode(value) {
  return String(value || '').replace(/[^A-Za-z0-9_-]/g, '').substring(0, 20).toUpperCase();
}
function appCartSaveDiscount() {
  try {
    if (appAppliedDiscount) localStorage.setItem('janedore_applied_discount', JSON.stringify(appAppliedDiscount));
    else localStorage.removeItem('janedore_applied_discount');
  } catch (_) {}
}
function appCartUnitPrice(item) {
  const regular = Number(item.price) || 0;
  const sale = Number(item.salePrice) || 0;
  return sale > 0 && sale < regular ? sale : regular;
}
function appCartSubtotal(items) {
  return items.reduce((sum, item) => sum + appCartUnitPrice(item) * Math.max(1, Number(item.qty) || 1), 0);
}
function appCartOriginalSubtotal(items) {
  return items.reduce((sum, item) => sum + (Number(item.price) || 0) * Math.max(1, Number(item.qty) || 1), 0);
}
function appCartSaleSavings(items) {
  return Math.max(0, appCartOriginalSubtotal(items) - appCartSubtotal(items));
}
function appCartDiscountAmount(items, subtotal) {
  if (!appAppliedDiscount) return 0;
  const value = Number(appAppliedDiscount.value) || 0;
  if (appAppliedDiscount.type === 'percentage') return Math.round(subtotal * value) / 100;
  if (appAppliedDiscount.type === 'fixed_amount') return Math.min(value, subtotal);
  if (appAppliedDiscount.type === 'buy_x_get_y') {
    if (items.reduce((sum, item) => sum + Math.max(1, Number(item.qty) || 1), 0) < value) return 0;
    const prices = items.map(appCartUnitPrice).filter(price => price > 0);
    return prices.length ? Math.min.apply(null, prices) : 0;
  }
  return 0;
}
function appCartLoadProduct(productId) {
  const id = String(productId || '');
  if (!id) return Promise.resolve(null);
  if (appCartHydratedProductIds.has(id) && appProductCache.has(id)) return Promise.resolve(appProductCache.get(id));
  let load = appProductLoads.get(id);
  if (!load) {
    load = appProductDb.collection('products').doc(id).get();
    appProductLoads.set(id, load);
  }
  return load.then(function(snapshot) {
    appCartHydratedProductIds.add(id);
    if (!snapshot.exists) return null;
    const product = Object.assign({}, snapshot.data(), {id: snapshot.id});
    appProductCache.set(id, product);
    return product;
  }).catch(function(error) {
    console.warn('[APP BAG] Product lookup failed:', error && error.message);
    return null;
  }).finally(function() {
    appProductLoads.delete(id);
  });
}
function appCartLoadVendor(vendorId) {
  const id = String(vendorId || '');
  if (!id || id === 'unknown') return Promise.resolve(null);
  if (appCartVendorCache.has(id)) return Promise.resolve(appCartVendorCache.get(id));
  if (appCartVendorLoads.has(id)) return appCartVendorLoads.get(id);
  const load = appProductDb.collection('vendors').doc(id).get().then(function(snapshot) {
    const vendor = snapshot.exists ? Object.assign({id: snapshot.id}, snapshot.data()) : null;
    appCartVendorCache.set(id, vendor);
    return vendor;
  }).catch(function(error) {
    console.warn('[APP BAG] Brand delivery lookup failed:', error && error.message);
    appCartVendorCache.set(id, null);
    return null;
  }).finally(function() {
    appCartVendorLoads.delete(id);
  });
  appCartVendorLoads.set(id, load);
  return load;
}
async function appCartHydrateItems(items) {
  let changed = false;
  await Promise.all(items.map(async function(item) {
    const product = await appCartLoadProduct(item.productId);
    if (product) {
      if (!item.vendorId && product.vendorId) { item.vendorId = product.vendorId; changed = true; }
      if (!item.brand && product.brand) { item.brand = product.brand; changed = true; }
      if (!item.name && (product.name || product.title)) { item.name = product.name || product.title; changed = true; }
      // Keep cart pricing aligned with the current product record. A stored
      // zero/old salePrice must not hide a sale that is now active.
      const currentPrice = Number(product.price);
      const currentSalePrice = Number(product.salePrice);
      if (Number.isFinite(currentPrice) && currentPrice > 0 && Number(item.price) !== currentPrice) {
        item.price = currentPrice;
        changed = true;
      }
      const validSalePrice = Number.isFinite(currentSalePrice) && currentSalePrice > 0 && currentSalePrice < currentPrice
        ? currentSalePrice
        : 0;
      if (Number(item.salePrice) !== validSalePrice) {
        item.salePrice = validSalePrice;
        changed = true;
      }
      if (!item.thumbnail) {
        const images = appProductImages(product);
        if (images.length) { item.thumbnail = images[0]; changed = true; }
      }
    }
    const vendorId = appCartVendorId(item, product);
    await appCartLoadVendor(vendorId);
  }));
  if (changed) {
    try { localStorage.setItem('janedore_cart', JSON.stringify(items)); } catch (_) {}
  }
}
function appCartVendorId(item, product) {
  const brand = String((product && product.brand) || (item && item.brand) || '').trim().toUpperCase();
  // Only JANEDORE products may fall back to the house vendor. A guest brand
  // without a resolved vendor must not inherit JANEDORE's free-delivery offer.
  if (brand === 'JANEDORE') return 'vendor-janedore';
  return (product && product.vendorId) || (item && item.vendorId) || 'unknown';
}
function appCartGetShipments(items) {
  const groups = new Map();
  items.forEach(function(item) {
    const product = appProductCache.get(String(item.productId || '')) || null;
    const vendorId = appCartVendorId(item, product);
    const vendor = appCartVendorCache.get(vendorId) || null;
    const warehouse = vendor && String(vendor.warehouse || '').trim().toLowerCase();
    const key = warehouse ? 'warehouse:' + warehouse : vendorId;
    const brand = (vendor && (vendor.brand || vendor.name)) || (product && product.brand) || item.brand || 'JANEDORE';
    if (!groups.has(key)) groups.set(key, {key:key, brand:brand, brands:[], vendorIds:[], warehouse:!!warehouse, subtotal:0, eligible:true, minimum:0});
    const group = groups.get(key);
    if (group.brands.indexOf(brand) === -1) group.brands.push(brand);
    if (group.vendorIds.indexOf(vendorId) === -1) group.vendorIds.push(vendorId);
    group.subtotal += appCartUnitPrice(item) * Math.max(1, Number(item.qty) || 1);
    const offer = (vendor && vendor.freeDeliveryOffer) || (product && product.freeDeliveryOffer) || null;
    const minimum = Number(offer && offer.minimum);
    if (!(minimum > 0)) group.eligible = false;
    else group.minimum = Math.max(group.minimum, minimum);
  });
  const freeByCode = !!(appAppliedDiscount && appAppliedDiscount.type === 'free_shipping');
  return Array.from(groups.values()).map(function(group) {
    const reached = group.eligible && group.subtotal >= group.minimum;
    group.brand = group.brands.join(' and ');
    group.free = freeByCode || reached;
    group.remaining = group.eligible && !reached && !freeByCode ? group.minimum - group.subtotal : 0;
    return group;
  });
}
// One delivery fee per order, free from a minimum (server.js
// /api/delivery-pricing; defaults match the server's).
let appDeliveryPricing = { fee: 99, freeMinimum: 1000 };
fetch('/api/delivery-pricing').then(function(r) { return r.ok ? r.json() : null; }).then(function(d) {
  if (!d || !Number.isFinite(Number(d.fee)) || !Number.isFinite(Number(d.freeMinimum))) return;
  appDeliveryPricing = { fee: Number(d.fee), freeMinimum: Number(d.freeMinimum) };
  if (typeof appCheckoutActive !== 'undefined' && appCheckoutActive) appCheckoutRenderSummary();
  else if (typeof appRenderCart === 'function') appRenderCart(true);
}).catch(function() {});
// Same rule as server.js priceOrder(). collected: shipment keys the
// customer collects. Returns { fee, remaining, free, reason }.
function appCartOrderDelivery(items, collected) {
  const subtotal = appCartSubtotal(items);
  const afterDiscount = Math.max(0, subtotal - appCartDiscountAmount(items, subtotal));
  const delivered = appCartGetShipments(items).filter(function(g) { return !(collected && collected.indexOf(g.key) !== -1); });
  const byCode = !!(appAppliedDiscount && appAppliedDiscount.type === 'free_shipping');
  const byBrands = delivered.every(function(g) { return g.eligible && g.subtotal >= g.minimum; });
  const byMinimum = afterDiscount >= appDeliveryPricing.freeMinimum;
  const free = byCode || !delivered.length || byBrands || byMinimum || !(appDeliveryPricing.fee > 0);
  return {
    fee: free ? 0 : appDeliveryPricing.fee,
    free: free,
    reason: byCode ? 'code' : (!delivered.length ? 'collect' : (byBrands ? 'brands' : (byMinimum ? 'minimum' : ''))),
    remaining: free ? 0 : Math.max(0, appDeliveryPricing.freeMinimum - afterDiscount),
    progress: appDeliveryPricing.freeMinimum > 0 ? Math.max(0, Math.min(100, afterDiscount / appDeliveryPricing.freeMinimum * 100)) : 100
  };
}
function appCartDeliveryBanner(items) {
  const shipments = appCartGetShipments(items);
  if (!shipments.length) return '';
  if (appAppliedDiscount && appAppliedDiscount.type === 'free_shipping') {
    return '<div class="app-cart-delivery-banner is-free"><i class="ph-thin ph-truck" aria-hidden="true"></i><div class="app-cart-delivery-copy"><p>Your discount code includes free delivery.</p><div class="app-cart-delivery-track"><span style="width:100%"></span></div></div></div>';
  }
  const delivery = appCartOrderDelivery(items);
  const banner = function(free, text, progress) {
    return '<div class="app-cart-delivery-banner' + (free ? ' is-free' : '') + '"><i class="ph-thin ph-truck" aria-hidden="true"></i><div class="app-cart-delivery-copy"><p>' + text + '</p><div class="app-cart-delivery-track"><span style="width:' + progress + '%"></span></div></div></div>';
  };
  if (delivery.free) return banner(true, shipments.length > 1 ? 'Your order qualifies for free delivery from every brand.' : 'Your order qualifies for free delivery.', 100);
  return banner(false, 'Add <strong>' + appProductEscape(appCartFormat(delivery.remaining)) + '</strong> more to get free delivery' + (shipments.length > 1 ? ' from every brand' : '') + '.', delivery.progress);
}
function appCartPromoHtml() {
  const inputRow = '<div class="app-cart-promo-row"><input id="app-cart-promo-input" type="text" placeholder="Enter code" autocomplete="off" autocapitalize="off" aria-label="Discount code"' + (appCartPromoPending ? ' disabled' : '') + '><button type="button" id="app-cart-promo-apply"' + (appCartPromoPending ? ' disabled aria-busy="true"' : '') + '>' + (appCartPromoPending ? 'Applying…' : 'Apply') + '</button></div>';
  const feedback = appCartPromoFeedback && !(appAppliedDiscount && appCartPromoFeedback.type === 'success')
    ? '<p class="app-cart-promo-message ' + appProductEscape(appCartPromoFeedback.type) + '" role="status">' + appProductEscape(appCartPromoFeedback.message) + '</p>'
    : '';
  return '<section class="app-cart-promo">' + inputRow + feedback + '</section>';
}
function appCartDiscountDescription(discount) {
  if (discount.type === 'percentage') return discount.value + '% off';
  if (discount.type === 'fixed_amount') return appCartFormat(discount.value) + ' off';
  if (discount.type === 'free_shipping') return 'Free delivery';
  if (discount.type === 'buy_x_get_y') return 'Buy ' + discount.value + ' Get 1 Free';
  return 'Discount';
}
async function appCartApplyPromoCode() {
  if (appCartPromoPending) return;
  const input = document.getElementById('app-cart-promo-input');
  if (!input) return;
  const enteredCode = input.value;
  const code = appCartSafeCode(enteredCode);
  if (!code) {
    appCartPromoFeedback = {message:'Please enter a valid discount code.', type:'error'};
    appRenderCart();
    return;
  }
  const items = appProductCartItems();
  document.body.classList.remove('app-cart-empty-state');
  const subtotal = appCartSubtotal(items);
  const requestVersion = ++appCartPromoRequestVersion;
  appCartPromoPending = true;
  appCartPromoFeedback = null;
  appRenderCart();
  const pendingInput = document.getElementById('app-cart-promo-input');
  if (pendingInput) pendingInput.value = enteredCode;
  try {
    const response = await fetch('/api/discounts/lookup', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({code:code})
    });
    const data = await response.json().catch(function() { return {}; });
    if (requestVersion !== appCartPromoRequestVersion) return;
    if (!response.ok) throw new Error(data.error || 'We couldn’t verify this code. Please try again.');
    if (!data.found) throw new Error('This discount code is not valid.');
    const discount = data.discount || {};
    if (!discount.active) throw new Error('This discount is no longer active.');
    const now = new Date();
    if (discount.startDate && new Date(discount.startDate) > now) throw new Error('This discount is not yet active.');
    if (discount.endDate && new Date(discount.endDate) < now) throw new Error('This discount has expired.');
    if (discount.usageLimit !== null && discount.usageLimit !== undefined && (discount.usageCount || 0) >= discount.usageLimit) throw new Error('This discount has reached its usage limit.');
    if (discount.minimumPurchase && subtotal < Number(discount.minimumPurchase)) throw new Error('A minimum spend of ' + appCartFormat(discount.minimumPurchase) + ' applies to this code.');
    appAppliedDiscount = {
      id:discount.id,
      code:appCartSafeCode(discount.code || code),
      type:String(discount.type || ''),
      value:Number(discount.value) || 0,
      description:appCartDiscountDescription(discount)
    };
    appCartSaveDiscount();
    appCartPromoPending = false;
    appCartPromoFeedback = {message:'Discount applied: ' + appAppliedDiscount.description, type:'success'};
    appRenderCart();
  } catch (error) {
    if (requestVersion !== appCartPromoRequestVersion) return;
    appCartPromoPending = false;
    const message = error && error.name === 'TypeError'
      ? 'Could not reach the discount service. Please check your connection and try again.'
      : (error.message || 'This code could not be applied. Please try again.');
    appCartPromoFeedback = {message:message, type:'error'};
    appRenderCart();
    const nextInput = document.getElementById('app-cart-promo-input');
    if (nextInput) nextInput.value = enteredCode;
  }
}
function appCartRemovePromoCode() {
  appAppliedDiscount = null;
  appCartSaveDiscount();
  appCartPromoFeedback = {message:'Discount removed.', type:'success'};
  appRenderCart();
}
function appRecordRecentlyViewed(product) {
  if (!product || !product.id) return;
  try {
    const id = String(product.id);
    const saved = JSON.parse(localStorage.getItem('janedore_recently_viewed') || '[]');
    const ids = Array.isArray(saved) ? saved.map(String) : [];
    localStorage.setItem('janedore_recently_viewed', JSON.stringify([id].concat(ids.filter(function(value) { return value !== id; })).slice(0, 20)));
    const cached = JSON.parse(localStorage.getItem('janedore_recently_viewed_products') || '{}');
    cached[id] = product;
    const allowed = new Set([id].concat(ids.filter(function(value) { return value !== id; })).slice(0, 20));
    Object.keys(cached).forEach(function(key) { if (!allowed.has(key)) delete cached[key]; });
    localStorage.setItem('janedore_recently_viewed_products', JSON.stringify(cached));
  } catch (_) {}
}
async function appCartRecentlyViewedProducts() {
  let ids = [];
  try {
    const saved = JSON.parse(localStorage.getItem('janedore_recently_viewed') || '[]');
    ids = Array.isArray(saved) ? saved.map(String).slice(0, 12) : [];
  } catch (_) { ids = []; }
  const products = await Promise.all(ids.map(appCartLoadProduct));
  return products.filter(function(product) {
    return product && (!product.status || String(product.status).toLowerCase() === 'active');
  }).slice(0, 10);
}
function appBindSliderProgress(track, progress) {
  if (!track || !progress) return;
  const fill = progress.querySelector('.app-new-in-progress-fill');
  if (!fill) return;
  function update() {
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const visibleRatio = track.scrollWidth > 0 ? track.clientWidth / track.scrollWidth : 1;
    const thumbRatio = Math.min(1, visibleRatio);
    const travel = Math.max(0, progress.clientWidth * (1 - thumbRatio));
    const position = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
    fill.style.width = (thumbRatio * 100) + '%';
    fill.style.transform = 'translateX(' + (travel * position) + 'px)';
    progress.setAttribute('aria-valuenow', String(Math.round(position * 100)));
  }
  track.onscroll = update;
  if (progress._resizeHandler) window.removeEventListener('resize', progress._resizeHandler);
  progress._resizeHandler = update;
  window.addEventListener('resize', update);
  requestAnimationFrame(update);
}

function appCartRenderRecentlyViewed(renderVersion) {
  const section = document.getElementById('app-cart-recent');
  const track = document.getElementById('app-cart-recent-track');
  if (!section || !track) return;

  let ids = [];
  let cached = {};
  try {
    const savedIds = JSON.parse(localStorage.getItem('janedore_recently_viewed') || '[]');
    ids = Array.isArray(savedIds) ? savedIds.map(String).slice(0, 12) : [];
    cached = JSON.parse(localStorage.getItem('janedore_recently_viewed_products') || '{}') || {};
  } catch (_) { ids = []; cached = {}; }

  function paint(products) {
    if (renderVersion !== appCartRenderVersion || !section.isConnected) return;
    const visible = products.filter(function(product) {
      return product && (!product.status || String(product.status).toLowerCase() === 'active');
    }).slice(0, 10);
    if (!visible.length) {
      section.hidden = true;
      track.innerHTML = '';
      return;
    }
    const cardsHTML = visible.map(function(product) {
      return appHomepageProductCardHTML(product);
    }).join('');
    // Cached products are painted immediately, then refreshed from Firestore.
    // Do not replace the slider DOM when the refreshed cards are identical:
    // doing so reloads every image and makes Recently Viewed visibly flash.
    if (track.innerHTML !== cardsHTML) track.innerHTML = cardsHTML;
    section.hidden = false;
    appBindSliderProgress(track, document.getElementById('app-cart-recent-progress'));
  }

  const cachedProducts = ids.map(function(id) { return cached[id] || appProductCache.get(id) || null; }).filter(Boolean);
  if (cachedProducts.length) paint(cachedProducts);

  Promise.all(ids.map(appCartLoadProduct)).then(function(products) {
    if (renderVersion !== appCartRenderVersion || !section.isConnected) return;
    const fresh = products.filter(Boolean);
    try {
      const nextCache = Object.assign({}, cached);
      fresh.forEach(function(product) { nextCache[String(product.id)] = product; });
      localStorage.setItem('janedore_recently_viewed_products', JSON.stringify(nextCache));
    } catch (_) {}
    paint(fresh);
  }).catch(function(error) {
    console.warn('[APP BAG] Recently viewed products could not be refreshed:', error && error.message);
  });
}
function appCartOpen() {
  if (!appCartView) return;
  // Cart must fully replace the fixed Search layer when opened from Search.
  const searchView = document.getElementById('app-search-view');
  if (searchView && !searchView.hidden) {
    searchView.hidden = true;
    document.body.classList.remove('app-search-open');
    appSearchPreviousPage = null;
    appSearchPreviousFocus = null;
    if (location.hash === '#search') history.replaceState(null, '', location.pathname + location.search);
  }
  const alreadyOpen = !appCartView.hidden;
  if (!alreadyOpen) {
    const selected = navItems.find(function(item) { return item.classList.contains('selected') && item.dataset.tab !== 'Cart'; });
    appCartReturnTab = selected ? selected.dataset.tab : appActiveTab || 'Home';
  }
  appProductView.hidden = true;
  document.body.classList.remove('app-product-nav-hidden', 'app-cart-nav-hidden', 'app-cart-compact');
  appProductLastScrollY = 0;
  const sticky = document.getElementById('app-product-sticky-bar');
  if (sticky) sticky.hidden = true;
  document.querySelectorAll('.app-tab-content').forEach(function(view) { view.hidden = true; });
  const collectionPage = document.getElementById('app-shop-page');
  if (collectionPage) collectionPage.hidden = true;
  const header = document.querySelector('.app-header');
  const bottom = document.querySelector('.bottom-nav');
  if (header) header.hidden = true;
  if (bottom) bottom.hidden = false;
  // The bag now opens from the header; keep the current bottom tab selected.
  document.body.classList.remove('app-product-open', 'app-product-nav-hidden');
  appProductLastScrollY = 0;
  document.body.classList.add('app-cart-open');
  // The cart can reopen without a render, so always sync the empty-state
  // navigation state from the live cart contents on every open.
  document.body.classList.toggle('app-cart-empty-state', appProductCartItems().length === 0);
  appCartView.hidden = false;
  // Keep the order breakdown collapsed by default on every cart visit.
  appCartSummaryExpanded = false;
  // Keep the existing cart DOM when returning from another tab. Only rebuild
  // it when the cart contents have actually changed or it has never rendered.
  if (appCartNeedsRender) {
    appRenderCart();
  } else {
    const summaryDetails = document.getElementById('app-cart-summary-details');
    const summaryToggle = document.getElementById('app-cart-summary-toggle');
    const summaryIcon = summaryToggle && summaryToggle.querySelector('i');
    if (summaryDetails) summaryDetails.hidden = false;
    if (summaryToggle) {
      summaryToggle.setAttribute('aria-expanded', 'true');
      summaryToggle.setAttribute('aria-label', 'Collapse order breakdown');
    }
    if (summaryIcon) summaryIcon.className = 'ph-thin ph-caret-up';
  }
  window.scrollTo({top:0,behavior:'instant'});
  if (!alreadyOpen && location.hash !== '#bag') history.pushState({appCart:true}, '', location.pathname + location.search + '#bag');
}
function appCartClose(fromHistory) {
  if (!appCartView || appCartView.hidden) return;
  if (appCheckoutActive) appCheckoutExit(true);
  appCartView.hidden = true;
  document.body.classList.remove('app-cart-open', 'app-cart-empty-state', 'app-cart-nav-hidden', 'app-cart-compact');
  document.querySelectorAll('.app-tab-content').forEach(function(view) { view.hidden = view.dataset.view !== appCartReturnTab; });
  const header = document.querySelector('.app-header');
  const bottom = document.querySelector('.bottom-nav');
  if (header) header.hidden = false;
  if (bottom) bottom.hidden = false;
  const selected = navItems.find(function(item) { return item.dataset.tab === appCartReturnTab; });
  if (selected) appSelectNavigationTab(appCartReturnTab, selected);
  if (!fromHistory && location.hash === '#bag') history.back();
  window.scrollTo({top:0,behavior:'instant'});
}
// The quantity picker, the same as the website's bag (cart.js
// renderCartPage()): "Quantity: 1 ⌄", up to what's in stock (at most 10),
// with Remove at the top to take the item out of the bag.
// Colour and size pickers on each bag item, the same as the website's bag
// (cart.js cartVariantPickersHtml()): switch without leaving the bag.
// Sold-out choices are listed but can't be picked.
function appCartVariantPickersHtml(product, item, index) {
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const vi = Number(item.variantIndex) || 0;
  const sizesAll = Array.isArray(product.sizes) && product.sizes.length ? product.sizes : ['OS'];
  const variants = Array.isArray(product.variants) ? product.variants : [];
  let html = '';
  if (variants.length) {
    const opts = variants.map(function(v, i) {
      const inStock = sizesAll.some(function(sz) { return appProductSizeStock(product, i, sz) > 0; });
      const label = (v && v.color) || item.color || ('Option ' + (i + 1));
      return '<option value="' + i + '"' + (i === vi ? ' selected' : '') + (!inStock && i !== vi ? ' disabled' : '') + '>' + appProductEscape(label) + (inStock ? '' : ' (sold out)') + '</option>';
    }).join('');
    html += '<label class="app-cart-qty-select app-cart-variant-select">Colour:<select data-cart-variant-index="' + index + '" aria-label="Colour">' + opts + '</select>' + arrow + '</label>';
  }
  const sizes = sizesAll.filter(function(sz) { return sz !== 'OS'; });
  if (sizes.length) {
    const opts = sizes.map(function(sz) {
      const inStock = appProductSizeStock(product, vi, sz) > 0;
      return '<option value="' + appProductEscape(sz) + '"' + (sz === item.size ? ' selected' : '') + (!inStock && sz !== item.size ? ' disabled' : '') + '>' + appProductEscape(sz) + (inStock ? '' : ' (sold out)') + '</option>';
    }).join('');
    html += '<label class="app-cart-qty-select app-cart-variant-select">Size:<select data-cart-size-index="' + index + '" aria-label="Size">' + opts + '</select>' + arrow + '</label>';
  }
  return html ? '<div class="app-cart-item-pickers">' + html + '</div>' : '';
}
// Switch a bag item to another colour and/or size. A new colour keeps the
// size if it's in stock in that colour, otherwise takes the first size
// that is; the quantity is capped at what's left; an item switched to one
// already in the bag joins it; a ticked item stays ticked.
function appCartChangeVariant(index, newVi, newSize) {
  const items = appProductCartItems();
  const item = items[index];
  const product = item && appProductCache.get(String(item.productId || ''));
  if (!item || !product) return;
  const vi = newVi === null ? (Number(item.variantIndex) || 0) : newVi;
  const sizes = Array.isArray(product.sizes) && product.sizes.length ? product.sizes : ['OS'];
  let size = newSize || item.size || sizes[0];
  if (appProductSizeStock(product, vi, size) <= 0) {
    const firstInStock = sizes.find(function(sz) { return appProductSizeStock(product, vi, sz) > 0; });
    if (!firstInStock) { window.alert('That option is sold out.'); appRenderCart(); return; }
    size = firstInStock;
  }
  if (vi === (Number(item.variantIndex) || 0) && size === item.size) return;
  const oldKey = appCartSelectionLineKey(item);
  const state = appCartGetSelectionState(items);
  const wasChosen = state.selected.has(oldKey);
  const stock = appProductSizeStock(product, vi, size);
  const twin = items.find(function(other) { return other !== item && String(other.productId) === String(item.productId) && (Number(other.variantIndex) || 0) === vi && other.size === size; });
  const wanted = Math.max(1, Number(item.qty) || 1) + (twin ? Math.max(1, Number(twin.qty) || 1) : 0);
  let target = item;
  if (twin) {
    twin.qty = Math.max(1, Math.min(stock, wanted));
    items.splice(items.indexOf(item), 1);
    target = twin;
  } else {
    const variant = (product.variants || [])[vi] || {};
    const gallery = appProductGallery(product);
    item.variantIndex = vi;
    item.size = size;
    item.color = variant.color || 'Default';
    item.thumbnail = gallery.images.find(function(url, i) { return gallery.owners[i] === vi; }) || item.thumbnail;
    item.qty = Math.max(1, Math.min(Number(item.qty) || 1, stock));
  }
  if (target.qty < wanted) window.alert('Only ' + stock + ' left in this option. We’ve updated the quantity in your bag.');
  state.selected.delete(oldKey);
  if (wasChosen) state.selected.add(appCartSelectionLineKey(target));
  try { localStorage.setItem(appCartSelectionStorageKey, JSON.stringify(Array.from(state.selected))); } catch (_) {}
  localStorage.setItem('janedore_cart', JSON.stringify(items));
  if (typeof scheduleBagSync === 'function') scheduleBagSync();
  appRenderCart();
}
document.addEventListener('change', function(event) {
  const colour = event.target.closest && event.target.closest('[data-cart-variant-index]');
  if (colour) { appCartChangeVariant(Number(colour.dataset.cartVariantIndex), Number(colour.value), null); return; }
  const size = event.target.closest && event.target.closest('[data-cart-size-index]');
  if (size) appCartChangeVariant(Number(size.dataset.cartSizeIndex), null, size.value);
});
function appCartQtyOptions(product, item, quantity) {
  let max = 10;
  if (product) max = Math.min(10, Math.max(1, appProductSizeStock(product, Number(item.variantIndex) || 0, item.size || 'OS')));
  max = Math.max(max, quantity);
  let html = '<option value="0">Remove</option>';
  for (let n = 1; n <= max; n++) html += '<option value="' + n + '"' + (n === quantity ? ' selected' : '') + '>' + n + '</option>';
  return html;
}
function appRenderCart(skipHydration) {
  if (!appCartContent) return;
  // While checking out, the bag stays as it is; only the totals refresh.
  if (appCheckoutActive) { appCartNeedsRender = true; appCheckoutRenderSummary(); return; }
  appCartNeedsRender = false;
  const items = appProductCartItems();
  const renderVersion = ++appCartRenderVersion;
  const stepper = document.querySelector('.app-checkout-steps');
  appUpdateCartIndicator();
  if (!items.length) {
    // A discount belongs to the current bag, not to future shopping sessions.
    // Clear it as soon as the last item is removed so a new bag cannot inherit it.
    if (appAppliedDiscount) {
      appAppliedDiscount = null;
      appCartSaveDiscount();
    }
    if (appCartPromoPending) {
      appCartPromoRequestVersion++;
      appCartPromoPending = false;
    }
    appCartPromoFeedback = null;
    document.body.classList.add('app-cart-empty-state');
    if (stepper) stepper.hidden = true;
    const stickyCheckout = document.getElementById('app-cart-sticky-checkout');
    if (stickyCheckout) stickyCheckout.hidden = true;
    appCartContent.innerHTML = '<div class="app-cart-empty"><h2>Your cart is empty.</h2><p>Explore the collection and find something you’d love to bring home.</p><button type="button" id="app-cart-shop" class="app-favorites-signin-button">Continue shopping</button></div>';
    if (!skipHydration) appCartHydrateItems(items);
    return;
  }
  // Totals, the item count, delivery and the free-delivery banner count only
  // the ticked items (the ones that go to checkout).
  const selectionState = appCartGetSelectionState(items);
  const chosen = items.filter(function(item) { return selectionState.selected.has(appCartSelectionLineKey(item)); });
  const subtotal = appCartSubtotal(chosen);
  const discountAmount = appCartDiscountAmount(chosen, subtotal);
  const saleSavings = appCartSaleSavings(chosen);
  const originalSubtotal = appCartOriginalSubtotal(chosen);
  const saleDiscountPercent = originalSubtotal > 0 ? Math.round((saleSavings / originalSubtotal) * 100) : 0;
  const stickyItemCount = document.getElementById('app-cart-sticky-item-count');
  const stickyTotalValue = document.getElementById('app-cart-sticky-total-value');
  const summaryDetails = document.getElementById('app-cart-summary-details');
  const summarySubtotal = document.getElementById('app-cart-summary-subtotal');
  const summaryDiscount = document.getElementById('app-cart-summary-discount');
  const summaryDiscountRow = document.getElementById('app-cart-summary-discount-row');
  const summaryDiscountLabel = document.getElementById('app-cart-summary-discount-label');
  const summaryDelivery = document.getElementById('app-cart-summary-delivery');
  const summaryToggle = document.getElementById('app-cart-summary-toggle');
  const hasFreeDeliveryDiscount = !!(appAppliedDiscount && appAppliedDiscount.type === 'free_shipping');
  const itemCount = chosen.reduce(function(total, item) { return total + Math.max(1, Number(item.qty) || 1); }, 0);
  if (stickyItemCount) stickyItemCount.textContent = '· ' + itemCount + (itemCount === 1 ? ' item' : ' items');
  // Prices in the bag are already sale prices: the subtotal shows the
  // regular prices and the sale savings come off once.
  const bagDelivery = chosen.length ? appCartOrderDelivery(chosen) : { fee: 0, free: false };
  if (stickyTotalValue) stickyTotalValue.textContent = appCartFormat(Math.max(0, subtotal - discountAmount) + bagDelivery.fee);
  if (summarySubtotal) summarySubtotal.textContent = appCartFormat(originalSubtotal);
  const summaryItemsList = document.getElementById('app-cart-summary-items');
  if (summaryItemsList) { summaryItemsList.hidden = true; summaryItemsList.innerHTML = ''; }
  if (summaryDiscountRow) {
    if (saleSavings > 0) {
      summaryDiscountRow.hidden = false;
      summaryDiscountRow.style.removeProperty('display');
    } else {
      summaryDiscountRow.hidden = true;
      summaryDiscountRow.style.setProperty('display', 'none', 'important');
    }
  }
  if (summaryDiscountLabel) summaryDiscountLabel.textContent = saleDiscountPercent > 0 ? 'Discount (' + saleDiscountPercent + '%)' : 'Discount';
  if (summaryDiscount) summaryDiscount.textContent = '−' + appCartFormat(saleSavings);
  if (summaryDelivery) summaryDelivery.textContent = !chosen.length ? '—' : (bagDelivery.free ? 'Free' : appCartFormat(bagDelivery.fee));
  if (summaryDetails) summaryDetails.hidden = !appCartSummaryExpanded;
  appCartMeasureSummary();
  if (summaryToggle) {
    summaryToggle.setAttribute('aria-expanded', String(appCartSummaryExpanded));
    summaryToggle.setAttribute('aria-label', appCartSummaryExpanded ? 'Collapse order breakdown' : 'Expand order breakdown');
    const summaryIcon = summaryToggle.querySelector('i');
    if (summaryIcon) summaryIcon.className = appCartSummaryExpanded ? 'ph-thin ph-caret-up' : 'ph-thin ph-caret-down';
  }
  const cards = selectionState.groups.map(function(group) {
    const groupSelectedCount = group.items.filter(function(entry) { return selectionState.selected.has(entry.lineKey); }).length;
    const groupAllSelected = groupSelectedCount === group.items.length;
    const groupPartial = groupSelectedCount > 0 && !groupAllSelected;
    const brandCheckboxIcon = groupAllSelected ? 'ph-check' : (groupPartial ? 'ph-minus' : '');
    const groupHeader = '<header class="app-cart-brand-heading">' +
      '<button type="button" class="app-cart-select-brand' + (groupAllSelected ? ' is-selected' : '') + (groupPartial ? ' is-partial' : '') + '" data-cart-select-brand="' + appProductEscape(encodeURIComponent(group.key)) + '" aria-pressed="' + String(groupAllSelected) + '" aria-label="' + (groupAllSelected ? 'Deselect ' : 'Select ') + appProductEscape(group.label) + '"><i class="ph ' + brandCheckboxIcon + '" aria-hidden="true"></i></button>' +
      '<div class="app-cart-brand-heading-copy"><h2>' + appProductEscape(group.label) + '</h2><span>' + group.items.length + (group.items.length === 1 ? ' item' : ' items') + '</span></div>' +
      '</header>';
    const groupCards = group.items.map(function(entry) {
      const item = entry.item, index = entry.index;
      const quantity = Math.max(1, Number(item.qty) || 1);
      const image = typeof item.thumbnail === 'string' && /^https:\/\//i.test(item.thumbnail) ? item.thumbnail : '';
      const variant = item.color && item.color !== 'Default' ? ' · ' + item.color : '';
      const size = item.size && item.size !== 'OS' ? ' · Size ' + item.size : '';
      const product = appProductCache.get(String(item.productId || '')) || null;
      const badge = product ? appProductBadgeLabel(product) : '';
      const isSelected = selectionState.selected.has(entry.lineKey);
      const quantityLeading = quantity <= 1
        ? '<button type="button" class="app-cart-qty-action" data-cart-action="remove" data-index="' + index + '" aria-label="Remove ' + appProductEscape(item.name || 'product') + '"><i class="ph-thin ph-trash" aria-hidden="true"></i></button>'
        : '<button type="button" class="app-cart-qty-action" data-cart-action="minus" data-index="' + index + '" aria-label="Decrease quantity"><i class="ph-thin ph-minus" aria-hidden="true"></i></button>';
      return '<article class="app-cart-item' + (isSelected ? ' is-checkout-selected' : '') + '" data-cart-index="' + index + '" data-product-id="' + appProductEscape(item.productId || '') + '">' +
        // The photo with the quantity selector right under it, as wide.
        '<div class="app-cart-item-media"><div class="app-cart-item-image" role="button" tabindex="0" aria-label="View product details for ' + appProductEscape(item.name || 'Product') + '">' + (image ? '<img src="' + appProductEscape(image) + '" alt="">' : '') + (badge ? '<span class="app-cart-item-badge-slot"><span class="app-new-in-badge app-cart-item-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + appProductEscape(badge) + '</span></span>' : '') + '</div><label class="app-cart-qty-select">Quantity:<select data-cart-qty-index="' + index + '" aria-label="Quantity">' + appCartQtyOptions(product, item, quantity) + '</select><svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></label></div>' +
        '<div class="app-cart-item-info">' +
        '<p class="app-cart-item-brand">' + appProductEscape(appFormatBrandName(item.brand || '')) + '</p>' +
        '<h2>' + appProductEscape(item.name || 'Product') + '</h2>' + (product ? '' : '<p class="app-cart-item-variant">' + appProductEscape((variant + size).replace(/^ · /, '')) + '</p>') +
        (product ? appCartVariantPickersHtml(product, item, index) : '') +
        // Sits level with the bottom of the photo.
        (appProductIsFinalSale(product)
          ? '<p class="app-cart-return-note is-final-sale"><i class="ph ph-prohibit" aria-hidden="true"></i>Final sale: no returns</p></div>'
          : '<p class="app-cart-return-note"><i class="ph ph-arrows-clockwise" aria-hidden="true"></i>14-day returns and exchanges</p></div>') +
        '<button type="button" class="app-cart-select-item' + (isSelected ? ' is-selected' : '') + '" data-cart-select-item="' + index + '" aria-pressed="' + String(isSelected) + '" aria-label="' + (isSelected ? 'Deselect ' : 'Select ') + appProductEscape(item.name || 'product') + '"><i class="ph ' + (isSelected ? 'ph-check' : '') + '" aria-hidden="true"></i></button>' +
        // Under the tick box: remove this item, or move it to favorites.
        '<button type="button" class="app-cart-item-icon is-delete" data-cart-item-delete="' + index + '" aria-label="Remove ' + appProductEscape(item.name || 'product') + ' from your bag"><i class="ph-thin ph-trash" aria-hidden="true"></i></button>' +
        (item.productId ? '<button type="button" class="app-cart-item-icon is-favorite" data-cart-item-favorite="' + index + '" aria-label="Move ' + appProductEscape(item.name || 'product') + ' to favorites"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button>' : '') +
        '<div class="app-cart-item-price' + (Number(item.salePrice) > 0 && Number(item.salePrice) < Number(item.price) ? ' is-sale' : '') + '">' + (Number(item.salePrice) > 0 && Number(item.salePrice) < Number(item.price) ? '<s>' + appCartFormat(Number(item.price) * quantity) + '</s><strong>' + appCartFormat(Number(item.salePrice) * quantity) + '</strong>' : appCartFormat(appCartUnitPrice(item) * quantity)) + '</div></article>';
    }).join('');
    return '<section class="app-cart-brand-group" data-brand-key="' + appProductEscape(encodeURIComponent(group.key)) + '">' + groupHeader + '<div class="app-cart-items">' + groupCards + '</div></section>';
  }).join('');
  const selectedBrandCount = selectionState.selectedBrands.size;
  const brandCountLabel = selectedBrandCount + (selectedBrandCount === 1 ? ' brand selected' : ' brands selected');
  const brandCountElement = document.getElementById('app-cart-selected-brand-count');
  if (brandCountElement) brandCountElement.textContent = brandCountLabel;
  const deliveryBanner = chosen.length ? appCartDeliveryBanner(chosen) : '';
  const discountLabel = appAppliedDiscount && appAppliedDiscount.code
    ? 'Discount (' + appProductEscape(appAppliedDiscount.code) + ')'
    : 'Discount';
  const orderDiscountRow = discountAmount > 0 || hasFreeDeliveryDiscount
    ? '<div class="app-cart-order-summary-row app-cart-order-discount"><span>' + discountLabel + '</span><strong>' + (discountAmount > 0 ? '-' + appCartFormat(discountAmount) : 'Free delivery') + '</strong></div>'
    : '';
  const selectAllTarget = appCartSelectAllTarget(selectionState);
  const selectedLineCount = selectionState.selected.size;
  const allChosen = selectAllTarget.size > 0 && Array.from(selectAllTarget).every(function(key) { return selectionState.selected.has(key); });
  const someChosen = selectedLineCount > 0 && !allChosen;
  const bulkBar = '<div class="app-cart-bulk-bar">' +
    '<button type="button" class="app-cart-select-all" data-cart-select-all aria-pressed="' + String(allChosen) + '">' +
      '<span class="app-cart-select-brand' + (allChosen ? ' is-selected' : '') + (someChosen ? ' is-partial' : '') + '" aria-hidden="true"><i class="ph ' + (allChosen ? 'ph-check' : (someChosen ? 'ph-minus' : '')) + '"></i></span>' +
      '<span>' + (allChosen ? 'Deselect all' : 'Select all') + '</span></button>' +
    '<div class="app-cart-bulk-actions">' +
      '<button type="button" class="app-cart-bulk-action" data-cart-bulk="favorites"' + (selectedLineCount ? '' : ' disabled') + '><i class="ph-thin ph-heart-straight" aria-hidden="true"></i><span>Move to favorites</span></button>' +
      '<button type="button" class="app-cart-bulk-action" data-cart-bulk="delete"' + (selectedLineCount ? '' : ' disabled') + '><i class="ph-thin ph-trash" aria-hidden="true"></i><span>Delete</span></button>' +
    '</div></div>';
  appCartContent.innerHTML = (appCartSelectionFeedback ? '<p class="app-cart-selection-feedback" role="status">' + appProductEscape(appCartSelectionFeedback) + '</p>' : '') + (deliveryBanner ? '<div class="app-cart-delivery-slot" id="app-cart-delivery-slot">' + deliveryBanner + '</div>' : '') + bulkBar + cards;
  if (stepper) stepper.hidden = false;
  const stickyCheckout = document.getElementById('app-cart-sticky-checkout');
  if (stickyCheckout) stickyCheckout.hidden = false;
  if (!skipHydration) {
    appCartHydrateItems(items).then(function() {
      if (renderVersion === appCartRenderVersion && appCartView && !appCartView.hidden) appRenderCart(true);
    });
  }
}
document.addEventListener('change', event => {
  const select = event.target.closest && event.target.closest('[data-cart-qty-index]');
  if (!select) return;
  const items = appProductCartItems();
  const index = Number(select.dataset.cartQtyIndex);
  if (!items[index]) return;
  const qty = Number(select.value) || 0;
  if (qty <= 0) items.splice(index, 1);
  else items[index].qty = qty;
  localStorage.setItem('janedore_cart', JSON.stringify(items));
  if (typeof scheduleBagSync === 'function') scheduleBagSync();
  appRenderCart();
});
// Order summary breakdown: opened and closed by its arrow, by the drag
// handle (the breakdown follows the finger, then settles open or closed)
// and closed by scrolling the bag down. The handle never moves the bottom
// bar; only scrolling does.
// The summary's open height (styles.css adds the bottom space). Measured
// again whenever its contents change, e.g. the items list in checkout.
function appCartMeasureSummary() {
  const details = document.getElementById('app-cart-summary-details');
  if (!details) return;
  const padding = parseFloat(getComputedStyle(details).paddingBottom) || 0;
  details.style.setProperty('--cart-details-h', Math.max(0, details.scrollHeight - padding) + 'px');
}
function appCartSetSummaryExpanded(open) {
  appCartSummaryExpanded = !!open;
  const details = document.getElementById('app-cart-summary-details');
  const toggle = document.getElementById('app-cart-summary-toggle');
  const icon = toggle && toggle.querySelector('i');
  if (details) {
    appCartMeasureSummary();
    details.hidden = !appCartSummaryExpanded;
  }
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(appCartSummaryExpanded));
    toggle.setAttribute('aria-label', appCartSummaryExpanded ? 'Collapse order breakdown' : 'Expand order breakdown');
  }
  if (icon) icon.className = appCartSummaryExpanded ? 'ph-thin ph-caret-up' : 'ph-thin ph-caret-down';
}
const appCartSummaryDragZone = document.getElementById('app-cart-summary-drag-zone');
if (appCartSummaryDragZone && appCartView) {
  const sheet = document.getElementById('app-cart-sticky-checkout');
  const details = document.getElementById('app-cart-summary-details');
  let startY = 0, lastY = 0, lastMoveY = 0, full = 0, startOpen = false, dragging = false, height = 0;
  appCartSummaryDragZone.addEventListener('pointerdown', event => {
    if (!details) return;
    dragging = true;
    startY = lastY = lastMoveY = event.clientY;
    startOpen = appCartSummaryExpanded;
    full = details.scrollHeight || 80;
    height = startOpen ? full : 0;
    sheet.classList.add('is-dragging');
    appCartSummaryDragZone.setPointerCapture(event.pointerId);
  });
  appCartSummaryDragZone.addEventListener('pointermove', event => {
    if (!dragging) return;
    lastMoveY = lastY;
    lastY = event.clientY;
    const delta = lastY - startY;
    height = Math.max(0, Math.min(full, (startOpen ? full : 0) - delta));
    const share = height / full;
    details.style.maxHeight = height + 'px';
    details.style.opacity = String(share);
    details.style.paddingBottom = (12 * share) + 'px';
  });
  const finish = () => {
    if (!dragging) return;
    dragging = false;
    const moved = lastY - startY;
    const flick = lastY - lastMoveY;
    let open;
    if (Math.abs(moved) < 4) open = !startOpen;            // a tap on the handle
    else if (Math.abs(flick) > 3) open = flick < 0;         // follow a quick flick
    else open = height > full / 2;                          // else settle the nearer way
    sheet.classList.remove('is-dragging');
    details.style.removeProperty('max-height');
    details.style.removeProperty('opacity');
    details.style.removeProperty('padding-bottom');
    appCartSetSummaryExpanded(open);
  };
  appCartSummaryDragZone.addEventListener('pointerup', finish);
  appCartSummaryDragZone.addEventListener('pointercancel', finish);
}
if (appCartView) {
  appCartView.addEventListener('click', function(event) {
    const summaryButton = event.target.closest('#app-cart-summary-toggle');
    const brandSelectButton = event.target.closest('[data-cart-select-brand]');
    if (brandSelectButton) {
      appCartToggleBrandSelection(decodeURIComponent(brandSelectButton.dataset.cartSelectBrand || ''), brandSelectButton.getAttribute('aria-pressed') !== 'true');
      return;
    }
    if (event.target.closest('[data-cart-select-all]')) { appCartToggleSelectAll(); return; }
    const bulkButton = event.target.closest('[data-cart-bulk]');
    if (bulkButton) { if (!bulkButton.disabled) appCartBulkAction(bulkButton.dataset.cartBulk); return; }
    const itemDelete = event.target.closest('[data-cart-item-delete]');
    if (itemDelete) { appCartBulkAction('delete', Number(itemDelete.dataset.cartItemDelete)); return; }
    const itemFavorite = event.target.closest('[data-cart-item-favorite]');
    if (itemFavorite) { appCartBulkAction('favorites', Number(itemFavorite.dataset.cartItemFavorite)); return; }
    const itemSelectButton = event.target.closest('[data-cart-select-item]');
    if (itemSelectButton) {
      appCartToggleItemSelection(Number(itemSelectButton.dataset.cartSelectItem), itemSelectButton.getAttribute('aria-pressed') !== 'true');
      return;
    }

    if (summaryButton) {
      appCartSetSummaryExpanded(!appCartSummaryExpanded);
      return;
    }
    if (event.target.closest('#app-cart-checkout')) { if (appCheckoutActive) appCheckoutContinue(); else appCheckoutOpen(); return; }
  });
}
if (appCartContent) {
  appCartContent.addEventListener('click', function(event) {
    // Product navigation is intentionally limited to the cart product image.
    const cartProductImage = event.target.closest('.app-cart-item-image[role="button"]');
    if (cartProductImage) {
      const cartProduct = cartProductImage.closest('.app-cart-item[data-product-id]');
      if (cartProduct) appOpenProduct(cartProduct.dataset.productId);
      return;
    }
    const button = event.target.closest('[data-cart-action]');
    if (button) {
      const index = Number(button.dataset.index);
      const items = appProductCartItems();
      const item = items[index];
      if (!item) return;
      if (button.dataset.cartAction === 'remove') items.splice(index, 1);
      else if (button.dataset.cartAction === 'minus') item.qty = Math.max(1, (Number(item.qty) || 1) - 1);
      else if (button.dataset.cartAction === 'plus') item.qty = (Number(item.qty) || 1) + 1;
      localStorage.setItem('janedore_cart', JSON.stringify(items));
      if (typeof scheduleBagSync === 'function') scheduleBagSync();
      appRenderCart();
      return;
    }
    if (event.target.closest('#app-cart-shop')) {
      // Replace the cart history entry with the All Products collection so
      // Continue shopping never restores a remembered product detail screen.
      appCartClose(true);
      appOpenHomeCollection('all', false);
      history.replaceState(
        {appCollection:true, category:'all'},
        '',
        location.pathname + location.search + '#collection/all'
      );
      window.scrollTo({top:0,behavior:'instant'});
    }
  });
  appCartView.addEventListener('keydown', function(event) {
  });
  appCartContent.addEventListener('keydown', function(event) {
    const cartProductImage = event.target.closest && event.target.closest('.app-cart-item-image[role="button"]');
    if (cartProductImage && event.target === cartProductImage && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      const cartProduct = cartProductImage.closest('.app-cart-item[data-product-id]');
      if (cartProduct) appOpenProduct(cartProduct.dataset.productId);
      return;
    }
  });
}

function appUpdateQuantityControls() {
  const stock = appCurrentProduct ? appProductSizeStock(appCurrentProduct, appSelectedVariant, appSelectedSize || 'OS') : 0;
  const max = stock > 0 ? stock : 99;
  appProductQuantity = Math.max(1, Math.min(appProductQuantity, max));
  const value = document.getElementById('app-product-qty');
  const minus = document.getElementById('app-product-qty-minus');
  const plus = document.getElementById('app-product-qty-plus');
  if (value) value.textContent = String(appProductQuantity);
  if (minus) minus.disabled = appProductQuantity <= 1;
  if (plus) plus.disabled = stock <= 0 || appProductQuantity >= max;
}
function appBuyNowCurrentProduct() {
  if (!appCurrentProduct) return;
  const hasSizes = appProductHasSizes(appCurrentProduct);
  const resolvedSize = hasSizes ? appSelectedSize : 'OS';
  if ((hasSizes && !resolvedSize) || appProductSizeStock(appCurrentProduct, appSelectedVariant, resolvedSize) <= 0) {
    appUpdateProductStickyState();
    return;
  }
  appAddCurrentProductToBag();
  appCartOpen();
}
function appAddProductLineToBag(product, variantIndex, size, qty, thumbnail) {
  const items = appProductCartItems();
  const existing = items.find(item => item.productId === product.id && item.size === size && Number(item.variantIndex || 0) === variantIndex);
  if (existing) existing.qty = (Number(existing.qty) || 0) + qty;
  else {
    const variant = (product.variants || [])[variantIndex] || {};
    items.push({
      productId:product.id,
      vendorId:product.vendorId || 'vendor-janedore',
      variantIndex,
      size,
      qty,
      name:product.name || product.title || '',
      brand:product.brand || '',
      price:product.price,
      salePrice:product.salePrice,
      color:variant.color || variant.colour || 'Default',
      thumbnail:thumbnail || product.imageUrl || ''
    });
  }
  localStorage.setItem('janedore_cart',JSON.stringify(items));
  // New products join an already-selected brand automatically. A fourth
  // brand stays in the bag but remains unselected until a slot is available.
  const cartSelection = appCartGetSelectionState(items);
  const added = existing || items.find(item =>
    item.productId === product.id &&
    item.size === size &&
    Number(item.variantIndex || 0) === variantIndex
  );
  const addedLineKey = appCartSelectionLineKey(added);
  const addedBrandKey = appCartBrandKey(added);
  if (cartSelection.selectedBrands.has(addedBrandKey) || cartSelection.selectedBrands.size < appCartBrandSelectionLimit) {
    cartSelection.selected.add(addedLineKey);
    try { localStorage.setItem(appCartSelectionStorageKey, JSON.stringify(Array.from(cartSelection.selected))); } catch (_) {}
  }
  appCartNeedsRender = true;
  appUpdateCartIndicator();
  appShowAddedToast('Added to bag', 'ph-check-circle', 'cart');
}
// The plus on a saved product: a one-size, one-colour product in stock goes
// straight into the bag; anything with a size or colour to choose opens its
// product page to choose it there.
function appAddFavoriteToBag(productId) {
  const id = String(productId || '');
  const product = appProductCache.get(id) || appShopProducts.find(item => String(item.id) === id);
  if (!product) { appOpenProduct(id); return; }
  const variants = Array.isArray(product.variants) ? product.variants : [];
  if (appProductHasSizes(product) || variants.length > 1 || appProductSizeStock(product, 0, 'OS') <= 0) {
    appOpenProduct(id);
    return;
  }
  const images = variants[0] && variants[0].images;
  const thumbnail = (images && ((images.model && images.model[0]) || (images.flat && images.flat[0]))) || product.imageUrl || '';
  appAddProductLineToBag(product, 0, 'OS', 1, thumbnail);
}
function appAddCurrentProductToBag() {

  if (!appCurrentProduct) return;
  const hasSizes = appProductHasSizes(appCurrentProduct);
  const resolvedSize = hasSizes ? appSelectedSize : 'OS';
  if ((hasSizes && !resolvedSize) || appProductSizeStock(appCurrentProduct, appSelectedVariant, resolvedSize) <= 0) {
    appUpdateProductStickyState();
    return;
  }
  appAddProductLineToBag(
    appCurrentProduct,
    appSelectedVariant,
    resolvedSize,
    appProductQuantity,
    appGalleryImages.find((url,index) => appGalleryOwners[index] === appSelectedVariant) || appGalleryImages[0] || appCurrentProduct.imageUrl || ''
  );
  
  const button = document.getElementById('app-product-sticky-add');
  const label = button && button.querySelector('.app-product-sticky-label');
  if (label && button && !button.disabled) {
    label.textContent = 'Added';
    setTimeout(() => {
      if (label.isConnected && appCurrentProduct) label.textContent = 'Add to bag';
    }, 1400);
  }
}
window.addEventListener('popstate', event => {
  // Search is a page in the app history. Restore it when Back returns from a
  // product, and support Forward navigation back into Search.
  const searchView = document.getElementById('app-search-view');
  const qrScanView = document.getElementById('app-qr-scan-view');
  if (event.state && event.state.appSearch && searchView && searchView.hidden && !(qrScanView && !qrScanView.hidden)) {
    if (appProductView && !appProductView.hidden) {
      appProductReturnToSearch = true;
      appProductClose();
      return;
    }
    appSearchPreviousPage = appSearchCapturePage();
    document.querySelectorAll('.app-tab-content').forEach(view => { view.hidden = true; });
    if (appProductView) appProductView.hidden = true;
    const cart = document.getElementById('app-cart-view'); if (cart) cart.hidden = true;
    const collection = document.getElementById('app-shop-page'); if (collection) collection.hidden = true;
    const header = document.querySelector('.app-header'); if (header) header.hidden = true;
    const stickyBar = document.getElementById('app-product-sticky-bar'); if (stickyBar) stickyBar.hidden = true;
    document.body.classList.remove('app-product-open','app-cart-open','app-cart-empty-state');
    searchView.hidden = false;
    document.body.classList.add('app-search-open');
    if(appSearchBody)appSearchBody.scrollTop=appSearchScrollTop;
    return;
  }
  if (searchView && !searchView.hidden) { appCloseSearch(true); return; }
  if (document.getElementById('app-qr-scan-view') && !document.getElementById('app-qr-scan-view').hidden) { appCloseQRScan(true); return; }
  if (appCheckoutActive && appCheckoutStep !== 4) { appCheckoutExit(true); return; }
  if (appCartView && !appCartView.hidden) { if (appCheckoutActive) appCheckoutExit(true); appCartClose(true); return; }

  const collectionPage = document.getElementById('app-shop-page');
  if (event.state && event.state.appShopDirectory) { appOpenShopDirectory(event.state.key, false); return; }
  if (collectionPage && !collectionPage.hidden && appCollectionReturn && appCollectionReturn.shopDirectoryKey) {
    // Restore the parent directory as a real page transition: hide the
    // collection surface first, then reveal the exact directory entry.
    const key = appCollectionReturn.shopDirectoryKey;
    appCollectionReturn = null;
    appShowTabPage('Shop');
    history.replaceState(
      {appShopDirectory:true,key},
      '',
      location.pathname + location.search + '#shop/' + encodeURIComponent(key)
    );
    appOpenShopDirectory(key, false);
    return;
  }
  if (appActiveTab === 'Shop' && document.body.classList.contains('app-shop-browse-open') && !(event.state && event.state.appShopDirectory)) { appCloseShopDirectory(); return; }
  if (event.state && event.state.appCollection) {
    // Back/Forward between collection pills restores the exact parent and active category.
    if (!collectionPage || collectionPage.hidden) {
      appOpenHomeCollection(event.state.category || 'all', false, {gender:event.state.gender || 'all',sortMode:event.state.sortMode || 'featured'});
    }
    appShopRestorePillState(event.state.category || 'all', event.state.activeCategory || event.state.category || 'all', false);
    return;
  }
  if (collectionPage && !collectionPage.hidden && appCollectionReturn) {
    // Browser Back and the collection's own arrow share this return path.
    appRestoreCollectionReturn();
    return;
  }

  if (location.hash.startsWith('#product/')) {
    appProductReturnToSearch = !!(event.state && event.state.appProductFromSearch);
    appOpenProduct(decodeURIComponent(location.hash.slice(9)),false);
  } else if (appProductView && !appProductView.hidden) appProductClose();
});

// Pull-to-refresh is limited to the three top-level tabs. It refreshes the
// current tab's live content without navigating or reloading the whole app.
(function setupAppPullToRefresh() {
  const shell = document.querySelector('.app-shell');
  if (!shell) return;
  const indicator = document.createElement('div');
  indicator.className = 'app-pull-refresh-indicator';
  indicator.setAttribute('role', 'status');
  indicator.setAttribute('aria-live', 'polite');
  indicator.innerHTML = '<span class="app-pull-refresh-spinner" aria-hidden="true"></span><span class="app-pull-refresh-label">Pull to refresh</span>';
  shell.appendChild(indicator);

  let startY = 0;
  let pullDistance = 0;
  let tracking = false;
  let refreshing = false;
  let content = null;
  const threshold = 68;
  const maxPull = 104;

  function eligible() {
    if (!['Home', 'Shop', 'Discover'].includes(appActiveTab)) return false;
    const cart = document.getElementById('app-cart-view');
    const collection = document.getElementById('app-shop-page');
    return window.scrollY <= 1 &&
      (!appProductView || appProductView.hidden) &&
      (!cart || cart.hidden) &&
      (!collection || collection.hidden);
  }
  function setPull(distance) {
    pullDistance = Math.min(maxPull, Math.max(0, distance));
    const progress = Math.min(1, pullDistance / threshold);
    indicator.style.setProperty('--pull-progress', String(progress));
    indicator.style.transform = 'translate(-50%, ' + Math.max(0, pullDistance - 38) + 'px)';
    const label = indicator.querySelector('.app-pull-refresh-label');
    if (label) label.textContent = pullDistance >= threshold ? 'Release to refresh' : 'Pull to refresh';
    if (content) content.style.transform = 'translate3d(0,' + Math.round(pullDistance * .42) + 'px,0)';
    indicator.classList.toggle('is-ready', pullDistance >= threshold);
  }
  function resetPull() {
    if (content) {
      const releasedContent = content;
      releasedContent.style.transform = '';
      window.setTimeout(() => releasedContent.classList.remove('app-pull-refresh-moving'), 220);
    }
    indicator.classList.remove('is-visible', 'is-refreshing', 'is-ready');
    setPull(0);
    indicator.style.transform = 'translate(-50%, -42px)';
    content = null;
    pullDistance = 0;
    tracking = false;
  }
  async function refreshCurrentTab() {
    if (appActiveTab === 'Home') {
      // Re-fetch the shared homepage configuration without resetting the
      // selected category, scroll history, or bottom-navigation state.
      const response = await fetch('/api/app-homepage', {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!response.ok) throw new Error('Homepage refresh unavailable');
      const data = await response.json();
      const heroImage = document.getElementById('app-home-hero-image');
      const heading = document.getElementById('app-home-hero-heading');
      if (heroImage && data.heroImageUrl) heroImage.src = data.heroImageUrl;
      appSetHeroVideo(data.heroVideoUrl);
      if (heading) heading.textContent = data.heroHeading || '';
      const welcomeImage = document.getElementById('app-welcome-image');
      if (welcomeImage && data.heroImageUrl) welcomeImage.src = data.heroImageUrl;
      // Refresh the live New In response and update the in-memory product
      // cache; the existing cards remain visible while the request completes.
      const productsResponse = await fetch('/api/app-new-in', {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (productsResponse.ok) {
        const productsData = await productsResponse.json();
        (Array.isArray(productsData.products) ? productsData.products : []).forEach(product => {
          if (product && product.id) appProductCache.set(String(product.id), product);
        });
      }
    }
    // Shop and Discover are intentionally empty tabs at present. The gesture
    // still completes there without taking the customer to another screen.
  }

  document.addEventListener('touchstart', event => {
    if (refreshing || !eligible() || event.touches.length !== 1) return;
    startY = event.touches[0].clientY;
    tracking = startY <= 150;
    if (!tracking) return;
    content = document.querySelector('.app-tab-content[data-view="' + appActiveTab + '"]');
  }, { passive: true });

  document.addEventListener('touchmove', event => {
    if (!tracking || refreshing || event.touches.length !== 1) return;
    const delta = event.touches[0].clientY - startY;
    if (delta <= 0) {
      setPull(0);
      return;
    }
    if (window.scrollY > 1) { tracking = false; return; }
    event.preventDefault();
    if (pullDistance === 0) {
      indicator.classList.add('is-visible');
      if (content) content.classList.add('app-pull-refresh-moving');
    }
    setPull(delta * .72);
  }, { passive: false });

  document.addEventListener('touchend', async () => {
    if (!tracking || refreshing) return;
    tracking = false;
    if (pullDistance < threshold) {
      resetPull();
      return;
    }
    refreshing = true;
    indicator.classList.add('is-refreshing');
    indicator.style.transform = 'translate(-50%, 18px)';
    const label = indicator.querySelector('.app-pull-refresh-label');
    if (label) label.textContent = 'Refreshing…';
    if (content) {
      content.classList.remove('app-pull-refresh-moving');
      content.style.transform = 'translate3d(0,42px,0)';
    }
    try {
      await refreshCurrentTab();
    } catch (error) {
      console.warn('[APP REFRESH] Could not refresh current tab:', error.message);
    } finally {
      refreshing = false;
      resetPull();
    }
  }, { passive: true });

  document.addEventListener('touchcancel', () => {
    if (tracking && !refreshing) resetPull();
  }, { passive: true });
})();

// Customer scanner: QR codes open brand pages; product barcodes find catalogue items.
let appQRScanPrevious = null;
let appQRMediaStream = null;
let appQRCameraRequest = 0;
let appQRScanActive = false;
let appQRLastDetected = '';
let appQRReader = null;
let appQRReaderControls = null;

function appQRStopDetection() {
  appQRScanActive = false;
  if (appQRReaderControls) {
    try { appQRReaderControls.stop(); } catch (_) {}
    appQRReaderControls = null;
  }
}
function appQRStopCamera() {
  appQRCameraRequest++;
  appQRStopDetection();
  if (appQRMediaStream) {
    appQRMediaStream.getTracks().forEach(track => track.stop());
    appQRMediaStream = null;
  }
  const video = document.getElementById('app-qr-camera-video');
  if (video) { video.pause(); video.srcObject = null; }
  const frame = document.getElementById('app-qr-camera-frame');
  if (frame) frame.classList.remove('is-live');
}
function appQRShowResult(value, format) {
  appQRLastDetected = value;
  appQRStopDetection();
  const result = document.getElementById('app-qr-scan-result');
  const label = result && result.querySelector('.app-qr-scan-result-label');
  const output = document.getElementById('app-qr-scan-result-value');
  const again = document.getElementById('app-qr-scan-again');
  if (result) result.hidden = false;
  if (label) label.textContent = format === 'QR_CODE' ? 'QR code detected' : 'Product barcode detected';
  if (output) output.textContent = format === 'QR_CODE' ? 'Opening the matching brand or page…' : 'Looking for this product on Janedore…';
  if (again) again.hidden = true;
  const status = document.getElementById('app-qr-camera-status');
  if (status) status.textContent = format === 'QR_CODE' ? 'QR code detected.' : 'Product barcode detected.';
  if (format === 'QR_CODE') appQRHandleDetectedLink(value);
  else appQRFindProductByBarcode(value);
}
async function appQRHandleDetectedLink(value) {
  let destination;
  try {
    destination = new URL(String(value || '').trim(), window.location.origin);
    if (!['http:', 'https:'].includes(destination.protocol)) throw new Error('Unsupported link type');
  } catch (error) {
    appQRShowLinkError('This QR code is not a valid Janedore brand link.');
    return;
  }
  const currentHost = window.location.hostname.toLowerCase();
  const targetHost = destination.hostname.toLowerCase();
  const janedoreHost = host => host === currentHost || host === 'janedore.co.za' || host.endsWith('.janedore.co.za');
  if (!janedoreHost(targetHost)) {
    appQRShowLinkError('This QR code does not belong to a Janedore brand or page.');
    return;
  }
  const pathSegments = destination.pathname.split('/').filter(Boolean);
  if (pathSegments.length === 2 && pathSegments[0].toLowerCase() === 'brands') {
    const slug = decodeURIComponent(pathSegments[1]);
    try {
      const brands = await appPreloadBrandDirectory();
      const brand = brands.find(item => String(item.slug || '').toLowerCase() === slug.toLowerCase() || String(item.id || '').toLowerCase() === slug.toLowerCase());
      if (!brand) {
        appQRShowLinkError('We couldn’t find this brand on Janedore.');
        return;
      }
      const brandSlug = String(brand.slug || brand.id || slug);
      appCloseQRScan(false);
      appOpenBrand(brandSlug);
      return;
    } catch (error) {
      appQRShowLinkError('We couldn’t load this brand right now. Please try again.');
      return;
    }
  }
  const hashProductId = destination.hash.startsWith('#product/') ? destination.hash.slice(9) : '';
  if (hashProductId) {
    appCloseQRScan(false);
    appOpenProduct(decodeURIComponent(hashProductId));
    return;
  }
  if (pathSegments.length === 2 && pathSegments[0].toLowerCase() === 'products') {
    const slug = decodeURIComponent(pathSegments[1]);
    try {
      const snapshot = await appProductDb.collection('products').where('slug', '==', slug).limit(1).get();
      if (snapshot.empty) {
        appQRShowLinkError('We couldn’t find that product. Please check the QR code and try again.');
        return;
      }
      const productDoc = snapshot.docs[0];
      appProductCache.set(String(productDoc.id), {...productDoc.data(), id:productDoc.id});
      appCloseQRScan(false);
      appOpenProduct(productDoc.id);
      return;
    } catch (error) {
      console.warn('[APP SCAN] Product QR lookup failed:', error.message);
      appQRShowLinkError('We couldn’t open that product right now. Please try again.');
      return;
    }
  }
  appQRShowLinkError('This QR code does not contain a recognised Janedore brand or product link.');
}
async function appQRFindProductByBarcode(value) {
  const barcode = String(value || '').replace(/\s+/g, '').trim();
  if (!/^\d{8,14}$/.test(barcode)) {
    appQRShowLinkError('This barcode format is not supported. Please try another product barcode.');
    return;
  }
  try {
    const snapshot = await appProductDb.collection('products').where('barcode', '==', barcode).limit(1).get();
    if (snapshot.empty) {
      appQRShowLinkError('We couldn’t find this product on Janedore.');
      return;
    }
    const productDoc = snapshot.docs[0];
    appProductCache.set(String(productDoc.id), {...productDoc.data(), id:productDoc.id});
    appCloseQRScan(false);
    appOpenProduct(productDoc.id);
  } catch (error) {
    console.warn('[APP SCAN] Product barcode lookup failed:', error.message);
    appQRShowLinkError('We couldn’t search for this product right now. Please try again.');
  }
}
function appQRShowLinkError(message) {
  const result = document.getElementById('app-qr-scan-result');
  const label = result && result.querySelector('.app-qr-scan-result-label');
  const output = document.getElementById('app-qr-scan-result-value');
  const again = document.getElementById('app-qr-scan-again');
  if (label) label.textContent = 'No match found';
  if (output) output.textContent = message;
  if (again) again.hidden = false;
  if (result) result.hidden = false;
  const status = document.getElementById('app-qr-camera-status');
  if (status) status.textContent = message;
}
// In the Android app, Capacitor's Barcode Scanner plugin opens the phone's
// own scanner screen; the web page's camera can be refused inside the app.
function appNativeBarcodeScanner() {
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
  if (cap.isPluginAvailable && !cap.isPluginAvailable('CapacitorBarcodeScanner')) return null;
  return (cap.Plugins && cap.Plugins.CapacitorBarcodeScanner) || null;
}
async function appQRStartNativeScan(scanner, requestId) {
  const status = document.getElementById('app-qr-camera-status');
  const frame = document.getElementById('app-qr-camera-frame');
  const scanViewHidden = () => document.getElementById('app-qr-scan-view')?.hidden;
  try {
    // hint 17 = every supported format; cameraDirection 1 = back camera.
    const scan = await scanner.scanBarcode({
      hint: 17,
      cameraDirection: 1,
      scanInstructions: 'Point your camera at a brand QR code or product barcode.'
    });
    if (requestId !== appQRCameraRequest || scanViewHidden()) return;
    const text = scan && scan.ScanResult ? String(scan.ScanResult).trim() : '';
    if (!text) { appCloseQRScan(false); return; }
    // Links (brand and product QR codes) open as pages; anything else is a
    // product barcode. format 0 is the plugin's QR code type.
    const isLink = /^https?:\/\//i.test(text) || /(^|\.)janedore\.co\.za\//i.test(text);
    appQRShowResult(text, isLink || (scan && scan.format === 0) ? 'QR_CODE' : 'BARCODE');
  } catch (error) {
    if (requestId !== appQRCameraRequest || scanViewHidden()) return;
    const message = String((error && (error.message || error.code)) || '');
    console.warn('[APP SCAN] Native scanner:', message);
    // Closing the scanner screen comes back as an error: return to where the
    // customer was.
    if (/cancel/i.test(message)) { appCloseQRScan(false); return; }
    if (frame) frame.classList.add('has-error');
    if (status) status.textContent = /permission|denied/i.test(message)
      ? 'Janedore needs your camera to scan codes. Open your phone’s Settings, go to Apps, then Janedore, then Permissions, set Camera to Allow, and try again.'
      : 'The scanner could not start. Please try again.' + (message ? ' (' + message + ')' : '');
    const again = document.getElementById('app-qr-scan-again');
    if (again) again.hidden = false;
  }
}
async function appQRStartCamera() {
  const nativeScanner = appNativeBarcodeScanner();
  if (nativeScanner) {
    appQRStopCamera();
    const status = document.getElementById('app-qr-camera-status');
    const frame = document.getElementById('app-qr-camera-frame');
    if (frame) frame.classList.remove('is-live','has-error');
    if (status) status.textContent = 'Opening the scanner…';
    const result = document.getElementById('app-qr-scan-result');
    if (result) result.hidden = true;
    appQRStartNativeScan(nativeScanner, appQRCameraRequest);
    return;
  }
  const video = document.getElementById('app-qr-camera-video');
  const frame = document.getElementById('app-qr-camera-frame');
  const status = document.getElementById('app-qr-camera-status');
  if (!video || !frame || !status) return;
  appQRStopCamera();
  const requestId = appQRCameraRequest;
  frame.classList.remove('is-live','has-error');
  status.textContent = 'Starting camera…';
  const result = document.getElementById('app-qr-scan-result');
  if (result) result.hidden = true;
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    frame.classList.add('has-error');
    status.textContent = 'Camera access requires HTTPS and a supported browser. Open Janedore directly in Chrome and try again.';
    return;
  }
  if (!window.ZXingBrowser || !window.ZXingBrowser.BrowserMultiFormatReader) {
    frame.classList.add('has-error');
    status.textContent = 'The scanner could not load. Check your internet connection and try again.';
    return;
  }
  try {
    // Request permission directly so Chrome can show its camera prompt and
    // surface the actual browser permission error before ZXing starts decoding.
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    if (requestId !== appQRCameraRequest || document.getElementById('app-qr-scan-view')?.hidden) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    appQRMediaStream = stream;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    // Android's in-app browser can refuse play() once the tap that opened
    // the scanner has passed (the permission prompt sits in between). The
    // camera itself is open, and ZXing starts the video again below, so a
    // refused play() must not be reported as a blocked camera.
    let videoPlaying = true;
    try { await video.play(); } catch (playError) {
      videoPlaying = false;
      console.warn('[APP SCAN] Video play refused:', playError && playError.name);
    }
    if (!videoPlaying) {
      // A tap always counts as permission to play video.
      status.textContent = 'Tap here to start the camera.';
      await new Promise(resolve => frame.addEventListener('click', resolve, { once: true }));
      if (requestId !== appQRCameraRequest || document.getElementById('app-qr-scan-view')?.hidden) return;
      try { await video.play(); } catch (playError) { console.warn('[APP SCAN] Video play refused after tap:', playError && playError.name); }
    }
    appQRReader = appQRReader || new window.ZXingBrowser.BrowserMultiFormatReader();
    appQRScanActive = true;
    status.textContent = 'Point your camera at a brand QR code or product barcode.';
    const controls = await appQRReader.decodeFromStream(stream, video, (decoded, error) => {
      if (!appQRScanActive || requestId !== appQRCameraRequest) return;
      if (decoded) {
        const rawFormat = decoded.getBarcodeFormat ? decoded.getBarcodeFormat() : null;
        const isQrCode = !!(window.ZXingBrowser.BarcodeFormat && rawFormat === window.ZXingBrowser.BarcodeFormat.QR_CODE);
        const text = decoded.getText ? decoded.getText() : '';
        appQRShowResult(text, isQrCode ? 'QR_CODE' : String(rawFormat || 'BARCODE'));
      }
    });
    if (requestId !== appQRCameraRequest || document.getElementById('app-qr-scan-view')?.hidden) {
      controls.stop();
      return;
    }
    appQRReaderControls = controls;
    frame.classList.add('is-live');
  } catch (error) {
    if (requestId !== appQRCameraRequest) return;
    appQRStopDetection();
    if (appQRMediaStream) {
      appQRMediaStream.getTracks().forEach(track => track.stop());
      appQRMediaStream = null;
    }
    video.pause();
    video.srcObject = null;
    frame.classList.add('has-error');
    console.warn('[APP SCAN] Camera start failed:', error && error.name, error && error.message);
    const errorCode = error && error.name ? ' (' + error.name + ')' : '';
    if (error && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError' || error.name === 'SecurityError')) {
      // Inside the Android or iPhone app the phone's own settings decide;
      // in a browser it is that site's camera setting.
      status.textContent = (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()
        ? 'Janedore needs your camera to scan codes. Open your phone’s Settings, go to Apps, then Janedore, then Permissions, set Camera to Allow, and try again.'
        : 'Your browser blocked camera access. Allow the camera for Janedore in your browser’s site settings, then reload this page and try again.') + errorCode;
    } else if (error && error.name === 'NotFoundError') {
      status.textContent = 'No camera was found on this device.' + errorCode;
    } else if (error && (error.name === 'NotReadableError' || error.name === 'AbortError')) {
      status.textContent = 'The camera could not be opened. Close other apps using the camera, then try again.' + errorCode;
    } else if (error && error.name === 'OverconstrainedError') {
      status.textContent = 'The rear camera could not be selected. Check your camera settings and try again.' + errorCode;
    } else {
      status.textContent = 'The camera could not be started. Check that Janedore is allowed to use the camera, then try again.' + errorCode;
    }
  }
}
function appOpenQRScan() {
  const scanView = document.getElementById('app-qr-scan-view');
  if (!scanView || !scanView.hidden) return;
  appQRScanPrevious = {
    headerHidden: !!document.querySelector('.app-header')?.hidden,
    productOpen: !!(appProductView && !appProductView.hidden),
    cartOpen: !!(appCartView && !appCartView.hidden),
    searchOpen: !!(appSearchView && !appSearchView.hidden),
    collectionOpen: !!(document.getElementById('app-shop-page') && !document.getElementById('app-shop-page').hidden),
    tabViews: [...document.querySelectorAll('.app-tab-content')].map(view => ({view, hidden:view.hidden})),
    productClass: document.body.classList.contains('app-product-open'),
    cartClass: document.body.classList.contains('app-cart-open'),
    cartEmptyClass: document.body.classList.contains('app-cart-empty-state'),
    scrollY: window.scrollY,
    hash: location.hash
  };
  document.querySelectorAll('.app-tab-content').forEach(view => { view.hidden = true; });
  if (appProductView) appProductView.hidden = true;
  if (appCartView) appCartView.hidden = true;
  if (appSearchView) appSearchView.hidden = true;
  document.body.classList.remove('app-search-open');
  const collection = document.getElementById('app-shop-page');
  if (collection) collection.hidden = true;
  const header = document.querySelector('.app-header');
  if (header) header.hidden = true;
  document.body.classList.remove('app-product-open','app-cart-open','app-cart-empty-state');
  document.body.classList.add('app-qr-scan-open');
  scanView.hidden = false;
  window.scrollTo({top:0,behavior:'instant'});
  history.pushState({appQRScan:true}, '', location.pathname + location.search + '#scan-qr');
  appQRStartCamera();
}
function appCloseQRScan(fromHistory) {
  const scanView = document.getElementById('app-qr-scan-view');
  appQRStopCamera();
  if (!scanView || scanView.hidden) return;
  scanView.hidden = true;
  document.body.classList.remove('app-qr-scan-open');
  const previous = appQRScanPrevious;
  if (previous) {
    document.querySelectorAll('.app-tab-content').forEach(view => { view.hidden = true; });
    previous.tabViews.forEach(item => { item.view.hidden = item.hidden; });
    if (appProductView) appProductView.hidden = !previous.productOpen;
    if (appCartView) appCartView.hidden = !previous.cartOpen;
    if (appSearchView) appSearchView.hidden = !previous.searchOpen;
    document.body.classList.toggle('app-search-open', previous.searchOpen);
    const collection = document.getElementById('app-shop-page');
    if (collection) collection.hidden = !previous.collectionOpen;
    const header = document.querySelector('.app-header');
    if (header) header.hidden = previous.headerHidden;
    document.body.classList.toggle('app-product-open', previous.productClass);
    document.body.classList.toggle('app-cart-open', previous.cartClass);
    document.body.classList.toggle('app-cart-empty-state', previous.cartEmptyClass);
    window.scrollTo({top:previous.scrollY,behavior:'instant'});
  }
  appQRScanPrevious = null;
  if (!fromHistory && location.hash === '#scan-qr') {
    if (previous && previous.searchOpen) history.replaceState({appSearch:true}, '', location.pathname + location.search + '#search');
    else history.replaceState(null, '', location.pathname + location.search);
  }
  appUpdateHeaderTitle(appActiveTab);
}
document.addEventListener('click', event => {
  if (event.target.closest('.app-search-qr-trigger')) {
    event.preventDefault();
    appOpenQRScan();
    return;
  }
  if (event.target.closest('#app-qr-scan-back')) { appCloseQRScan(false); return; }
  if (event.target.closest('#app-qr-scan-again')) {
    appQRLastDetected = '';
    const result = document.getElementById('app-qr-scan-result');
    if (result) result.hidden = true;
    const status = document.getElementById('app-qr-camera-status');
    if (status) status.textContent = 'Point your camera at a brand QR code or product barcode.';
    const frame = document.getElementById('app-qr-camera-frame');
    if (frame) frame.classList.remove('has-error');
    appQRStartCamera();
  }
});


// Full-screen app search. Results use the same live product catalogue as Shop.
const appSearchView = document.getElementById('app-search-view');
const appSearchInput = document.getElementById('app-search-view-input');
const appSearchBody = document.getElementById('app-search-view-body');
const appSearchRecentKey = 'janedore_recent_searches';
let appSearchSuggestions = [];
let appSearchPreviousFocus = null;
let appSearchPreviousUrl = '';
let appSearchPreviousPage = null;
let appSearchScrollTop = 0;
let appSearchLastQuery = '';
function appSearchCapturePage() {
  const header = document.querySelector('.app-header');
  const collection = document.getElementById('app-shop-page');
  const cart = document.getElementById('app-cart-view');
  const stickyBar = document.getElementById('app-product-sticky-bar');
  return {
    headerHidden: !!(header && header.hidden),
    tabViews: [...document.querySelectorAll('.app-tab-content')].map(view => ({view,hidden:view.hidden})),
    productHidden: !!(appProductView && appProductView.hidden),
    cartHidden: !!(cart && cart.hidden),
    collectionHidden: !!(collection && collection.hidden),
    stickyHidden: !!(stickyBar && stickyBar.hidden),
    productClass: document.body.classList.contains('app-product-open'),
    cartClass: document.body.classList.contains('app-cart-open'),
    cartEmptyClass: document.body.classList.contains('app-cart-empty-state'),
    shopBrandsClass: document.body.classList.contains('app-shop-brands-open'),
    shopBrowseClass: document.body.classList.contains('app-shop-browse-open'),
    bottomNavHidden: !!document.querySelector('.bottom-nav')?.hidden,
    scrollY: window.scrollY
  };
}
function appSearchRestorePage(state) {
  if (!state) return;
  document.querySelectorAll('.app-tab-content').forEach(view => { view.hidden = true; });
  state.tabViews.forEach(item => { item.view.hidden = item.hidden; });
  if (appProductView) appProductView.hidden = state.productHidden;
  const cart = document.getElementById('app-cart-view');
  if (cart) cart.hidden = state.cartHidden;
  const collection = document.getElementById('app-shop-page');
  if (collection) collection.hidden = state.collectionHidden;
  const header = document.querySelector('.app-header');
  if (header) header.hidden = state.headerHidden;
  const stickyBar = document.getElementById('app-product-sticky-bar');
  if (stickyBar) stickyBar.hidden = state.stickyHidden;
  const bottomNav = document.querySelector('.bottom-nav');
  if (bottomNav) bottomNav.hidden = state.bottomNavHidden;
  document.body.classList.toggle('app-product-open',state.productClass);
  document.body.classList.toggle('app-cart-open',state.cartClass);
  document.body.classList.toggle('app-cart-empty-state',state.cartEmptyClass);
  document.body.classList.toggle('app-shop-brands-open',state.shopBrandsClass);
  document.body.classList.toggle('app-shop-browse-open',state.shopBrowseClass);
  window.scrollTo({top:state.scrollY,behavior:'instant'});
}
function appSearchEscape(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
function appSearchRecentLoad() { try { const value=JSON.parse(localStorage.getItem(appSearchRecentKey)||'[]'); return Array.isArray(value)?value.filter(x=>x&&x.label&&(x.type!=='query'||String(x.label).trim().length>=2)):[]; } catch(error) { return []; } }
function appSearchRecentSave(entry) {
  const key=String(entry.type||'query')+':'+String(entry.value||entry.label).toLowerCase();
  const list=[entry,...appSearchRecentLoad().filter(item=>(String(item.type||'query')+':'+String(item.value||item.label).toLowerCase())!==key)].slice(0,10);
  try { localStorage.setItem(appSearchRecentKey,JSON.stringify(list)); } catch(error) {}
  const user=appAuth.currentUser;
  if(user&&!user.isAnonymous) appProductDb.collection('customers').doc(user.uid).set({recentSearches:list},{merge:true}).catch(error=>console.warn('[APP SEARCH] Could not save recent searches:',error.message));
}
function appSearchBrandRowsHTML(brands) {
  const rows = (brands || []).slice().sort((a,b) =>
    String(a.name || a.brandName || a.brand || a.label || '').localeCompare(String(b.name || b.brandName || b.brand || b.label || ''))
  ).map(brand => {
    const name = appFormatBrandDisplayName(brand.name || brand.brandName || brand.brand || brand.label || '');
    const slug = String(brand.slug || brand.id || '');
    const logoUrl = /^https?:\/\//i.test(String(brand.logoUrl || '').trim()) ? String(brand.logoUrl).trim() : '';
    const logo = '<span class="app-brands-az-logo" aria-hidden="true">' +
      (logoUrl ? '<img src="' + appBrandEscape(logoUrl) + '" alt="" loading="lazy">' : '') +
      '</span>';
    return '<a class="app-search-brand-row" href="/brands/' + encodeURIComponent(slug) + '" data-brand-link data-brand-slug="' + appBrandEscape(slug) + '">' +
      logo + '<span class="app-brands-az-name">' + appBrandEscape(name) + '</span>' +
      '<i class="ph-thin ph-caret-right app-brands-az-chevron" aria-hidden="true"></i></a>';
  }).join('');
  return rows ? '<div class="app-search-brand-list">' + rows + '</div>' : '';
}

function appSearchRenderRecent() {
  if(!appSearchBody)return;
  const recent=appSearchRecentLoad();
  if(!recent.length) { appSearchBody.innerHTML='<p class="app-search-empty">Start typing to search products and brands.</p>'; return; }
  const categories=recent.filter(entry=>entry.type==='category');
  const queries=recent.filter(entry=>entry.type==='query');
  const products=recent.filter(entry=>entry.type==='product').map(entry=>appShopProducts.find(product=>String(product.id)===String(entry.productId))).filter(Boolean);
  const brands=recent.filter(entry=>entry.type==='brand').map(entry=>appBrandDirectoryData.find(brand=>String(brand.slug||brand.id)===String(entry.slug))||entry).filter(entry=>entry.name||entry.label);
  const categoryHTML=categories.length?'<div class="app-search-recent-pills">'+categories.map(entry=>'<button type="button" class="app-shop-category-pill" data-search-recent-category="'+appSearchEscape(entry.label)+'">'+appSearchEscape(entry.label)+'</button>').join('')+'</div>':'';
  const queryHTML=queries.length?'<div class="app-search-recent-pills app-search-recent-query-pills">'+queries.map(entry=>'<button type="button" class="app-search-recent-query" data-search-recent-query="'+appSearchEscape(entry.label)+'">'+appSearchEscape(entry.label)+'</button>').join('')+'</div>':'';
  const brandHTML=brands.length?'<div class="app-search-results-title">Brands</div>'+appSearchBrandRowsHTML(brands):'';
  const productHTML=products.length?'<div class="app-search-results-title">Products</div><div class="app-search-results-grid">'+products.map(appSearchProductCard).join('')+'</div>':'';
  appSearchBody.innerHTML='<div class="app-search-section-head"><span class="app-search-section-title">Recent searches</span><button type="button" class="app-search-clear-recent" id="app-search-clear-recent">Clear</button></div>'+categoryHTML+queryHTML+brandHTML+productHTML;
  appUpdateWishlistCardIndicators(appSearchBody);
}
function appSearchProductCard(product) {
  return appHomepageProductCardHTML(product);
}
function appSearchCategoryOptions(query) {
  const options = new Map();
  const add = (value) => {
    const name = String(value || '').trim();
    if (!name) return;
    const key = name.toLocaleLowerCase();
    if (key.includes(query) && !options.has(key)) options.set(key, name);
  };
  const taxonomy = window.JDTaxonomy;
  if (taxonomy && Array.isArray(taxonomy.DEPARTMENTS)) {
    taxonomy.DEPARTMENTS.forEach(department => {
      (department.categories || []).forEach(category => add(category.name));
    });
  }
  appShopProducts.forEach(product => {
    add(product.category);
    add(product.productType);
  });
  return [...options.values()].sort((a,b)=>a.localeCompare(b));
}
function appSearchRender(value) {
  if(!appSearchBody)return;
  const query=String(value||'').trim().toLowerCase();
  if(!query){appSearchRenderRecent();return;}

  const products=appShopProducts.filter(product=>[
    product.name,product.title,product.brand,product.vendorName,product.category,
    product.department,product.description,product.productType
  ].some(field=>String(field||'').toLowerCase().includes(query)));

  if (!appBrandDirectoryLoaded) {
    appPreloadBrandDirectory().then(brands => {
      if (Array.isArray(brands) && appSearchInput && appSearchInput.value.trim().toLowerCase() === query) appSearchRender(appSearchInput.value);
    });
  }
  const brands=(appBrandDirectoryData||[]).filter(brand=>
    String(brand.name||brand.brandName||brand.brand||'').trim().toLowerCase().includes(query)
  );
  const categories=appSearchCategoryOptions(query);
  const categoryHTML=categories.length
    ? '<div class="app-shop-category-pills app-search-category-pills">'+categories.map(category=>
        '<button type="button" class="app-shop-category-pill'+(category.toLowerCase()===query?' is-selected':'')+'" data-search-category="'+appSearchEscape(category)+'">'+appSearchEscape(category)+'</button>'
      ).join('')+'</div>'
    : '';
  const brandHTML=brands.length
    ? '<div class="app-search-results-title">Brands</div>'+appSearchBrandRowsHTML(brands)
    : '';
  const productHTML=products.length
    ? '<div class="app-search-results-title">Products</div><div class="app-search-results-grid">'+products.map(appSearchProductCard).join('')+'</div>'
    : '';
  const hasResults=categories.length||brands.length||products.length;
  appSearchBody.innerHTML=categoryHTML+brandHTML+productHTML+
    (!hasResults?'<p class="app-search-empty">No results found. Try another search.</p>':'');
  appUpdateWishlistCardIndicators(appSearchBody);
}
function appOpenSearch() {
  if(!appSearchView||!appSearchInput||!appSearchView.hidden)return;
  appSearchPreviousFocus=document.activeElement;
  appSearchPreviousUrl=location.pathname+location.search+location.hash;
  appSearchPreviousPage=appSearchCapturePage();
  appSearchScrollTop=0;if(appSearchBody)appSearchBody.scrollTop=0;
  document.querySelectorAll('.app-tab-content').forEach(view=>{view.hidden=true;});
  if(appProductView)appProductView.hidden=true;
  const cart=document.getElementById('app-cart-view');if(cart)cart.hidden=true;
  const collection=document.getElementById('app-shop-page');if(collection)collection.hidden=true;
  const header=document.querySelector('.app-header');if(header)header.hidden=true;
  const stickyBar=document.getElementById('app-product-sticky-bar');if(stickyBar)stickyBar.hidden=true;
  document.body.classList.remove('app-product-open','app-cart-open','app-cart-empty-state');
  appSearchView.hidden=false;
  // Search must never inherit Product/Cart scroll-driven nav state.
  document.body.classList.remove('app-product-nav-hidden');
  appProductLastScrollY = 0;
  document.body.classList.add('app-search-open');
  appSearchInput.value=appSearchLastQuery;const clear=document.getElementById('app-search-view-clear');if(clear)clear.hidden=!appSearchLastQuery;
  if(appSearchLastQuery.trim())appSearchRender(appSearchLastQuery);else appSearchRenderRecent();
  if(location.hash!=='#search')history.pushState({appSearch:true},'',location.pathname+location.search+'#search');
  window.scrollTo({top:0,behavior:'instant'});
  appShopLoadProducts().then(()=>{if(!appSearchInput.value.trim())appSearchRenderRecent();else appSearchRender(appSearchInput.value);});
  // Do not auto-focus Search on entry: opening the iOS keyboard resizes the visual viewport
  // and makes the fixed bottom navigation appear to jump. Focus only after the user taps the field.
}
function appCloseSearch(fromHistory=false) {
  if(!appSearchView||appSearchView.hidden)return;
  if(!fromHistory&&location.hash==='#search'){history.back();return;}
  appSearchView.hidden=true;
  document.body.classList.remove('app-search-open');
  appSearchRestorePage(appSearchPreviousPage);
  appSearchPreviousPage=null;
  if(appSearchPreviousFocus&&appSearchPreviousFocus.isConnected&&typeof appSearchPreviousFocus.focus==='function')appSearchPreviousFocus.focus({preventScroll:true});
  appSearchPreviousFocus=null;
}
function appSearchRememberTyped() {const value=appSearchInput&&appSearchInput.value.trim();if(value&&value.length>=2)appSearchRecentSave({type:'query',label:value});}
document.addEventListener('click',event=>{
  if((event.target.closest('.app-search-field')&&!event.target.closest('.app-brand-search-field'))||event.target.closest('.app-shop-search-hint')){if(event.target.closest('.app-search-qr-trigger'))return;event.preventDefault();appOpenSearch();return;}
  if(event.target.closest('#app-search-view-back')){appCloseSearch();return;}
  if(event.target.closest('#app-search-view-clear')){appSearchInput.value='';appSearchLastQuery='';appSearchInput.focus();appSearchRenderRecent();event.preventDefault();return;}
  if(event.target.closest('#app-search-clear-recent')){try{localStorage.removeItem(appSearchRecentKey);}catch(error){}appSearchRenderRecent();return;}
  const recentCategory=event.target.closest('[data-search-recent-category]');if(recentCategory){appSearchInput.value=recentCategory.dataset.searchRecentCategory;appSearchRender(appSearchInput.value);return;}
  const recentQuery=event.target.closest('[data-search-recent-query]');if(recentQuery){appSearchInput.value=recentQuery.dataset.searchRecentQuery;appSearchRender(appSearchInput.value);return;}
  const recentBrand=event.target.closest('#app-search-view [data-brand-link]');if(recentBrand){const slug=recentBrand.dataset.brandSlug||'';const brand=appBrandDirectoryData.find(item=>String(item.slug||item.id)===String(slug));if(brand)appSearchRecentSave({type:'brand',label:String(brand.name||brand.brandName||brand.brand||''),name:String(brand.name||brand.brandName||brand.brand||''),slug,logoUrl:brand.logoUrl||''});else appSearchRecentSave({type:'brand',label:recentBrand.textContent.trim(),name:recentBrand.textContent.trim(),slug});return;}
  const category=event.target.closest('[data-search-category]');
  if(category){const value=category.dataset.searchCategory||category.textContent.trim();appSearchRecentSave({type:'category',label:value,value});appSearchInput.value=value;appSearchRender(value);return;}
    const suggestion=event.target.closest('[data-search-suggestion]');if(suggestion){const item=appSearchSuggestions[Number(suggestion.dataset.searchSuggestion)];if(item){appSearchInput.value=item.label;appSearchRender(item.label);}return;}
  const card=event.target.closest('#app-search-view .app-new-in-card[data-product-id]');if(card&&!event.target.closest('.app-new-in-wishlist')){const product=appShopProducts.find(item=>String(item.id)===String(card.dataset.productId));if(product)appSearchRecentSave({type:'product',label:appDisplayProductCardName(product),productId:String(product.id)});appSearchScrollTop=appSearchBody?appSearchBody.scrollTop:0;appSearchView.hidden=true;document.body.classList.remove('app-search-open');appProductReturnToSearch=true;appOpenProduct(card.dataset.productId);return;}
});
appSearchInput?.addEventListener('input',()=>{appSearchLastQuery=appSearchInput.value;const clear=document.getElementById('app-search-view-clear');if(clear)clear.hidden=!appSearchInput.value;appSearchRender(appSearchInput.value);});
appSearchInput?.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();appCloseSearch();}else if(event.key==='Enter'){appSearchRememberTyped();appSearchInput.blur();}});
appSearchBody?.addEventListener('keydown',event=>{const card=event.target.closest('.app-new-in-card[data-product-id]');if(card&&(event.key==='Enter'||event.key===' ')){event.preventDefault();const product=appShopProducts.find(item=>String(item.id)===String(card.dataset.productId));if(product)appSearchRecentSave({type:'product',label:appDisplayProductCardName(product),productId:String(product.id)});appSearchScrollTop=appSearchBody?appSearchBody.scrollTop:0;appSearchView.hidden=true;document.body.classList.remove('app-search-open');appProductReturnToSearch=true;appOpenProduct(card.dataset.productId);}});

// End customer scanner.

// Warm the full All Products catalogue as soon as the app script starts.
// This runs behind the welcome screen and shares the same in-flight request
// when the customer opens Shop Now, so the collection is ready on arrival.
appShopLoadProducts();
appUpdateCartIndicator();
if (location.hash.startsWith('#product/')) appOpenProduct(decodeURIComponent(location.hash.slice(9)),false);

// ---------------------------------------------------------------------------
// Notifications: the bell at the right of the Home header. Two kinds, both
// worked out on the phone from data the app already reads:
// - Order updates for a signed-in customer (the same statuses as the
//   website's account page, account.js accountOrderStatus).
// - Favourites back in stock or cheaper than when they were saved.
// Kept in this phone's storage; the newest 40.
const APP_NOTIFY_KEY = 'janedore_notifications_v1';
const APP_NOTIFY_ORDERS_KEY = 'janedore_notify_order_status_v1';
const APP_NOTIFY_FAVS_KEY = 'janedore_notify_favourite_watch_v1';
function appNotifyRead(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (_) { return fallback; }
}
function appNotifyWrite(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}
function appNotifyList() {
  const list = appNotifyRead(APP_NOTIFY_KEY, []);
  return Array.isArray(list) ? list : [];
}
function appNotifyAdd(entry) {
  const list = appNotifyList();
  if (list.some(item => item.id === entry.id)) return;
  list.unshift(Object.assign({at: Date.now(), read: false}, entry));
  appNotifyWrite(APP_NOTIFY_KEY, list.slice(0, 40));
  appNotifyRender();
}
function appNotifyUpdateBell() {
  const unread = appNotifyList().filter(item => !item.read).length;
  // The Notifications row on the Account tab (it replaced the header bell).
  document.querySelectorAll('.app-account-notify-count').forEach(count => { count.hidden = !unread; count.textContent = unread > 9 ? '9+' : String(unread); });
  document.querySelectorAll('[data-notify-open]').forEach(row => row.setAttribute('aria-label', unread ? 'Notifications, ' + unread + ' new' : 'Notifications'));
}
function appNotifyWhen(at) {
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + ' min ago';
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.round(hours / 24);
  if (days < 7) return days + (days === 1 ? ' day ago' : ' days ago');
  return new Date(at).toLocaleDateString('en-ZA', {day:'numeric', month:'short'});
}
const APP_NOTIFY_ICONS = {order:'ph-package', shipped:'ph-truck', collect:'ph-storefront', delivered:'ph-check-circle', refund:'ph-arrow-counter-clockwise', stock:'ph-heart-straight', price:'ph-tag'};
function appNotifyRender() {
  appNotifyUpdateBell();
  const root = document.getElementById('app-notify-list');
  if (!root) return;
  const list = appNotifyList();
  if (!list.length) {
    root.innerHTML = '<div class="app-notify-empty"><i class="ph-thin ph-bell" aria-hidden="true"></i><h2>No notifications yet</h2><p>We’ll let you know here when your order is on its way, when a favourite is back in stock or cheaper, and when a brand you follow has something new.</p></div>';
    return;
  }
  root.innerHTML = list.map(item =>
    '<button type="button" class="app-notify-item' + (item.read ? '' : ' is-unread') + '" data-notify-id="' + appProductEscape(item.id) + '">' +
      (item.image ? '<span class="app-notify-thumb"><img src="' + appProductEscape(item.image) + '" alt=""></span>' : '<span class="app-notify-icon"><i class="ph-thin ' + (APP_NOTIFY_ICONS[item.kind] || 'ph-bell') + '" aria-hidden="true"></i></span>') +
      '<span class="app-notify-copy"><strong>' + appProductEscape(item.title) + '</strong><span>' + appProductEscape(item.body) + '</span><small>' + appNotifyWhen(item.at) + '</small></span>' +
      (item.read ? '' : '<span class="app-notify-dot" aria-label="New"></span>') +
    '</button>'
  ).join('');
}
function appNotifyOpen(pushHistory = true) {
  const view = document.getElementById('app-notify-view');
  if (!view) return;
  view.hidden = false;
  document.body.classList.add('app-notify-open');
  if (pushHistory) history.pushState({appNotifications:true}, '', location.pathname + location.search + '#notifications');
  appNotifyRender();
  window.scrollTo({top:0, behavior:'instant'});
  // Opening the list marks everything as seen; the dots stay until it closes.
  const list = appNotifyList();
  if (list.some(item => !item.read)) {
    appNotifyWrite(APP_NOTIFY_KEY, list.map(item => Object.assign({}, item, {read:true})));
    appNotifyUpdateBell();
  }
}
function appNotifyClose(fromHistory) {
  const view = document.getElementById('app-notify-view');
  if (!view || view.hidden) return;
  view.hidden = true;
  document.body.classList.remove('app-notify-open');
  appNotifyRender();
  if (!fromHistory && location.hash === '#notifications') history.back();
}
document.addEventListener('click', event => {
  if (event.target.closest('[data-notify-open]')) { appNotifyOpen(); return; }
  if (event.target.closest('#app-notify-back')) { appNotifyClose(false); return; }
  const row = event.target.closest('[data-notify-id]');
  if (!row) return;
  const item = appNotifyList().find(entry => entry.id === row.dataset.notifyId);
  if (!item) return;
  if (item.productId) {
    appNotifyClose(true);
    history.replaceState(null, '', location.pathname + location.search);
    appOpenProduct(item.productId);
  } else if (item.orderId) {
    window.location.href = '/account';
  }
});
window.addEventListener('popstate', () => {
  const view = document.getElementById('app-notify-view');
  if (view && !view.hidden && location.hash !== '#notifications') appNotifyClose(true);
});

// Order status, the same way as the website's account page.
function appNotifyOrderStatus(o) {
  const status = String(o.status || '').toLowerCase();
  if (o.paymentStatus === 'refund_pending') return {key:'refund_pending', kind:'refund', title:'Refund in progress', body:'We’re refunding order ' + (o.orderNumber || '') + '.'};
  if (o.paymentStatus === 'refunded' || status === 'refunded') return {key:'refunded', kind:'refund', title:'Refunded', body:'Order ' + (o.orderNumber || '') + ' has been refunded.'};
  if (status === 'cancelled') return {key:'cancelled', kind:'refund', title:'Order cancelled', body:'Order ' + (o.orderNumber || '') + ' was cancelled.'};
  if (o.paymentStatus !== 'paid') return null;
  const vt = o.vendorTracking || {};
  const vendors = Array.isArray(o.vendorIds) && o.vendorIds.length ? o.vendorIds : [null];
  const packages = vendors.map(vid => {
    const entry = vid ? (vt[vid] || {}) : {trackingNumber:o.trackingNumber};
    const collect = (o.collectFrom || []).includes(vid || 'vendor-janedore');
    const c = collect ? ((o.collection || {})[vid || 'vendor-janedore'] || {}) : {};
    return {shipped:!!entry.trackingNumber, collect, ready:!!c.readyAt};
  });
  const shipped = packages.filter(pk => pk.shipped).length;
  const allCollect = packages.every(pk => pk.collect);
  const number = o.orderNumber || '';
  if (status === 'delivered') return allCollect
    ? {key:'collected', kind:'delivered', title:'Collected', body:'You’ve collected order ' + number + '. Enjoy!'}
    : {key:'delivered', kind:'delivered', title:'Delivered', body:'Order ' + number + ' has been delivered.'};
  if (allCollect && packages.every(pk => pk.ready)) return {key:'ready', kind:'collect', title:'Ready to collect', body:'Order ' + number + ' is ready to collect.'};
  if (shipped === packages.length || status === 'shipped') return {key:'shipped', kind:'shipped', title:'Your order is on its way', body:'Order ' + number + ' has shipped.'};
  if (shipped) return {key:'partly_shipped', kind:'shipped', title:'Part of your order is on its way', body:'Some of order ' + number + ' has shipped.'};
  if (status === 'packed') return {key:'packed', kind:'order', title:'Your order is packed', body:'Order ' + number + ' is packed and ready for the courier.'};
  return {key:'placed', kind:'order', title:'Order confirmed', body:'Thank you. We’ve received order ' + number + '.'};
}
function appNotifyStamp(value) {
  if (!value) return 0;
  if (value.seconds) return value.seconds * 1000;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : 0;
}
async function appNotifyCheckOrders(user) {
  if (!user || user.isAnonymous) return;
  try {
    const queries = [appProductDb.collection('orders').where('customerId', '==', user.uid).limit(50).get()];
    if (user.emailVerified && user.email) queries.push(appProductDb.collection('orders').where('customerEmail', '==', user.email.trim().toLowerCase()).limit(50).get());
    const snaps = await Promise.all(queries.map(q => q.catch(() => null)));
    const orders = new Map();
    snaps.forEach(snap => { if (snap) snap.docs.forEach(doc => orders.set(doc.id, Object.assign({id:doc.id}, doc.data()))); });
    const seen = appNotifyRead(APP_NOTIFY_ORDERS_KEY, {});
    const recent = Date.now() - 14 * 86400000;
    orders.forEach(order => {
      const status = appNotifyOrderStatus(order);
      if (!status || seen[order.id] === status.key) return;
      const changedAt = appNotifyStamp(order.updatedAt) || appNotifyStamp(order.createdAt) || Date.now();
      // A change since the last check, or (first time on this phone) one from the last 2 weeks.
      if (seen[order.id] || changedAt >= recent) {
        appNotifyAdd({id:'order:' + order.id + ':' + status.key, kind:status.kind, title:status.title, body:status.body, orderId:order.id, at:Math.min(Date.now(), changedAt)});
      }
      seen[order.id] = status.key;
    });
    appNotifyWrite(APP_NOTIFY_ORDERS_KEY, seen);
  } catch (error) {
    console.warn('[notifications] orders', error);
  }
}

// Favourites: compare each saved product with how it was when last seen.
function appNotifyProductPrice(product) {
  const price = Number(product.price) || 0;
  const sale = Number(product.salePrice);
  return Number.isFinite(sale) && sale > 0 && sale < price ? sale : price;
}
function appNotifyProductInStock(product) {
  const byVariant = product.stockByVariant;
  if (byVariant && typeof byVariant === 'object') {
    return Object.values(byVariant).some(map => map && typeof map === 'object' && Object.values(map).some(n => Number(n) > 0));
  }
  return (Number(product.stock) || 0) > 0;
}
function appNotifyCheckFavourites() {
  const watch = appNotifyRead(APP_NOTIFY_FAVS_KEY, {});
  const next = {};
  appWishlistProductIds.forEach(id => {
    const product = appProductCache.get(String(id));
    if (!product) { if (watch[id]) next[id] = watch[id]; return; }
    const now = {price:appNotifyProductPrice(product), inStock:appNotifyProductInStock(product)};
    const before = watch[id];
    const name = product.name || 'A favourite';
    const image = appProductImages(product)[0] || '';
    if (before) {
      if (!before.inStock && now.inStock) {
        appNotifyAdd({id:'stock:' + id + ':' + Date.now(), kind:'stock', title:'Back in stock', body:name + ' is back in stock.', productId:String(id), image});
      } else if (now.inStock && now.price > 0 && before.price > 0 && now.price < before.price) {
        appNotifyAdd({id:'price:' + id + ':' + now.price, kind:'price', title:'Price drop', body:name + ' is now ' + appProductMoney(now.price) + ' (was ' + appProductMoney(before.price) + ').', productId:String(id), image});
      }
    }
    next[id] = now;
  });
  appNotifyWrite(APP_NOTIFY_FAVS_KEY, next);
}

appNotifyRender();
appAuth.onAuthStateChanged(user => { appNotifyCheckOrders(user); });
appShopLoadProducts().then(appNotifyCheckFavourites).catch(() => {});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  appNotifyCheckOrders(appAuth.currentUser);
  appShopLoadProducts().then(appNotifyCheckFavourites).catch(() => {});
});
// Any bottom-bar tab closes the notifications page first.
document.addEventListener('click', event => {
  if (!event.target.closest('.bottom-nav .nav-item')) return;
  const view = document.getElementById('app-notify-view');
  if (!view || view.hidden) return;
  appNotifyClose(true);
  if (location.hash === '#notifications') history.replaceState(null, '', location.pathname + location.search);
}, true);

// New products from followed brands (Follow on the brand page; kept on the
// phone and on the account as customers/{uid}.followedBrands). Each brand's
// products are remembered from when it was first followed, so only ones
// added after that count as new.
const APP_NOTIFY_BRANDS_KEY = 'janedore_notify_brand_seen_v1';
const APP_FOLLOW_KEY = 'janedore_followed_brands_v1';
function appFollowKey(brand) { return String((brand && (brand.id || brand.name)) || '').trim().toLowerCase(); }
function appFollowedBrands() {
  const list = appNotifyRead(APP_FOLLOW_KEY, []);
  return Array.isArray(list) ? list.filter(b => b && (b.id || b.name)) : [];
}
async function appFollowSyncFromAccount(user) {
  if (!user || user.isAnonymous) return;
  try {
    const doc = await appProductDb.collection('customers').doc(user.uid).get();
    const saved = doc.exists && Array.isArray(doc.data().followedBrands) ? doc.data().followedBrands : [];
    const merged = saved.slice();
    appFollowedBrands().forEach(b => { if (!merged.some(m => appFollowKey(m) === appFollowKey(b))) merged.push(b); });
    appNotifyWrite(APP_FOLLOW_KEY, merged);
  } catch (error) {
    console.warn('[notifications] followed brands', error);
  }
}
function appNotifyBrandMatches(brand, product) {
  if (brand.id && product.vendorId === brand.id) return true;
  const a = String(brand.name || '').trim().toLowerCase(), b = String(product.brand || '').trim().toLowerCase();
  return !!a && a === b;
}
function appNotifyCheckBrands() {
  const followed = appFollowedBrands();
  const seen = appNotifyRead(APP_NOTIFY_BRANDS_KEY, {});
  const next = {};
  followed.forEach(brand => {
    const key = appFollowKey(brand);
    const products = appShopProducts.filter(product => appNotifyBrandMatches(brand, product));
    const ids = products.map(product => String(product.id));
    if (!Array.isArray(seen[key])) { next[key] = ids; return; }
    const known = new Set(seen[key]);
    const fresh = products.filter(product => !known.has(String(product.id)));
    next[key] = Array.from(new Set(seen[key].concat(ids)));
    if (!fresh.length) return;
    const name = appFormatBrandName(brand.name || fresh[0].brand || 'A brand you follow');
    if (fresh.length === 1) {
      const product = fresh[0];
      appNotifyAdd({id:'brand:' + key + ':' + product.id, kind:'brand', title:name + ' has something new', body:product.name || 'A new product', productId:String(product.id), image:appProductImages(product)[0] || ''});
    } else {
      appNotifyAdd({id:'brand:' + key + ':' + fresh.map(p => p.id).sort().join(','), kind:'brand', title:name + ' has ' + fresh.length + ' new products', body:fresh.slice(0, 2).map(p => p.name).filter(Boolean).join(', ') + (fresh.length > 2 ? ' and more' : ''), brandSlug:String(brand.slug || brand.id || ''), image:appProductImages(fresh[0])[0] || ''});
    }
  });
  appNotifyWrite(APP_NOTIFY_BRANDS_KEY, next);
}
APP_NOTIFY_ICONS.brand = 'ph-sparkle';
appAuth.onAuthStateChanged(user => { appFollowSyncFromAccount(user).then(() => appShopLoadProducts()).then(appNotifyCheckBrands).catch(() => {}); });
appShopLoadProducts().then(appNotifyCheckBrands).catch(() => {});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') appShopLoadProducts().then(appNotifyCheckBrands).catch(() => {});
});
// A notification for several new products opens the brand's page.
document.addEventListener('click', event => {
  const row = event.target.closest('[data-notify-id]');
  if (!row) return;
  const item = appNotifyList().find(entry => entry.id === row.dataset.notifyId);
  if (item && item.brandSlug && !item.productId) { appNotifyClose(true); appOpenBrand(item.brandSlug, 'replace'); }
});

// ---------------------------------------------------------------------------
// Brand page inside the app (in place of the website's /brands/<slug>):
// the same parts as the website's brand page (brand bar with Follow, hero
// with the brand's description, Shop / Collections / Sale, New in,
// collections, all products), under the app's own header.
let appBrandCurrent = null;
let appBrandFilter = {sale:false, cats:null, title:'All products'};
let appProductReturnToBrand = false;
let appBrandScrollTop = 0;
function appBrandProducts(brand) {
  const name = String(brand.brand || brand.name || brand.brandName || '').trim().toLowerCase();
  return appShopProducts.filter(product =>
    String(product.status || 'active').toLowerCase() === 'active' &&
    ((brand.id && product.vendorId === brand.id) || (name && String(product.brand || '').trim().toLowerCase() === name)));
}
function appBrandNewestFirst(products) {
  const stamp = value => value && value.seconds ? value.seconds * 1000 : (new Date(value || 0).getTime() || 0);
  return products.slice().sort((a, b) => stamp(b.createdAt) - stamp(a.createdAt));
}
function appBrandOnSale(product) {
  const price = Number(product.price) || 0, sale = Number(product.salePrice);
  return Number.isFinite(sale) && sale > 0 && sale < price;
}
function appBrandCollectionTiles(products) {
  const T = window.JDTaxonomy;
  if (!T) return [];
  const group = (keyOf, catsOf) => {
    const map = new Map();
    appBrandNewestFirst(products).forEach(product => {
      const key = keyOf(product);
      if (!key) return;
      if (!map.has(key)) map.set(key, {key, name:T.label(key), cats:catsOf(key), count:0, image:''});
      const tile = map.get(key);
      tile.count++;
      if (!tile.image) tile.image = appProductImages(product)[0] || '';
    });
    return [...map.values()].sort((a, b) => b.count - a.count || T.order(a.key) - T.order(b.key));
  };
  const depts = group(p => T.departmentOf(p.category), d => T.categoriesIn(d));
  if (depts.length !== 1) return depts;
  const cats = group(p => p.category, c => [c]);
  return cats.length > 1 ? cats : depts;
}
function appBrandIsFollowed(brand) {
  const key = appFollowKey({id:brand.id, name:brand.brand || brand.name});
  return appFollowedBrands().some(b => appFollowKey(b) === key);
}
function appBrandToggleFollow() {
  const brand = appBrandCurrent;
  if (!brand) return;
  const entry = {id:brand.id || '', name:brand.brand || brand.name || '', slug:String(brand.slug || brand.id || '')};
  const key = appFollowKey(entry);
  const list = appFollowedBrands();
  const next = list.some(b => appFollowKey(b) === key) ? list.filter(b => appFollowKey(b) !== key) : list.concat([entry]);
  appNotifyWrite(APP_FOLLOW_KEY, next);
  const user = appAuth.currentUser;
  if (user && !user.isAnonymous) {
    appProductDb.collection('customers').doc(user.uid).set({followedBrands:next, updatedAt:firebase.firestore.FieldValue.serverTimestamp()}, {merge:true})
      .catch(error => console.warn('[FOLLOW] Could not save to account:', error.message));
  }
  // Remember the brand's range now, so only later products count as new.
  appNotifyCheckBrands();
  const button = document.getElementById('app-brand-follow');
  const on = appBrandIsFollowed(brand);
  if (button) {
    button.classList.toggle('is-following', on);
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? 'Following' : 'Follow';
  }
}
function appBrandRenderGrid() {
  const grid = document.getElementById('app-brand-grid');
  const heading = document.getElementById('app-brand-all-heading');
  if (!grid || !appBrandCurrent) return;
  let products = appBrandNewestFirst(appBrandProducts(appBrandCurrent));
  if (appBrandFilter.sale) products = products.filter(appBrandOnSale);
  if (appBrandFilter.cats) products = products.filter(p => appBrandFilter.cats.includes(p.category));
  const query = String(document.getElementById('app-brand-search')?.value || '').trim().toLowerCase();
  if (query) {
    const words = query.split(/\s+/);
    products = appBrandNewestFirst(appBrandProducts(appBrandCurrent)).filter(p => {
      const text = [p.name, p.category, window.JDTaxonomy ? JDTaxonomy.label(p.category) : '', p.description, (p.tags || []).join(' '), (p.variants || []).map(v => v && v.color).join(' ')].join(' ').toLowerCase();
      return words.every(w => text.includes(w));
    });
    if (heading) heading.textContent = products.length ? products.length + (products.length === 1 ? ' result' : ' results') : 'No results';
    grid.innerHTML = products.length ? products.map(p => appHomepageProductCardHTML(p)).join('') : '<p class="app-new-in-empty">Nothing from this brand matches “' + appProductEscape(query) + '”.</p>';
    appUpdateWishlistCardIndicators(grid);
    return;
  }
  if (heading) heading.textContent = appBrandFilter.sale ? 'Sale' : appBrandFilter.title;
  grid.innerHTML = products.length
    ? products.map(p => appHomepageProductCardHTML(p)).join('')
    : '<p class="app-new-in-empty">' + (appBrandFilter.sale ? 'Nothing from this brand is on sale right now.' : 'No products here yet.') + '</p>';
  document.querySelectorAll('#app-brand-view [data-brand-pill]').forEach(pill => {
    const active = pill.dataset.brandPill === 'sale' ? appBrandFilter.sale : (pill.dataset.brandPill === 'shop' && !appBrandFilter.sale);
    pill.classList.toggle('is-active', active);
  });
  appUpdateWishlistCardIndicators(grid);
}
// Brand names as written in normal letters: "JANE DOE STUDIO" → "Jane Doe Studio".
function appBrandTitleCase(value) {
  return String(value || '').trim().toLocaleLowerCase().replace(/(^|[\s\-/&(])(\S)/g, (m, a, c) => a + c.toLocaleUpperCase());
}
function appBrandRender() {
  const brand = appBrandCurrent;
  const root = document.getElementById('app-brand-content');
  if (!brand || !root) return;
  const name = appBrandTitleCase(brand.brand || brand.name || brand.brandName || 'Brand');
  const search = document.getElementById('app-brand-search');
  if (search) { search.value = ''; search.placeholder = 'Search ' + name; }
  const clear = document.getElementById('app-brand-search-clear');
  if (clear) clear.hidden = true;
  document.getElementById('app-brand-view')?.classList.remove('is-searching');
  const products = appBrandProducts(brand);
  const T = window.JDTaxonomy;
  const depts = {};
  if (T) products.forEach(p => { const d = T.departmentOf(p.category); if (d) depts[d] = (depts[d] || 0) + 1; });
  const line = T ? Object.keys(depts).sort((x, y) => depts[y] - depts[x]).slice(0, 2).map(d => T.label(d)).join(' & ') : '';
  const logo = /^https:\/\//i.test(String(brand.logoUrl || '').trim()) ? String(brand.logoUrl).trim() : '';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const hero = /^https:\/\//i.test(String(brand.heroImageUrl || '').trim()) ? String(brand.heroImageUrl).trim() : '';
  const about = String(brand.description || brand.slogan || '').trim();
  const following = appBrandIsFollowed(brand);
  const newest = appBrandNewestFirst(products).slice(0, 8);
  const tiles = appBrandCollectionTiles(products);
  appBrandTiles = tiles;
  root.innerHTML =
    '<div class="app-brand-bar">' +
      '<span class="app-brand-logo' + (logo ? ' has-image' : '') + '">' + (logo ? '<img src="' + appProductEscape(logo) + '" alt="">' : appProductEscape(initials)) + '</span>' +
      '<div class="app-brand-bar-text"><h2>' + appProductEscape(name) + '</h2>' + (line ? '<p>' + appProductEscape(line) + '</p>' : '') + '</div>' +
      '<button type="button" class="app-brand-follow' + (following ? ' is-following' : '') + '" id="app-brand-follow" aria-pressed="' + following + '">' + (following ? 'Following' : 'Follow') + '</button>' +
    '</div>' +
    (hero || about ? '<section class="app-brand-hero' + (hero ? '' : ' is-plain') + '">' + (hero ? '<img src="' + appProductEscape(hero) + '" alt="">' : '') + (about ? '<p>' + appProductEscape(about) + '</p>' : '') + '</section>' : '') +
    '<div class="app-brand-pills" role="tablist">' +
      '<button type="button" class="app-brand-pill is-active" data-brand-pill="shop">Shop</button>' +
      '<button type="button" class="app-brand-pill" data-brand-pill="collections">Collections</button>' +
      '<button type="button" class="app-brand-pill" data-brand-pill="sale">Sale</button>' +
    '</div>' +
    (newest.length ? '<section class="app-brand-section"><div class="app-new-in-heading app-brand-heading"><h2>New in</h2></div><div class="app-new-in-track">' + newest.map(p => appHomepageProductCardHTML(p)).join('') + '</div></section>' : '') +
    (tiles.length ? '<section class="app-brand-section" id="app-brand-collections"><div class="app-new-in-heading app-brand-heading"><h2>Collections</h2></div><div class="app-brand-tiles">' +
      tiles.map((tile, i) => '<button type="button" class="app-brand-tile" data-brand-tile="' + i + '"' + (tile.image ? ' style="background-image:url(\'' + tile.image.replace(/['"\\()]/g, '') + '\')"' : '') + '><span>' + appProductEscape(tile.name) + '</span></button>').join('') +
    '</div></section>' : '') +
    '<section class="app-brand-section" id="app-brand-all"><div class="app-new-in-heading app-brand-heading"><h2 id="app-brand-all-heading">All products</h2></div><div class="app-shop-grid" id="app-brand-grid"></div></section>';
  appBrandRenderGrid();
  appUpdateWishlistCardIndicators(root);
}
let appBrandTiles = [];
async function appOpenBrand(slugOrId, pushHistory = true) {
  const key = String(slugOrId || '').toLowerCase();
  if (!key) return;
  const view = document.getElementById('app-brand-view');
  if (!view) return;
  await Promise.all([appPreloadBrandDirectory().catch(() => []), appShopLoadProducts().catch(() => {})]);
  const brand = (appBrandDirectoryData || []).find(b => String(b.slug || '').toLowerCase() === key || String(b.id || '').toLowerCase() === key) ||
    (appDiscoverBrands || []).find(b => String(b.slug || '').toLowerCase() === key || String(b.id || '').toLowerCase() === key);
  if (!brand) { window.location.assign('/brands/' + encodeURIComponent(slugOrId)); return; }
  appBrandCurrent = brand;
  appBrandFilter = {sale:false, cats:null, title:'All products'};
  appBrandRender();
  view.hidden = false;
  view.scrollTop = 0;
  document.body.classList.add('app-brand-open');
  if (pushHistory) history[pushHistory === 'replace' ? 'replaceState' : 'pushState']({appBrand:String(brand.slug || brand.id)}, '', location.pathname + location.search + '#brand/' + encodeURIComponent(String(brand.slug || brand.id)));
}
function appCloseBrand(fromHistory) {
  const view = document.getElementById('app-brand-view');
  if (!view || view.hidden) return;
  view.hidden = true;
  document.body.classList.remove('app-brand-open');
  appProductReturnToBrand = false;
  if (!fromHistory && location.hash.startsWith('#brand/')) history.back();
}
document.addEventListener('click', event => {
  // Brand links anywhere in the app open the in-app brand page.
  const link = event.target.closest('a[data-brand-link], a[href^="/brands/"]');
  if (link && !event.defaultPrevented && !event.target.closest('[data-brand-favorite]')) {
    const slug = (link.closest('[data-brand-slug]') || link).dataset.brandSlug || decodeURIComponent((link.getAttribute('href') || '').split('/brands/')[1] || '').split(/[/?#]/)[0];
    if (slug) {
      event.preventDefault();
      if (document.getElementById('app-search-view') && !document.getElementById('app-search-view').hidden && typeof appCloseSearch === 'function') appCloseSearch(false);
      appOpenBrand(slug);
      return;
    }
  }
  const view = document.getElementById('app-brand-view');
  if (!view || view.hidden || !view.contains(event.target)) return;
  if (event.target.closest('#app-brand-back')) { appCloseBrand(false); return; }
  if (event.target.closest('#app-brand-follow')) { appBrandToggleFollow(); return; }
  const pill = event.target.closest('[data-brand-pill]');
  if (pill) {
    const which = pill.dataset.brandPill;
    if (which === 'collections') {
      const target = document.getElementById('app-brand-collections') || document.getElementById('app-brand-all');
      if (target) view.scrollTo({top:target.offsetTop - 60, behavior:'smooth'});
      return;
    }
    appBrandFilter = {sale:which === 'sale', cats:null, title:'All products'};
    appBrandRenderGrid();
    const all = document.getElementById('app-brand-all');
    if (all) view.scrollTo({top:all.offsetTop - 60, behavior:'smooth'});
    return;
  }
  const tile = event.target.closest('[data-brand-tile]');
  if (tile) {
    const picked = appBrandTiles[Number(tile.dataset.brandTile)];
    if (!picked) return;
    appBrandFilter = {sale:false, cats:picked.cats, title:picked.name};
    appBrandRenderGrid();
    const all = document.getElementById('app-brand-all');
    if (all) view.scrollTo({top:all.offsetTop - 60, behavior:'smooth'});
    return;
  }
  const card = event.target.closest('.app-new-in-card[data-product-id]');
  if (card && !event.target.closest('.app-new-in-wishlist')) {
    event.preventDefault();
    event.stopPropagation();
    appBrandScrollTop = view.scrollTop;
    view.hidden = true;
    appProductReturnToBrand = true;
    appOpenProduct(card.dataset.productId);
  }
}, true);
// Back from a product opened on the brand page returns to the brand page.
const appProductCloseBeforeBrand = appProductClose;
appProductClose = function() {
  if (appProductReturnToBrand && appProductView && !appProductView.hidden) {
    appProductReturnToBrand = false;
    appProductView.hidden = true;
    const stickyBar = document.getElementById('app-product-sticky-bar');
    if (stickyBar) stickyBar.hidden = true;
    document.body.classList.remove('app-product-open', 'app-product-nav-hidden');
    const bottomNav = document.querySelector('.bottom-nav');
    if (bottomNav) bottomNav.hidden = false;
    const view = document.getElementById('app-brand-view');
    if (view) { view.hidden = false; view.scrollTop = appBrandScrollTop; }
    if (location.hash.startsWith('#product/') && appBrandCurrent) history.replaceState({appBrand:String(appBrandCurrent.slug || appBrandCurrent.id)}, '', location.pathname + location.search + '#brand/' + encodeURIComponent(String(appBrandCurrent.slug || appBrandCurrent.id)));
    return;
  }
  return appProductCloseBeforeBrand.apply(this, arguments);
};
window.addEventListener('popstate', () => {
  const view = document.getElementById('app-brand-view');
  if (!view) return;
  if (location.hash.startsWith('#product/') && !view.hidden) {
    appBrandScrollTop = view.scrollTop;
    view.hidden = true;
    appProductReturnToBrand = true;
    return;
  }
  if (!location.hash.startsWith('#brand/') && !location.hash.startsWith('#product/') && !view.hidden) appCloseBrand(true);
});
// Any bottom-bar tab closes the brand page.
document.addEventListener('click', event => {
  if (!event.target.closest('.bottom-nav .nav-item')) return;
  const view = document.getElementById('app-brand-view');
  if (view && (!view.hidden || appProductReturnToBrand)) {
    view.hidden = true;
    document.body.classList.remove('app-brand-open');
    appProductReturnToBrand = false;
  }
}, true);

document.getElementById('app-brand-search')?.addEventListener('input', event => {
  const view = document.getElementById('app-brand-view');
  const has = !!event.target.value.trim();
  view?.classList.toggle('is-searching', has);
  const clear = document.getElementById('app-brand-search-clear');
  if (clear) clear.hidden = !event.target.value;
  appBrandRenderGrid();
  if (has && view) view.scrollTop = 0;
});
document.getElementById('app-brand-search')?.addEventListener('keydown', event => {
  if (event.key === 'Enter') event.target.blur();
});
document.getElementById('app-brand-search-clear')?.addEventListener('click', event => {
  event.preventDefault();
  const input = document.getElementById('app-brand-search');
  if (!input) return;
  input.value = '';
  input.dispatchEvent(new Event('input'));
  input.focus();
});

// Brand page "···" menu: Give feedback, and Report a problem (the website's
// report form, collection.js openBrandReport; sent to /api/report-brand).
const APP_BRAND_REPORT_REASONS = ['Counterfeit or replica item', 'Item not as described', 'Order or delivery issue', 'Misleading or inappropriate content', 'Something else'];
function appBrandMenuToggle(open) {
  const menu = document.getElementById('app-brand-menu');
  const button = document.getElementById('app-brand-more');
  if (!menu || !button) return;
  const show = open === undefined ? menu.hidden : open;
  menu.hidden = !show;
  button.setAttribute('aria-expanded', String(show));
}
// Pop-up sheet from the bottom, like Refine: backdrop, drag handle (drag
// down or tap outside to close), title and a scrolling body.
function appBrandSheetClose() {
  const sheet = document.getElementById('app-brand-sheet');
  const backdrop = document.getElementById('app-brand-sheet-backdrop');
  if (sheet) { sheet.classList.remove('is-open'); setTimeout(() => sheet.remove(), 260); }
  if (backdrop) { backdrop.classList.remove('is-visible'); setTimeout(() => backdrop.remove(), 260); }
}
function appBrandSheetOpen(title, bodyHtml) {
  document.getElementById('app-brand-sheet')?.remove();
  document.getElementById('app-brand-sheet-backdrop')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'app-brand-sheet-backdrop';
  backdrop.className = 'app-brand-sheet-backdrop';
  const sheet = document.createElement('section');
  sheet.id = 'app-brand-sheet';
  sheet.className = 'app-brand-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-labelledby', 'app-brand-sheet-title');
  sheet.innerHTML = '<div class="app-brand-sheet-drag"><span></span></div>' +
    '<header class="app-brand-sheet-head"><h2 id="app-brand-sheet-title">' + appProductEscape(title) + '</h2><button type="button" class="app-brand-sheet-close" aria-label="Close"><i class="ph-thin ph-x" aria-hidden="true"></i></button></header>' +
    '<div class="app-brand-sheet-body">' + bodyHtml + '</div>';
  document.body.append(backdrop, sheet);
  sheet.addEventListener('input', () => { const msg = sheet.querySelector('.app-brand-report-msg'); if (msg) msg.textContent = ''; });
  requestAnimationFrame(() => { sheet.classList.add('is-open'); backdrop.classList.add('is-visible'); });
  backdrop.addEventListener('click', appBrandSheetClose);
  sheet.querySelector('.app-brand-sheet-close').addEventListener('click', appBrandSheetClose);
  const drag = sheet.querySelector('.app-brand-sheet-drag');
  let startY = 0, currentY = 0, dragging = false;
  drag.addEventListener('pointerdown', event => { startY = currentY = event.clientY; dragging = true; sheet.classList.add('is-dragging'); drag.setPointerCapture(event.pointerId); });
  drag.addEventListener('pointermove', event => { if (!dragging) return; currentY = event.clientY; sheet.style.setProperty('--sheet-drag-y', Math.max(0, currentY - startY) + 'px'); });
  const finish = () => { if (!dragging) return; dragging = false; sheet.classList.remove('is-dragging'); sheet.style.removeProperty('--sheet-drag-y'); if (currentY - startY > 90) appBrandSheetClose(); };
  drag.addEventListener('pointerup', finish);
  drag.addEventListener('pointercancel', finish);
  return sheet;
}
function appBrandSheetDone(sheet, heading, text) {
  const body = sheet.querySelector('.app-brand-sheet-body');
  body.innerHTML = '<div class="app-brand-report-done"><i class="ph ph-check-circle" aria-hidden="true"></i><p><strong>' + appProductEscape(heading) + '</strong></p><p>' + appProductEscape(text) + '</p><button type="button" class="app-brand-report-submit">Done</button></div>';
  body.querySelector('button').addEventListener('click', appBrandSheetClose);
}
function appBrandReportOpen() {
  const brand = appBrandCurrent;
  if (!brand || !brand.id) return;
  const name = appBrandTitleCase(brand.brand || brand.name || 'this brand');
  const user = appAuth.currentUser;
  const email = user && !user.isAnonymous ? (user.email || '') : '';
  const sheet = appBrandSheetOpen('Report a concern',
    '<form id="app-brand-report-form">' +
      '<p class="app-brand-report-intro">Help us uphold the standards of Janedore. Reports about ' + appProductEscape(name) + ' are reviewed by our team and handled in strict confidence.</p>' +
      '<div class="app-brand-report-reasons">' + APP_BRAND_REPORT_REASONS.map((r, i) => '<label class="app-brand-report-reason"><input type="radio" name="reason" value="' + appProductEscape(r) + '"' + (i === 0 ? ' required' : '') + '><span>' + appProductEscape(r) + '</span></label>').join('') + '</div>' +
      '<label class="app-brand-report-label" for="app-brand-report-details">Details <span>(optional)</span></label>' +
      '<textarea id="app-brand-report-details" name="details" rows="4" maxlength="2000" placeholder="Describe the issue, including your order number where applicable."></textarea>' +
      '<label class="app-brand-report-label" for="app-brand-report-email">Email address <span>(optional, for updates on your report)</span></label>' +
      '<input id="app-brand-report-email" name="email" type="email" maxlength="200" autocomplete="email" value="' + appProductEscape(email) + '">' +
      '<div class="app-brand-report-msg" role="status"></div>' +
      '<button type="submit" class="app-brand-report-submit">Submit report</button>' +
    '</form>');
  sheet.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const msg = form.querySelector('.app-brand-report-msg');
    const button = form.querySelector('.app-brand-report-submit');
    const reason = (form.querySelector('input[name="reason"]:checked') || {}).value || '';
    const details = form.details.value.trim();
    if (reason === 'Something else' && !details) { msg.textContent = 'Please describe the issue.'; form.details.focus(); return; }
    button.disabled = true; button.textContent = 'Submitting…'; msg.textContent = '';
    try {
      const res = await fetch('/api/report-brand', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({vendorId:brand.id, reason, details, email:form.email.value.trim()})});
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send your report. Please try again.');
      const sentTo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.value.trim()) ? form.email.value.trim() : '';
      appBrandSheetDone(sheet, 'Thank you. Your report has been submitted.', 'Our team will review it and take appropriate action. All reports are handled in strict confidence.' + (sentTo ? ' A confirmation has been sent to ' + sentTo + '.' : ''));
    } catch (error) {
      msg.textContent = error.message;
      button.disabled = false; button.textContent = 'Submit report';
    }
  });
}
// Give feedback about a brand: saved with customer care messages (admin >
// Messages, topic "Brand feedback") and emailed to the team, who can reply.
function appBrandFeedbackOpen() {
  const brand = appBrandCurrent;
  if (!brand) return;
  const brandName = appBrandTitleCase(brand.brand || brand.name || 'this brand');
  const user = appAuth.currentUser;
  const signedIn = user && !user.isAnonymous;
  const sheet = appBrandSheetOpen('Give feedback',
    '<form id="app-brand-feedback-form" novalidate>' +
      '<p class="app-brand-report-intro">Tell us what you think of ' + appProductEscape(brandName) + ': what you love, or what could be better. Our team reads every message.</p>' +
      '<label class="app-brand-report-label" for="app-brand-feedback-name">Name</label>' +
      '<input id="app-brand-feedback-name" name="name" type="text" maxlength="100" autocomplete="name" value="' + appProductEscape(signedIn ? (user.displayName || '') : '') + '">' +
      '<label class="app-brand-report-label" for="app-brand-feedback-email">Email address <span>(so we can reply)</span></label>' +
      '<input id="app-brand-feedback-email" name="email" type="email" maxlength="200" autocomplete="email" value="' + appProductEscape(signedIn ? (user.email || '') : '') + '">' +
      '<label class="app-brand-report-label" for="app-brand-feedback-message">Your feedback</label>' +
      '<textarea id="app-brand-feedback-message" name="message" rows="5" maxlength="2800" placeholder="Share your thoughts on this brand."></textarea>' +
      '<div class="app-brand-report-msg" role="status"></div>' +
      '<button type="submit" class="app-brand-report-submit">Send feedback</button>' +
    '</form>');
  sheet.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const msg = form.querySelector('.app-brand-report-msg');
    const button = form.querySelector('.app-brand-report-submit');
    const name = form.name.value.trim(), email = form.email.value.trim(), text = form.message.value.trim();
    if (!name) { msg.textContent = 'Please enter your name.'; form.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Please enter a valid email address.'; form.email.focus(); return; }
    if (!text) { msg.textContent = 'Please enter your feedback.'; form.message.focus(); return; }
    button.disabled = true; button.textContent = 'Sending…'; msg.textContent = '';
    try {
      const res = await fetch('/api/contact', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name, email, topic:'Brand feedback', message:'About ' + brandName + ':\n\n' + text})});
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'We couldn’t send your feedback. Please try again.');
      appBrandSheetDone(sheet, 'Thank you for your feedback.', 'Our team has received it. A copy has been sent to ' + email + '.');
    } catch (error) {
      msg.textContent = error.message;
      button.disabled = false; button.textContent = 'Send feedback';
    }
  });
}
document.addEventListener('click', event => {
  if (event.target.closest('#app-brand-more')) { appBrandMenuToggle(); return; }
  if (event.target.closest('#app-brand-report-open')) { appBrandMenuToggle(false); appBrandReportOpen(); return; }
  if (event.target.closest('#app-brand-feedback-open')) { appBrandMenuToggle(false); appBrandFeedbackOpen(); return; }
  if (!event.target.closest('#app-brand-menu')) appBrandMenuToggle(false);
});

// Favorites: the heart-with-plus asks what to do with the saved product.
function appFavoriteChoiceOpen(productId) {
  const product = appProductCache.get(String(productId)) || appShopProducts.find(item => String(item.id) === String(productId)) || {};
  const sheet = appBrandSheetOpen(appDisplayProductCardName(product) || 'This item',
    '<div class="app-favorite-choice">' +
      '<button type="button" class="app-brand-report-submit" data-favorite-choice="bag"><i class="ph ph-bag-simple" aria-hidden="true"></i>Add to bag</button>' +
      '<button type="button" class="app-favorite-choice-remove" data-favorite-choice="remove"><i class="ph ph-heart-break" aria-hidden="true"></i>Remove from favorites</button>' +
    '</div>');
  sheet.classList.add('is-compact');
  sheet.addEventListener('click', event => {
    const choice = event.target.closest('[data-favorite-choice]');
    if (!choice) return;
    appBrandSheetClose();
    if (choice.dataset.favoriteChoice === 'bag') { appAddFavoriteToBag(productId); return; }
    appToggleWishlistProduct(productId);
    appShowAddedToast('Removed from favorites', 'ph-heart-break', 'wishlist');
    if (typeof appRenderFavoritesPage === 'function') appRenderFavoritesPage();
  });
}

// ---------------------------------------------------------------------------
// Phone notifications (Android app only: mobile/, @capacitor/push-notifications
// with Firebase Cloud Messaging). The app asks once, then saves this phone's
// token on the signed-in customer's account (customers/{uid}.pushTokens);
// server.js pushOrderUpdate sends order updates to it. On the website, and
// in an app installed before this was added, none of this runs.
const APP_PUSH_TOKEN_KEY = 'janedore_push_token_v1';
let appPushStarted = false;
function appPushPlugin() {
  const cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return null;
  if (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable('PushNotifications')) return null;
  return (cap.Plugins && cap.Plugins.PushNotifications) || null;
}
function appPushSaveToken(user) {
  const token = localStorage.getItem(APP_PUSH_TOKEN_KEY);
  if (!token || !user || user.isAnonymous) return;
  appProductDb.collection('customers').doc(user.uid)
    .set({pushTokens:firebase.firestore.FieldValue.arrayUnion(token), pushUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()}, {merge:true})
    .catch(error => console.warn('[push] could not save token', error.message));
}
function appPushOpen(data) {
  data = data || {};
  if (data.kind === 'chat') { if (typeof window.appOpenChat === 'function') window.appOpenChat(); return; }
  if (data.productId) { appOpenProduct(String(data.productId)); return; }
  if (data.brandSlug) { appOpenBrand(String(data.brandSlug)); return; }
  if (data.kind === 'order' || data.url === '/account') {
    const accountTab = document.querySelector('.bottom-nav .nav-item[data-tab="Account"]');
    if (accountTab) accountTab.click();
  }
}
async function appPushStart() {
  const Push = appPushPlugin();
  if (!Push || appPushStarted) return;
  appPushStarted = true;
  try {
    await Push.addListener('registration', token => {
      if (!token || !token.value) return;
      localStorage.setItem(APP_PUSH_TOKEN_KEY, token.value);
      appPushSaveToken(appAuth.currentUser);
    });
    await Push.addListener('registrationError', error => console.warn('[push] registration failed', error && error.error));
    // While the app is open the phone shows no banner, so add it to the bell.
    await Push.addListener('pushNotificationReceived', note => {
      const data = note && note.data || {};
      // A chat reply while the app is open shows in the chat itself.
      if (data.kind === 'chat') return;
      appNotifyAdd({id:'push:' + (note.id || Date.now()), kind:data.kind === 'order' ? 'order' : (data.kind || 'brand'), title:note.title || 'Janedore', body:note.body || '', productId:data.productId || undefined, brandSlug:data.brandSlug || undefined});
    });
    await Push.addListener('pushNotificationActionPerformed', action => appPushOpen(action && action.notification && action.notification.data));
    let permission = await Push.checkPermissions();
    if (permission.receive === 'prompt' || permission.receive === 'prompt-with-rationale') permission = await Push.requestPermissions();
    if (permission.receive !== 'granted') return;
    await Push.register();
  } catch (error) {
    console.warn('[push]', error && error.message);
  }
}
appAuth.onAuthStateChanged(user => { if (user && !user.isAnonymous) { appPushStart(); appPushSaveToken(user); } });

// "Send a test notification" (Notifications page): shown in the Android app
// only. Makes sure notifications are allowed and this phone is saved on the
// account, then asks the server (server.js /api/push/test) to send one.
APP_NOTIFY_ICONS.test = 'ph-bell-ringing';
(function appPushTestInit() {
  const box = document.getElementById('app-push-test');
  const btn = document.getElementById('app-push-test-btn');
  const msg = document.getElementById('app-push-test-msg');
  if (!box || !btn || !msg) return;
  if (appPushPlugin()) box.hidden = false;
  const say = text => { msg.textContent = text; };
  btn.addEventListener('click', async () => {
    const Push = appPushPlugin();
    if (!Push) { say('Test notifications work in the Janedore app for Android.'); return; }
    const user = appAuth.currentUser;
    if (!user || user.isAnonymous) { say('Sign in first, then try again.'); return; }
    btn.disabled = true; say('Checking this phone…');
    try {
      let permission = await Push.checkPermissions();
      if (permission.receive !== 'granted') permission = await Push.requestPermissions();
      if (permission.receive !== 'granted') { say('Notifications are off for Janedore. Turn them on in Settings > Apps > Janedore > Notifications, then try again.'); return; }
      await appPushStart();
      await Push.register();
      let token = localStorage.getItem(APP_PUSH_TOKEN_KEY);
      for (let i = 0; !token && i < 20; i++) { await new Promise(r => setTimeout(r, 250)); token = localStorage.getItem(APP_PUSH_TOKEN_KEY); }
      if (!token) { say('This phone couldn’t connect to notifications. Check your internet connection and try again.'); return; }
      await appProductDb.collection('customers').doc(user.uid).set({pushTokens:firebase.firestore.FieldValue.arrayUnion(token), pushUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()}, {merge:true});
      const res = await fetch('/api/push/test', {method:'POST', headers:{'Authorization':'Bearer ' + await user.getIdToken()}});
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { say(data.error || 'Could not send the test. Try again.'); return; }
      if (!data.ok) { say('This phone isn’t saved on your account yet. Try again in a moment.'); return; }
      say('Sent. Close the app now: the test arrives in about 10 seconds.');
    } catch (error) {
      say('Could not send the test. Try again.');
      console.warn('[push] test', error && error.message);
    } finally {
      btn.disabled = false;
    }
  });
})();

// ---------------------------------------------------------------------------
// Sign in inside the app. The app's server has no /login page (every path
// serves the app), so "Sign in" / "Sign up / Sign in" links open this sheet
// instead: email and password like the website's login.js (sign in, create
// an account, reset password). Google sign-in isn't offered: Google blocks
// it inside app web views.
function appSignInError(error) {
  const code = error && error.code || '';
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].includes(code)) return 'That email or password is incorrect.';
  if (code === 'auth/email-already-in-use') return 'There’s already an account with this email. Sign in instead.';
  if (code === 'auth/weak-password') return 'Choose a password of at least 6 characters.';
  if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait a few minutes and try again.';
  if (code === 'auth/network-request-failed') return 'Check your internet connection and try again.';
  return (error && error.message) || 'Something went wrong. Please try again.';
}
// Google: in the Android app, Google's own account picker
// (@capacitor-firebase/authentication, skipNativeAuth) gives an ID token
// that signs in the app's Firebase session; Google blocks its web sign-in
// inside app web views. In a browser, Google's popup.
async function appSignInGoogle(sheet, button) {
  const msg = sheet.querySelector('.app-brand-report-msg');
  const cap = window.Capacitor;
  const native = cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform();
  const plugin = native && cap.Plugins && cap.Plugins.FirebaseAuthentication;
  if (native && (!plugin || (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable('FirebaseAuthentication')))) {
    msg.textContent = 'Update the Janedore app to continue with Google, or sign in with your email below.';
    return;
  }
  button.disabled = true; msg.textContent = '';
  try {
    let result;
    if (plugin) {
      // Android's newer Credential Manager sometimes answers "No
      // credentials available" even when the phone has a Google account;
      // Google's classic account picker then still works.
      let google;
      try {
        google = await plugin.signInWithGoogle();
      } catch (error) {
        if (!/no credentials|credential manager|NoCredential/i.test(String(error && (error.message || error.code) || ''))) throw error;
        google = await plugin.signInWithGoogle({useCredentialManager:false});
      }
      const idToken = google && google.credential && google.credential.idToken;
      if (!idToken) throw new Error('Google sign-in was cancelled.');
      result = await appAuth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(idToken));
    } else {
      result = await appAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    }
    const user = result && result.user;
    if (user && result.additionalUserInfo && result.additionalUserInfo.isNewUser) {
      await appProductDb.collection('customers').doc(user.uid).set({name:user.displayName || '', email:user.email || '', createdAt:firebase.firestore.FieldValue.serverTimestamp()}, {merge:true}).catch(() => {});
    }
    appBrandSheetClose();
  } catch (error) {
    const text = String(error && (error.message || error.code) || '');
    msg.textContent = /cancel|closed|popup-closed|12501|16:/i.test(text) ? '' : appSignInError(error);
    button.disabled = false;
  }
}
// "Continue with Apple": Firebase's Apple provider. On the Android app the
// sign-in plugin opens Apple's page and hands back Apple's token; on the web
// (iPhone Safari) it's a popup. Needs Apple turned on in Firebase
// (Authentication > Sign-in method > Apple); until then a short message shows.
async function appSignInApple(sheet, button) {
  const msg = sheet.querySelector('.app-brand-report-msg');
  const cap = window.Capacitor;
  const native = cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform();
  const plugin = native && cap.Plugins && cap.Plugins.FirebaseAuthentication;
  if (native && (!plugin || typeof plugin.signInWithApple !== 'function')) {
    msg.textContent = 'Update the Janedore app to continue with Apple, or sign in with your email below.';
    return;
  }
  button.disabled = true; msg.textContent = '';
  try {
    let result;
    if (plugin) {
      const apple = await plugin.signInWithApple({scopes:['email', 'name']});
      const credential = apple && apple.credential;
      if (!credential || !credential.idToken) throw new Error('Apple sign-in was cancelled.');
      const provider = new firebase.auth.OAuthProvider('apple.com');
      result = await appAuth.signInWithCredential(provider.credential({idToken:credential.idToken, rawNonce:credential.nonce}));
    } else {
      const provider = new firebase.auth.OAuthProvider('apple.com');
      provider.addScope('email');
      provider.addScope('name');
      result = await appAuth.signInWithPopup(provider);
    }
    const user = result && result.user;
    if (user && result.additionalUserInfo && result.additionalUserInfo.isNewUser) {
      await appProductDb.collection('customers').doc(user.uid).set({name:user.displayName || '', email:user.email || '', createdAt:firebase.firestore.FieldValue.serverTimestamp()}, {merge:true}).catch(() => {});
    }
    appBrandSheetClose();
  } catch (error) {
    const text = String(error && (error.message || error.code) || '');
    if (/operation-not-allowed|invalid-oauth-provider|not enabled|CONFIGURATION_NOT_FOUND/i.test(text)) msg.textContent = 'Sign in with Apple isn’t available yet. Please continue with Google or use your email.';
    else msg.textContent = /cancel|closed|popup-closed|12501|16:/i.test(text) ? '' : appSignInError(error);
    button.disabled = false;
  }
}
// The last email someone signed in with on this phone (any method), so the
// sign-in sheet can fill it in.
const APP_LAST_EMAIL_KEY = 'janedore_app_last_email';
appAuth.onAuthStateChanged(user => {
  if (user && !user.isAnonymous && user.email) { try { localStorage.setItem(APP_LAST_EMAIL_KEY, user.email); } catch (_) {} }
});
function appSignInOpen(mode = 'signin') {
  const titles = {signin:'Sign in', signup:'Create an account', reset:'Reset your password'};
  const buttons = {signin:'Sign in', signup:'Create account', reset:'Send reset link'};
  const intro = {
    signin:'Sign in to see your orders, keep your favourites and get order updates on this phone.',
    signup:'Create a Janedore account to track your orders and keep your favourites on every device.',
    reset:'Enter your account email and we’ll send you a link to choose a new password.'
  };
  const sheet = appBrandSheetOpen(titles[mode],
    '<form id="app-signin-form" novalidate>' +
      '<p class="app-brand-report-intro">' + intro[mode] + '</p>' +
      (mode === 'reset' ? '' : '<button type="button" class="app-signin-google"><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>Continue with Google</span></button><button type="button" class="app-signin-google app-signin-apple"><svg viewBox="0 0 814 1000" width="16" height="18" aria-hidden="true"><path fill="#111" d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"/></svg><span>Continue with Apple</span></button><div class="app-signin-or"><span>or</span></div>') +
      (mode === 'signup' ? '<label class="app-brand-report-label" for="app-signin-name">Full name</label><input id="app-signin-name" name="fullname" type="text" maxlength="100" autocomplete="name">' : '') +
      '<label class="app-brand-report-label" for="app-signin-email">Email address</label>' +
      '<input id="app-signin-email" name="email" type="email" maxlength="200" autocomplete="email" inputmode="email">' +
      (mode === 'reset' ? '' : '<label class="app-brand-report-label" for="app-signin-password">Password</label><input id="app-signin-password" name="password" type="password" maxlength="200" autocomplete="' + (mode === 'signup' ? 'new-password' : 'current-password') + '">') +
      '<div class="app-brand-report-msg" role="status"></div>' +
      '<button type="submit" class="app-brand-report-submit">' + buttons[mode] + '</button>' +
      '<div class="app-signin-links">' +
        (mode === 'signin' ? '<button type="button" data-signin-mode="reset">Forgot your password?</button><button type="button" data-signin-mode="signup">New to Janedore? <span>Create an account</span></button>' : '<button type="button" data-signin-mode="signin">Already have an account? <span>Sign in</span></button>') +
      '</div>' +
    '</form>');
  sheet.querySelectorAll('[data-signin-mode]').forEach(btn => btn.addEventListener('click', () => appSignInOpen(btn.dataset.signinMode)));
  sheet.querySelector('.app-signin-google:not(.app-signin-apple)')?.addEventListener('click', event => appSignInGoogle(sheet, event.currentTarget));
  sheet.querySelector('.app-signin-apple')?.addEventListener('click', event => appSignInApple(sheet, event.currentTarget));
  sheet.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const msg = form.querySelector('.app-brand-report-msg');
    const button = form.querySelector('.app-brand-report-submit');
    const email = form.email.value.trim();
    const password = form.password ? form.password.value : '';
    const name = form.fullname ? form.fullname.value.trim() : '';
    if (mode === 'signup' && !name) { msg.textContent = 'Please enter your full name.'; form.fullname.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Please enter a valid email address.'; form.email.focus(); return; }
    if (mode !== 'reset' && !password) { msg.textContent = 'Please enter your password.'; form.password.focus(); return; }
    button.disabled = true; button.textContent = 'Please wait…'; msg.textContent = '';
    try {
      if (mode === 'reset') {
        try { await appAuth.sendPasswordResetEmail(email); }
        catch (error) { if (error && error.code !== 'auth/user-not-found') throw error; }
        appBrandSheetDone(sheet, 'Check your inbox.', 'If an account exists for ' + email + ', we’ve sent a link to reset your password. Check your spam folder too.');
        return;
      }
      await appAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
      if (mode === 'signup') {
        const credential = await appAuth.createUserWithEmailAndPassword(email, password);
        await credential.user.updateProfile({displayName:name});
        // Ask the customer to confirm their email; resend lives on the Account tab.
        appRequestVerificationEmail(credential.user).catch(() => {});
        await appProductDb.collection('customers').doc(credential.user.uid).set({name, email, createdAt:firebase.firestore.FieldValue.serverTimestamp()}, {merge:true});
      } else {
        await appAuth.signInWithEmailAndPassword(email, password);
      }
      appBrandSheetClose();
    } catch (error) {
      msg.textContent = appSignInError(error);
      button.disabled = false; button.textContent = buttons[mode];
    }
  });
  // Fill in the email used last time on this phone; the cursor then goes
  // straight to the password.
  const emailInput = sheet.querySelector('#app-signin-email');
  let lastEmail = '';
  try { lastEmail = localStorage.getItem(APP_LAST_EMAIL_KEY) || ''; } catch (_) {}
  if (emailInput && lastEmail && mode !== 'signup') emailInput.value = lastEmail;
  const passwordInput = sheet.querySelector('#app-signin-password');
  setTimeout(() => ((emailInput && emailInput.value && passwordInput) ? passwordInput : sheet.querySelector('input'))?.focus(), 300);
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="/login"]');
  if (!link) return;
  event.preventDefault();
  event.stopPropagation();
  appSignInOpen('signin');
}, true);

// Opening the app clears Janedore's notifications from the phone's
// notification shade, which also clears the badge count on the app icon
// (Samsung and other launchers count unread notifications). They stay in
// the app's bell.
function appPushClearDelivered() {
  const Push = appPushPlugin();
  if (Push && typeof Push.removeAllDeliveredNotifications === 'function') Push.removeAllDeliveredNotifications().catch(() => {});
}
appPushClearDelivered();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') appPushClearDelivered(); });
(function () {
  const cap = window.Capacitor;
  const App = cap && cap.Plugins && cap.Plugins.App;
  if (App && typeof App.addListener === 'function') App.addListener('appStateChange', state => { if (state && state.isActive) appPushClearDelivered(); });
})();

// Optional hero video (Admin > Homepage > Hero > Video, /api/app-homepage
// heroVideoUrl): plays silently on a loop over the hero image, which
// shows until it starts.
function appSetHeroVideo(url) {
  const hero = document.querySelector('.app-home-hero');
  if (!hero) return;
  let video = hero.querySelector('video.app-home-hero-video');
  const src = /^https:\/\//i.test(String(url || '')) ? String(url) : '';
  if (!src) { if (video) video.remove(); return; }
  if (video && video.dataset.src === src) return;
  if (!video) {
    video = document.createElement('video');
    video.className = 'app-home-hero-video';
    video.muted = true; video.defaultMuted = true; video.loop = true; video.autoplay = true; video.playsInline = true;
    video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
    video.preload = 'auto';
    video.addEventListener('playing', () => video.classList.add('is-playing'));
    video.addEventListener('error', () => video.remove());
    const image = document.getElementById('app-home-hero-image');
    if (image) image.after(video); else hero.prepend(video);
  }
  video.dataset.src = src;
  video.src = src;
  const play = video.play();
  if (play && play.catch) play.catch(() => {});
}

// ---------------------------------------------------------------------------
// Newsletter pop-up: APP_NEWSLETTER_DELAY_SECONDS into browsing, never over a
// product, the bag, a sheet, the chat or the welcome screen (it waits until
// they're closed). The words come from Admin > Homepage > Newsletter, like
// the website's; sign-ups go to Admin > Newsletter (server.js
// /api/newsletter-subscribe). Closing it counts as seen.
const APP_NEWSLETTER_KEY = 'janedore_app_newsletter_v1';
const APP_NEWSLETTER_DELAY_SECONDS = 10;
// For now (while it's being tested) it shows once per app launch: the mark
// lives in sessionStorage, which a fresh launch starts empty. Set
// APP_NEWSLETTER_ONCE_EVER to true to go back to once per phone.
const APP_NEWSLETTER_ONCE_EVER = false;
function appNewsletterStore() { return APP_NEWSLETTER_ONCE_EVER ? localStorage : sessionStorage; }
function appNewsletterSeen() { try { return !!appNewsletterStore().getItem(APP_NEWSLETTER_KEY); } catch (e) { return true; } }
function appNewsletterMark(value) { try { appNewsletterStore().setItem(APP_NEWSLETTER_KEY, value || 'seen'); } catch (e) {} }
function appNewsletterBusy() {
  const b = document.body.classList;
  if (b.contains('app-launch-welcome') || b.contains('chat-is-open') || document.getElementById('app-brand-sheet') || document.getElementById('app-signin-sheet')) return true;
  return ['app-product-open','app-cart-open','app-notify-open','app-product-image-viewer-open','app-qr-scan-open','app-refine-open','app-search-open','app-sort-open'].some(c => b.contains(c));
}
function appNewsletterClose() {
  const modal = document.getElementById('app-newsletter');
  if (!modal) return;
  modal.classList.remove('is-open');
  setTimeout(() => modal.remove(), 220);
}
function appNewsletterOpen() {
  const copy = window.appNewsletterCopy || {};
  const heading = copy.heading || 'Join the list';
  const subtext = copy.subtext || 'Be the first to hear about new arrivals, brand launches and offers.';
  const disclaimer = copy.disclaimer || 'By subscribing, you agree to receive emails from Janedore. You can unsubscribe at any time.';
  const image = /^https:\/\//i.test(copy.imageUrl || '') ? copy.imageUrl : '';
  const email = (appAuth.currentUser && !appAuth.currentUser.isAnonymous && appAuth.currentUser.email) || '';
  const name = (appAuth.currentUser && !appAuth.currentUser.isAnonymous && String(appAuth.currentUser.displayName || '').split(' ')[0]) || '';
  appNewsletterMark('seen');
  const modal = document.createElement('div');
  modal.id = 'app-newsletter';
  modal.className = 'app-newsletter';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'app-newsletter-title');
  modal.innerHTML =
    '<div class="app-newsletter-wrap">' +
      '<button type="button" class="app-newsletter-close" aria-label="Close"><i class="ph ph-x" aria-hidden="true"></i></button>' +
      '<div class="app-env-paper-clip"><div class="app-env-paper">' +
        '<div class="app-env-image">' + (image ? '<img src="' + appProductEscape(image) + '" alt="">' : '') + '<h2 id="app-newsletter-title">' + appProductEscape(heading) + '</h2></div>' +
        '<form id="app-newsletter-form" class="app-env-form" novalidate>' +
          '<label class="app-brand-report-label" for="app-newsletter-name">Name</label>' +
          '<input id="app-newsletter-name" name="name" type="text" maxlength="100" autocomplete="given-name" autocapitalize="words" placeholder="Your name" value="' + appProductEscape(name) + '">' +
          '<label class="app-brand-report-label" for="app-newsletter-email">Email address</label>' +
          '<input id="app-newsletter-email" name="email" type="email" maxlength="200" autocomplete="email" inputmode="email" placeholder="your@email.com" aria-describedby="app-newsletter-sub" value="' + appProductEscape(email) + '">' +
          '<div class="app-newsletter-msg" role="status"></div>' +
          '<button type="submit" class="app-newsletter-submit">Subscribe</button>' +
          '<p class="app-newsletter-note" id="app-newsletter-sub">' + appProductEscape(subtext) + ' ' + appProductEscape(disclaimer) + '</p>' +
        '</form>' +
      '</div></div>' +
    '</div>';
  // A white card as wide as the home hero image (12px in from each side of
  // the screen): the image, name and email fields, the button and the note.
  // The image is square where there's room, and shorter on short screens so
  // the card always fits.
  const cardWidth = Math.min((window.innerWidth || 390) - 24, 406);
  const formHeight = 12 + 2 * (12 + 16 + 6 + 44) + 8 + 49 + 12 + 54 + 12;
  const roomForImage = (window.innerHeight || 844) - 24 - (64 + 16) - 46 - 24 - formHeight;
  const imageHeight = Math.round(Math.max(120, Math.min(cardWidth - 24, roomForImage)));
  const wrap = modal.querySelector('.app-newsletter-wrap');
  wrap.style.setProperty('--w', cardWidth + 'px');
  wrap.style.setProperty('--ih', imageHeight + 'px');
  document.body.appendChild(modal);
  requestAnimationFrame(() => modal.classList.add('is-open'));
  // Once the card has opened, the heading
  // types itself out. The full heading stays readable to screen readers.
  const title = modal.querySelector('#app-newsletter-title');
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (title && !reduceMotion) {
    title.setAttribute('aria-label', heading);
    title.innerHTML = '<span class="app-env-typed" aria-hidden="true"></span><span class="app-env-caret" aria-hidden="true"></span>';
    const typed = title.querySelector('.app-env-typed');
    let i = 0;
    setTimeout(function typeNext() {
      if (!document.body.contains(title)) return;
      typed.textContent = heading.slice(0, ++i);
      if (i < heading.length) setTimeout(typeNext, 70);
      else setTimeout(() => title.classList.add('is-typed'), 900);
    }, 900);
  }
  modal.addEventListener('click', event => {
    if (event.target === modal || event.target.closest('.app-newsletter-close') || event.target.closest('[data-newsletter-done]')) appNewsletterClose();
  });
  modal.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const msg = form.querySelector('.app-newsletter-msg');
    const button = form.querySelector('.app-newsletter-submit');
    const value = form.email.value.trim();
    const name = form.name.value.trim();
    if (!name) { msg.textContent = 'Please enter your name.'; form.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { msg.textContent = 'Please enter a valid email address.'; form.email.focus(); return; }
    button.disabled = true; button.textContent = 'Subscribing…'; msg.textContent = '';
    try {
      const res = await fetch('/api/newsletter-subscribe', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:value, name:name})});
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'We couldn’t sign you up. Please try again.');
      appNewsletterMark('subscribed');
      form.outerHTML =
        '<div class="app-env-form app-env-done">' +
          '<p>' + (data.already ? 'You’re already on the list' : 'You’re on the list, ' + appProductEscape(name)) + '</p>' +
          '<span>We’ll email ' + appProductEscape(value) + '</span>' +
          '<button type="button" class="app-newsletter-submit" data-newsletter-done>Continue shopping</button>' +
        '</div>';
    } catch (error) {
      msg.textContent = error.message;
      button.disabled = false; button.textContent = 'Subscribe';
    }
  });
}
(function appNewsletterSchedule() {
  if (appNewsletterSeen()) return;
  let browsed = 0;
  const timer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    browsed += 1;
    if (browsed < APP_NEWSLETTER_DELAY_SECONDS || appNewsletterBusy()) return;
    clearInterval(timer);
    if (!appNewsletterSeen()) appNewsletterOpen();
  }, 1000);
})();

// ---------------------------------------------------------------------------
// Account tab: website pages (policies, orders, profile details) open in an
// in-app browser (Chrome Custom Tabs via @capacitor/browser) over the app,
// instead of reloading the app. Until the APK with that plugin is installed,
// and in a normal browser, they open in a new tab.
function appOpenWebPage(url) {
  const cap = window.Capacitor;
  const Browser = cap && cap.Plugins && cap.Plugins.Browser;
  if (Browser && typeof Browser.open === 'function' && cap.isNativePlatform && cap.isNativePlatform()) {
    Browser.open({ url, toolbarColor: '#ffffff', presentationStyle: 'popover' }).catch(() => window.open(url, '_blank', 'noopener'));
    return;
  }
  window.open(url, '_blank', 'noopener');
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-web-open]');
  if (link) { event.preventDefault(); appOpenWebPage(link.href); return; }
  const out = event.target.closest('[data-sign-out]');
  if (out) {
    event.preventDefault();
    out.disabled = true;
    Promise.resolve(appAuth.signOut()).catch(() => {}).finally(() => { out.disabled = false; });
  }
});
// The real app version and build from the installed APK (@capacitor/app).
(function appShowVersion() {
  const cap = window.Capacitor;
  const App = cap && cap.Plugins && cap.Plugins.App;
  if (!App || typeof App.getInfo !== 'function' || !(cap.isNativePlatform && cap.isNativePlatform())) return;
  App.getInfo().then(info => {
    if (!info || !info.version) return;
    document.querySelectorAll('[data-app-version]').forEach(el => {
      el.innerHTML = 'App version ' + appProductEscape(info.version) + (info.build ? ' <span>(Build ' + appProductEscape(String(info.build)) + ')</span>' : '');
    });
  }).catch(() => {});
})();

function appSetAccountCover(url) {
  if (!url || !/^https:\/\//i.test(url)) return;
  ['app-account-cover', 'app-account-cover-signed-in'].forEach(id => {
    const cover = document.getElementById(id);
    if (!cover) return;
    cover.style.backgroundImage = 'url("' + url.replace(/["\\]/g, '') + '")';
    cover.dataset.imageApplied = 'true';
  });
}

// ==================== CHECKOUT (bag, then checkout, then payment) ====================
// The website's checkout (checkout.html / checkout.js) in the app's own
// style: contact details, delivery address and a delivery option per
// brand, then payment. It sits inside the bag screen (same header, step
// circles and bottom bar). The selected bag items are what's bought.
// Orders, prices and stock are decided by the server (/api/orders/create);
// payment goes through /api/payment/initiate (Paystack or PayFast).
var appCheckoutActive = false;
var appCheckoutStep = 2; // 2 details, 3 payment, 4 confirming or done
let appCheckoutQuote = null;
let appCheckoutRates = {};
let appCheckoutChoice = {}; // shipment key → 'collect' or 'deliver'
let appCheckoutPlacesOff = false; // no GOOGLE_PLACES_API_KEY on the server
let appCheckoutManualAddress = false;
let appCheckoutPlacesSession = '';
let appCheckoutPlacesTimer = 0;
let appCheckoutPlacesRequest = 0;
let appCheckoutPlacesResults = [];
let appCheckoutRatesLoading = false;
let appCheckoutRatesError = '';
let appCheckoutRateRequest = 0;
let appCheckoutRatesFor = '';
let appCheckoutBusy = false;
let appCheckoutDone = null;
const appCheckoutDetailsKey = 'janedore_app_checkout_details';
const appCheckoutPendingKey = 'janedore_app_checkout_pending';
const appCheckoutProvinces = ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape'];
const appCheckoutContent = document.getElementById('app-checkout-content');

function appCheckoutItems() {
  const items = appProductCartItems();
  const state = appCartGetSelectionState(items);
  return items.filter(function(item) { return state.selected.has(appCartSelectionLineKey(item)); });
}
function appCheckoutSaved() {
  try { return JSON.parse(localStorage.getItem(appCheckoutDetailsKey) || '{}') || {}; } catch (_) { return {}; }
}
function appCheckoutValue(id) {
  const el = document.getElementById(id);
  return el ? String(el.value || '').trim() : '';
}
function appCheckoutDetails() {
  return {
    email: appCheckoutValue('app-co-email'),
    phone: appCheckoutValue('app-co-phone').replace(/\D/g, ''),
    name: appCheckoutValue('app-co-name'),
    address: appCheckoutValue('app-co-address'),
    suburb: appCheckoutValue('app-co-suburb'),
    city: appCheckoutValue('app-co-city'),
    province: appCheckoutValue('app-co-province'),
    postalCode: appCheckoutValue('app-co-postal')
  };
}
function appCheckoutAreaKey(d) {
  return [d.suburb, d.city, d.province, d.postalCode].join('|').toLowerCase();
}
function appCheckoutAreaComplete(d) {
  return !!(d.suburb && d.city && d.province && /^\d{4}$/.test(d.postalCode));
}
// Same checks as the server (server.js /api/orders/create).
function appCheckoutProblem(d, needsAddress) {
  if (d.name.length < 2) return 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(d.email)) return 'Please enter a valid email address.';
  if (!/^0(6[0-9]|7[1-9]|8[1-4])[0-9]{7}$/.test(d.phone)) return 'Please enter a 10-digit South African mobile number.';
  if (needsAddress === false) return '';
  if (d.address.length < 5) return 'Please enter your street address.';
  if (!d.suburb || !d.city) return 'Please enter your suburb and city.';
  if (!d.province) return 'Please choose your province.';
  if (!/^\d{4}$/.test(d.postalCode)) return 'Please enter a 4-digit postal code.';
  return '';
}

// Header: title, back button and the 1, 2, 3 step circles.
function appCheckoutSetHeader() {
  const title = document.getElementById('app-cart-title');
  const back = document.getElementById('app-checkout-back');
  const count = document.getElementById('app-cart-selected-brand-count');
  const step = appCheckoutActive ? appCheckoutStep : 1;
  if (title) title.textContent = step === 1 ? 'My bag' : (step === 2 ? 'Checkout' : (step === 3 ? 'Payment' : 'Order'));
  if (back) back.hidden = !(step === 2 || step === 3);
  if (count) count.hidden = step !== 1;
  document.querySelectorAll('#app-cart-view .app-checkout-step').forEach(function(el) {
    const n = Number(el.dataset.step);
    const done = n < step || (step === 4 && appCheckoutDone && n === 3);
    el.classList.toggle('is-done', done);
    el.classList.toggle('is-current', !done && n === step);
    if (!done && n === step) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
  });
}

// The bag's packages (one per brand, or per shared warehouse), as on the
// bag and the website (cart.js getCartShipments()). A brand that offers
// collection (vendor.collectionOffer, set in Admin) in a package of its own
// can be collected instead of delivered; server.js priceOrder() checks it.
function appCheckoutShipments(items) {
  return appCartGetShipments(items || appCheckoutItems()).map(function(group) {
    const vendor = group.vendorIds.length === 1 ? appCartVendorCache.get(group.vendorIds[0]) : null;
    const offer = vendor && vendor.collectionOffer && vendor.collectionOffer.area ? vendor.collectionOffer : null;
    const canCollect = !group.warehouse && group.vendorIds.length === 1 && !!offer;
    const collect = canCollect && appCheckoutChoice[group.key] === 'collect';
    const quote = appCheckoutQuote && (appCheckoutQuote.shipments || []).find(function(q) { return q.key === group.key; }) || null;
    return Object.assign(group, { offer: offer, canCollect: canCollect, collect: collect, quote: quote, vendorName: (vendor && (vendor.brand || vendor.name)) || group.brand });
  });
}
function appCheckoutNeedsAddress(shipments) {
  return shipments.some(function(s) { return !s.collect; });
}
// Totals for the bottom bar. Delivery is the chosen option per brand.
function appCheckoutTotals(items) {
  const subtotal = appCartSubtotal(items);
  const discount = appCartDiscountAmount(items, subtotal);
  // One fee for the whole order (appCartOrderDelivery), whatever each
  // brand's courier costs.
  const collected = appCheckoutShipments(items).filter(function(s) { return s.collect; }).map(function(s) { return s.key; });
  const delivery = appCartOrderDelivery(items, collected).fee;
  return { subtotal: subtotal, discount: discount, delivery: delivery, total: Math.max(0, subtotal - discount + delivery) };
}
function appCheckoutSelectedRate(shipment) {
  const options = (shipment && shipment.rates && shipment.rates.deliveryOptions) || [];
  const key = appCheckoutRates[shipment.key];
  return options.find(function(rate) { return rate.key === key; }) || null;
}
// The order summary sheet, opened, lists what's being ordered (checkout).
function appCheckoutSummaryItemsHtml(items) {
  return items.map(function(item) {
    const image = typeof item.thumbnail === 'string' && /^https:\/\//i.test(item.thumbnail) ? item.thumbnail : '';
    const qty = Math.max(1, Number(item.qty) || 1);
    const bits = [item.color && item.color !== 'Default' ? item.color : '', item.size && item.size !== 'OS' ? 'Size ' + item.size : '', 'Qty ' + qty].filter(Boolean).join(' · ');
    return '<div class="app-checkout-item"><div class="app-checkout-item-image">' + (image ? '<img src="' + appProductEscape(image) + '" alt="">' : '') + '</div><div class="app-checkout-item-copy"><p>' + appProductEscape(appFormatBrandName(item.brand || '')) + '</p><h3>' + appProductEscape(item.name || 'Product') + '</h3><small>' + appProductEscape(bits) + '</small></div><strong>' + appProductEscape(appCartFormat(appCartUnitPrice(item) * qty)) + '</strong></div>';
  }).join('');
}
function appCheckoutRenderSummary() {
  const items = appCheckoutItems();
  const totals = appCheckoutTotals(items);
  const count = items.reduce(function(n, item) { return n + Math.max(1, Number(item.qty) || 1); }, 0);
  const set = function(id, text) { const el = document.getElementById(id); if (el) el.textContent = text; };
  set('app-cart-sticky-item-count', '· ' + count + (count === 1 ? ' item' : ' items'));
  const summaryItems = document.getElementById('app-cart-summary-items');
  if (summaryItems) { summaryItems.innerHTML = appCheckoutSummaryItemsHtml(items); summaryItems.hidden = false; }
  set('app-cart-summary-subtotal', appCartFormat(totals.subtotal));
  const discountRow = document.getElementById('app-cart-summary-discount-row');
  if (discountRow) {
    discountRow.hidden = !(totals.discount > 0);
    if (totals.discount > 0) discountRow.style.removeProperty('display'); else discountRow.style.setProperty('display', 'none', 'important');
  }
  set('app-cart-summary-discount-label', appAppliedDiscount && appAppliedDiscount.code ? 'Discount (' + appAppliedDiscount.code + ')' : 'Discount');
  set('app-cart-summary-discount', '−' + appCartFormat(totals.discount));
  set('app-cart-summary-delivery', totals.delivery === 0 ? 'Free' : appCartFormat(totals.delivery));
  set('app-cart-sticky-total-value', appCartFormat(totals.total));
  const button = document.getElementById('app-cart-checkout');
  const label = button && button.querySelector('span');
  if (label) label.textContent = appCheckoutBusy ? 'Please wait…' : (appCheckoutStep === 3 ? 'Pay now' : 'Continue to payment');
  if (button) button.disabled = appCheckoutBusy;
  const sticky = document.getElementById('app-cart-sticky-checkout');
  if (sticky) sticky.hidden = appCheckoutStep === 4;
  appCartMeasureSummary();
}

function appCheckoutInput(id, label, attrs, value) {
  return '<label class="app-brand-report-label" for="' + id + '">' + label + '</label>' +
    '<input id="' + id + '" ' + attrs + ' value="' + appProductEscape(value || '') + '">';
}
function appCheckoutRenderDetails() {
  const saved = appCheckoutSaved();
  const user = appAuth.currentUser;
  const signedIn = !!(user && !user.isAnonymous);
  const email = (signedIn && user.email) || saved.email || localStorage.getItem('janedore_checkout_email') || '';
  const province = saved.province || '';
  appCheckoutContent.innerHTML =
    '<section class="app-checkout-card app-checkout-account">' +
      (signedIn
        ? '<p class="app-checkout-text"><i class="ph-thin ph-user-circle" aria-hidden="true"></i> Signed in as <strong>' + appProductEscape(user.email || user.displayName || '') + '</strong></p>'
        : '<p class="app-checkout-text"><i class="ph-thin ph-user-circle" aria-hidden="true"></i> Have an account? <button type="button" class="app-checkout-link" data-co-signin>Sign in</button> for faster checkout.</p>') +
    '</section>' +
    // Delivery first (collect or deliver, and the courier per brand), then
    // the address, then contact details.
    '<section class="app-checkout-card"><h2>Delivery</h2><div id="app-co-delivery"></div></section>' +
    '<section class="app-checkout-card" id="app-co-address-card"><h2>Delivery address</h2>' +
      '<div>' +
        '<div class="app-co-saved" id="app-co-saved" hidden></div>' +
        '<div class="app-co-search"' + (appCheckoutPlacesOff || appCheckoutManualAddress ? ' hidden' : '') + '>' +
          '<label class="app-co-search-field"><input id="app-co-search" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" placeholder="Search for your address" aria-label="Search for your address" aria-controls="app-co-suggestions"><button type="button" class="app-co-search-clear" id="app-co-search-clear" aria-label="Clear search" hidden><i class="ph-thin ph-x" aria-hidden="true"></i></button></label>' +
          '<div class="app-co-suggestions" id="app-co-suggestions" role="listbox" hidden></div>' +
          '<p class="app-co-manual"' + (saved.address ? ' hidden' : '') + '>Can’t find your address? <button type="button" data-co-manual>Enter manually</button></p>' +
        '</div>' +
        '<p class="app-co-manual app-co-search-again"' + (appCheckoutManualAddress && !appCheckoutPlacesOff ? '' : ' hidden') + '>Want to search instead? <button type="button" data-co-search-again>Search for your address</button></p>' +
        '<div class="app-co-address-fields" id="app-co-address-fields"' + (saved.address || appCheckoutManualAddress || appCheckoutPlacesOff ? '' : ' hidden') + '>' +
          appCheckoutInput('app-co-address', 'Street address', 'type="text" maxlength="300" autocomplete="street-address" placeholder="House number and street name"', saved.address) +
          appCheckoutInput('app-co-suburb', 'Suburb', 'type="text" maxlength="80" autocomplete="address-level3" placeholder="e.g. Hatfield"', saved.suburb) +
          appCheckoutInput('app-co-city', 'City', 'type="text" maxlength="80" autocomplete="address-level2" placeholder="Johannesburg"', saved.city) +
          '<label class="app-brand-report-label" for="app-co-province">Province</label>' +
          '<select id="app-co-province" autocomplete="address-level1"><option value="">Choose a province</option>' +
            appCheckoutProvinces.map(function(p) { return '<option' + (p === province ? ' selected' : '') + '>' + p + '</option>'; }).join('') +
          '</select>' +
          appCheckoutInput('app-co-postal', 'Postal code', 'type="text" maxlength="4" autocomplete="postal-code" inputmode="numeric" placeholder="2000"', saved.postalCode) +
          '<p class="app-checkout-country">Delivering in South Africa</p>' +
          (signedIn ? '<div class="app-co-save-address" id="app-co-save-address" hidden>' + appCheckoutOptionHtml(appCheckoutSaveNewAddress, 'data-co-save-address', 'Save to my address book', '', '') + '</div>' : '') +
        '</div>' +
      '</div>' +
    '</section>' +
    '<section class="app-checkout-card"><h2>Contact details</h2>' +
      appCheckoutInput('app-co-name', 'Full name', 'type="text" maxlength="120" autocomplete="name" placeholder="First and last name"', saved.name || (user && user.displayName) || '') +
      appCheckoutInput('app-co-email', 'Email address', 'type="email" maxlength="254" autocomplete="email" inputmode="email" placeholder="your@email.com"', email) +
      appCheckoutInput('app-co-phone', 'Mobile number', 'type="tel" maxlength="10" autocomplete="tel" inputmode="numeric" placeholder="0821234567"', saved.phone) +
    '</section>' +
    '<p class="app-checkout-msg" id="app-co-msg" role="status"></p>';
  // Brands' collection settings load with the bag; redraw once they're in.
  appCartHydrateItems(appCheckoutItems()).then(function() { if (appCheckoutActive && appCheckoutStep === 2) { appCheckoutRenderDelivery(); appCheckoutRenderSummary(); } }).catch(function() {});
  appCheckoutRenderDelivery();
  // Signed in: their address book. The default address is chosen, or the
  // one matching what's already filled in.
  if (signedIn) {
    appAddressLoad().then(function(book) {
      if (!appCheckoutActive || appCheckoutStep !== 2 || !book) return;
      if (!appCheckoutValue('app-co-phone') && book.phone) document.getElementById('app-co-phone').value = book.phone;
      if (!book.addresses.length) { appCheckoutSavedChoice = 'new'; appCheckoutRenderSaved(); return; }
      const d = appCheckoutDetails();
      const match = book.addresses.find(function(a) { return a.address === d.address && a.postalCode === d.postalCode; });
      if (!appCheckoutSavedChoice || (appCheckoutSavedChoice !== 'new' && !book.addresses.some(function(a) { return a.id === appCheckoutSavedChoice; }))) {
        appCheckoutSavedChoice = match ? match.id : (d.address ? 'new' : (book.defaultId || book.addresses[0].id));
      }
      appCheckoutUseSaved(appCheckoutSavedChoice);
    }).catch(function() {});
  }
  appCheckoutMaybeLoadRates();
}

// Saved addresses at the top of the Delivery card (signed in).
var appCheckoutSavedChoice = '';
var appCheckoutSaveNewAddress = true;
function appCheckoutRenderSaved() {
  const box = document.getElementById('app-co-saved');
  const book = appAddressBookCache;
  const list = book ? appAddressSorted(book) : [];
  const isNew = appCheckoutSavedChoice === 'new' || !list.length;
  if (box) {
    box.hidden = !list.length;
    box.innerHTML = list.map(function(a) {
      return appCheckoutOptionHtml(appCheckoutSavedChoice === a.id, 'data-co-saved="' + appProductEscape(a.id) + '"', a.name || 'Saved address', appAddressOneLine(a), a.id === book.defaultId ? 'Default' : '');
    }).join('') + (list.length ? appCheckoutOptionHtml(isNew, 'data-co-saved="new"', 'Use a new address', '', '') : '');
  }
  const search = document.querySelector('#app-checkout-content .app-co-search');
  const again = document.querySelector('#app-checkout-content .app-co-search-again');
  const fields = document.getElementById('app-co-address-fields');
  const street = document.getElementById('app-co-address');
  if (search) search.hidden = !isNew || appCheckoutPlacesOff || appCheckoutManualAddress;
  if (again) again.hidden = !isNew || !appCheckoutManualAddress || appCheckoutPlacesOff;
  if (fields) fields.hidden = !isNew || !(appCheckoutManualAddress || appCheckoutPlacesOff || (street && street.value));
  const save = document.getElementById('app-co-save-address');
  if (save) save.hidden = !isNew;
}
function appCheckoutUseSaved(id) {
  appCheckoutSavedChoice = id;
  const book = appAddressBookCache;
  const a = id !== 'new' && book && book.addresses.find(function(x) { return x.id === id; });
  const set = function(fid, v) { const el = document.getElementById(fid); if (el) el.value = v || ''; };
  if (a) {
    set('app-co-address', a.address); set('app-co-suburb', a.suburb); set('app-co-city', a.city); set('app-co-province', a.province); set('app-co-postal', a.postalCode);
    if (a.name) set('app-co-name', a.name);
    if (a.phone) set('app-co-phone', a.phone);
  } else if (id === 'new' && book && book.addresses.some(function(x) { return x.address === appCheckoutValue('app-co-address'); })) {
    ['app-co-address', 'app-co-suburb', 'app-co-city', 'app-co-province', 'app-co-postal', 'app-co-search'].forEach(function(fid) { set(fid, ''); });
  }
  appCheckoutRenderSaved();
  // A saved address missing something (older ones) opens for editing.
  if (a && !(appCheckoutAreaComplete(appCheckoutDetails()) && appCheckoutValue('app-co-address').length >= 5)) {
    const fields = document.getElementById('app-co-address-fields');
    if (fields) fields.hidden = false;
  }
  appCheckoutMaybeLoadRates();
}

// icon: a Phosphor icon name shown instead of the tick circle (delivery
// choices); the black border shows which one is chosen.
function appCheckoutOptionHtml(on, attrs, title, detail, price, icon) {
  return '<button type="button" class="app-checkout-option' + (on ? ' is-selected' : '') + (icon ? ' has-icon' : '') + '" ' + attrs + ' aria-pressed="' + on + '">' +
    (icon
      ? '<span class="app-checkout-option-icon" aria-hidden="true"><i class="ph-thin ph-' + icon + '"></i></span>'
      : '<span class="app-cart-select-brand' + (on ? ' is-selected' : '') + '" aria-hidden="true"><i class="ph ' + (on ? 'ph-check' : '') + '"></i></span>') +
    '<span class="app-checkout-option-copy"><strong>' + appProductEscape(title) + '</strong>' + (detail ? '<small>' + appProductEscape(detail) + '</small>' : '') + '</span>' +
    (price ? '<span class="app-checkout-option-price">' + appProductEscape(price) + '</span>' : '') +
  '</button>';
}
function appCheckoutRenderDelivery() {
  const box = document.getElementById('app-co-delivery');
  if (!box) return;
  const d = appCheckoutDetails();
  const shipments = appCheckoutShipments();
  const addressCard = document.getElementById('app-co-address-card');
  if (addressCard) addressCard.hidden = !appCheckoutNeedsAddress(shipments);
  const enc = function(v) { return appProductEscape(encodeURIComponent(v)); };
  const orderDelivery = appCartOrderDelivery(appCheckoutItems(), shipments.filter(function(s) { return s.collect; }).map(function(s) { return s.key; }));
  const feeNote = orderDelivery.free ? 'Delivery is free on this order.' : 'One delivery fee of ' + appCartFormat(orderDelivery.fee) + ' for your whole order. Free over ' + appCartFormat(appDeliveryPricing.freeMinimum) + '.';
  box.innerHTML = '<p class="app-checkout-note">' + (shipments.length > 1 ? 'Each brand sends its own parcel. ' : '') + appProductEscape(feeNote) + '</p>' + shipments.map(function(shipment) {
    const brand = appFormatBrandName(shipment.vendorName || shipment.brand || 'Brand');
    let rows = '';
    if (!shipment.collect && shipment.quote) {
      const options = (shipment.quote.rates && shipment.quote.rates.deliveryOptions) || [];
      const chosen = appCheckoutRates[shipment.key];
      rows = options.length ? options.map(function(rate) {
        const detail = rate.type === 'pickup-point' ? [rate.pickupPointName, rate.pickupPointAddress].filter(Boolean).join(', ') : (rate.serviceName || '');
        return appCheckoutOptionHtml(rate.key === chosen, 'data-co-rate="' + enc(shipment.key) + '" data-co-rate-key="' + enc(rate.key) + '"', rate.checkoutLabel || 'Delivery', detail, '', rate.type === 'pickup-point' ? 'map-pin' : 'package');
      }).join('') : '<p class="app-checkout-note is-error">No delivery options for this address.</p>';
    } else {
      // Before the address is in, delivery is one choice; its options and
      // prices appear once the address below is complete.
      let note = 'Add your address below to see delivery options.';
      if (!shipment.collect && appCheckoutAreaComplete(d) && appCheckoutRatesLoading) note = 'Finding delivery options…';
      if (!shipment.collect && appCheckoutAreaComplete(d) && appCheckoutRatesError) note = appCheckoutRatesError;
      rows = appCheckoutOptionHtml(!shipment.collect, 'data-co-choice="deliver" data-co-shipment="' + enc(shipment.key) + '"', 'Delivery', note, '', 'package');
    }
    if (shipment.canCollect) {
      const detail = [shipment.offer.area, shipment.offer.hours].filter(Boolean).join(' · ');
      const collectRow = appCheckoutOptionHtml(shipment.collect, 'data-co-choice="collect" data-co-shipment="' + enc(shipment.key) + '"', 'Collect from ' + brand, detail, 'Free', 'storefront');
      rows = shipment.collect ? appCheckoutOptionHtml(false, 'data-co-choice="deliver" data-co-shipment="' + enc(shipment.key) + '"', 'Delivery', '', '', 'package') + collectRow : rows + collectRow;
    }
    const retry = !shipment.collect && appCheckoutRatesError && appCheckoutAreaComplete(d) ? '<button type="button" class="app-checkout-link" data-co-retry>Try again</button>' : '';
    return '<div class="app-checkout-shipment"><h3>' + appProductEscape(brand) + '</h3>' + rows + retry + '</div>';
  }).join('');
}

async function appCheckoutMaybeLoadRates() {
  const d = appCheckoutDetails();
  if (!appCheckoutAreaComplete(d) || !appCheckoutNeedsAddress(appCheckoutShipments())) { appCheckoutRateRequest++; appCheckoutRatesLoading = false; appCheckoutQuote = null; appCheckoutRatesFor = ''; appCheckoutRenderDelivery(); appCheckoutRenderSummary(); return; }
  const items = appCheckoutItems();
  const key = appCheckoutAreaKey(d) + '#' + items.map(function(i) { return i.productId + 'x' + i.qty; }).join(',');
  if (key === appCheckoutRatesFor && (appCheckoutQuote || appCheckoutRatesLoading)) return;
  appCheckoutRatesFor = key;
  const request = ++appCheckoutRateRequest;
  appCheckoutRatesLoading = true; appCheckoutRatesError = ''; appCheckoutQuote = null;
  appCheckoutRenderDelivery(); appCheckoutRenderSummary();
  try {
    const res = await fetch('/api/bobgo/checkout-rates', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suburb: d.suburb, city: d.city, province: d.province, postalCode: d.postalCode, items: items.map(function(i) { return { productId: String(i.productId), qty: Math.max(1, Number(i.qty) || 1) }; }) })
    });
    const data = await res.json().catch(function() { return {}; });
    if (request !== appCheckoutRateRequest) return;
    if (!res.ok || !data.ok || !Array.isArray(data.shipments) || !data.shipments.length) throw new Error(data.error || 'We couldn’t find delivery options. Please check your address.');
    appCheckoutQuote = data;
    appCheckoutRates = {};
    data.shipments.forEach(function(shipment) {
      const options = (shipment.rates && shipment.rates.deliveryOptions) || [];
      const first = options.find(function(rate) { return rate.type === 'door'; }) || options[0];
      if (first) appCheckoutRates[shipment.key] = first.key;
    });
  } catch (error) {
    if (request !== appCheckoutRateRequest) return;
    appCheckoutRatesError = error.message || 'We couldn’t find delivery options. Please try again.';
    appCheckoutRatesFor = '';
  } finally {
    if (request === appCheckoutRateRequest) {
      appCheckoutRatesLoading = false;
      appCheckoutRenderDelivery(); appCheckoutRenderSummary();
    }
  }
}

// Address search (Google Places, through server.js /api/places/…).
// The address search works in checkout (ids app-co-…) and in the address
// book (app-ab-…): appPlacesPrefix says which one is being used.
var appPlacesPrefix = 'app-co';
function appPlacesEl(name) { return document.getElementById(appPlacesPrefix + '-' + name); }
function appPlacesRoot() { return document.getElementById(appPlacesPrefix === 'app-co' ? 'app-checkout-content' : 'app-address-content') || document; }
function appCheckoutShowAddressFields(focus) {
  const fields = appPlacesEl('address-fields');
  if (fields) fields.hidden = false;
  const manual = appPlacesRoot().querySelector('.app-co-manual');
  if (manual) manual.hidden = true;
  if (focus) { const street = appPlacesEl('address'); if (street) street.focus(); }
}
// Typing the address in by hand, or back to the address search.
function appCheckoutSetManual(manual) {
  appCheckoutManualAddress = manual;
  appCheckoutHideSuggestions();
  const search = appPlacesRoot().querySelector('.app-co-search');
  const again = appPlacesRoot().querySelector('.app-co-search-again');
  if (search) search.hidden = manual || appCheckoutPlacesOff;
  if (again) again.hidden = !manual || appCheckoutPlacesOff;
  if (manual) { appCheckoutShowAddressFields(true); return; }
  // Back to search: the fields stay if they already hold an address.
  const fields = appPlacesEl('address-fields');
  const street = appPlacesEl('address');
  if (fields && !(street && street.value.trim())) fields.hidden = true;
  const manualLine = appPlacesRoot().querySelector('.app-co-search .app-co-manual');
  if (manualLine) manualLine.hidden = false;
  const input = appPlacesEl('search');
  if (input) input.focus();
}
function appCheckoutHideSuggestions() {
  const list = appPlacesEl('suggestions');
  if (list) { list.hidden = true; list.innerHTML = ''; }
}
function appCheckoutPlacesToken() {
  if (!appCheckoutPlacesSession) appCheckoutPlacesSession = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10);
  return appCheckoutPlacesSession;
}
function appCheckoutPlacesOffNow() {
  appCheckoutPlacesOff = true;
  const search = appPlacesRoot().querySelector('.app-co-search');
  if (search) search.hidden = true;
  appCheckoutShowAddressFields();
}
// Photon (photon.komoot.io, OpenStreetMap), asked straight from the phone:
// it refuses connections from our hosting servers. Same mapping as
// server.js photonSearch(). South Africa only.
const appCheckoutProvinceNames = ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape'];
async function appCheckoutPhoton(query) {
  const url = 'https://photon.komoot.io/api/?' + new URLSearchParams({ q: query, limit: '8', lang: 'en', bbox: '16.3,-35.0,33.0,-22.0' }).toString();
  // Never holds up Geoapify's answer for long.
  const controller = window.AbortController ? new AbortController() : null;
  const timer = controller ? setTimeout(function() { controller.abort(); }, 2500) : 0;
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller ? controller.signal : undefined }).finally(function() { clearTimeout(timer); });
  if (!res.ok) throw new Error('Photon ' + res.status);
  const data = await res.json();
  const seen = new Set();
  return (data.features || []).map(function(f) { return (f && f.properties) || {}; }).filter(function(pr) { return String(pr.countrycode || '').toUpperCase() === 'ZA'; }).map(function(pr) {
    const road = pr.street || (pr.type === 'street' ? pr.name : '') || '';
    const street = [pr.housenumber, road].filter(Boolean).join(' ');
    const city = String(pr.city || pr.town || pr.village || (['city', 'town', 'village'].indexOf(pr.type) !== -1 ? pr.name : '') || pr.county || '');
    const place = pr.name && pr.name !== road && pr.name !== (pr.city || '') && pr.name !== city ? pr.name : '';
    const suburb = String(pr.district || pr.locality || '') || (pr.type === 'district' || pr.type === 'locality' ? String(pr.name || '') : '') || city;
    const state = String(pr.state || '').toLowerCase().replace(/\s+/g, ' ').replace('kwazulu natal', 'kwazulu-natal').trim();
    const address = {
      street: street.slice(0, 300), suburb: suburb.slice(0, 80), city: city.slice(0, 80),
      province: appCheckoutProvinceNames.find(function(n) { return n.toLowerCase() === state; }) || '',
      postalCode: /^\d{4}$/.test(String(pr.postcode || '')) ? String(pr.postcode) : ''
    };
    const text = [place, street, suburb !== city ? suburb : '', city, address.province].filter(Boolean).filter(function(v, i, arr) { return arr.indexOf(v) === i; }).join(', ');
    return { id: 'osm:' + String(pr.osm_type || '') + String(pr.osm_id || ''), text: text, address: address };
  }).filter(function(x) { if (!x.text || seen.has(x.text)) return false; seen.add(x.text); return true; }).slice(0, 5);
}
// Typed "45 Park Street" but the map only knows "Park Street": keep the 45.
function appCheckoutKeepHouseNumber(sug, query) {
  const typed = String(query || '').match(/^\s*(\d+[A-Za-z]?)\s+(\S+)/);
  const a = sug && sug.address;
  if (!typed || !a || !a.street || /^\d/.test(a.street)) return sug;
  // Only when the street the number goes with is the one typed.
  if (a.street.toLowerCase().indexOf(typed[2].toLowerCase().slice(0, 3)) !== 0) return sug;
  const street = typed[1] + ' ' + a.street;
  return Object.assign({}, sug, { text: String(sug.text).replace(a.street, street), address: Object.assign({}, a, { street: street }) });
}
async function appCheckoutSearchPlaces(query) {
  const request = ++appCheckoutPlacesRequest;
  const list = appPlacesEl('suggestions');
  if (!list) return;
  if (query.length < 2) { appCheckoutHideSuggestions(); return; }
  try {
    // Both at once: our server (Geoapify) and, from the phone, Photon.
    // Results are combined, server first, without repeats.
    const fromServer = fetch('/api/places/autocomplete?q=' + encodeURIComponent(query) + '&session=' + encodeURIComponent(appCheckoutPlacesToken()))
      .then(function(r) { return r.json().catch(function() { return {}; }).then(function(d) { return r.ok && d.ok ? d : null; }); })
      .catch(function() { return null; });
    const fromPhone = appCheckoutPhoton(query).catch(function() { return null; });
    const answers = await Promise.all([fromServer, fromPhone]);
    const server = answers[0], phone = answers[1];
    if (!server && !phone) throw new Error('');
    const seen = new Set();
    const merged = ((server && server.suggestions) || []).concat(phone || []).map(function(sug) { return appCheckoutKeepHouseNumber(sug, query); }).filter(function(sug) {
      const key = String(sug.text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (!key || seen.has(key)) return false;
      seen.add(key); return true;
    }).slice(0, 6);
    const data = { ok: true, source: server && server.suggestions && server.suggestions.length ? server.source : 'osm', suggestions: merged };
    const res = { ok: true };
    if (request !== appCheckoutPlacesRequest) return;
    if (data.disabled) { appCheckoutPlacesOffNow(); return; }
    if (!res.ok || !data.ok) throw new Error(data.error || '');
    appCheckoutPlacesResults = data.suggestions || [];
    const rows = appCheckoutPlacesResults.map(function(s, i) {
      return '<button type="button" class="app-co-suggestion" role="option" data-co-place="' + i + '"><i class="ph-thin ph-map-pin" aria-hidden="true"></i><span>' + appProductEscape(s.text) + '</span></button>';
    }).join('');
    const credit = data.source === 'google' ? 'powered by Google' : (data.source === 'geoapify' ? 'Powered by Geoapify · © OpenStreetMap contributors' : '© OpenStreetMap contributors');
    list.innerHTML = rows ? rows + '<p class="app-co-powered">' + credit + '</p>' : '<p class="app-checkout-note">No addresses found. Try your street and suburb, or enter it manually.</p>';
    list.hidden = false;
  } catch (error) {
    if (request !== appCheckoutPlacesRequest) return;
    list.innerHTML = '<p class="app-checkout-note">' + appProductEscape(error.message || 'Address search isn’t available right now. Please enter your address manually.') + '</p>';
    list.hidden = false;
  }
}
async function appCheckoutPickPlace(index) {
  const picked = appCheckoutPlacesResults[Number(index)];
  if (!picked) return;
  const input = appPlacesEl('search');
  if (input) input.value = picked.text || '';
  appCheckoutHideSuggestions();
  try {
    let a = picked.address;
    // OpenStreetMap results carry their address; Google needs a lookup.
    if (!a) {
      const res = await fetch('/api/places/details?id=' + encodeURIComponent(picked.id) + '&session=' + encodeURIComponent(appCheckoutPlacesToken()));
      const data = await res.json().catch(function() { return {}; });
      appCheckoutPlacesSession = '';
      if (data.disabled) { appCheckoutPlacesOffNow(); return; }
      if (!res.ok || !data.ok || !data.address) throw new Error(data.error || 'We couldn’t load that address. Please enter it below.');
      a = data.address;
    }
    [['address', a.street], ['suburb', a.suburb], ['city', a.city], ['province', a.province], ['postal', a.postalCode]].forEach(function(pair) {
      const el = appPlacesEl(pair[0]);
      if (el) el.value = pair[1] || '';
    });
    appCheckoutShowAddressFields();
    // Anything Google didn't have (often the house number) is typed in.
    const missing = ['address', 'suburb', 'city', 'province', 'postal'].map(function(fid) { return appPlacesEl(fid); }).find(function(el) { return el && !el.value; });
    if (missing) missing.focus();
    else if (!/^\d/.test(a.street || '')) { const street = appPlacesEl('address'); if (street) street.focus(); }
    if (appPlacesPrefix === 'app-co') appCheckoutMaybeLoadRates();
  } catch (error) {
    appCheckoutShowAddressFields();
    if (appPlacesPrefix === 'app-co') appCheckoutShowMessage(error.message); else appAddressMessage(error.message);
  }
}

function appCheckoutRenderPayment() {
  const d = appCheckoutSaved();
  const items = appCheckoutItems();
  const shipments = appCheckoutShipments(items);
  const needsAddress = appCheckoutNeedsAddress(shipments);
  const lines = [d.name ? '<strong>' + appProductEscape(d.name) + '</strong>' : ''].concat(needsAddress ? [d.address, [d.suburb, d.city].filter(Boolean).join(', '), [d.province, d.postalCode].filter(Boolean).join(', ')].map(appProductEscape) : []).concat([appProductEscape(d.phone || ''), appProductEscape(d.email || '')]).filter(Boolean);
  appCheckoutContent.innerHTML =
    '<section class="app-checkout-card"><h2>' + (needsAddress ? 'Delivering to' : 'Your details') + '</h2>' +
      '<p class="app-checkout-text">' + lines.join('<br>') + '</p>' +
      '<button type="button" class="app-checkout-link" data-co-edit>Change</button>' +
    '</section>' +
    '<section class="app-checkout-card"><h2>Delivery</h2>' + shipments.map(function(shipment) {
      const rate = !shipment.collect && shipment.quote ? appCheckoutSelectedRate(shipment.quote) : null;
      const label = shipment.collect ? 'Collect from ' + appFormatBrandName(shipment.vendorName) + (shipment.offer && shipment.offer.area ? ', ' + shipment.offer.area : '') : (rate ? rate.checkoutLabel : '');
      return '<div class="app-checkout-review-row"><span>' + appProductEscape(appFormatBrandName(shipment.vendorName || shipment.brand || 'Brand')) + '<small>' + appProductEscape(label) + '</small></span>' + (shipment.collect ? '<strong>Free</strong>' : '') + '</div>';
    }).join('') + (function() {
      const fee = appCheckoutTotals(items).delivery;
      return '<div class="app-checkout-review-row"><span>Delivery fee' + (shipments.length > 1 ? '<small>One fee for your whole order</small>' : '') + '</span><strong>' + (fee > 0 ? appProductEscape(appCartFormat(fee)) : 'Free') + '</strong></div>';
    })() + '</section>' +
    '<section class="app-checkout-card"><h2>Your items <span class="app-checkout-count">' + items.reduce(function(n, i) { return n + Math.max(1, Number(i.qty) || 1); }, 0) + '</span></h2>' + items.map(function(item) {
      const image = typeof item.thumbnail === 'string' && /^https:\/\//i.test(item.thumbnail) ? item.thumbnail : '';
      const qty = Math.max(1, Number(item.qty) || 1);
      const bits = [item.color && item.color !== 'Default' ? item.color : '', item.size && item.size !== 'OS' ? 'Size ' + item.size : '', 'Qty ' + qty].filter(Boolean).join(' · ');
      return '<div class="app-checkout-item"><div class="app-checkout-item-image">' + (image ? '<img src="' + appProductEscape(image) + '" alt="">' : '') + '</div><div class="app-checkout-item-copy"><p>' + appProductEscape(appFormatBrandName(item.brand || '')) + '</p><h3>' + appProductEscape(item.name || 'Product') + '</h3><small>' + appProductEscape(bits) + '</small></div><strong>' + appProductEscape(appCartFormat(appCartUnitPrice(item) * qty)) + '</strong></div>';
    }).join('') + '</section>' +
    '<section class="app-checkout-card"><h2>Payment</h2><p class="app-checkout-text">You’ll pay on Paystack’s secure page, by card, Apple Pay, instant EFT or another method. Janedore never sees your card details.</p></section>' +
    '<p class="app-checkout-msg" id="app-co-msg" role="status"></p>';
}

function appCheckoutRender() {
  if (!appCheckoutContent) return;
  appCheckoutSetHeader();
  if (appCheckoutStep === 2) appCheckoutRenderDetails();
  else if (appCheckoutStep === 3) appCheckoutRenderPayment();
  appCheckoutRenderSummary();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function appCheckoutShowMessage(text) {
  const msg = document.getElementById('app-co-msg');
  if (msg) msg.textContent = text || '';
  if (text && msg) msg.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function appCheckoutOpen() {
  const items = appCheckoutItems();
  if (!items.length) { window.alert('Select the items you’d like to check out.'); return; }
  appCheckoutActive = true;
  appCheckoutStep = 2;
  appCheckoutDone = null;
  document.body.classList.add('app-checkout-open');
  if (appCartContent) appCartContent.hidden = true;
  if (appCheckoutContent) appCheckoutContent.hidden = false;
  appCartSetSummaryExpanded(false);
  appCheckoutRender();
  if (location.hash !== '#checkout') history.pushState({ appCheckout: true }, '', location.pathname + location.search + '#checkout');
}
function appCheckoutExit(fromHistory) {
  if (!appCheckoutActive) return;
  appCheckoutActive = false;
  appCheckoutStep = 2;
  appCheckoutBusy = false;
  document.body.classList.remove('app-checkout-open');
  if (appCheckoutContent) { appCheckoutContent.hidden = true; appCheckoutContent.innerHTML = ''; }
  if (appCartContent) appCartContent.hidden = false;
  const label = document.querySelector('#app-cart-checkout span');
  if (label) label.textContent = 'Checkout';
  const button = document.getElementById('app-cart-checkout');
  if (button) button.disabled = false;
  appCheckoutSetHeader();
  appRenderCart();
  if (!fromHistory && location.hash === '#checkout') history.back();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function appCheckoutContinue() {
  if (appCheckoutBusy) return;
  if (appCheckoutStep === 2) {
    const d = appCheckoutDetails();
    const shipments = appCheckoutShipments();
    const needsAddress = appCheckoutNeedsAddress(shipments);
    const problem = appCheckoutProblem(d, needsAddress);
    if (problem) { appCheckoutShowMessage(problem); return; }
    if (needsAddress) {
      if (appCheckoutRatesLoading) { appCheckoutShowMessage('Still finding delivery options. One moment…'); return; }
      if (!appCheckoutQuote) { appCheckoutShowMessage(appCheckoutRatesError || 'Please check your address to see delivery options.'); appCheckoutMaybeLoadRates(); return; }
      const missing = shipments.some(function(s) { return !s.collect && !(s.quote && appCheckoutSelectedRate(s.quote)); });
      if (missing) { appCheckoutShowMessage('Please choose a delivery option for each brand.'); return; }
    }
    d.collectFrom = shipments.filter(function(s) { return s.collect; }).map(function(s) { return s.vendorIds[0]; });
    try { localStorage.setItem(appCheckoutDetailsKey, JSON.stringify(d)); localStorage.setItem('janedore_checkout_email', d.email); } catch (_) {}
    appCheckoutStep = 3;
    appCheckoutRender();
    return;
  }
  if (appCheckoutStep === 3) await appCheckoutPlaceOrder();
}

async function appCheckoutPlaceOrder() {
  const d = appCheckoutSaved();
  const items = appCheckoutItems();
  if (!items.length) { appCheckoutExit(); return; }
  appCheckoutBusy = true;
  appCheckoutShowMessage('');
  appCheckoutRenderSummary();
  const allShipments = appCheckoutShipments(items);
  const collectFrom = allShipments.filter(function(s) { return s.collect; }).map(function(s) { return s.vendorIds[0]; });
  const collectOnly = allShipments.length > 0 && allShipments.every(function(s) { return s.collect; });
  const shippingSelections = allShipments.filter(function(s) { return !s.collect && s.quote; }).map(function(s) { return s.quote; }).map(function(shipment) {
    const rate = appCheckoutSelectedRate(shipment);
    if (!rate) return null;
    return {
      shipmentKey: shipment.key, brand: shipment.brand, vendorIds: shipment.vendorIds || [],
      method: rate.type === 'pickup-point' ? 'pickup-point' : 'door',
      checkoutLabel: rate.checkoutLabel || 'Standard delivery', price: Number(rate.price) || 0,
      serviceName: rate.serviceName || '', serviceCode: rate.serviceCode || null,
      providerSlug: rate.providerSlug || null, serviceLevelCode: rate.serviceLevelCode || null,
      bobgoRateId: rate.bobgoRateId == null ? null : rate.bobgoRateId,
      pickupPointLocationId: rate.pickupPointLocationId || null, pickupPointProviderSlug: rate.pickupPointProviderSlug || null,
      pickupPointName: rate.pickupPointName || null, pickupPointAddress: rate.pickupPointAddress || null
    };
  }).filter(Boolean);
  const orderData = {
    customerEmail: d.email, customerName: d.name, customerPhone: d.phone,
    shippingAddress: collectOnly ? '' : d.address, suburb: collectOnly ? '' : d.suburb, city: collectOnly ? '' : d.city, province: collectOnly ? '' : d.province, postalCode: collectOnly ? '' : d.postalCode, country: 'South Africa',
    collectFrom: collectFrom, collectOnly: collectOnly, shippingSelections: shippingSelections,
    discountCode: appAppliedDiscount && appAppliedDiscount.code ? appAppliedDiscount.code : null,
    items: items.map(function(item) { return { productId: String(item.productId), qty: Math.max(1, Number(item.qty) || 1), size: item.size || 'OS', color: item.color || '', variantIndex: Number(item.variantIndex) || 0 }; })
  };
  try {
    const headers = { 'Content-Type': 'application/json' };
    const user = appAuth.currentUser;
    if (user && !user.isAnonymous) headers.Authorization = 'Bearer ' + await user.getIdToken();
    const createRes = await fetch('/api/orders/create', { method: 'POST', headers: headers, body: JSON.stringify({ orderData: orderData }) });
    const created = await createRes.json().catch(function() { return {}; });
    if (!createRes.ok) throw new Error(created.error || 'We couldn’t place your order. Please try again.');
    if (!created.orderId || !created.orderAccessToken) throw new Error('We couldn’t confirm your order. Please contact customer care before trying again.');
    try {
      localStorage.setItem('janedore_order_access_' + created.orderId, created.orderAccessToken);
      sessionStorage.setItem('janedore_order_access_' + created.orderId, created.orderAccessToken);
      localStorage.setItem(appCheckoutPendingKey, JSON.stringify({ orderId: created.orderId, email: d.email, lines: items.map(appCartSelectionLineKey) }));
    } catch (_) {}
    // A new address goes into the address book (unless they untick it).
    if (user && !user.isAnonymous && !collectOnly && (appCheckoutSavedChoice === 'new' || !appCheckoutSavedChoice) && appCheckoutSaveNewAddress) {
      appAddressAdd({ name: d.name, phone: d.phone, address: d.address, suburb: d.suburb, city: d.city, province: d.province, postalCode: d.postalCode }).catch(function() {});
    }
    const payRes = await fetch('/api/payment/initiate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Order-Access-Token': created.orderAccessToken }, body: JSON.stringify({ orderId: created.orderId, paymentMethod: '' }) });
    const pay = await payRes.json().catch(function() { return {}; });
    if (!payRes.ok) throw new Error(pay.error || 'We couldn’t connect to our payment provider. Please try again.');
    if (pay.redirect) { window.location.assign(pay.redirect); return; }
    if (pay.action && pay.fields) {
      const form = document.createElement('form');
      form.method = 'POST'; form.action = pay.action;
      Object.keys(pay.fields).forEach(function(name) { const input = document.createElement('input'); input.type = 'hidden'; input.name = name; input.value = pay.fields[name]; form.appendChild(input); });
      document.body.appendChild(form); form.submit(); return;
    }
    throw new Error('We couldn’t connect to our payment provider. Please try again.');
  } catch (error) {
    appCheckoutBusy = false;
    appCheckoutRenderSummary();
    appCheckoutShowMessage(error.message || 'We couldn’t place your order. Please try again.');
  }
}

// Back from Paystack or PayFast: /?payfast_return=1&order=… or payfast_cancel.
function appCheckoutAccessHeaders(orderId) {
  const token = localStorage.getItem('janedore_order_access_' + orderId) || sessionStorage.getItem('janedore_order_access_' + orderId) || '';
  return token ? { 'X-Order-Access-Token': token } : {};
}
function appCheckoutRenderConfirming(timedOut, orderId) {
  appCheckoutContent.innerHTML = '<section class="app-checkout-card app-checkout-status">' +
    (timedOut
      ? '<h2>We’re still confirming your payment</h2><p class="app-checkout-text">This can take a minute. If you paid, you’ll get an email from us shortly. Nothing is charged twice.</p><button type="button" class="app-checkout-primary" data-co-check="' + appProductEscape(orderId) + '">Check again</button>'
      : '<h2>Confirming your payment</h2><p class="app-checkout-text">Please keep the app open for a moment.</p>') +
  '</section>';
}
function appCheckoutRenderThanks(orderNumber, email) {
  appCheckoutContent.innerHTML = '<section class="app-checkout-card app-checkout-status">' +
    '<i class="ph-thin ph-check-circle app-checkout-status-icon" aria-hidden="true"></i>' +
    '<h2>Thank you for your order</h2>' +
    '<p class="app-checkout-text">Order <strong>' + appProductEscape(orderNumber) + '</strong></p>' +
    (email ? '<p class="app-checkout-text">We’ve emailed your confirmation to ' + appProductEscape(email) + '.</p>' : '') +
    '<button type="button" class="app-checkout-primary" data-co-shop>Continue shopping</button>' +
  '</section>';
}
function appCheckoutFinishPaid(orderId, orderNumber) {
  let pending = null;
  try { pending = JSON.parse(localStorage.getItem(appCheckoutPendingKey) || 'null'); } catch (_) {}
  if (pending && pending.orderId === orderId) {
    const bought = new Set(pending.lines || []);
    const remaining = appProductCartItems().filter(function(item) { return !bought.has(appCartSelectionLineKey(item)); });
    try {
      localStorage.setItem('janedore_cart', JSON.stringify(remaining));
      localStorage.removeItem(appCheckoutPendingKey);
      localStorage.removeItem(appCartSelectionStorageKey);
    } catch (_) {}
    appAppliedDiscount = null;
    appCartSaveDiscount();
    if (typeof scheduleBagSync === 'function') scheduleBagSync();
    appCartNeedsRender = true;
    appUpdateCartIndicator();
  }
  appCheckoutDone = { orderId: orderId, orderNumber: orderNumber };
  appCheckoutSetHeader();
  appCheckoutRenderThanks(orderNumber, pending && pending.email);
  appCheckoutRenderSummary();
}
const appCheckoutPollDelays = [1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000];
async function appCheckoutPoll(orderId, attempt) {
  try {
    const res = await fetch('/api/orders/' + encodeURIComponent(orderId) + '/status', { headers: appCheckoutAccessHeaders(orderId) });
    const data = await res.json().catch(function() { return {}; });
    if (data.paymentStatus === 'paid') { appCheckoutFinishPaid(orderId, data.orderNumber || orderId); return; }
  } catch (_) {}
  if (attempt < appCheckoutPollDelays.length) setTimeout(function() { appCheckoutPoll(orderId, attempt + 1); }, appCheckoutPollDelays[attempt]);
  else appCheckoutRenderConfirming(true, orderId);
}
function appCheckoutHandleReturn() {
  const params = new URLSearchParams(location.search);
  const orderId = params.get('order');
  const isReturn = params.get('payfast_return') === '1';
  const isCancel = params.get('payfast_cancel') === '1';
  if (!orderId || !/^[A-Za-z0-9]+$/.test(orderId) || (!isReturn && !isCancel)) return;
  history.replaceState(null, '', location.pathname);
  appCartOpen();
  if (isCancel) {
    fetch('/api/payfast/order/' + encodeURIComponent(orderId) + '/cancel', { method: 'POST', headers: appCheckoutAccessHeaders(orderId) }).catch(function() {});
    try { localStorage.removeItem(appCheckoutPendingKey); } catch (_) {}
    window.alert('Your payment was cancelled. The items remain in your bag.');
    return;
  }
  appCheckoutActive = true;
  appCheckoutStep = 4;
  document.body.classList.add('app-checkout-open');
  if (appCartContent) appCartContent.hidden = true;
  if (appCheckoutContent) appCheckoutContent.hidden = false;
  appCheckoutSetHeader();
  appCheckoutRenderConfirming(false, orderId);
  appCheckoutRenderSummary();
  appCheckoutPoll(orderId, 0);
}

if (appCheckoutContent) {
  appCheckoutContent.addEventListener('click', function(event) {
    const rateButton = event.target.closest('[data-co-rate]');
    if (rateButton) {
      appCheckoutRates[decodeURIComponent(rateButton.dataset.coRate)] = decodeURIComponent(rateButton.dataset.coRateKey);
      appCheckoutRenderDelivery(); appCheckoutRenderSummary();
      return;
    }
    const choice = event.target.closest('[data-co-choice]');
    if (choice) {
      appCheckoutChoice[decodeURIComponent(choice.dataset.coShipment)] = choice.dataset.coChoice;
      appCheckoutRenderDelivery(); appCheckoutRenderSummary(); appCheckoutMaybeLoadRates();
      return;
    }
    appPlacesPrefix = 'app-co';
    if (event.target.closest('[data-co-signin]')) { appSignInOpen('signin'); return; }
    const savedRow = event.target.closest('[data-co-saved]');
    if (savedRow) { appCheckoutUseSaved(savedRow.dataset.coSaved); return; }
    const saveTick = event.target.closest('[data-co-save-address]');
    if (saveTick) {
      appCheckoutSaveNewAddress = !appCheckoutSaveNewAddress;
      saveTick.outerHTML = appCheckoutOptionHtml(appCheckoutSaveNewAddress, 'data-co-save-address', 'Save to my address book', '', '');
      return;
    }
    const place = event.target.closest('[data-co-place]');
    if (place) { appCheckoutPickPlace(place.dataset.coPlace); return; }
    if (event.target.closest('[data-co-manual]')) { appCheckoutSetManual(true); return; }
    if (event.target.closest('[data-co-search-again]')) { appCheckoutSetManual(false); return; }
    if (event.target.closest('#app-co-search-clear')) {
      const input = document.getElementById('app-co-search');
      if (input) { input.value = ''; input.focus(); }
      event.target.closest('#app-co-search-clear').hidden = true;
      appCheckoutHideSuggestions();
      return;
    }
    if (event.target.closest('[data-co-retry]')) { appCheckoutRatesFor = ''; appCheckoutMaybeLoadRates(); return; }
    if (event.target.closest('[data-co-edit]')) { appCheckoutStep = 2; appCheckoutRender(); return; }
    const check = event.target.closest('[data-co-check]');
    if (check) { appCheckoutRenderConfirming(false, check.dataset.coCheck); appCheckoutPoll(check.dataset.coCheck, 0); return; }
    if (event.target.closest('[data-co-shop]')) {
      appCheckoutExit(true);
      appCartClose();
    }
  });
  // Delivery options follow the address: look them up once it's complete.
  appCheckoutContent.addEventListener('change', function(event) {
    if (event.target.matches('#app-co-suburb, #app-co-city, #app-co-province, #app-co-postal')) appCheckoutMaybeLoadRates();
  });
  appCheckoutContent.addEventListener('input', function(event) {
    appPlacesPrefix = 'app-co';
    if (event.target.id === 'app-co-search') {
      const query = event.target.value.trim();
      const clear = document.getElementById('app-co-search-clear');
      if (clear) clear.hidden = !event.target.value;
      clearTimeout(appCheckoutPlacesTimer);
      appCheckoutPlacesTimer = setTimeout(function() { appCheckoutSearchPlaces(query); }, 150);
      return;
    }
    if (event.target.id === 'app-co-postal' && /^\d{4}$/.test(event.target.value.trim())) appCheckoutMaybeLoadRates();
    if (event.target.id === 'app-co-phone') event.target.value = event.target.value.replace(/\D/g, '').slice(0, 10);
    const msg = document.getElementById('app-co-msg');
    if (msg && msg.textContent) msg.textContent = '';
  });
}
document.getElementById('app-checkout-back')?.addEventListener('click', function() {
  if (appCheckoutStep === 3) { appCheckoutStep = 2; appCheckoutRender(); return; }
  appCheckoutExit();
});
setTimeout(appCheckoutHandleReturn, 0);


// ==================== ADDRESS BOOK ====================
// customers/{uid}.addresses: [{ id, name, phone, address, suburb, city,
// province, postalCode }] and defaultAddressId. The default address is also
// kept in the account's address fields, which the website's account page
// and older app versions read. An address saved before the address book
// (those fields alone) shows as the first, default address.
var appAddressBookCache = null; // { uid, addresses, defaultId, phone }
var appAddressEditing = null;   // null (list), 'new' or an address id
var appAddressDefaultTick = false;
const APP_ADDRESS_MAX = 10;
function appAddressClean(a) {
  const t = function(v, n) { return String(v || '').trim().slice(0, n); };
  return { id: t(a.id, 40) || ('a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)), name: t(a.name, 120), phone: String(a.phone || '').replace(/\D/g, '').slice(0, 10), address: t(a.address, 300), suburb: t(a.suburb, 80), city: t(a.city, 80), province: t(a.province, 40), postalCode: t(a.postalCode, 4) };
}
// Default address first, then the rest in the order they were added.
function appAddressSorted(book) {
  return book.addresses.slice().sort(function(a, b) { return (b.id === book.defaultId) - (a.id === book.defaultId); });
}
function appAddressOneLine(a) {
  return [a.address, a.suburb !== a.city ? a.suburb : '', a.city, a.postalCode].filter(Boolean).join(', ');
}
async function appAddressLoad(force) {
  const user = appAuth.currentUser;
  if (!user || user.isAnonymous) return null;
  if (!force && appAddressBookCache && appAddressBookCache.uid === user.uid) return appAddressBookCache;
  const doc = await appProductDb.collection('customers').doc(user.uid).get();
  const c = doc.exists ? doc.data() || {} : {};
  let addresses = Array.isArray(c.addresses) ? c.addresses.filter(function(a) { return a && a.address; }).map(appAddressClean) : [];
  let defaultId = String(c.defaultAddressId || '');
  if (!Array.isArray(c.addresses) && c.address) {
    const legacy = appAddressClean({ id: 'home', name: c.name, phone: c.phone, address: c.address, suburb: c.suburb, city: c.city, province: c.province, postalCode: c.postalCode });
    addresses = [legacy]; defaultId = legacy.id;
  }
  if (!addresses.some(function(a) { return a.id === defaultId; })) defaultId = addresses[0] ? addresses[0].id : '';
  if (appAuth.currentUser !== user) return null;
  appAddressBookCache = { uid: user.uid, addresses: addresses, defaultId: defaultId, phone: String(c.phone || '') };
  return appAddressBookCache;
}
async function appAddressWrite(addresses, defaultId) {
  const user = appAuth.currentUser;
  if (!user || user.isAnonymous) throw new Error('Please sign in again.');
  if (!addresses.some(function(a) { return a.id === defaultId; })) defaultId = addresses[0] ? addresses[0].id : '';
  const def = addresses.find(function(a) { return a.id === defaultId; }) || {};
  await appProductDb.collection('customers').doc(user.uid).set({
    addresses: addresses, defaultAddressId: defaultId,
    address: def.address || '', suburb: def.suburb || '', city: def.city || '', province: def.province || '', postalCode: def.postalCode || '', country: 'South Africa',
    phone: def.phone || (appAddressBookCache && appAddressBookCache.phone) || '',
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  appAddressBookCache = { uid: user.uid, addresses: addresses, defaultId: defaultId, phone: def.phone || (appAddressBookCache && appAddressBookCache.phone) || '' };
  return appAddressBookCache;
}
// From checkout: adds the address unless it's already saved.
async function appAddressAdd(a) {
  const book = await appAddressLoad();
  if (!book) return;
  const clean = appAddressClean(a);
  if (book.addresses.some(function(x) { return x.address.toLowerCase() === clean.address.toLowerCase() && x.postalCode === clean.postalCode; })) return;
  if (book.addresses.length >= APP_ADDRESS_MAX) return;
  const list = book.addresses.concat([clean]);
  await appAddressWrite(list, book.defaultId || clean.id);
}
function appAddressProblem(a) {
  if (a.name.length < 2) return 'Please enter the full name of the person receiving the parcel.';
  if (!/^0\d{9}$/.test(a.phone)) return 'Please enter a 10-digit South African mobile number.';
  if (a.address.length < 5) return 'Please enter the street address.';
  if (!a.suburb) return 'Please enter the suburb.';
  if (!a.city) return 'Please enter the city.';
  if (appCheckoutProvinces.indexOf(a.province) === -1) return 'Please choose a province.';
  if (!/^\d{4}$/.test(a.postalCode)) return 'Please enter a 4-digit postal code.';
  return '';
}
function appAddressMessage(text) {
  const el = document.getElementById('app-ab-msg');
  if (el) el.textContent = text || '';
}
function appAddressRender() {
  const box = document.getElementById('app-address-content');
  const title = document.getElementById('app-address-title');
  if (!box) return;
  const user = appAuth.currentUser;
  if (!user || user.isAnonymous) {
    if (title) title.textContent = 'Address book';
    box.innerHTML = '<section class="app-checkout-card"><p class="app-checkout-text">Please sign in to see your address book.</p></section>';
    return;
  }
  const book = appAddressBookCache;
  if (!book) {
    box.innerHTML = '<section class="app-checkout-card"><p class="app-checkout-text">Loading your addresses…</p></section>';
    appAddressLoad().then(appAddressRender).catch(function() {
      box.innerHTML = '<section class="app-checkout-card"><p class="app-checkout-text">We couldn’t load your addresses. Please check your connection and try again.</p></section>';
    });
    return;
  }
  if (appAddressEditing) {
    const editing = appAddressEditing !== 'new' ? book.addresses.find(function(a) { return a.id === appAddressEditing; }) : null;
    const a = editing || { name: user.displayName || '', phone: book.phone };
    if (title) title.textContent = editing ? 'Edit address' : 'New address';
    appCheckoutManualAddress = !!editing;
    box.innerHTML =
      '<section class="app-checkout-card"><h2>' + (editing ? 'Edit address' : 'New address') + '</h2>' +
        '<div class="app-co-search"' + (appCheckoutPlacesOff || editing ? ' hidden' : '') + '>' +
          '<label class="app-co-search-field"><input id="app-ab-search" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" placeholder="Search for your address" aria-label="Search for your address" aria-controls="app-ab-suggestions"><button type="button" class="app-co-search-clear" id="app-ab-search-clear" aria-label="Clear search" hidden><i class="ph-thin ph-x" aria-hidden="true"></i></button></label>' +
          '<div class="app-co-suggestions" id="app-ab-suggestions" role="listbox" hidden></div>' +
          '<p class="app-co-manual">Can’t find your address? <button type="button" data-ab-manual>Enter manually</button></p>' +
        '</div>' +
        '<p class="app-co-manual app-co-search-again"' + (editing && !appCheckoutPlacesOff ? '' : ' hidden') + '>Want to search instead? <button type="button" data-ab-search-again>Search for your address</button></p>' +
        '<div class="app-co-address-fields" id="app-ab-address-fields"' + (editing || appCheckoutPlacesOff ? '' : ' hidden') + '>' +
          appCheckoutInput('app-ab-address', 'Street address', 'type="text" maxlength="300" autocomplete="street-address" placeholder="House number and street name"', a.address) +
          appCheckoutInput('app-ab-suburb', 'Suburb', 'type="text" maxlength="80" autocomplete="address-level3" placeholder="e.g. Hatfield"', a.suburb) +
          appCheckoutInput('app-ab-city', 'City', 'type="text" maxlength="80" autocomplete="address-level2" placeholder="Johannesburg"', a.city) +
          '<label class="app-brand-report-label" for="app-ab-province">Province</label>' +
          '<select id="app-ab-province" autocomplete="address-level1"><option value="">Choose a province</option>' +
            appCheckoutProvinces.map(function(p) { return '<option' + (p === a.province ? ' selected' : '') + '>' + p + '</option>'; }).join('') +
          '</select>' +
          appCheckoutInput('app-ab-postal', 'Postal code', 'type="text" maxlength="4" autocomplete="postal-code" inputmode="numeric" placeholder="2000"', a.postalCode) +
          '<p class="app-checkout-country">Delivering in South Africa</p>' +
        '</div>' +
      '</section>' +
      '<section class="app-checkout-card"><h2>Who’s receiving it</h2>' +
        appCheckoutInput('app-ab-name', 'Full name', 'type="text" maxlength="120" autocomplete="name" placeholder="First and last name"', a.name) +
        appCheckoutInput('app-ab-phone', 'Mobile number', 'type="tel" maxlength="10" autocomplete="tel" inputmode="numeric" placeholder="0821234567"', a.phone) +
        '<div class="app-address-default">' + appCheckoutOptionHtml(appAddressDefaultTick, 'data-ab-default', 'Use as my default address', '', '') + '</div>' +
      '</section>' +
      '<p class="app-checkout-msg" id="app-ab-msg" role="status"></p>' +
      '<div class="app-address-actions"><button type="button" class="app-checkout-primary" data-ab-save>Save address</button><button type="button" class="app-checkout-link" data-ab-cancel>Cancel</button></div>';
    return;
  }
  if (title) title.textContent = 'Address book';
  const cards = appAddressSorted(book).map(function(a) {
    const isDefault = a.id === book.defaultId;
    return '<section class="app-checkout-card app-address-card">' +
      '<div class="app-address-card-head"><h2>' + appProductEscape(a.name || 'Saved address') + '</h2>' + (isDefault ? '<span class="app-address-tag">Default</span>' : '') + '</div>' +
      '<p class="app-checkout-text">' + [a.address, [a.suburb, a.city].filter(Boolean).join(', '), [a.province, a.postalCode].filter(Boolean).join(', '), a.phone].filter(Boolean).map(appProductEscape).join('<br>') + '</p>' +
      '<div class="app-address-card-links"><button type="button" class="app-checkout-link" data-ab-edit="' + appProductEscape(a.id) + '">Edit</button>' +
        (isDefault ? '' : '<button type="button" class="app-checkout-link" data-ab-make-default="' + appProductEscape(a.id) + '">Set as default</button>') +
        '<button type="button" class="app-checkout-link" data-ab-delete="' + appProductEscape(a.id) + '">Delete</button></div>' +
    '</section>';
  }).join('');
  box.innerHTML = (cards || '<section class="app-checkout-card"><h2>No saved addresses</h2><p class="app-checkout-text">Save your addresses here and checkout fills them in for you.</p></section>') +
    '<p class="app-checkout-msg" id="app-ab-msg" role="status"></p>' +
    (book.addresses.length < APP_ADDRESS_MAX ? '<div class="app-address-actions"><button type="button" class="app-checkout-primary" data-ab-new>Add a new address</button></div>' : '<p class="app-checkout-note app-address-limit">You can save up to ' + APP_ADDRESS_MAX + ' addresses.</p>');
}
function appAddressOpen(pushHistory = true) {
  const view = document.getElementById('app-address-view');
  if (!view) return;
  appAddressEditing = null;
  view.hidden = false;
  document.body.classList.add('app-notify-open');
  if (pushHistory) history.pushState({ appAddressBook: true }, '', location.pathname + location.search + '#addresses');
  appAddressRender();
  view.scrollTop = 0;
}
function appAddressClose(fromHistory) {
  const view = document.getElementById('app-address-view');
  if (!view || view.hidden) return;
  view.hidden = true;
  document.body.classList.remove('app-notify-open');
  appAddressEditing = null;
  if (!fromHistory && location.hash === '#addresses') history.back();
}
function appAddressEdit(id) {
  appAddressEditing = id;
  appAddressDefaultTick = !!(appAddressBookCache && (id === appAddressBookCache.defaultId || !appAddressBookCache.addresses.length));
  appAddressRender();
  const view = document.getElementById('app-address-view');
  if (view) view.scrollTop = 0;
}
async function appAddressSaveForm(button) {
  const book = appAddressBookCache;
  if (!book) return;
  const v = function(id) { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  const a = appAddressClean({ id: appAddressEditing !== 'new' ? appAddressEditing : '', name: v('app-ab-name'), phone: v('app-ab-phone'), address: v('app-ab-address'), suburb: v('app-ab-suburb'), city: v('app-ab-city'), province: v('app-ab-province'), postalCode: v('app-ab-postal') });
  const fields = document.getElementById('app-ab-address-fields');
  const problem = appAddressProblem(a);
  if (problem) { if (fields && /street|suburb|city|province|postal/i.test(problem)) { fields.hidden = false; } appAddressMessage(problem); return; }
  button.disabled = true; button.textContent = 'Saving…';
  try {
    const list = appAddressEditing === 'new' ? book.addresses.concat([a]) : book.addresses.map(function(x) { return x.id === a.id ? a : x; });
    const defaultId = appAddressDefaultTick ? a.id : (book.defaultId === a.id ? (list.find(function(x) { return x.id !== a.id; }) || a).id : book.defaultId);
    await appAddressWrite(list, defaultId);
    appAddressEditing = null;
    appAddressRender();
  } catch (error) {
    button.disabled = false; button.textContent = 'Save address';
    appAddressMessage('We couldn’t save this address. Please check your connection and try again.');
  }
}
document.addEventListener('click', function(event) {
  if (event.target.closest('[data-address-open]')) { appAddressOpen(); return; }
  const view = document.getElementById('app-address-view');
  if (!view || view.hidden || !view.contains(event.target)) return;
  appPlacesPrefix = 'app-ab';
  if (event.target.closest('#app-address-back')) {
    if (appAddressEditing) { appAddressEditing = null; appAddressRender(); } else appAddressClose(false);
    return;
  }
  const book = appAddressBookCache;
  if (event.target.closest('[data-ab-new]')) { appAddressEdit('new'); return; }
  const edit = event.target.closest('[data-ab-edit]');
  if (edit) { appAddressEdit(edit.dataset.abEdit); return; }
  if (event.target.closest('[data-ab-cancel]')) { appAddressEditing = null; appAddressRender(); return; }
  if (event.target.closest('[data-ab-save]')) { appAddressSaveForm(event.target.closest('[data-ab-save]')); return; }
  const tick = event.target.closest('[data-ab-default]');
  if (tick) { appAddressDefaultTick = !appAddressDefaultTick; tick.outerHTML = appCheckoutOptionHtml(appAddressDefaultTick, 'data-ab-default', 'Use as my default address', '', ''); return; }
  const makeDefault = event.target.closest('[data-ab-make-default]');
  if (makeDefault && book) {
    appAddressWrite(book.addresses, makeDefault.dataset.abMakeDefault).then(appAddressRender).catch(function() { appAddressMessage('We couldn’t update your address book. Please try again.'); });
    return;
  }
  const del = event.target.closest('[data-ab-delete]');
  if (del && book) {
    if (!window.confirm('Delete this address?')) return;
    const list = book.addresses.filter(function(a) { return a.id !== del.dataset.abDelete; });
    appAddressWrite(list, book.defaultId).then(appAddressRender).catch(function() { appAddressMessage('We couldn’t delete this address. Please try again.'); });
    return;
  }
  const place = event.target.closest('[data-co-place]');
  if (place) { appCheckoutPickPlace(place.dataset.coPlace); return; }
  if (event.target.closest('[data-ab-manual]')) { appCheckoutSetManual(true); return; }
  if (event.target.closest('[data-ab-search-again]')) { appCheckoutSetManual(false); return; }
  if (event.target.closest('#app-ab-search-clear')) {
    const input = document.getElementById('app-ab-search');
    if (input) { input.value = ''; input.focus(); }
    event.target.closest('#app-ab-search-clear').hidden = true;
    appCheckoutHideSuggestions();
  }
});
document.addEventListener('input', function(event) {
  if (event.target.id !== 'app-ab-search') return;
  appPlacesPrefix = 'app-ab';
  const query = event.target.value.trim();
  const clear = document.getElementById('app-ab-search-clear');
  if (clear) clear.hidden = !event.target.value;
  clearTimeout(appCheckoutPlacesTimer);
  appCheckoutPlacesTimer = setTimeout(function() { appPlacesPrefix = 'app-ab'; appCheckoutSearchPlaces(query); }, 150);
});
window.addEventListener('popstate', function() {
  const view = document.getElementById('app-address-view');
  if (view && !view.hidden && location.hash !== '#addresses') appAddressClose(true);
});
