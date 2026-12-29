// ==================== FIREBASE INITIALIZATION ====================

const firebaseConfig = {
  apiKey: "AIzaSyBjtD9j-jKHtjMVmI2ENxy0T3ts9uf2JNI",
  // Our own domains serve Firebase's sign-in pages (server.js), so Google
  // shows janedore.co.za rather than the firebaseapp.com address.
  authDomain: /^(app\.)?janedore\.co\.za$/.test(location.hostname) ? location.hostname : "janedore-9f035.firebaseapp.com",
  projectId: "janedore-9f035",
  storageBucket: "janedore-9f035.firebasestorage.app",
  messagingSenderId: "571299748651",
  appId: "1:571299748651:web:01463a772d47b39cc4036e",
  measurementId: "G-Y9NMT0ZGKZ"
};

// ==================== EXPOSE CONFIG GLOBALLY ====================
// Required by the AI Bridge module in index.html / coming-soon, which
// runs in its own <script type="module"> scope and cannot see this
// const directly. Without this line, window._firebaseConfig is null,
// and the AI Bridge silently never initializes.
window._firebaseConfig = firebaseConfig;

console.log('[FIREBASE.JS] +0ms — start');
var _fbT0 = Date.now();

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
  console.log('[FIREBASE.JS] +' + (Date.now() - _fbT0) + 'ms — initializeApp() complete');
} else {
  console.log('[FIREBASE.JS] +' + (Date.now() - _fbT0) + 'ms — app already initialized, skipping');
}

// NOTE: setPersistence(LOCAL) removed — LOCAL is Firebase default.
// Calling it explicitly on every page load was causing an unnecessary
// async IndexedDB operation that delayed authStateReady() resolution.

window.db = firebase.firestore();
const db = window.db;
console.log('[FIREBASE.JS] +' + (Date.now() - _fbT0) + 'ms — Firestore db ready');

// ==================== APP CHECK ====================
// Required for Firebase AI Logic to accept requests from this app.
// Uses the existing reCAPTCHA v3 site key.
// The AI bridge module's getAI() will detect and reuse this instance.

if (typeof firebase.appCheck === 'function') {
  try {
    firebase.appCheck().activate('6Lcws70tAAAAAHkOHW258mogHkJ0RvHXqslHzAL6', true);
    console.log('[FIREBASE.JS] +' + (Date.now() - _fbT0) + 'ms — App Check activated');
  } catch (e) {
    console.log('[FIREBASE.JS] +' + (Date.now() - _fbT0) + 'ms — App Check already active:', e.message);
  }
} else {
  console.warn('[FIREBASE.JS] App Check SDK not loaded — ensure firebase-app-check-compat.js is included in <head>');
}

// ==================== ANONYMOUS AUTH ====================
// Required for RTDB reads on live_chat/ when rules require auth != null.
// On the main site, an admin user is already signed in, so this is a no-op.
// On the Coming soon page, this establishes a session so chat RTDB reads succeed.

firebase.auth().onAuthStateChanged(function(user) {
  if (user) {
    console.log('[FIREBASE.JS] +' + (Date.now() - _fbT0) + 'ms — Auth user present:', user.uid.slice(0, 12));
    return;
  }

  // Do not create an anonymous session until Firebase has finished
  // restoring any persisted customer/admin session. Signing in
  // anonymously during the initial null callback can overwrite a real
  // signed-in session before it has finished loading.
  window.authReady.then(function(restoredUser) {
    if (restoredUser || window.__adminPreview || firebase.auth().currentUser) return;
    firebase.auth().signInAnonymously()
      .then(function(result) {
        console.log('[FIREBASE.JS] +' + (Date.now() - _fbT0) + 'ms — Anonymous auth established:', result.user.uid.slice(0, 12));
      })
      .catch(function(e) {
        console.warn('[FIREBASE.JS] Anonymous auth failed:', e.message);
      });
  });
});

// ==================== AUTH READY SIGNAL ====================
// Firebase Auth restores a persisted session from IndexedDB
// asynchronously — firebase.auth().currentUser reads null for a brief
// moment on every fresh page load even when a real session is about to
// be restored. Page-load routing that decides "is this customer logged
// in" (the /login and /account routes in app.js) must await this before
// reading currentUser, or it reads that transient null and wrongly
// bounces a genuinely-logged-in customer to the login form. Resolves
// once, with whatever the first onAuthStateChanged callback reports.
window.authReady = new Promise(function(resolve) {
  var unsubscribe = firebase.auth().onAuthStateChanged(function(user) {
    unsubscribe();
    resolve(user);
  });
});

// ==================== FIREBASE FUNCTIONS ====================

async function getProductReviews(productId) {
  try {
    const snapshot = await db.collection('reviews')
      .where('productId', '==', productId)
      .orderBy('createdAt', 'desc')
      .get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (e) {
    console.warn("Firebase reviews fetch failed:", e);
    return [];
  }
}

async function addProductReview(productId, review) {
  try {
    const country = await getVisitorCountry();
    await db.collection('reviews').add({
      productId,
      rating: review.rating,
      text: review.text,
      name: review.name || 'Anonymous',
      country: country,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    console.log("Review saved to Firebase");
  } catch (e) {
    console.warn("Firebase review save failed:", e);
    const all = JSON.parse(localStorage.getItem('janedore_reviews') || '{}');
    if (!all[productId]) all[productId] = [];
    all[productId].push(review);
    localStorage.setItem('janedore_reviews', JSON.stringify(all));
  }
}

async function subscribeNewsletter(email) {
  if (!email || !email.includes('@')) return;
  try {
    await db.collection('newsletter').add({
      email,
      subscribedAt: firebase.firestore.FieldValue.serverTimestamp(),
      source: 'website'
    });
    console.log("Newsletter subscription saved to Firebase");
    const input = document.getElementById('newsletter-email');
    if (input) {
      input.value = '';
      input.placeholder = 'Thank you for subscribing';
      setTimeout(() => { input.placeholder = 'Enter your email'; }, 2000);
    }
    // Let them see the "Thank you for subscribing" confirmation before the popup closes.
    if (window.dismissNewsletterPopup) setTimeout(window.dismissNewsletterPopup, 1200);
  } catch (e) {
    console.warn("Firebase newsletter save failed:", e);
  }
}

async function saveOrder(orderData) {
  try {
    await db.collection('orders').add({
      ...orderData,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      status: 'pending'
    });
    console.log("Order saved to Firebase");
  } catch (e) {
    console.warn("Firebase order save failed:", e);
  }
}

async function getVisitorCountry() {
  try {
    const response = await fetch('https://ipapi.co/json/');
    const data = await response.json();
    return data.country_name || 'Unknown';
  } catch (e) {
    return 'Unknown';
  }
}

function loadReviewsFromStorage() {
  try { return JSON.parse(localStorage.getItem('janedore_reviews') || '{}'); }
  catch (e) { return {}; }
}

function saveReviewsToStorage(reviews) {
  localStorage.setItem('janedore_reviews', JSON.stringify(reviews));
}

// ==================== GLOBAL EXPORTS ====================

window.db = db;
window.getProductReviews = getProductReviews;
window.addProductReview = addProductReview;
window.subscribeNewsletter = subscribeNewsletter;
window.saveOrder = saveOrder;

console.log('[FIREBASE.JS] +' + (Date.now() - _fbT0) + 'ms — firebase.js fully loaded');

// Sends the "confirm your email" email from Janedore's own email (server.js),
// so it matches our other emails and links to our domain. Falls back to
// Firebase's own email if the server can't send it.
async function requestVerificationEmail(user, source) {
  try {
    const res = await fetch('/api/auth/send-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + await user.getIdToken() },
      body: JSON.stringify({ source: source || 'site' })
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
