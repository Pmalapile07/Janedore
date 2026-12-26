function loadWishlistFromStorage() {
  try {
    const saved = localStorage.getItem('janedore_wishlist');
    if (saved) {
      const ids = JSON.parse(saved);
      S.wishlist = ids.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean);
    }
  } catch(e) {
    S.wishlist = [];
  }
}

function saveWishlistToStorage() {
  try {
    const ids = S.wishlist.map(p => p.id);
    localStorage.setItem('janedore_wishlist', JSON.stringify(ids));
  } catch(e) {}
}

// The wishlist heart everywhere: Material Symbols' favorite (loaded in
// index.html), filled once the product is wished.
function heartIconHtml(filled, cls) {
  return `<span class="material-symbols-outlined ms-icon wish-icon${filled ? ' ms-filled' : ''}${cls ? ' ' + cls : ''}" aria-hidden="true">favorite</span>`;
}

function toggleWish(productId, btnEl) {
  const product = PRODUCTS.find(p => p.id === productId);
  if (!product) return;
  const idx = S.wishlist.findIndex(w => w.id === productId);
  const nowWished = idx < 0;
  if (idx >= 0) {
    S.wishlist.splice(idx, 1);
  } else {
    S.wishlist.push(product);
  }
  // Collection/category/home grids don't re-render on a wish toggle
  // (only the wishlist page does, below), so flip this specific
  // button's icon directly rather than requiring a full grid rebuild
  // to see the change.
  // Also flips any other heart tagged for this product (the product
  // page's own heart and the sticky bar's), so they never disagree.
  const hearts = new Set(document.querySelectorAll(`[data-wish-id="${CSS.escape(productId)}"]`));
  if (btnEl) hearts.add(btnEl);
  hearts.forEach(b => {
    const icon = b.querySelector('.wish-icon');
    if (icon) icon.classList.toggle('ms-filled', nowWished);
    // Product cards' app-style heart (quick-add.js cardActionButtonHtml).
    const cardIcon = b.querySelector('.card-heart-icon');
    if (cardIcon) cardIcon.className = (nowWished ? 'ph ph-plus' : 'ph-thin ph-heart-straight') + ' card-heart-icon';
    if (b.classList.contains('product-card-heart')) {
      b.setAttribute('aria-pressed', String(nowWished));
      b.setAttribute('aria-label', nowWished ? 'Remove from wishlist' : 'Add to wishlist');
    }
    b.classList.toggle('wished', nowWished);
  });
  updateBadges();
  renderWishlistPage();
  saveWishlistToStorage();
  syncWishlistToAccount();
  // Same pop-up as Add to bag (cart.js), with Undo.
  if (typeof showAddedToCartToast === 'function') {
    showAddedToCartToast(nowWished ? 'Added to wishlist' : 'Removed from wishlist', 'favorite', () => toggleWish(productId));
  }
}

// ==================== ACCOUNT SYNC ====================
// Guests keep working exactly as before (localStorage only). Signed-in
// customers additionally get customers/{uid}.wishlist (an array of
// product ids) kept in step with it, so the wishlist follows them to
// any device they log into. Driven entirely by login.js's single auth
// listener (syncWishlistOnLogin/clearWishlistOnLogout below) rather
// than a second listener here, so the two never race each other on the
// same sign-in/out transition.

let _wishlistSyncedUid = null; // guards against re-merging on every
                                // auth-state tick for an already-synced user

// Fire-and-forget — pushes the current wishlist to the signed-in
// customer's profile. No-op for guests and chat's anonymous sessions.
function syncWishlistToAccount() {
  const user = firebase.auth().currentUser;
  if (!user || user.isAnonymous) return;
  db.collection('customers').doc(user.uid).set({
    wishlist: S.wishlist.map(p => p.id),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true }).catch(function(err) {
    console.warn('[WISHLIST] Could not save to account:', err.message);
  });
}

// Called once per sign-in (see login.js) with whatever's in the
// customer's saved wishlist, merged with whatever's already in this
// browser's local wishlist as a guest — nothing gets lost either way.
async function syncWishlistOnLogin(uid) {
  if (_wishlistSyncedUid === uid) return;
  await window.productsReady;
  try {
    const doc = await db.collection('customers').doc(uid).get();
    const remoteIds = (doc.exists && Array.isArray(doc.data().wishlist)) ? doc.data().wishlist : [];
    const localIds = S.wishlist.map(p => p.id);
    const mergedIds = Array.from(new Set(remoteIds.concat(localIds)));

    S.wishlist = mergedIds.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean);
    saveWishlistToStorage();
    _wishlistSyncedUid = uid;

    // Only write back if the merge actually changed something — avoids
    // a pointless write on every login when nothing local was added.
    if (mergedIds.length !== remoteIds.length) {
      await db.collection('customers').doc(uid).set({
        wishlist: mergedIds,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }

    updateBadges();
    if (S.currentPage === 'wishlist') renderWishlistPage();
  } catch (e) {
    console.warn('[WISHLIST] Could not sync with account:', e.message);
  }
}

// The account's wishlist stays safely saved in Firestore — this just
// clears the local mirror so it doesn't linger as a "guest" wishlist
// for whoever uses this browser next.
function clearWishlistOnLogout() {
  if (!_wishlistSyncedUid) return; // was never a signed-in wishlist to begin with
  _wishlistSyncedUid = null;
  S.wishlist = [];
  saveWishlistToStorage();
  updateBadges();
  if (S.currentPage === 'wishlist') renderWishlistPage();
}

// Cycles 1/2/3 columns, same pattern as toggleGrid()/toggleGridCat() on
// the All products / Category pages — kept separate (S.gridColsWish)
// so switching the wishlist's layout doesn't affect theirs or vice versa.
function toggleGridWish() {
  S.gridColsWish = S.gridColsWish === 1 ? 2 : S.gridColsWish === 2 ? 3 : 1;
  renderWishlistPage();
}

// Stripped down to reuse productCard() (collection.js) directly instead
// of hand-rolling a parallel card template here — that's what kept
// silently drifting out of sync with the real card markup every time
// productCard() changed. Same function, same structure, same page as
// All products, permanently.
// Saved products under the heading, or the empty bag look
// (renderCartPage(), cart.js) when there are none.
// The "Wishlist" heading, styled like the My account sections (account.js,
// .account-heading). Signed-in customers reach the wishlist from My
// Account, so they get the same way back above it; everyone else gets a
// prompt to sign in under it.
function wishHeadHtml() {
  const user = firebase.auth().currentUser;
  const signedIn = !!(user && !user.isAnonymous);
  if (signedIn) {
    return `<div class="wish-head"><button type="button" class="account-back" onclick="navigateToAccount()"><i class="ph ph-arrow-left" aria-hidden="true"></i> My account</button><h1 class="account-heading account-section-heading">Wishlist</h1></div>`;
  }
  return `<div class="wish-head"><h1 class="account-heading">Wishlist</h1>
    <p class="wish-signin-note"><button type="button" class="wish-signin-link" onclick="navigateToLogin()">Sign in</button> to save your favourites and shop your wishlist from any device.</p></div>`;
}

function renderWishlistPage() {
  if (!DOM.wishPageContent) return;
  const head = wishHeadHtml();
  if (!S.wishlist.length) {
    DOM.wishPageContent.classList.add('is-empty');
    DOM.wishPageContent.innerHTML = head + wishEmptyHtml('favorite', 'Your wishlist is empty', 'Continue shopping', "navigateTo('products')");
    if (DOM.wishPageContent.querySelector('#wish-slider-grid')) initSliderLeadingTracking('wish-slider-grid');
    return;
  }
  DOM.wishPageContent.classList.remove('is-empty');
  const cols = S.gridColsWish;
  const cards = S.wishlist.map(p => productCard(p, cols === 3, true, S.productVariantSelections[p.id] ?? 0)).join('');
  DOM.wishPageContent.innerHTML = head + `<div class="product-grid" style="grid-template-columns:${gridTemplateFor(cols)}">${cards}</div>`;
}

// Same block as the empty bag: icon, message, black button, then Recently
// Viewed or New arrivals.
function wishEmptyHtml(icon, title, btnLabel, btnAction, sub) {
  const recent = S.recentlyViewed.filter(p => p && p.status === 'active');
  const useRecent = recent.length >= 2;
  const picks = (useRecent ? recent : newestActiveProducts()).slice(0, 8);
  return `<div class="cart-empty">
      ${icon === 'favorite' ? heartIconHtml(false, 'cart-empty-icon') : `<i class="ph ${icon} cart-empty-icon" aria-hidden="true"></i>`}
      <div class="cart-empty-title">${title}</div>
      ${sub ? `<div class="wish-empty-sub">${sub}</div>` : ''}
      <button class="cart-empty-btn" onclick="${btnAction}">${btnLabel}</button>
    </div>${cartSliderHtml(useRecent ? 'Recently viewed' : 'New arrivals', picks, 'wish-slider-grid')}`;
}
