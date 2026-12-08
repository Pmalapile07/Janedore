// Restore the customer's Firebase session before deciding which opening screen to show.
const appFirebaseConfig = {
  apiKey: "AIzaSyBjtD9j-jKHtjMVmI2ENxy0T3ts9uf2JNI",
  authDomain: "janedore-9f035.firebaseapp.com",
  projectId: "janedore-9f035",
  storageBucket: "janedore-9f035.firebasestorage.app",
  messagingSenderId: "571299748651",
  appId: "1:571299748651:web:01463a772d47b39cc4036e"
};
if (!firebase.apps.length) firebase.initializeApp(appFirebaseConfig);
const appAuth = firebase.auth();
const welcomeScreen = document.getElementById('app-welcome');
const guestButton = document.getElementById('app-continue-guest');
let guestContinuedThisLaunch = false;

function showAppHome() {
  document.body.classList.remove('app-launch-welcome');
  if (welcomeScreen) welcomeScreen.hidden = true;
  // The navigation is hidden behind the launch screen; measure its indicator
  // only after the app shell has become visible and its fonts have settled.
  appAlignNavIndicator();
}

function showAppWelcome() {
  document.body.classList.add('app-launch-welcome');
  if (welcomeScreen) welcomeScreen.hidden = false;
}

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
  ['app-account-cover','app-account-cover-signed-in'].forEach(id => {
    const cover = document.getElementById(id);
    if (!cover || cover.dataset.imageApplied) return;
    try {
      const image = localStorage.getItem('janedore_app_welcome_image');
      if (image && (image.startsWith('https://') || image.startsWith('http://'))) cover.style.backgroundImage = 'url("' + image.replace(/"/g, '') + '")';
    } catch (_) {}
    cover.dataset.imageApplied = 'true';
  });
}

if (guestButton) {
  guestButton.addEventListener('click', () => {
    guestContinuedThisLaunch = true;
    showAppHome();
  });
}

let authResolved = false;
function completeAppLaunch(user) {
  if (user && !user.isAnonymous) {
    showAppHome();
  } else if (guestContinuedThisLaunch) {
    showAppHome();
  } else {
    showAppWelcome();
  }
}

const launchFallback = window.setTimeout(() => {
  if (!authResolved) {
    authResolved = true;
    completeAppLaunch(null);
  }
}, 5000);

appAuth.onAuthStateChanged(user => {
  if (authResolved && !user) return;
  authResolved = true;
  window.clearTimeout(launchFallback);
  completeAppLaunch(user);
});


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
const appWishlistStorageKey = 'janedore-app-wishlist-v1';
let appWishlistProductIds = new Set();
try {
  const savedWishlist = JSON.parse(localStorage.getItem(appWishlistStorageKey) || '[]');
  if (Array.isArray(savedWishlist)) appWishlistProductIds = new Set(savedWishlist.map(String).filter(Boolean));
} catch (error) {}
function appUpdateWishlistIndicator() {
  const count = appWishlistProductIds.size;
  const badge = document.querySelector('.nav-wishlist-count');
  if (badge) {
    badge.textContent = count > 9 ? '9+' : String(count);
    badge.hidden = count < 1;
  }
  const button = navItems.find(item => item.dataset.tab === 'Wishlist');
  if (button) button.setAttribute('aria-label', count ? 'Favorites, ' + count + (count === 1 ? ' saved item' : ' saved items') : 'Favorites');
}
function appUpdateWishlistCardIndicators(root = document) {
  const cards = [];
  if (root.matches && root.matches('.app-new-in-card[data-product-id]')) cards.push(root);
  if (root.querySelectorAll) cards.push(...root.querySelectorAll('.app-new-in-card[data-product-id]'));
  cards.forEach(card => {
    const button = card.querySelector('.app-new-in-wishlist');
    if (!button) return;
    const active = appWishlistProductIds.has(String(card.dataset.productId || ''));
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', active ? 'Remove from favorites' : 'Add to favorites');
    const icon = button.querySelector('i');
    if (icon) icon.className = 'ph-thin ph-heart-straight';
  button.classList.toggle('is-wishlisted', active);
    button.classList.toggle('is-wishlisted', active);
  });
}

function appToggleWishlistProduct(productId) {
  const id = String(productId || '');
  if (!id) return false;
  const next = !appWishlistProductIds.has(id);
  if (next) appWishlistProductIds.add(id);
  else appWishlistProductIds.delete(id);
  try { localStorage.setItem(appWishlistStorageKey, JSON.stringify([...appWishlistProductIds])); } catch (error) {}
  appUpdateWishlistIndicator();
  appUpdateWishlistCardIndicators();
  appUpdateProductImageWishlist();
  if (typeof appRenderFavoriteProducts === 'function') appRenderFavoriteProducts();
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
  if (!appActiveTab) return;
  const memory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
  const collectionPage = document.getElementById('app-shop-page');
  if (appActiveTab === 'Shop' && document.body.classList.contains('app-shop-brands-open')) {
    memory.screen = 'brands';
    memory.scrollY = window.scrollY;
  } else if (collectionPage && !collectionPage.hidden && (!appProductView || appProductView.hidden)) {
    memory.screen = 'collection';
    memory.collectionScrollY = window.scrollY;
    if (appActiveTab === 'Home') {
      appCollectionMemory.scrollY = window.scrollY;
      appHomeScreen = 'collection';
    }
  } else if (appProductView && !appProductView.hidden) {
    memory.screen = 'product';
    memory.productId = appCurrentProduct && appCurrentProduct.id
      ? String(appCurrentProduct.id)
      : (appRenderedProductId || memory.productId || null);
    memory.productScrollY = window.scrollY;
    memory.productReturnToCollection = !!appProductReturnToCollection;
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
    if (appCartView && !appCartView.hidden) return;
    const memory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
    const collectionPage = document.getElementById('app-shop-page');
    if (appActiveTab === 'Shop' && document.body.classList.contains('app-shop-brands-open')) {
      memory.screen = 'brands';
      memory.scrollY = window.scrollY;
    } else if (appProductView && !appProductView.hidden) {
      memory.screen = 'product';
      memory.productId = appCurrentProduct && appCurrentProduct.id ? String(appCurrentProduct.id) : (appRenderedProductId || memory.productId || null);
      memory.productScrollY = window.scrollY;
      memory.productReturnToCollection = !!appProductReturnToCollection;
    } else if (collectionPage && !collectionPage.hidden) {
      memory.screen = 'collection';
      memory.collectionScrollY = window.scrollY;
      if (appActiveTab === 'Home') {
        appCollectionMemory.scrollY = window.scrollY;
        appHomeScreen = 'collection';
      }
    } else {
      memory.screen = 'tab';
      memory.scrollY = window.scrollY;
    }
    appTabMemories.set(appActiveTab,memory);
    appPersistScrollMemories();
  });
});

function appUpdateHeaderTitle(tabName) {
  const header = document.querySelector('.app-header-top');
  const logo = header?.querySelector('.app-logo');
  const pageTitle = header?.querySelector('.app-page-title');
  const brandsBack = header?.querySelector('.app-shop-brands-header-back');
  const searchLabel = document.getElementById('app-search-label');
  if (!logo || !pageTitle) return;
  const brandDirectoryOpen = document.body.classList.contains('app-shop-brands-open');
  document.body.classList.toggle('app-search-qr-visible', tabName === 'Home' || tabName === 'Shop' || tabName === 'Discover');
  document.body.classList.toggle('app-account-active', tabName === 'Account');
  if (searchLabel) {
    searchLabel.textContent = brandDirectoryOpen ? 'Search brands' : 'Search products and brands';
    searchLabel.setAttribute('aria-label', searchLabel.textContent);
  }
  const pageTitles = { Shop: brandDirectoryOpen ? 'A–Z Brands' : 'Shop', Discover: 'Brands' };
  const isPageTitle = Object.prototype.hasOwnProperty.call(pageTitles, tabName);
  logo.hidden = isPageTitle;
  pageTitle.hidden = !isPageTitle;
  if (brandsBack) brandsBack.hidden = !brandDirectoryOpen;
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

    // Keep the regular thin Phosphor icon for every tab, including the
    // selected tab. Selection is shown by the navigation indicator only.
    if (item.dataset.tab !== 'Home') {
      const icon = item.querySelector('i[class*="ph-"]');
      if (icon) {
        icon.classList.remove('ph-fill', 'ph');
        icon.classList.add('ph-thin');
      }
    }
  });
  moveNavIndicator(activeButton);
}

// Page-navigation layer: show a tab's remembered page. This does not own
// the bottom navigation's selected state.
function appShowTabPage(tabName) {
  appProductReturnToCart = false;
  appProductReturnToCollection = false;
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
  if (tabName !== 'Shop') document.body.classList.remove('app-shop-brands-open');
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
  if (tabName === 'Account') appRenderAccountPage();

  // Shop uses its own static category landing grid. The separate
  // all-products catalogue remains a Home destination and stays hidden on Shop.
  if (collectionPage) collectionPage.hidden = true;

  // Shop always opens at the landing page top. Do not restore stale scroll
  // offsets from a previous category or the A–Z directory.
  if (tabName === 'Shop') {
    const shopGrid = document.querySelector('.app-shop-category-grid');
    const shopBrandsDirectory = document.getElementById('app-shop-brands-directory');
    document.body.classList.remove('app-shop-brands-open');
    if (shopGrid) shopGrid.hidden = false;
    if (shopBrandsDirectory) shopBrandsDirectory.hidden = true;
    memory.screen = 'tab';
    memory.scrollY = 0;
    memory.collectionScrollY = 0;
    appTabMemories.set('Shop', memory);
    appUpdateHeaderTitle('Shop');
    appRestoreScrollPosition(0);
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
  if (shopGrid) shopGrid.hidden = false;
  if (shopBrandsDirectory) shopBrandsDirectory.hidden = true;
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

    // Shop is a landing page, not a scroll-restoring tab: every tap returns
    // to the top so its search field never reappears over the category pills.
    if (tabName === 'Shop') {
      appTabMemories.set('Shop', appDefaultTabMemory());
      appSelectNavigationTab(tabName, button);
      appShowTabPage(tabName);
      appRestoreScrollPosition(0);
      return;
    }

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
    const image = document.getElementById('app-home-hero-image');
    if (image && content.heroImageUrl) image.src = content.heroImageUrl;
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
    const categoryOrder = [
      { name: 'All', slug: 'all' },
      { name: 'Clothing', slug: 'clothing' },
      { name: 'Accessories', slug: 'accessories' },
      { name: 'Beauty', slug: 'beauty' },
      { name: 'Fragrance', slug: 'fragrance' },
      { name: 'Kids', slug: 'kids' },
      { name: 'Homeware', slug: 'homeware' },
      { name: 'Brands', slug: 'brands' },
      { name: 'Sale', slug: 'sale' }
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
      const item = document.createElement('div');
      item.className = 'app-category' + (category.slug === 'all' ? ' is-selected' : '');
      item.dataset.category = category.slug;
      item.setAttribute('role', 'button');
      item.setAttribute('aria-pressed', String(category.slug === 'all'));

      const circle = document.createElement('span');
      circle.className = 'app-category-circle';
      circle.setAttribute('aria-hidden', 'true');
      if (category.slug === 'sale') {
        circle.classList.add('is-sale');
      } else if (category.slug === 'brands') {
        circle.classList.add('is-brands');
      }
      if (category.slug !== 'brands' && category.imageUrl && /^https:\/\//i.test(category.imageUrl)) {
        circle.style.backgroundImage = 'url("' + category.imageUrl.replace(/"/g, '') + '")';
        circle.classList.add('has-image');
      }

      const label = document.createElement('span');
      label.textContent = category.name;
      item.append(circle, label);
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
document.addEventListener('click', event => {
  const button = event.target.closest('.app-new-in-wishlist');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  const card = button.closest('[data-product-id]');
  const productId = card && card.dataset.productId;
  if (!productId) return;
  const active = appToggleWishlistProduct(productId);
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', active ? 'Remove from favorites' : 'Add to favorites');
  const icon = button.querySelector('i');
  if (icon) icon.className = active ? 'ph-thin ph-heart-straight' : 'ph-thin ph-heart-straight';
  button.classList.toggle('is-wishlisted', active);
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
    track.innerHTML = products.map(product => {
      const regularPrice = Number(product.price) || 0;
      const salePrice = product.salePrice == null || product.salePrice === '' ? NaN : Number(product.salePrice);
      const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regularPrice;
      const badge = Number(product.stock) <= 0
        ? 'Sold out'
        : (String(product.badge || '').trim().toLowerCase() === 'pre-order'
          ? 'Pre-order'
          : sale
            ? 'Sale'
            : (product.badge && !['new','sale','sold out','sold','free delivery'].includes(String(product.badge).toLowerCase())
              ? String(product.badge).trim()
              : 'New'));
      const price = sale
        ? '<span class="app-new-in-sale-price">R' + escapeText(appFormatPriceAmount(salePrice)) + '</span><span class="app-new-in-old-price">R' + escapeText(appFormatPriceAmount(regularPrice)) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regularPrice, salePrice) + '</span>'
        : '<span>R' + escapeText(appFormatPriceAmount(regularPrice)) + '</span>';
      const image = product.imageUrl && /^https:\/\//i.test(product.imageUrl)
        ? '<img src="' + escapeText(product.imageUrl) + '" alt="' + escapeText(product.name) + '" loading="lazy">'
        : '';
      return '<article class="app-new-in-card' + (product.stock <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + escapeText(product.id || '') + '" role="button" tabindex="0" aria-label="View ' + escapeText(product.name) + '">' +
        '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + escapeText(badge) + '</span>' : '') + image + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
        '<div class="app-new-in-brand">' + escapeText(appFormatBrandName(product.brand)) + '</div>' +
        '<div class="app-new-in-name">' + escapeText(appDisplayProductCardName(product)) + '</div>' +
        '<div class="app-new-in-price">' + price + '</div>' +
      '</article>';
    }).join('');
  })
  .catch(error => {
    const track = document.getElementById('app-new-in-track');
    if (track) track.innerHTML = '<p class="app-new-in-empty">New In is temporarily unavailable.</p>';
    console.warn('[APP NEW IN] Could not load shared products:', error.message);
  });


// Keep the empty Bestsellers slider indicator in sync with horizontal scrolling.
const bestsellersTrack = document.getElementById('app-bestsellers-track');
const bestsellersProgress = document.querySelector('.app-bestsellers-progress');
const bestsellersProgressFill = bestsellersProgress && bestsellersProgress.querySelector('.app-new-in-progress-fill');
function updateBestsellersProgress() {
  if (!bestsellersTrack || !bestsellersProgress || !bestsellersProgressFill) return;
  const maxScroll = Math.max(0, bestsellersTrack.scrollWidth - bestsellersTrack.clientWidth);
  const visibleRatio = bestsellersTrack.scrollWidth > 0 ? bestsellersTrack.clientWidth / bestsellersTrack.scrollWidth : 1;
  const thumbRatio = Math.min(1, visibleRatio);
  const travel = Math.max(0, bestsellersProgress.clientWidth * (1 - thumbRatio));
  const progress = maxScroll > 0 ? bestsellersTrack.scrollLeft / maxScroll : 0;
  bestsellersProgressFill.style.width = (thumbRatio * 100) + '%';
  bestsellersProgressFill.style.transform = 'translateX(' + (travel * progress) + 'px)';
  bestsellersProgress.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
}
if (bestsellersTrack) {
  bestsellersTrack.addEventListener('scroll', updateBestsellersProgress, { passive: true });
  window.addEventListener('resize', updateBestsellersProgress);
  requestAnimationFrame(updateBestsellersProgress);
}

// Keep the Shop Clothing placeholder slider indicator in sync.
const shopClothingTrack = document.getElementById('app-shop-clothing-track');
const shopClothingProgress = document.querySelector('.app-shop-clothing-progress');
const shopClothingProgressFill = shopClothingProgress && shopClothingProgress.querySelector('.app-new-in-progress-fill');
function updateShopClothingProgress() {
  if (!shopClothingTrack || !shopClothingProgress || !shopClothingProgressFill) return;
  const maxScroll = Math.max(0, shopClothingTrack.scrollWidth - shopClothingTrack.clientWidth);
  const visibleRatio = shopClothingTrack.scrollWidth > 0 ? shopClothingTrack.clientWidth / shopClothingTrack.scrollWidth : 1;
  const thumbRatio = Math.min(1, visibleRatio);
  const travel = Math.max(0, shopClothingProgress.clientWidth * (1 - thumbRatio));
  const progress = maxScroll > 0 ? shopClothingTrack.scrollLeft / maxScroll : 0;
  shopClothingProgressFill.style.width = (thumbRatio * 100) + '%';
  shopClothingProgressFill.style.transform = 'translateX(' + (travel * progress) + 'px)';
  shopClothingProgress.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
}
if (shopClothingTrack) {
  shopClothingTrack.addEventListener('scroll', updateShopClothingProgress, { passive: true });
  window.addEventListener('resize', updateShopClothingProgress);
  requestAnimationFrame(updateShopClothingProgress);
}

// Keep the Shop Accessories placeholder slider indicator in sync.
const shopAccessoriesTrack = document.getElementById('app-shop-accessories-track');
const shopAccessoriesProgress = document.querySelector('.app-shop-accessories-progress');
const shopAccessoriesProgressFill = shopAccessoriesProgress && shopAccessoriesProgress.querySelector('.app-new-in-progress-fill');
function updateShopAccessoriesProgress() {
  if (!shopAccessoriesTrack || !shopAccessoriesProgress || !shopAccessoriesProgressFill) return;
  const maxScroll = Math.max(0, shopAccessoriesTrack.scrollWidth - shopAccessoriesTrack.clientWidth);
  const visibleRatio = shopAccessoriesTrack.scrollWidth > 0 ? shopAccessoriesTrack.clientWidth / shopAccessoriesTrack.scrollWidth : 1;
  const thumbRatio = Math.min(1, visibleRatio);
  const travel = Math.max(0, shopAccessoriesProgress.clientWidth * (1 - thumbRatio));
  const progress = maxScroll > 0 ? shopAccessoriesTrack.scrollLeft / maxScroll : 0;
  shopAccessoriesProgressFill.style.width = (thumbRatio * 100) + '%';
  shopAccessoriesProgressFill.style.transform = 'translateX(' + (travel * progress) + 'px)';
  shopAccessoriesProgress.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
}
if (shopAccessoriesTrack) {
  shopAccessoriesTrack.addEventListener('scroll', updateShopAccessoriesProgress, { passive: true });
  window.addEventListener('resize', updateShopAccessoriesProgress);
  requestAnimationFrame(updateShopAccessoriesProgress);
}


// Keep the Based on Your Habits placeholder slider indicator in sync.
const habitsTrack = document.getElementById('app-based-on-habits-track');
const habitsProgress = document.querySelector('.app-based-on-habits-progress');
const habitsProgressFill = habitsProgress && habitsProgress.querySelector('.app-new-in-progress-fill');
function updateHabitsProgress() {
  if (!habitsTrack || !habitsProgress || !habitsProgressFill) return;
  const maxScroll = Math.max(0, habitsTrack.scrollWidth - habitsTrack.clientWidth);
  const visibleRatio = habitsTrack.scrollWidth > 0 ? habitsTrack.clientWidth / habitsTrack.scrollWidth : 1;
  const thumbRatio = Math.min(1, visibleRatio);
  const travel = Math.max(0, habitsProgress.clientWidth * (1 - thumbRatio));
  const progress = maxScroll > 0 ? habitsTrack.scrollLeft / maxScroll : 0;
  habitsProgressFill.style.width = (thumbRatio * 100) + '%';
  habitsProgressFill.style.transform = 'translateX(' + (travel * progress) + 'px)';
  habitsProgress.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
}
if (habitsTrack) {
  habitsTrack.addEventListener('scroll', updateHabitsProgress, { passive: true });
  window.addEventListener('resize', updateHabitsProgress);
  requestAnimationFrame(updateHabitsProgress);
}


// Keep the Shop for Kids placeholder slider indicator in sync.
const shopKidsTrack = document.getElementById("app-shop-kids-track");
const shopKidsProgress = document.querySelector(".app-shop-kids-progress");
const shopKidsProgressFill = shopKidsProgress && shopKidsProgress.querySelector(".app-new-in-progress-fill");
function updateShopKidsProgress() {
  if (!shopKidsTrack || !shopKidsProgress || !shopKidsProgressFill) return;
  const maxScroll = Math.max(0, shopKidsTrack.scrollWidth - shopKidsTrack.clientWidth);
  const visibleRatio = shopKidsTrack.scrollWidth > 0 ? shopKidsTrack.clientWidth / shopKidsTrack.scrollWidth : 1;
  const thumbRatio = Math.min(1, visibleRatio);
  const travel = Math.max(0, shopKidsProgress.clientWidth * (1 - thumbRatio));
  const progress = maxScroll > 0 ? shopKidsTrack.scrollLeft / maxScroll : 0;
  shopKidsProgressFill.style.width = (thumbRatio * 100) + "%";
  shopKidsProgressFill.style.transform = "translateX(" + (travel * progress) + "px)";
  shopKidsProgress.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
}
if (shopKidsTrack) {
  shopKidsTrack.addEventListener('scroll', updateShopKidsProgress, { passive: true });
  window.addEventListener('resize', updateShopKidsProgress);
  requestAnimationFrame(updateShopKidsProgress);
}

// Keep the skincare and makeup placeholder slider indicators in sync.
["skincare", "makeup"].forEach(section => {
  const track = document.getElementById("app-shop-" + section + "-track");
  const progress = document.querySelector(".app-shop-" + section + "-progress");
  const fill = progress && progress.querySelector(".app-new-in-progress-fill");
  function updateProgress() {
    if (!track || !progress || !fill) return;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const visibleRatio = track.scrollWidth > 0 ? track.clientWidth / track.scrollWidth : 1;
    const thumbRatio = Math.min(1, visibleRatio);
    const travel = Math.max(0, progress.clientWidth * (1 - thumbRatio));
    const position = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
    fill.style.width = (thumbRatio * 100) + "%";
    fill.style.transform = "translateX(" + (travel * position) + "px)";
    progress.setAttribute("aria-valuenow", String(Math.round(position * 100)));
  }
  if (track) {
    track.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    requestAnimationFrame(updateProgress);
  }
});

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

function appFormatBrandDisplayName(value) {
  return String(value == null ? '' : value).trim().toLocaleLowerCase().replace(/(^|[\\s'-])([a-z])/g, (match, separator, letter) => separator + letter.toLocaleUpperCase());
}

function appBuildBrandDirectoryHTML(brands) {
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
    '<nav class="app-brands-az-index" aria-label="Jump to brand letter">' + index + '</nav>';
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
    const grid = document.querySelector('.app-shop-category-grid');
    const directory = document.getElementById('app-shop-brands-directory');
    if (grid) grid.hidden = false;
    if (directory) directory.hidden = true;
    document.body.classList.remove('app-shop-brands-open');
    appUpdateHeaderTitle('Shop');
    window.scrollTo({ top: 0, behavior: 'instant' });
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
  const letterLink = event.target.closest('.app-brands-az-index a[data-brand-letter]');
  if (letterLink) {
    event.preventDefault();
    const target = document.getElementById('app-brands-letter-' + letterLink.dataset.brandLetter);
    if (target) window.scrollTo({top:target.getBoundingClientRect().top + window.scrollY - 112,behavior:'smooth'});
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
function appRenderFavoriteBrands() {
  const target = document.getElementById('app-favorite-brands');
  if (!target) return;
  const favorites = appReadBrandStorage(appBrandFavoritesKey);
  target.innerHTML = favorites.length ? favorites.map(appBrandRowHTML).join('') : '<p class="app-new-in-empty">Your favorite brands will appear here.</p>';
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
    appRenderFavoriteBrands();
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
const appShopProducts = [];
function appRenderFavoriteProducts() {
  const target = document.getElementById('app-favorite-products');
  if (!target) return;
  const products = [...appWishlistProductIds].map(id => appProductCache.get(String(id)) || appShopProducts.find(item => String(item.id) === String(id))).filter(Boolean);
  target.innerHTML = products.length ? products.map(product => {
    const id = String(product.id || '');
    const image = appProductImages(product)[0] || product.imageUrl || '';
    const name = product.name || product.title || 'Product';
    const price = Number(product.price) || 0;
    return '<article class="app-new-in-card" data-product-id="' + appProductEscape(id) + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(name) + '">' +
      '<div class="app-new-in-image">' + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(name) + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Remove from favorites" aria-pressed="true"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
      '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(product.brand || product.vendorName || '')) + '</div>' +
      '<div class="app-new-in-name">' + appProductEscape(name) + '</div>' +
      '<div class="app-new-in-price">R' + appFormatPriceAmount(price) + '</div></article>';
  }).join('') : '<p class="app-new-in-empty">Your favorite products will appear here.</p>';
  appUpdateWishlistCardIndicators(target);
}
let appShopLoaded = false;
let appShopLoading = null;
let appShopSortMode = 'featured';
let appShopBrandFilter = 'all';
let appShopRefineFilters = {department:'all',category:'all',subcategory:'all',brands:[],sizes:[],colours:[],materials:[],minPrice:'39',maxPrice:'10000'};
let appShopRefineDraft = null;
let appShopRefineSortDraft = 'featured';

let appShopSubcategoryFilter = 'all';
let appShopPillActiveCategory = 'all';

// Product cards show the product name without a repeated category/type suffix.
// The stored product name remains unchanged; this only affects the card label.
function appDisplayProductCardName(product) {
  const name = String(product && (product.name || product.title) || 'Product').trim();
  const slug = String(product && product.category || '').trim().toLowerCase();
  const taxonomy = window.JDTaxonomy;
  const category = taxonomy && taxonomy.category(slug);
  const label = category ? String(category.name || '') : '';
  const suffixes = {
    perfume: ['perfumes', 'perfume'],
    parfum: ['fragrances', 'fragrance', 'perfumes', 'perfume'],
    sunglasses: ['sunglasses'],
    diffusers: ['stick diffusers', 'diffusers'],
    'home-fragrance': ['stick diffusers', 'diffusers', 'home fragrance']
  };
  const candidates = [...(suffixes[slug] || []), ...(label ? [label] : [])]
    .map(value => value.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const cleanName = name.replace(/[.!?]+$/, '').trim();
  for (const suffix of candidates) {
    const start = cleanName.length - suffix.length;
    if (start > 0 && cleanName.slice(start).toLowerCase() === suffix.toLowerCase() && /\\s/.test(cleanName[start - 1])) {
      return cleanName.slice(0, start).trim();
    }
  }
  return name;
}

function appShopBaseProducts() {') + '[.!?]*
  const selectedCategory = String(appHomeSelectedCategory || 'all').toLowerCase();
  const taxonomy = window.JDTaxonomy;
  return appShopProducts.filter(product => {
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
    history.pushState({appCollection:true,category:appHomeSelectedCategory,activeCategory:appShopPillActiveCategory}, '', location.pathname + location.search + '#collection/' + encodeURIComponent(appHomeSelectedCategory) + '/' + encodeURIComponent(appShopPillActiveCategory));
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
function appShopRenderProducts() {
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
    if(attr==='sort')appShopRefineSortDraft=value;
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
  appShopRefineSortDraft='featured';appShopRefineRenderChoices(appShopBaseProducts());
});
document.getElementById('app-refine-apply')?.addEventListener('click',()=>{
  appShopRefineFilters={...appShopRefineDraft,brands:[...appShopRefineDraft.brands],sizes:[...appShopRefineDraft.sizes],colours:[...appShopRefineDraft.colours],materials:[...(appShopRefineDraft.materials||[])]};
  appShopSortMode=appShopRefineSortDraft;appShopBrandFilter='all';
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
}
async function appShopLoadProducts() {
  if (appShopLoaded) { appShopRenderProducts(); return; }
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
// Homepage Shop Now buttons open the matching collection in the shared shop view.
document.querySelector('[data-view="Home"]')?.addEventListener('click', event => {
  const button = event.target.closest('.app-home-shop-now');
  if (!button) return;
  appOpenHomeCollection(button.dataset.homeCollection || 'all');
});

// Load the shared active product catalogue so each discovered brand can show its own products.
appShopLoadProducts();
function appOpenHomeCollection(category, pushHistory = true) {
  appHomeSelectedCategory = category || 'all';
  appShopPillActiveCategory = appHomeSelectedCategory;
  appShopSubcategoryFilter = 'all';
  appShopBrandFilter = 'all';
  appShopSortMode = 'featured';
  const collectionName = document.getElementById('app-shop-collection-name');
  if (collectionName) {
    const key = String(appHomeSelectedCategory).toLowerCase();
    const labels = {'all':'all products','new-in':'new in','sale':'sale','gift-cards':'gift cards','parfum':'fragrances','jewelry':'jewellery'};
    const label = labels[key] || (window.JDTaxonomy ? window.JDTaxonomy.label(key) : key.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()));
    collectionName.textContent = label;
    const searchHint = collectionName.closest('.app-shop-search-hint');
    if (searchHint) searchHint.setAttribute('aria-label', 'Search ' + label);
  }
  if (appProductView && !appProductView.hidden) appProductView.hidden = true;
  appSaveCurrentTabMemory();
  const sourceMemory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
  appCollectionReturn = {
    tabName: appActiveTab,
    memory: {...sourceMemory}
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
  appTabMemories.set(appActiveTab,tabMemory);
  appPersistScrollMemories();
  if (pushHistory) {
    history.pushState(
      {appCollection:true, category:appHomeSelectedCategory, activeCategory:appShopPillActiveCategory},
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
  if (history.state && history.state.appCollection) {
    history.back();
    return;
  }
  appRestoreCollectionReturn();
});

// Every Shop tile opens the shared collection screen with its own filter.
// Brands keeps its existing A–Z directory destination.
document.querySelector('.app-shop-category-grid')?.addEventListener('click', event => {
  const tile = event.target.closest('.app-shop-category-tile, .app-shop-sale-tile, .app-shop-scent-tile, .app-shop-gift-cards');
  if (!tile) return;
  if (tile.classList.contains('app-shop-brands-tile')) return;
  const label = tile.querySelector('span')?.textContent?.trim() || tile.textContent.trim();
  const key = ({
    'New In':'new-in',
    'Women':'women',
    'Men':'men',
    'Kids':'kids',
    'Homeware':'homeware',
    'Shoes':'shoes',
    'Bags':'bags',
    'Accessories':'accessories',
    'Jewellery':'jewelry',
    'Beauty':'beauty',
    'Fragrances':'parfum',
    'Lifestyle':'lifestyle',
    'Activewear':'activewear',
    'Streetwear':'streetwear',
    'Sale':'sale',
    'Gift Cards':'gift-cards'
  })[label];
  if (!key) return;
  event.preventDefault();
  appOpenHomeCollection(key);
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

document.getElementById('app-product-search-back')?.addEventListener('click', appProductClose);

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
  return String(value == null ? '' : value).trim().toLowerCase()
    .replace(/(^|[\\s&'-])([a-z])/g, (_, separator, letter) => separator + letter.toUpperCase());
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
  document.querySelectorAll('.app-header-cart-count,.app-product-cart-count,.nav-cart-count').forEach(badge => {
    badge.textContent = count > 9 ? '9+' : String(count);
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
let appProductLastScrollY = 0;
window.addEventListener('scroll', () => {
  if (!document.body.classList.contains('app-product-open')) {
    document.body.classList.remove('app-product-nav-hidden');
    return;
  }
  const currentY = Math.max(0, window.scrollY || 0);
  const movement = currentY - appProductLastScrollY;
  if (movement > 5 && currentY > 12) document.body.classList.add('app-product-nav-hidden');
  else if (movement < -5) document.body.classList.remove('app-product-nav-hidden');
  appProductLastScrollY = currentY;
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
    tabMemory.collectionScrollY = appCollectionMemory.scrollY || 0;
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
    appRestoreScrollPosition(appCollectionMemory.scrollY || 0);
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
  const collectionPage = document.getElementById('app-shop-page');
  appProductReturnToCollection = !openedFromCart && !!(collectionPage && !collectionPage.hidden);
  if (!openedFromCart && appActiveTab) {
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
  if (pushHistory) history.pushState({appProductId:id}, '', '#product/' + encodeURIComponent(id));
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
    document.getElementById('app-product-shipping').textContent = product.shippingReturns || 'Please see the delivery and returns information at checkout.';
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
  document.getElementById('app-product-shipping').textContent = product.shippingReturns || 'Please see the delivery and returns information at checkout.';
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
    suggestedTrack.innerHTML = suggested.map(item => {
      const regularPrice = Number(item.price) || 0;
      const salePrice = item.salePrice == null || item.salePrice === '' ? NaN : Number(item.salePrice);
      const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regularPrice;
      const stock = Number(item.stock);
      const badge = stock <= 0
        ? 'Sold out'
        : (String(item.badge || '').trim().toLowerCase() === 'pre-order'
          ? 'Pre-order'
          : sale
            ? 'Sale'
            : (item.badge && !['new','sale','sold out','sold','free delivery'].includes(String(item.badge).toLowerCase())
              ? String(item.badge).trim()
              : 'New'));
      const price = sale
        ? '<span class="app-new-in-sale-price">R' + appProductEscape(appFormatPriceAmount(salePrice)) + '</span><span class="app-new-in-old-price">R' + appProductEscape(appFormatPriceAmount(regularPrice)) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regularPrice, salePrice) + '</span>'
        : '<span>R' + appProductEscape(appFormatPriceAmount(regularPrice)) + '</span>';
      const image = appProductImages(item)[0] || item.imageUrl || '';
      return '<article class="app-new-in-card' + (stock <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + appProductEscape(item.id) + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(item.name || item.title || 'Product') + '">' +
        '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + appProductEscape(badge) + '</span>' : '') + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(item.name || item.title || 'Product') + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
        '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(item.brand || item.vendorName || '')) + '</div>' +
        '<div class="app-new-in-name">' + appProductEscape(item.name || item.title || 'Product') + '</div>' +
        '<div class="app-new-in-price">' + price + '</div>' +
      '</article>';
    }).join('');
    suggestedSection.hidden = false;
    appBindSliderProgress(suggestedTrack, document.getElementById('app-product-related-progress'));
  } else {
    suggestedSection.hidden = true;
    suggestedTrack.innerHTML = '';
  }
  const homewareStyle = document.getElementById('app-product-homeware-style');
  if (homewareStyle) {
    // Admin saves the selected taxonomy category as product.category.
    // Resolve its parent department through the same shared taxonomy used by Admin.
    const categorySlug = String(product.category || '').trim();
    const isHomewareProduct = !!(
      window.JDTaxonomy &&
      window.JDTaxonomy.departmentOf(categorySlug) === 'homeware'
    );
    homewareStyle.hidden = !isHomewareProduct;
    homewareStyle.innerHTML = isHomewareProduct ?
      '<div class="app-new-in-heading"><h2 id="app-product-homeware-style-title">Style the space</h2><p class="app-new-in-name">A few pieces to bring your space together.</p></div>' +
      '<div class="app-category-style-editorial" role="img" aria-label="Homeware editorial image placeholder"></div>' +
      '<div class="app-category-style-grid" aria-label="Four homeware product placeholders">' +
        '<div class="app-category-style-card" aria-hidden="true"><div class="app-category-style-card-image"></div></div>'.repeat(4) +
      '</div>' : '';
  }
  const accessoriesStyle = document.getElementById('app-product-accessories-style');
  if (accessoriesStyle) {
    // Use the Admin taxonomy category slug to decide whether this product
    // belongs to the Accessories department.
    const categorySlug = String(product.category || '').trim();
    const isAccessoriesProduct = !!(
      window.JDTaxonomy &&
      window.JDTaxonomy.departmentOf(categorySlug) === 'accessories'
    );
    accessoriesStyle.hidden = !isAccessoriesProduct;
    accessoriesStyle.innerHTML = isAccessoriesProduct ?
      '<div class="app-new-in-heading"><h2 id="app-product-accessories-style-title">Ways to style</h2><p class="app-new-in-name">A few pieces to finish the look.</p></div>' +
      '<div class="app-category-style-editorial" role="img" aria-label="Accessories editorial image placeholder"></div>' +
      '<div class="app-category-style-grid" aria-label="Four accessories product placeholders">' +
        '<div class="app-category-style-card" aria-hidden="true"><div class="app-category-style-card-image"></div></div>'.repeat(4) +
      '</div>' : '';
  }
  const frequentlyBoughtTrack = document.getElementById('app-product-frequently-bought-track');
  const frequentlyBoughtProgress = document.getElementById('app-product-frequently-bought-progress');
  if (frequentlyBoughtTrack) {
    // Keep the section visible before purchase-history data exists, using the same
    // neutral product-card placeholders as the app's other product sliders.
    frequentlyBoughtTrack.innerHTML =
      '<article class="app-new-in-card app-new-in-loading" aria-hidden="true"><div class="app-new-in-image"></div><div class="app-new-in-skeleton app-new-in-brand"></div><div class="app-new-in-skeleton app-new-in-name"></div><div class="app-new-in-skeleton app-new-in-price"></div></article>'.repeat(4);
    appBindSliderProgress(frequentlyBoughtTrack, frequentlyBoughtProgress);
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

function appUpdateProductImageWishlist() {
  const button = document.getElementById('app-product-wishlist');
  if (!button) return;
  const productId = appCurrentProduct && appCurrentProduct.id ? String(appCurrentProduct.id) : '';
  const active = !!productId && appWishlistProductIds.has(productId);
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', active ? 'Remove from favorites' : 'Add to favorites');
  const icon = button.querySelector('i');
  if (icon) icon.className = active ? 'ph-thin ph-heart-straight' : 'ph-thin ph-heart-straight';
}


/* APP BAG — shares cart and discount storage with the website. */
const appCartView = document.getElementById('app-cart-view');
const appCartContent = document.getElementById('app-cart-content');
let appCartReturnTab = 'Home';
let appCartRenderVersion = 0;
let appCartNeedsRender = true;
let appCartPromoFeedback = null;
let appCartPromoPending = false;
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
      if (item.price == null && product.price != null) { item.price = product.price; changed = true; }
      if (item.salePrice == null && product.salePrice != null) { item.salePrice = product.salePrice; changed = true; }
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
    group.brand = group.brands.join(' & ');
    group.free = freeByCode || reached;
    group.remaining = group.eligible && !reached && !freeByCode ? group.minimum - group.subtotal : 0;
    return group;
  });
}
function appCartDeliveryBanner(items) {
  const shipments = appCartGetShipments(items);
  if (!shipments.length) return '';
  if (appAppliedDiscount && appAppliedDiscount.type === 'free_shipping') {
    return '<div class="app-cart-delivery-banner is-free"><i class="ph-thin ph-truck" aria-hidden="true"></i><div class="app-cart-delivery-copy"><p>Your discount code includes free delivery.</p><div class="app-cart-delivery-track"><span style="width:100%"></span></div></div></div>';
  }
  const eligible = shipments.filter(function(group) { return group.eligible; });
  const pending = eligible.find(function(group) { return group.remaining > 0; });
  if (pending) {
    const progress = Math.max(0, Math.min(100, pending.subtotal / pending.minimum * 100));
    return '<div class="app-cart-delivery-banner"><i class="ph-thin ph-truck" aria-hidden="true"></i><div class="app-cart-delivery-copy"><p>Add <strong>' + appProductEscape(appCartFormat(pending.remaining)) + '</strong> more from <strong>' + appProductEscape(pending.brand) + '</strong> to get free delivery.</p><div class="app-cart-delivery-track"><span style="width:' + progress + '%"></span></div></div></div>';
  }
  const free = eligible.filter(function(group) { return group.free; });
  if (!free.length) return '';
  const allPackagesFree = free.length === shipments.length;
  const brands = free.map(function(group) { return group.brand; }).join(' and ');
  const message = allPackagesFree ? 'Your order qualifies for free delivery.' : 'Your ' + appProductEscape(brands) + ' items qualify for free delivery.';
  return '<div class="app-cart-delivery-banner is-free"><i class="ph-thin ph-truck" aria-hidden="true"></i><div class="app-cart-delivery-copy"><p>' + message + '</p><div class="app-cart-delivery-track"><span style="width:100%"></span></div></div></div>';
}
function appCartPromoHtml() {
  const inputRow = '<div class="app-cart-promo-row"><input id="app-cart-promo-input" type="text" placeholder="Enter code" autocomplete="off" autocapitalize="off" aria-label="Discount code"' + (appCartPromoPending ? ' disabled' : '') + '><button type="button" id="app-cart-promo-apply"' + (appCartPromoPending ? ' disabled aria-busy="true"' : '') + '>' + (appCartPromoPending ? 'Applying…' : 'Apply') + '</button></div>';
  const feedback = appCartPromoFeedback && !(appAppliedDiscount && appCartPromoFeedback.type === 'success')
    ? '<p class="app-cart-promo-message ' + appProductEscape(appCartPromoFeedback.type) + '" role="status">' + appProductEscape(appCartPromoFeedback.message) + '</p>'
    : '';
  return '<section class="app-cart-promo"><h2>Apply a code</h2>' + inputRow + feedback + '</section>';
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
      const regularPrice = Number(product.price) || 0;
      const salePrice = product.salePrice == null || product.salePrice === '' ? NaN : Number(product.salePrice);
      const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regularPrice;
      const badge = Number(product.stock) <= 0
        ? 'Sold out'
        : (String(product.badge || '').trim().toLowerCase() === 'pre-order'
          ? 'Pre-order'
          : sale
            ? 'Sale'
            : (product.badge && !['new','sale','sold out','sold','free delivery'].includes(String(product.badge).toLowerCase())
              ? String(product.badge).trim()
              : 'New'));
      const price = sale
        ? '<span class="app-new-in-sale-price">R' + appFormatPriceAmount(salePrice) + '</span><span class="app-new-in-old-price">R' + appFormatPriceAmount(regularPrice) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regularPrice, salePrice) + '</span>'
        : '<span>R' + appFormatPriceAmount(regularPrice) + '</span>';
      const image = appProductImages(product)[0] || product.imageUrl || '';
      return '<article class="app-new-in-card' + (Number(product.stock) <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + appProductEscape(product.id || '') + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(product.name || product.title || 'Product') + '">' +
        '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + appProductEscape(badge) + '</span>' : '') + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(product.name || product.title || 'Product') + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
        '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(product.brand || '')) + '</div>' +
        '<div class="app-new-in-name">' + appProductEscape(product.name || product.title || 'Product') + '</div>' +
        '<div class="app-new-in-price">' + price + '</div>' +
      '</article>';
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
  const alreadyOpen = !appCartView.hidden;
  if (!alreadyOpen) {
    const selected = navItems.find(function(item) { return item.classList.contains('selected') && item.dataset.tab !== 'Cart'; });
    appCartReturnTab = selected ? selected.dataset.tab : appActiveTab || 'Home';
  }
  appProductView.hidden = true;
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
  document.body.classList.remove('app-product-open');
  document.body.classList.add('app-cart-open');
  // The cart can reopen without a render, so always sync the empty-state
  // navigation state from the live cart contents on every open.
  document.body.classList.toggle('app-cart-empty-state', appProductCartItems().length === 0);
  appCartView.hidden = false;
  // Keep the existing cart DOM when returning from another tab. Only rebuild
  // it when the cart contents have actually changed or it has never rendered.
  if (appCartNeedsRender) appRenderCart();
  window.scrollTo({top:0,behavior:'instant'});
  if (!alreadyOpen && location.hash !== '#bag') history.pushState({appCart:true}, '', location.pathname + location.search + '#bag');
}
function appCartClose(fromHistory) {
  if (!appCartView || appCartView.hidden) return;
  appCartView.hidden = true;
  document.body.classList.remove('app-cart-open', 'app-cart-empty-state');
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
function appRenderCart(skipHydration) {
  if (!appCartContent) return;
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
    appCartContent.innerHTML = '<div class="app-cart-empty"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200" width="220" height="200" role="img" aria-label="Empty cart">\n  <style>\n    .stroke { stroke: #000; stroke-width: 1; stroke-linecap: round; stroke-linejoin: round; fill: none; }\n    #cart { animation: roll 4s ease-in-out infinite; }\n    .spoke { transform-box: fill-box; transform-origin: center; animation: spin 4s ease-in-out infinite; }\n    #ghost { animation: drop 4s ease-in infinite; opacity: 0; }\n    @keyframes roll {\n      0%, 100% { transform: translateX(0); }\n      25% { transform: translateX(8px); }\n      75% { transform: translateX(-8px); }\n    }\n    @keyframes spin {\n      0%, 100% { transform: rotate(0deg); }\n      25% { transform: rotate(57deg); }\n      75% { transform: rotate(-57deg); }\n    }\n    @keyframes drop {\n      0% { transform: translateY(0); opacity: 0; }\n      15% { transform: translateY(0); opacity: 1; }\n      55% { transform: translateY(74px); opacity: 1; }\n      70% { transform: translateY(74px); opacity: 0; }\n      100% { transform: translateY(0); opacity: 0; }\n    }\n    @media (prefers-reduced-motion: reduce) {\n      #cart, .spoke, #ghost { animation: none; }\n    }\n  </style>\n  <g id="cart">\n\n    <path d="M52 62 H200 L186 128 H68 Z" fill="#E0EBFF"/>\n    <rect id="ghost" x="113" y="14" width="26" height="26" rx="3" fill="none" stroke="#809ADD" stroke-width="1" stroke-dasharray="4 4" stroke-linecap="round"/>\n    <path class="stroke" d="M89 62 L97.5 128"/>\n    <path class="stroke" d="M126 62 L127 128"/>\n    <path class="stroke" d="M163 62 L156.5 128"/>\n    <path class="stroke" d="M57.3 84 H195.3"/>\n    <path class="stroke" d="M62.7 106 H190.7"/>\n    <path class="stroke" d="M52 62 H200 L186 128 H68 Z"/>\n    <path class="stroke" d="M52 62 L42 30 Q41 26 36 26 H29"/>\n    <circle class="stroke" cx="25" cy="26" r="4"/>\n    <path class="stroke" d="M68 128 L74 146 Q76 152 84 152 H186"/>\n    <path class="stroke" d="M84 152 V157"/>\n    <path class="stroke" d="M176 152 V157"/>\n    <circle cx="84" cy="165" r="8" fill="#809ADD" stroke="#000" stroke-width="1"/>\n    <circle cx="176" cy="165" r="8" fill="#809ADD" stroke="#000" stroke-width="1"/>\n    <path class="stroke spoke" d="M84 160 V170"/>\n    <path class="stroke spoke" d="M176 160 V170"/>\n  </g>\n</svg><h2>Your bag is empty</h2><p>Your next favourite find is waiting.</p><button type="button" id="app-cart-shop" class="app-home-hero-button">Continue shopping</button></div>';
    if (!skipHydration) appCartHydrateItems(items);
    return;
  }
  const subtotal = appCartSubtotal(items);
  const discountAmount = appCartDiscountAmount(items, subtotal);
  const stickyDiscount = document.getElementById('app-cart-sticky-discount');
  const stickyDiscountValue = document.getElementById('app-cart-sticky-discount-value');
  const stickyTotalValue = document.getElementById('app-cart-sticky-total-value');
  const hasFreeDeliveryDiscount = !!(appAppliedDiscount && appAppliedDiscount.type === 'free_shipping');
  if (stickyDiscount) stickyDiscount.hidden = discountAmount <= 0 && !hasFreeDeliveryDiscount;
  if (stickyDiscountValue) stickyDiscountValue.textContent = discountAmount > 0
    ? '-' + appCartFormat(discountAmount)
    : (hasFreeDeliveryDiscount ? 'Free delivery' : '');
  if (stickyTotalValue) stickyTotalValue.textContent = appCartFormat(subtotal);
  const cards = items.map(function(item, index) {
    const quantity = Math.max(1, Number(item.qty) || 1);
    const image = typeof item.thumbnail === 'string' && /^https:\/\//i.test(item.thumbnail) ? item.thumbnail : '';
    const variant = item.color && item.color !== 'Default' ? ' · ' + item.color : '';
    const size = item.size && item.size !== 'OS' ? ' · Size ' + item.size : '';
    const product = appProductCache.get(String(item.productId || '')) || null;
    const badge = product
      ? (Number(product.stock) <= 0
        ? 'Sold out'
        : (String(product.badge || '').trim().toLowerCase() === 'pre-order'
          ? 'Pre-order'
          : ((Number(product.salePrice) > 0 && Number(product.salePrice) < Number(product.price))
            ? 'Sale'
            : (product.badge && !['new','sale','sold out','sold','free delivery'].includes(String(product.badge).toLowerCase())
              ? String(product.badge).trim()
              : 'New'))))
      : '';
    const quantityLeading = quantity <= 1
      ? '<button type="button" class="app-cart-qty-action" data-cart-action="remove" data-index="' + index + '" aria-label="Remove ' + appProductEscape(item.name || 'product') + '"><i class="ph-thin ph-trash" aria-hidden="true"></i></button>'
      : '<button type="button" class="app-cart-qty-action" data-cart-action="minus" data-index="' + index + '" aria-label="Decrease quantity"><i class="ph-thin ph-minus" aria-hidden="true"></i></button>';
    return '<article class="app-cart-item" data-cart-index="' + index + '" data-product-id="' + appProductEscape(item.productId || '') + '" role="button" tabindex="0" aria-label="View product details for ' + appProductEscape(item.name || 'Product') + '">' +
      '<div class="app-cart-item-image">' + (image ? '<img src="' + appProductEscape(image) + '" alt="">' : '') + '</div>' +
      '<div class="app-cart-item-info"><span class="app-cart-item-badge-slot">' + (badge ? '<span class="app-cart-item-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + appProductEscape(badge) + '</span>' : '') + '</span>' +
      '<p class="app-cart-item-brand">' + appProductEscape(appFormatBrandName(item.brand || '')) + '</p>' +
      '<h2>' + appProductEscape(item.name || 'Product') + '</h2><p class="app-cart-item-variant">' + appProductEscape((variant + size).replace(/^ · /, '')) + '</p>' +
      '<div class="app-cart-item-quantity-wrap"><div class="app-cart-item-controls">' + quantityLeading + '<span>' + quantity + '</span><button type="button" class="app-cart-qty-action" data-cart-action="plus" data-index="' + index + '" aria-label="Increase quantity"><i class="ph-thin ph-plus" aria-hidden="true"></i></button></div></div></div>' +
      '<div class="app-cart-item-price' + (Number(item.salePrice) > 0 && Number(item.salePrice) < Number(item.price) ? ' is-sale' : '') + '">' + (Number(item.salePrice) > 0 && Number(item.salePrice) < Number(item.price) ? '<s>' + appCartFormat(Number(item.price) * quantity) + '</s><strong>' + appCartFormat(Number(item.salePrice) * quantity) + '</strong>' : appCartFormat(appCartUnitPrice(item) * quantity)) + '</div></article>';
  }).join('');
  const deliveryBanner = appCartDeliveryBanner(items);
  const discountLabel = appAppliedDiscount && appAppliedDiscount.code
    ? 'Discount (' + appProductEscape(appAppliedDiscount.code) + ')'
    : 'Discount';
  const promoDiscountRow = discountAmount > 0 || hasFreeDeliveryDiscount
    ? '<div class="app-cart-sticky-discount" id="app-cart-sticky-discount"><span>' + discountLabel + '</span><strong id="app-cart-sticky-discount-value">' + (discountAmount > 0 ? '-' + appCartFormat(discountAmount) : 'Free delivery') + '</strong></div>'
    : '<div class="app-cart-sticky-discount" id="app-cart-sticky-discount" hidden><span>Discount</span><strong id="app-cart-sticky-discount-value"></strong></div>';
  const orderSummary = '<section class="app-cart-order-summary"><h2>Order summary</h2>' +
    '<div class="app-cart-order-summary-row"><span>Delivery</span><strong>Calculated at checkout</strong></div>' +
    '</section>';
  const recentSection = '<section class="app-cart-recent" id="app-cart-recent" hidden><h2>Recently viewed</h2><div class="app-cart-recent-track" id="app-cart-recent-track"></div><div class="app-new-in-progress app-cart-recent-progress" id="app-cart-recent-progress" role="progressbar" aria-label="Recently viewed slider position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="app-new-in-progress-fill"></span></div></section>';
  appCartContent.innerHTML = (deliveryBanner ? '<div class="app-cart-delivery-slot" id="app-cart-delivery-slot">' + deliveryBanner + '</div>' : '') +
    '<div class="app-cart-items">' + cards + '</div>' +
    orderSummary +
    appCartPromoHtml() +
    recentSection;
  if (stepper) stepper.hidden = false;
  const stickyCheckout = document.getElementById('app-cart-sticky-checkout');
  if (stickyCheckout) stickyCheckout.hidden = false;
  appCartRenderRecentlyViewed(renderVersion);
  if (!skipHydration) {
    appCartHydrateItems(items).then(function() {
      if (renderVersion === appCartRenderVersion && appCartView && !appCartView.hidden) appRenderCart(true);
    });
  }
}
if (appCartView) {
  appCartView.addEventListener('click', function(event) {
    if (event.target.closest('#app-cart-back')) { appCartClose(false); return; }
    if (event.target.closest('#app-cart-checkout')) { window.location.href = '/checkout'; return; }
  });
}
if (appCartContent) {
  appCartContent.addEventListener('click', function(event) {
    const recentCard = event.target.closest('.app-cart-recent-card[data-product-id]');
    if (recentCard) { appOpenProduct(recentCard.dataset.productId); return; }
    // Open the exact product represented by a cart row. Quantity controls
    // remain independent and must never trigger product navigation.
    const cartProduct = event.target.closest('.app-cart-item[data-product-id]');
    if (cartProduct && !event.target.closest('[data-cart-action]')) {
      appOpenProduct(cartProduct.dataset.productId);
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
    if (event.target.closest('#app-cart-promo-apply')) appCartApplyPromoCode();
    if (event.target.closest('#app-cart-promo-remove')) appCartRemovePromoCode();
  });
  appCartContent.addEventListener('keydown', function(event) {
    const cartProduct = event.target.closest && event.target.closest('.app-cart-item[data-product-id]');
    if (cartProduct && event.target === cartProduct && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      appOpenProduct(cartProduct.dataset.productId);
      return;
    }
    if (event.target && event.target.id === 'app-cart-promo-input' && event.key === 'Enter') {
      event.preventDefault();
      appCartApplyPromoCode();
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
function appAddCurrentProductToBag() {

  if (!appCurrentProduct) return;
  const hasSizes = appProductHasSizes(appCurrentProduct);
  const resolvedSize = hasSizes ? appSelectedSize : 'OS';
  if ((hasSizes && !resolvedSize) || appProductSizeStock(appCurrentProduct, appSelectedVariant, resolvedSize) <= 0) {
    appUpdateProductStickyState();
    return;
  }
  const items = appProductCartItems();
  const existing = items.find(item => item.productId === appCurrentProduct.id && item.size === resolvedSize && Number(item.variantIndex || 0) === appSelectedVariant);
  if (existing) existing.qty = (Number(existing.qty) || 0) + appProductQuantity;
  else {
    const variant = (appCurrentProduct.variants || [])[appSelectedVariant] || {};
    items.push({
      productId:appCurrentProduct.id,
      vendorId:appCurrentProduct.vendorId || 'vendor-janedore',
      variantIndex:appSelectedVariant,
      size:resolvedSize,
      qty:appProductQuantity,
      name:appCurrentProduct.name || appCurrentProduct.title || '',
      brand:appCurrentProduct.brand || '',
      price:appCurrentProduct.price,
      salePrice:appCurrentProduct.salePrice,
      color:variant.color || variant.colour || 'Default',
      thumbnail:appGalleryImages.find((url,index) => appGalleryOwners[index] === appSelectedVariant) || appGalleryImages[0] || appCurrentProduct.imageUrl || ''
    });
  }
  localStorage.setItem('janedore_cart',JSON.stringify(items));
  appCartNeedsRender = true;
  appUpdateCartIndicator();
  appShowAddedToast('Added to bag', 'ph-check-circle', 'cart');
  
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
  if (document.getElementById('app-qr-scan-view') && !document.getElementById('app-qr-scan-view').hidden) { appCloseQRScan(true); return; }
  if (appCartView && !appCartView.hidden) { appCartClose(true); return; }

  const collectionPage = document.getElementById('app-shop-page');
  if (event.state && event.state.appCollection) {
    // Back/Forward between collection pills restores the exact parent and active category.
    if (!collectionPage || collectionPage.hidden) {
      appOpenHomeCollection(event.state.category || 'all', false);
    }
    appShopRestorePillState(event.state.category || 'all', event.state.activeCategory || event.state.category || 'all', false);
    return;
  }
  if (collectionPage && !collectionPage.hidden && appCollectionReturn) {
    // Browser Back and the collection's own arrow share this return path.
    appRestoreCollectionReturn();
    return;
  }

  if (location.hash.startsWith('#product/')) appOpenProduct(decodeURIComponent(location.hash.slice(9)),false);
  else if (appProductView && !appProductView.hidden) appProductClose();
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
      window.location.assign('/brands/' + encodeURIComponent(brandSlug));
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
  const barcode = String(value || '').replace(/\\s+/g, '').trim();
  if (!/^\\d{8,14}$/.test(barcode)) {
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
async function appQRStartCamera() {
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
    status.textContent = 'Camera access requires a secure connection (HTTPS) and a supported browser.';
    return;
  }
  if (!window.ZXingBrowser || !window.ZXingBrowser.BrowserMultiFormatReader) {
    frame.classList.add('has-error');
    status.textContent = 'The scanner could not load. Check your internet connection and try again.';
    return;
  }
  try {
    appQRReader = appQRReader || new window.ZXingBrowser.BrowserMultiFormatReader();
    appQRScanActive = true;
    status.textContent = 'Point your camera at a brand QR code or product barcode.';
    const controls = await appQRReader.decodeFromVideoDevice(undefined, video, (decoded, error, controls) => {
      if (controls && !appQRReaderControls) appQRReaderControls = controls;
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
    frame.classList.add('has-error');
    if (error && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError')) {
      status.textContent = 'Camera permission was denied. Allow camera access in your browser or device settings, then try again.';
    } else if (error && error.name === 'NotFoundError') {
      status.textContent = 'No camera was found on this device.';
    } else if (error && error.name === 'NotReadableError') {
      status.textContent = 'The camera is already in use by another app. Close it and try again.';
    } else {
      status.textContent = 'The camera could not be started. Please check your camera settings and try again.';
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
  if (!fromHistory && location.hash === '#scan-qr') history.replaceState(null, '', location.pathname + location.search);
  appUpdateHeaderTitle(appActiveTab);
}
document.addEventListener('click', event => {
  if (event.target.closest('.app-search-qr-trigger')) { event.preventDefault(); appOpenQRScan(); return; }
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

// End customer scanner.

// Warm the full All Products catalogue as soon as the app script starts.
// This runs behind the welcome screen and shares the same in-flight request
// when the customer opens Shop Now, so the collection is ready on arrival.
appShopLoadProducts();
appUpdateCartIndicator();
if (location.hash.startsWith('#product/')) appOpenProduct(decodeURIComponent(location.hash.slice(9)),false);
, 'i');
    const shortened = name.replace(pattern, '').trim();
    if (shortened && shortened.length < name.length) return shortened;
  }
  return name;
}

function appShopBaseProducts() {
  const selectedCategory = String(appHomeSelectedCategory || 'all').toLowerCase();
  const taxonomy = window.JDTaxonomy;
  return appShopProducts.filter(product => {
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
    history.pushState({appCollection:true,category:appHomeSelectedCategory,activeCategory:appShopPillActiveCategory}, '', location.pathname + location.search + '#collection/' + encodeURIComponent(appHomeSelectedCategory) + '/' + encodeURIComponent(appShopPillActiveCategory));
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
function appShopRenderProducts() {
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
      '<div class="app-new-in-name">' + appProductEscape(product.name || product.title || 'Product') + '</div>' +
      '<div class="app-new-in-price">' + price + '</div></article>';
  }).join('');
}
const appShopPillBar = document.querySelector('.app-shop-pill-bar');
if (appShopPillBar) {
  appShopPillBar.addEventListener('click', event => {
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
    if(attr==='sort')appShopRefineSortDraft=value;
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
  appShopRefineSortDraft='featured';appShopRefineRenderChoices(appShopBaseProducts());
});
document.getElementById('app-refine-apply')?.addEventListener('click',()=>{
  appShopRefineFilters={...appShopRefineDraft,brands:[...appShopRefineDraft.brands],sizes:[...appShopRefineDraft.sizes],colours:[...appShopRefineDraft.colours],materials:[...(appShopRefineDraft.materials||[])]};
  appShopSortMode=appShopRefineSortDraft;appShopBrandFilter='all';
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
}
async function appShopLoadProducts() {
  if (appShopLoaded) { appShopRenderProducts(); return; }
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
// Homepage Shop Now buttons open the matching collection in the shared shop view.
document.querySelector('[data-view="Home"]')?.addEventListener('click', event => {
  const button = event.target.closest('.app-home-shop-now');
  if (!button) return;
  appOpenHomeCollection(button.dataset.homeCollection || 'all');
});

// Load the shared active product catalogue so each discovered brand can show its own products.
appShopLoadProducts();
function appOpenHomeCollection(category, pushHistory = true) {
  appHomeSelectedCategory = category || 'all';
  appShopPillActiveCategory = appHomeSelectedCategory;
  appShopSubcategoryFilter = 'all';
  appShopBrandFilter = 'all';
  appShopSortMode = 'featured';
  const collectionName = document.getElementById('app-shop-collection-name');
  if (collectionName) {
    const key = String(appHomeSelectedCategory).toLowerCase();
    const labels = {'all':'all products','new-in':'new in','sale':'sale','gift-cards':'gift cards','parfum':'fragrances','jewelry':'jewellery'};
    const label = labels[key] || (window.JDTaxonomy ? window.JDTaxonomy.label(key) : key.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()));
    collectionName.textContent = label;
    const searchHint = collectionName.closest('.app-shop-search-hint');
    if (searchHint) searchHint.setAttribute('aria-label', 'Search ' + label);
  }
  if (appProductView && !appProductView.hidden) appProductView.hidden = true;
  appSaveCurrentTabMemory();
  const sourceMemory = appTabMemories.get(appActiveTab) || appDefaultTabMemory();
  appCollectionReturn = {
    tabName: appActiveTab,
    memory: {...sourceMemory}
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
  appTabMemories.set(appActiveTab,tabMemory);
  appPersistScrollMemories();
  if (pushHistory) {
    history.pushState(
      {appCollection:true, category:appHomeSelectedCategory, activeCategory:appShopPillActiveCategory},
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
  if (history.state && history.state.appCollection) {
    history.back();
    return;
  }
  appRestoreCollectionReturn();
});

// Every Shop tile opens the shared collection screen with its own filter.
// Brands keeps its existing A–Z directory destination.
document.querySelector('.app-shop-category-grid')?.addEventListener('click', event => {
  const tile = event.target.closest('.app-shop-category-tile, .app-shop-sale-tile, .app-shop-scent-tile, .app-shop-gift-cards');
  if (!tile) return;
  if (tile.classList.contains('app-shop-brands-tile')) return;
  const label = tile.querySelector('span')?.textContent?.trim() || tile.textContent.trim();
  const key = ({
    'New In':'new-in',
    'Women':'women',
    'Men':'men',
    'Kids':'kids',
    'Homeware':'homeware',
    'Shoes':'shoes',
    'Bags':'bags',
    'Accessories':'accessories',
    'Jewellery':'jewelry',
    'Beauty':'beauty',
    'Fragrances':'parfum',
    'Lifestyle':'lifestyle',
    'Activewear':'activewear',
    'Streetwear':'streetwear',
    'Sale':'sale',
    'Gift Cards':'gift-cards'
  })[label];
  if (!key) return;
  event.preventDefault();
  appOpenHomeCollection(key);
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

document.getElementById('app-product-search-back')?.addEventListener('click', appProductClose);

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
  return String(value == null ? '' : value).trim().toLowerCase()
    .replace(/(^|[\\s&'-])([a-z])/g, (_, separator, letter) => separator + letter.toUpperCase());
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
  document.querySelectorAll('.app-header-cart-count,.app-product-cart-count,.nav-cart-count').forEach(badge => {
    badge.textContent = count > 9 ? '9+' : String(count);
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
let appProductLastScrollY = 0;
window.addEventListener('scroll', () => {
  if (!document.body.classList.contains('app-product-open')) {
    document.body.classList.remove('app-product-nav-hidden');
    return;
  }
  const currentY = Math.max(0, window.scrollY || 0);
  const movement = currentY - appProductLastScrollY;
  if (movement > 5 && currentY > 12) document.body.classList.add('app-product-nav-hidden');
  else if (movement < -5) document.body.classList.remove('app-product-nav-hidden');
  appProductLastScrollY = currentY;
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
    tabMemory.collectionScrollY = appCollectionMemory.scrollY || 0;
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
    appRestoreScrollPosition(appCollectionMemory.scrollY || 0);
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
  const collectionPage = document.getElementById('app-shop-page');
  appProductReturnToCollection = !openedFromCart && !!(collectionPage && !collectionPage.hidden);
  if (!openedFromCart && appActiveTab) {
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
  if (pushHistory) history.pushState({appProductId:id}, '', '#product/' + encodeURIComponent(id));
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
    document.getElementById('app-product-shipping').textContent = product.shippingReturns || 'Please see the delivery and returns information at checkout.';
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
  document.getElementById('app-product-shipping').textContent = product.shippingReturns || 'Please see the delivery and returns information at checkout.';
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
    suggestedTrack.innerHTML = suggested.map(item => {
      const regularPrice = Number(item.price) || 0;
      const salePrice = item.salePrice == null || item.salePrice === '' ? NaN : Number(item.salePrice);
      const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regularPrice;
      const stock = Number(item.stock);
      const badge = stock <= 0
        ? 'Sold out'
        : (String(item.badge || '').trim().toLowerCase() === 'pre-order'
          ? 'Pre-order'
          : sale
            ? 'Sale'
            : (item.badge && !['new','sale','sold out','sold','free delivery'].includes(String(item.badge).toLowerCase())
              ? String(item.badge).trim()
              : 'New'));
      const price = sale
        ? '<span class="app-new-in-sale-price">R' + appProductEscape(appFormatPriceAmount(salePrice)) + '</span><span class="app-new-in-old-price">R' + appProductEscape(appFormatPriceAmount(regularPrice)) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regularPrice, salePrice) + '</span>'
        : '<span>R' + appProductEscape(appFormatPriceAmount(regularPrice)) + '</span>';
      const image = appProductImages(item)[0] || item.imageUrl || '';
      return '<article class="app-new-in-card' + (stock <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + appProductEscape(item.id) + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(item.name || item.title || 'Product') + '">' +
        '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + appProductEscape(badge) + '</span>' : '') + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(item.name || item.title || 'Product') + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
        '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(item.brand || item.vendorName || '')) + '</div>' +
        '<div class="app-new-in-name">' + appProductEscape(item.name || item.title || 'Product') + '</div>' +
        '<div class="app-new-in-price">' + price + '</div>' +
      '</article>';
    }).join('');
    suggestedSection.hidden = false;
    appBindSliderProgress(suggestedTrack, document.getElementById('app-product-related-progress'));
  } else {
    suggestedSection.hidden = true;
    suggestedTrack.innerHTML = '';
  }
  const homewareStyle = document.getElementById('app-product-homeware-style');
  if (homewareStyle) {
    // Admin saves the selected taxonomy category as product.category.
    // Resolve its parent department through the same shared taxonomy used by Admin.
    const categorySlug = String(product.category || '').trim();
    const isHomewareProduct = !!(
      window.JDTaxonomy &&
      window.JDTaxonomy.departmentOf(categorySlug) === 'homeware'
    );
    homewareStyle.hidden = !isHomewareProduct;
    homewareStyle.innerHTML = isHomewareProduct ?
      '<div class="app-new-in-heading"><h2 id="app-product-homeware-style-title">Style the space</h2><p class="app-new-in-name">A few pieces to bring your space together.</p></div>' +
      '<div class="app-category-style-editorial" role="img" aria-label="Homeware editorial image placeholder"></div>' +
      '<div class="app-category-style-grid" aria-label="Four homeware product placeholders">' +
        '<div class="app-category-style-card" aria-hidden="true"><div class="app-category-style-card-image"></div></div>'.repeat(4) +
      '</div>' : '';
  }
  const accessoriesStyle = document.getElementById('app-product-accessories-style');
  if (accessoriesStyle) {
    // Use the Admin taxonomy category slug to decide whether this product
    // belongs to the Accessories department.
    const categorySlug = String(product.category || '').trim();
    const isAccessoriesProduct = !!(
      window.JDTaxonomy &&
      window.JDTaxonomy.departmentOf(categorySlug) === 'accessories'
    );
    accessoriesStyle.hidden = !isAccessoriesProduct;
    accessoriesStyle.innerHTML = isAccessoriesProduct ?
      '<div class="app-new-in-heading"><h2 id="app-product-accessories-style-title">Ways to style</h2><p class="app-new-in-name">A few pieces to finish the look.</p></div>' +
      '<div class="app-category-style-editorial" role="img" aria-label="Accessories editorial image placeholder"></div>' +
      '<div class="app-category-style-grid" aria-label="Four accessories product placeholders">' +
        '<div class="app-category-style-card" aria-hidden="true"><div class="app-category-style-card-image"></div></div>'.repeat(4) +
      '</div>' : '';
  }
  const frequentlyBoughtTrack = document.getElementById('app-product-frequently-bought-track');
  const frequentlyBoughtProgress = document.getElementById('app-product-frequently-bought-progress');
  if (frequentlyBoughtTrack) {
    // Keep the section visible before purchase-history data exists, using the same
    // neutral product-card placeholders as the app's other product sliders.
    frequentlyBoughtTrack.innerHTML =
      '<article class="app-new-in-card app-new-in-loading" aria-hidden="true"><div class="app-new-in-image"></div><div class="app-new-in-skeleton app-new-in-brand"></div><div class="app-new-in-skeleton app-new-in-name"></div><div class="app-new-in-skeleton app-new-in-price"></div></article>'.repeat(4);
    appBindSliderProgress(frequentlyBoughtTrack, frequentlyBoughtProgress);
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

function appUpdateProductImageWishlist() {
  const button = document.getElementById('app-product-wishlist');
  if (!button) return;
  const productId = appCurrentProduct && appCurrentProduct.id ? String(appCurrentProduct.id) : '';
  const active = !!productId && appWishlistProductIds.has(productId);
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', active ? 'Remove from favorites' : 'Add to favorites');
  const icon = button.querySelector('i');
  if (icon) icon.className = active ? 'ph-thin ph-heart-straight' : 'ph-thin ph-heart-straight';
}


/* APP BAG — shares cart and discount storage with the website. */
const appCartView = document.getElementById('app-cart-view');
const appCartContent = document.getElementById('app-cart-content');
let appCartReturnTab = 'Home';
let appCartRenderVersion = 0;
let appCartNeedsRender = true;
let appCartPromoFeedback = null;
let appCartPromoPending = false;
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
      if (item.price == null && product.price != null) { item.price = product.price; changed = true; }
      if (item.salePrice == null && product.salePrice != null) { item.salePrice = product.salePrice; changed = true; }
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
    group.brand = group.brands.join(' & ');
    group.free = freeByCode || reached;
    group.remaining = group.eligible && !reached && !freeByCode ? group.minimum - group.subtotal : 0;
    return group;
  });
}
function appCartDeliveryBanner(items) {
  const shipments = appCartGetShipments(items);
  if (!shipments.length) return '';
  if (appAppliedDiscount && appAppliedDiscount.type === 'free_shipping') {
    return '<div class="app-cart-delivery-banner is-free"><i class="ph-thin ph-truck" aria-hidden="true"></i><div class="app-cart-delivery-copy"><p>Your discount code includes free delivery.</p><div class="app-cart-delivery-track"><span style="width:100%"></span></div></div></div>';
  }
  const eligible = shipments.filter(function(group) { return group.eligible; });
  const pending = eligible.find(function(group) { return group.remaining > 0; });
  if (pending) {
    const progress = Math.max(0, Math.min(100, pending.subtotal / pending.minimum * 100));
    return '<div class="app-cart-delivery-banner"><i class="ph-thin ph-truck" aria-hidden="true"></i><div class="app-cart-delivery-copy"><p>Add <strong>' + appProductEscape(appCartFormat(pending.remaining)) + '</strong> more from <strong>' + appProductEscape(pending.brand) + '</strong> to get free delivery.</p><div class="app-cart-delivery-track"><span style="width:' + progress + '%"></span></div></div></div>';
  }
  const free = eligible.filter(function(group) { return group.free; });
  if (!free.length) return '';
  const allPackagesFree = free.length === shipments.length;
  const brands = free.map(function(group) { return group.brand; }).join(' and ');
  const message = allPackagesFree ? 'Your order qualifies for free delivery.' : 'Your ' + appProductEscape(brands) + ' items qualify for free delivery.';
  return '<div class="app-cart-delivery-banner is-free"><i class="ph-thin ph-truck" aria-hidden="true"></i><div class="app-cart-delivery-copy"><p>' + message + '</p><div class="app-cart-delivery-track"><span style="width:100%"></span></div></div></div>';
}
function appCartPromoHtml() {
  const inputRow = '<div class="app-cart-promo-row"><input id="app-cart-promo-input" type="text" placeholder="Enter code" autocomplete="off" autocapitalize="off" aria-label="Discount code"' + (appCartPromoPending ? ' disabled' : '') + '><button type="button" id="app-cart-promo-apply"' + (appCartPromoPending ? ' disabled aria-busy="true"' : '') + '>' + (appCartPromoPending ? 'Applying…' : 'Apply') + '</button></div>';
  const feedback = appCartPromoFeedback && !(appAppliedDiscount && appCartPromoFeedback.type === 'success')
    ? '<p class="app-cart-promo-message ' + appProductEscape(appCartPromoFeedback.type) + '" role="status">' + appProductEscape(appCartPromoFeedback.message) + '</p>'
    : '';
  return '<section class="app-cart-promo"><h2>Apply a code</h2>' + inputRow + feedback + '</section>';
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
      const regularPrice = Number(product.price) || 0;
      const salePrice = product.salePrice == null || product.salePrice === '' ? NaN : Number(product.salePrice);
      const sale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < regularPrice;
      const badge = Number(product.stock) <= 0
        ? 'Sold out'
        : (String(product.badge || '').trim().toLowerCase() === 'pre-order'
          ? 'Pre-order'
          : sale
            ? 'Sale'
            : (product.badge && !['new','sale','sold out','sold','free delivery'].includes(String(product.badge).toLowerCase())
              ? String(product.badge).trim()
              : 'New'));
      const price = sale
        ? '<span class="app-new-in-sale-price">R' + appFormatPriceAmount(salePrice) + '</span><span class="app-new-in-old-price">R' + appFormatPriceAmount(regularPrice) + '</span><span class="app-discount-percentage">' + appDiscountPercentage(regularPrice, salePrice) + '</span>'
        : '<span>R' + appFormatPriceAmount(regularPrice) + '</span>';
      const image = appProductImages(product)[0] || product.imageUrl || '';
      return '<article class="app-new-in-card' + (Number(product.stock) <= 0 ? ' is-sold-out' : '') + '" data-product-id="' + appProductEscape(product.id || '') + '" role="button" tabindex="0" aria-label="View ' + appProductEscape(product.name || product.title || 'Product') + '">' +
        '<div class="app-new-in-image">' + (badge ? '<span class="app-new-in-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + appProductEscape(badge) + '</span>' : '') + (image ? '<img src="' + appProductEscape(image) + '" alt="' + appProductEscape(product.name || product.title || 'Product') + '" loading="lazy">' : '') + '<button class="app-new-in-wishlist" type="button" aria-label="Add to favorites" aria-pressed="false"><i class="ph-thin ph-heart-straight" aria-hidden="true"></i></button></div>' +
        '<div class="app-new-in-brand">' + appProductEscape(appFormatBrandName(product.brand || '')) + '</div>' +
        '<div class="app-new-in-name">' + appProductEscape(product.name || product.title || 'Product') + '</div>' +
        '<div class="app-new-in-price">' + price + '</div>' +
      '</article>';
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
  const alreadyOpen = !appCartView.hidden;
  if (!alreadyOpen) {
    const selected = navItems.find(function(item) { return item.classList.contains('selected') && item.dataset.tab !== 'Cart'; });
    appCartReturnTab = selected ? selected.dataset.tab : appActiveTab || 'Home';
  }
  appProductView.hidden = true;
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
  document.body.classList.remove('app-product-open');
  document.body.classList.add('app-cart-open');
  // The cart can reopen without a render, so always sync the empty-state
  // navigation state from the live cart contents on every open.
  document.body.classList.toggle('app-cart-empty-state', appProductCartItems().length === 0);
  appCartView.hidden = false;
  // Keep the existing cart DOM when returning from another tab. Only rebuild
  // it when the cart contents have actually changed or it has never rendered.
  if (appCartNeedsRender) appRenderCart();
  window.scrollTo({top:0,behavior:'instant'});
  if (!alreadyOpen && location.hash !== '#bag') history.pushState({appCart:true}, '', location.pathname + location.search + '#bag');
}
function appCartClose(fromHistory) {
  if (!appCartView || appCartView.hidden) return;
  appCartView.hidden = true;
  document.body.classList.remove('app-cart-open', 'app-cart-empty-state');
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
function appRenderCart(skipHydration) {
  if (!appCartContent) return;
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
    appCartContent.innerHTML = '<div class="app-cart-empty"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200" width="220" height="200" role="img" aria-label="Empty cart">\n  <style>\n    .stroke { stroke: #000; stroke-width: 1; stroke-linecap: round; stroke-linejoin: round; fill: none; }\n    #cart { animation: roll 4s ease-in-out infinite; }\n    .spoke { transform-box: fill-box; transform-origin: center; animation: spin 4s ease-in-out infinite; }\n    #ghost { animation: drop 4s ease-in infinite; opacity: 0; }\n    @keyframes roll {\n      0%, 100% { transform: translateX(0); }\n      25% { transform: translateX(8px); }\n      75% { transform: translateX(-8px); }\n    }\n    @keyframes spin {\n      0%, 100% { transform: rotate(0deg); }\n      25% { transform: rotate(57deg); }\n      75% { transform: rotate(-57deg); }\n    }\n    @keyframes drop {\n      0% { transform: translateY(0); opacity: 0; }\n      15% { transform: translateY(0); opacity: 1; }\n      55% { transform: translateY(74px); opacity: 1; }\n      70% { transform: translateY(74px); opacity: 0; }\n      100% { transform: translateY(0); opacity: 0; }\n    }\n    @media (prefers-reduced-motion: reduce) {\n      #cart, .spoke, #ghost { animation: none; }\n    }\n  </style>\n  <g id="cart">\n\n    <path d="M52 62 H200 L186 128 H68 Z" fill="#E0EBFF"/>\n    <rect id="ghost" x="113" y="14" width="26" height="26" rx="3" fill="none" stroke="#809ADD" stroke-width="1" stroke-dasharray="4 4" stroke-linecap="round"/>\n    <path class="stroke" d="M89 62 L97.5 128"/>\n    <path class="stroke" d="M126 62 L127 128"/>\n    <path class="stroke" d="M163 62 L156.5 128"/>\n    <path class="stroke" d="M57.3 84 H195.3"/>\n    <path class="stroke" d="M62.7 106 H190.7"/>\n    <path class="stroke" d="M52 62 H200 L186 128 H68 Z"/>\n    <path class="stroke" d="M52 62 L42 30 Q41 26 36 26 H29"/>\n    <circle class="stroke" cx="25" cy="26" r="4"/>\n    <path class="stroke" d="M68 128 L74 146 Q76 152 84 152 H186"/>\n    <path class="stroke" d="M84 152 V157"/>\n    <path class="stroke" d="M176 152 V157"/>\n    <circle cx="84" cy="165" r="8" fill="#809ADD" stroke="#000" stroke-width="1"/>\n    <circle cx="176" cy="165" r="8" fill="#809ADD" stroke="#000" stroke-width="1"/>\n    <path class="stroke spoke" d="M84 160 V170"/>\n    <path class="stroke spoke" d="M176 160 V170"/>\n  </g>\n</svg><h2>Your bag is empty</h2><p>Your next favourite find is waiting.</p><button type="button" id="app-cart-shop" class="app-home-hero-button">Continue shopping</button></div>';
    if (!skipHydration) appCartHydrateItems(items);
    return;
  }
  const subtotal = appCartSubtotal(items);
  const discountAmount = appCartDiscountAmount(items, subtotal);
  const stickyDiscount = document.getElementById('app-cart-sticky-discount');
  const stickyDiscountValue = document.getElementById('app-cart-sticky-discount-value');
  const stickyTotalValue = document.getElementById('app-cart-sticky-total-value');
  const hasFreeDeliveryDiscount = !!(appAppliedDiscount && appAppliedDiscount.type === 'free_shipping');
  if (stickyDiscount) stickyDiscount.hidden = discountAmount <= 0 && !hasFreeDeliveryDiscount;
  if (stickyDiscountValue) stickyDiscountValue.textContent = discountAmount > 0
    ? '-' + appCartFormat(discountAmount)
    : (hasFreeDeliveryDiscount ? 'Free delivery' : '');
  if (stickyTotalValue) stickyTotalValue.textContent = appCartFormat(subtotal);
  const cards = items.map(function(item, index) {
    const quantity = Math.max(1, Number(item.qty) || 1);
    const image = typeof item.thumbnail === 'string' && /^https:\/\//i.test(item.thumbnail) ? item.thumbnail : '';
    const variant = item.color && item.color !== 'Default' ? ' · ' + item.color : '';
    const size = item.size && item.size !== 'OS' ? ' · Size ' + item.size : '';
    const product = appProductCache.get(String(item.productId || '')) || null;
    const badge = product
      ? (Number(product.stock) <= 0
        ? 'Sold out'
        : (String(product.badge || '').trim().toLowerCase() === 'pre-order'
          ? 'Pre-order'
          : ((Number(product.salePrice) > 0 && Number(product.salePrice) < Number(product.price))
            ? 'Sale'
            : (product.badge && !['new','sale','sold out','sold','free delivery'].includes(String(product.badge).toLowerCase())
              ? String(product.badge).trim()
              : 'New'))))
      : '';
    const quantityLeading = quantity <= 1
      ? '<button type="button" class="app-cart-qty-action" data-cart-action="remove" data-index="' + index + '" aria-label="Remove ' + appProductEscape(item.name || 'product') + '"><i class="ph-thin ph-trash" aria-hidden="true"></i></button>'
      : '<button type="button" class="app-cart-qty-action" data-cart-action="minus" data-index="' + index + '" aria-label="Decrease quantity"><i class="ph-thin ph-minus" aria-hidden="true"></i></button>';
    return '<article class="app-cart-item" data-cart-index="' + index + '" data-product-id="' + appProductEscape(item.productId || '') + '" role="button" tabindex="0" aria-label="View product details for ' + appProductEscape(item.name || 'Product') + '">' +
      '<div class="app-cart-item-image">' + (image ? '<img src="' + appProductEscape(image) + '" alt="">' : '') + '</div>' +
      '<div class="app-cart-item-info"><span class="app-cart-item-badge-slot">' + (badge ? '<span class="app-cart-item-badge' + (badge === 'Sale' ? ' is-sale' : '') + '">' + appProductEscape(badge) + '</span>' : '') + '</span>' +
      '<p class="app-cart-item-brand">' + appProductEscape(appFormatBrandName(item.brand || '')) + '</p>' +
      '<h2>' + appProductEscape(item.name || 'Product') + '</h2><p class="app-cart-item-variant">' + appProductEscape((variant + size).replace(/^ · /, '')) + '</p>' +
      '<div class="app-cart-item-quantity-wrap"><div class="app-cart-item-controls">' + quantityLeading + '<span>' + quantity + '</span><button type="button" class="app-cart-qty-action" data-cart-action="plus" data-index="' + index + '" aria-label="Increase quantity"><i class="ph-thin ph-plus" aria-hidden="true"></i></button></div></div></div>' +
      '<div class="app-cart-item-price' + (Number(item.salePrice) > 0 && Number(item.salePrice) < Number(item.price) ? ' is-sale' : '') + '">' + (Number(item.salePrice) > 0 && Number(item.salePrice) < Number(item.price) ? '<s>' + appCartFormat(Number(item.price) * quantity) + '</s><strong>' + appCartFormat(Number(item.salePrice) * quantity) + '</strong>' : appCartFormat(appCartUnitPrice(item) * quantity)) + '</div></article>';
  }).join('');
  const deliveryBanner = appCartDeliveryBanner(items);
  const discountLabel = appAppliedDiscount && appAppliedDiscount.code
    ? 'Discount (' + appProductEscape(appAppliedDiscount.code) + ')'
    : 'Discount';
  const promoDiscountRow = discountAmount > 0 || hasFreeDeliveryDiscount
    ? '<div class="app-cart-sticky-discount" id="app-cart-sticky-discount"><span>' + discountLabel + '</span><strong id="app-cart-sticky-discount-value">' + (discountAmount > 0 ? '-' + appCartFormat(discountAmount) : 'Free delivery') + '</strong></div>'
    : '<div class="app-cart-sticky-discount" id="app-cart-sticky-discount" hidden><span>Discount</span><strong id="app-cart-sticky-discount-value"></strong></div>';
  const orderSummary = '<section class="app-cart-order-summary"><h2>Order summary</h2>' +
    '<div class="app-cart-order-summary-row"><span>Delivery</span><strong>Calculated at checkout</strong></div>' +
    '</section>';
  const recentSection = '<section class="app-cart-recent" id="app-cart-recent" hidden><h2>Recently viewed</h2><div class="app-cart-recent-track" id="app-cart-recent-track"></div><div class="app-new-in-progress app-cart-recent-progress" id="app-cart-recent-progress" role="progressbar" aria-label="Recently viewed slider position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="app-new-in-progress-fill"></span></div></section>';
  appCartContent.innerHTML = (deliveryBanner ? '<div class="app-cart-delivery-slot" id="app-cart-delivery-slot">' + deliveryBanner + '</div>' : '') +
    '<div class="app-cart-items">' + cards + '</div>' +
    orderSummary +
    appCartPromoHtml() +
    recentSection;
  if (stepper) stepper.hidden = false;
  const stickyCheckout = document.getElementById('app-cart-sticky-checkout');
  if (stickyCheckout) stickyCheckout.hidden = false;
  appCartRenderRecentlyViewed(renderVersion);
  if (!skipHydration) {
    appCartHydrateItems(items).then(function() {
      if (renderVersion === appCartRenderVersion && appCartView && !appCartView.hidden) appRenderCart(true);
    });
  }
}
if (appCartView) {
  appCartView.addEventListener('click', function(event) {
    if (event.target.closest('#app-cart-back')) { appCartClose(false); return; }
    if (event.target.closest('#app-cart-checkout')) { window.location.href = '/checkout'; return; }
  });
}
if (appCartContent) {
  appCartContent.addEventListener('click', function(event) {
    const recentCard = event.target.closest('.app-cart-recent-card[data-product-id]');
    if (recentCard) { appOpenProduct(recentCard.dataset.productId); return; }
    // Open the exact product represented by a cart row. Quantity controls
    // remain independent and must never trigger product navigation.
    const cartProduct = event.target.closest('.app-cart-item[data-product-id]');
    if (cartProduct && !event.target.closest('[data-cart-action]')) {
      appOpenProduct(cartProduct.dataset.productId);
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
    if (event.target.closest('#app-cart-promo-apply')) appCartApplyPromoCode();
    if (event.target.closest('#app-cart-promo-remove')) appCartRemovePromoCode();
  });
  appCartContent.addEventListener('keydown', function(event) {
    const cartProduct = event.target.closest && event.target.closest('.app-cart-item[data-product-id]');
    if (cartProduct && event.target === cartProduct && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      appOpenProduct(cartProduct.dataset.productId);
      return;
    }
    if (event.target && event.target.id === 'app-cart-promo-input' && event.key === 'Enter') {
      event.preventDefault();
      appCartApplyPromoCode();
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
function appAddCurrentProductToBag() {

  if (!appCurrentProduct) return;
  const hasSizes = appProductHasSizes(appCurrentProduct);
  const resolvedSize = hasSizes ? appSelectedSize : 'OS';
  if ((hasSizes && !resolvedSize) || appProductSizeStock(appCurrentProduct, appSelectedVariant, resolvedSize) <= 0) {
    appUpdateProductStickyState();
    return;
  }
  const items = appProductCartItems();
  const existing = items.find(item => item.productId === appCurrentProduct.id && item.size === resolvedSize && Number(item.variantIndex || 0) === appSelectedVariant);
  if (existing) existing.qty = (Number(existing.qty) || 0) + appProductQuantity;
  else {
    const variant = (appCurrentProduct.variants || [])[appSelectedVariant] || {};
    items.push({
      productId:appCurrentProduct.id,
      vendorId:appCurrentProduct.vendorId || 'vendor-janedore',
      variantIndex:appSelectedVariant,
      size:resolvedSize,
      qty:appProductQuantity,
      name:appCurrentProduct.name || appCurrentProduct.title || '',
      brand:appCurrentProduct.brand || '',
      price:appCurrentProduct.price,
      salePrice:appCurrentProduct.salePrice,
      color:variant.color || variant.colour || 'Default',
      thumbnail:appGalleryImages.find((url,index) => appGalleryOwners[index] === appSelectedVariant) || appGalleryImages[0] || appCurrentProduct.imageUrl || ''
    });
  }
  localStorage.setItem('janedore_cart',JSON.stringify(items));
  appCartNeedsRender = true;
  appUpdateCartIndicator();
  appShowAddedToast('Added to bag', 'ph-check-circle', 'cart');
  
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
  if (document.getElementById('app-qr-scan-view') && !document.getElementById('app-qr-scan-view').hidden) { appCloseQRScan(true); return; }
  if (appCartView && !appCartView.hidden) { appCartClose(true); return; }

  const collectionPage = document.getElementById('app-shop-page');
  if (event.state && event.state.appCollection) {
    // Back/Forward between collection pills restores the exact parent and active category.
    if (!collectionPage || collectionPage.hidden) {
      appOpenHomeCollection(event.state.category || 'all', false);
    }
    appShopRestorePillState(event.state.category || 'all', event.state.activeCategory || event.state.category || 'all', false);
    return;
  }
  if (collectionPage && !collectionPage.hidden && appCollectionReturn) {
    // Browser Back and the collection's own arrow share this return path.
    appRestoreCollectionReturn();
    return;
  }

  if (location.hash.startsWith('#product/')) appOpenProduct(decodeURIComponent(location.hash.slice(9)),false);
  else if (appProductView && !appProductView.hidden) appProductClose();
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
      window.location.assign('/brands/' + encodeURIComponent(brandSlug));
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
  const barcode = String(value || '').replace(/\\s+/g, '').trim();
  if (!/^\\d{8,14}$/.test(barcode)) {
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
async function appQRStartCamera() {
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
    status.textContent = 'Camera access requires a secure connection (HTTPS) and a supported browser.';
    return;
  }
  if (!window.ZXingBrowser || !window.ZXingBrowser.BrowserMultiFormatReader) {
    frame.classList.add('has-error');
    status.textContent = 'The scanner could not load. Check your internet connection and try again.';
    return;
  }
  try {
    appQRReader = appQRReader || new window.ZXingBrowser.BrowserMultiFormatReader();
    appQRScanActive = true;
    status.textContent = 'Point your camera at a brand QR code or product barcode.';
    const controls = await appQRReader.decodeFromVideoDevice(undefined, video, (decoded, error, controls) => {
      if (controls && !appQRReaderControls) appQRReaderControls = controls;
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
    frame.classList.add('has-error');
    if (error && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError')) {
      status.textContent = 'Camera permission was denied. Allow camera access in your browser or device settings, then try again.';
    } else if (error && error.name === 'NotFoundError') {
      status.textContent = 'No camera was found on this device.';
    } else if (error && error.name === 'NotReadableError') {
      status.textContent = 'The camera is already in use by another app. Close it and try again.';
    } else {
      status.textContent = 'The camera could not be started. Please check your camera settings and try again.';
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
  if (!fromHistory && location.hash === '#scan-qr') history.replaceState(null, '', location.pathname + location.search);
  appUpdateHeaderTitle(appActiveTab);
}
document.addEventListener('click', event => {
  if (event.target.closest('.app-search-qr-trigger')) { event.preventDefault(); appOpenQRScan(); return; }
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

// End customer scanner.

// Warm the full All Products catalogue as soon as the app script starts.
// This runs behind the welcome screen and shares the same in-flight request
// when the customer opens Shop Now, so the collection is ready on arrival.
appShopLoadProducts();
appUpdateCartIndicator();
if (location.hash.startsWith('#product/')) appOpenProduct(decodeURIComponent(location.hash.slice(9)),false);
