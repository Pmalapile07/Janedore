(function () {
  'use strict';

  function initWhenReady(attempts) {
    attempts = attempts || 0;
    if (window._adminDB && window._adminRTDB) {
      initInbox();
      console.log('[admin-inbox] Initialized successfully');
    } else if (attempts < 50) {
      setTimeout(function() { initWhenReady(attempts + 1); }, 200);
    } else {
      console.error('[admin-inbox] Failed to initialize - dependencies missing');
    }
  }

  function initInbox() {

  var rtdb           = window._adminRTDB;
  var CHAT_ROOT      = window._CHAT_ROOT      || 'live_chat';
  var INBOX_ROOT     = window._CHAT_INBOX_ROOT || 'chat_inbox';
  var ordersRef      = window._ordersRef;
  var esc            = window._esc;
  var safeEl         = window._safeEl;
  var fmtTime        = window._fmtTime;
  var fmtDateShort    = window._fmtDateShort;
  var showToast      = window._showToast;
  var avatarClass    = window._avatarClass;
  var avatarInitials = window._avatarInitials;
  var QUICK_REPLIES  = window._QUICK_REPLIES || [];

  var PLATFORM_NAME    = 'Janedore';
  var PRESENCE_ROOT    = 'admin_presence';
  var ASSIGNMENTS_ROOT = 'admin_assignments';
  var INVITE_TIMEOUT_MS = 2 * 60 * 1000; // 2 minutes

  // ── Admin identity ────────────────────────────────────────────
  // Cached so we only hit Firestore once per session.
  var _adminProfileCache = null;

  // After a reply, the customer's phone gets a notification if they use the
  // app signed in (server.js /api/chat/notify-reply). Never blocks the send.
  function notifyCustomerPhone(sessionId, text) {
    var user = window._currentUser || (firebase.auth && firebase.auth().currentUser);
    if (!user || !user.getIdToken) return;
    user.getIdToken().then(function (token) {
      return fetch('/api/chat/notify-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ sessionId: sessionId, text: String(text || '').slice(0, 300) })
      });
    }).catch(function () {});
  }

  function getAdminId() {
    try {
      var user = firebase.auth().currentUser;
      return (user && user.uid) ? user.uid : 'admin';
    } catch (_) { return 'admin'; }
  }

  function getAdminEmail() {
    try {
      var user = firebase.auth().currentUser;
      return (user && user.email) ? user.email : 'Unknown';
    } catch (_) { return 'Unknown'; }
  }

  // Returns a promise that resolves to the display name for the
  // current user. Super Admin always resolves to PLATFORM_NAME.
  // Admin resolves to their name field, falling back to email.
  function getAdminDisplayName() {
    if (window._isSuperAdmin && window._isSuperAdmin()) {
      return Promise.resolve(PLATFORM_NAME);
    }
    if (_adminProfileCache && _adminProfileCache.name) {
      return Promise.resolve(_adminProfileCache.name);
    }
    var uid = getAdminId();
    return window._adminDB.collection('admins').doc(uid).get()
      .then(function (doc) {
        if (doc.exists) {
          _adminProfileCache = doc.data();
          return _adminProfileCache.name || getAdminEmail();
        }
        return getAdminEmail();
      })
      .catch(function () { return getAdminEmail(); });
  }

  // Synchronous version for cases where we already have the cache.
  // Returns PLATFORM_NAME for Super Admin, cached name for Admin,
  // falls back to email. Use getAdminDisplayName() (async) when
  // you need a guaranteed fresh value.
  function getAdminDisplayNameSync() {
    if (window._isSuperAdmin && window._isSuperAdmin()) return PLATFORM_NAME;
    if (_adminProfileCache && _adminProfileCache.name) return _adminProfileCache.name;
    return getAdminEmail();
  }

  // Warm the cache immediately on load so sync calls work.
  if (!(window._isSuperAdmin && window._isSuperAdmin())) {
    getAdminDisplayName().catch(function () {});
  }

  // ── Admin presence / availability ────────────────────────────
  // Each admin can mark themselves available or unavailable.
  // Stored at /admin_presence/{uid}/available: true|false
  // Super Admin is never shown the toggle — they are always present.

  var _availabilityRef = null;

  function setAvailability(available) {
    var uid = getAdminId();
    rtdb.ref(PRESENCE_ROOT + '/' + uid).set({
      available:   available,
      updatedAt:   firebase.database.ServerValue.TIMESTAMP,
      displayName: getAdminDisplayNameSync()
    }).catch(function (e) { console.warn('[inbox] presence write failed', e.message); });
    // Update toggle UI.
    var toggle = document.getElementById('availability-toggle');
    if (toggle) {
      toggle.setAttribute('data-available', available ? '1' : '0');
      toggle.textContent = available ? 'Available' : 'Busy';
      toggle.className   = 'btn btn-sm ' + (available ? 'btn-primary' : 'btn-ghost');
    }
  }

  function initPresence() {
    // Only Admin role gets the availability toggle.
    if (window._isSuperAdmin && window._isSuperAdmin()) return;
    var uid = getAdminId();
    // Default to available on login.
    setAvailability(true);
    // Mark unavailable on page unload.
    window.addEventListener('beforeunload', function () {
      rtdb.ref(PRESENCE_ROOT + '/' + uid + '/available').set(false).catch(function () {});
    });
  }

  function readAdminAvailability(uid) {
    return rtdb.ref(PRESENCE_ROOT + '/' + uid + '/available').once('value')
      .then(function (snap) { return snap.val() !== false; }) // default true if no record
      .catch(function () { return true; });
  }

  // ── Incoming invite notification for Admin ────────────────────
  // Listens for pending invites on the admin_assignments node.
  // Shows an accept/decline banner with a 2-minute auto-decline timer.

  var _inviteListenerRef = null;
  var _inviteTimers      = {};

  function listenForInvites() {
    if (window._isSuperAdmin && window._isSuperAdmin()) return;
    var uid = getAdminId();
    if (_inviteListenerRef) { _inviteListenerRef.off('child_added'); }
    _inviteListenerRef = rtdb.ref(ASSIGNMENTS_ROOT + '/' + uid);
    _inviteListenerRef.on('child_added', function (snap) {
      var sessionId = snap.key;
      // Only show banner if not already in this session.
      if (window._activeChatSession === sessionId) return;

      // admin_assignments entries are kept forever once an invite is
      // accepted, so this admin keeps access to the chat. But attaching
      // a fresh 'child_added' listener replays every existing child, not
      // just genuinely new ones — so every time the inbox reloads (tab
      // switch, page refresh) this would otherwise re-show the banner
      // for chats already accepted long ago. Check the real invite
      // status first, and only show it while it's still pending.
      rtdb.ref(CHAT_ROOT + '/' + sessionId + '/meta/invites/' + uid + '/status').once('value')
        .then(function (statusSnap) {
          if (statusSnap.val() === 'pending') showInviteBanner(sessionId);
        })
        .catch(function () {});
    });
  }

  function showInviteBanner(sessionId) {
    // Don't show duplicate banners for the same session.
    if (document.getElementById('invite-banner-' + sessionId)) return;

    var banner = document.createElement('div');
    banner.id  = 'invite-banner-' + sessionId;
    banner.style.cssText =
      'position:fixed;top:0;left:0;right:0;z-index:8000;background:var(--surface,#fff);' +
      'border-bottom:0.5px solid var(--border);padding:12px 16px;' +
      'display:flex;align-items:center;gap:10px;justify-content:space-between;' +
      'box-shadow:0 2px 12px rgba(0,0,0,0.08);animation:slideDown 0.2s ease;';

    var timeLeft = Math.floor(INVITE_TIMEOUT_MS / 1000);
    banner.innerHTML =
      '<div style="flex:1;min-width:0;">'
        + '<div style="font-size:12px;font-weight:500;color:var(--text);">Janedore assigned you to a chat</div>'
        + '<div style="font-size:10px;color:var(--muted);margin-top:2px;" id="invite-timer-' + sessionId + '">'
          + 'Auto-declining in ' + timeLeft + 's'
        + '</div>'
      + '</div>'
      + '<div style="display:flex;gap:6px;flex-shrink:0;">'
        + '<button class="btn btn-sm btn-ghost" id="invite-decline-' + sessionId + '">Decline</button>'
        + '<button class="btn btn-sm btn-primary" id="invite-accept-' + sessionId + '">Accept</button>'
      + '</div>';

    document.body.appendChild(banner);

    // Countdown timer.
    var elapsed = 0;
    _inviteTimers[sessionId] = setInterval(function () {
      elapsed += 1000;
      timeLeft = Math.max(0, Math.floor((INVITE_TIMEOUT_MS - elapsed) / 1000));
      var timerEl = document.getElementById('invite-timer-' + sessionId);
      if (timerEl) timerEl.textContent = 'Auto-declining in ' + timeLeft + 's';
      if (elapsed >= INVITE_TIMEOUT_MS) {
        clearInterval(_inviteTimers[sessionId]);
        delete _inviteTimers[sessionId];
        declineInvite(sessionId, true);
      }
    }, 1000);

    // Accept button.
    var acceptBtn = document.getElementById('invite-accept-' + sessionId);
    if (acceptBtn) {
      acceptBtn.addEventListener('click', function () { acceptInvite(sessionId); });
    }

    // Decline button.
    var declineBtn = document.getElementById('invite-decline-' + sessionId);
    if (declineBtn) {
      declineBtn.addEventListener('click', function () { declineInvite(sessionId, false); });
    }
  }

  function dismissInviteBanner(sessionId) {
    if (_inviteTimers[sessionId]) {
      clearInterval(_inviteTimers[sessionId]);
      delete _inviteTimers[sessionId];
    }
    var banner = document.getElementById('invite-banner-' + sessionId);
    if (banner) banner.remove();
  }

  function acceptInvite(sessionId) {
    dismissInviteBanner(sessionId);
    var uid = getAdminId();
    var ts  = firebase.database.ServerValue.TIMESTAMP;
    var updates = {};
    updates[ASSIGNMENTS_ROOT + '/' + uid + '/' + sessionId]                             = true;
    updates['chat_inbox/' + sessionId + '/assignedAdmins/' + uid]                       = true;
    updates[window._CHAT_ROOT + '/' + sessionId + '/meta/invites/' + uid + '/status']   = 'accepted';
    updates[window._CHAT_ROOT + '/' + sessionId + '/meta/invites/' + uid + '/acceptedAt'] = ts;
    rtdb.ref('/').update(updates).then(function () {
      // Now send the "joined" system message.
      getAdminDisplayName().then(function (name) {
        var msgRef  = rtdb.ref(window._CHAT_ROOT + '/' + sessionId + '/messages').push();
        var msgTs   = firebase.database.ServerValue.TIMESTAMP;
        var msgUp   = {};
        msgUp[window._CHAT_ROOT + '/' + sessionId + '/messages/' + msgRef.key] = {
          text:      name + ' joined the chat.',
          sender:    'system',
          createdAt: msgTs,
          read:      true,
          delivered: true,
          sessionId: sessionId
        };
        msgUp['chat_inbox/' + sessionId + '/lastMessage']   = name + ' joined the chat.';
        msgUp['chat_inbox/' + sessionId + '/lastMessageAt'] = msgTs;
        return rtdb.ref('/').update(msgUp);
      }).catch(function () {});
      // Open the session immediately.
      if (window._renderMessagesTab) window._renderMessagesTab();
      setTimeout(function () {
        if (window._openChatSession) window._openChatSession(sessionId);
      }, 300);
    }).catch(function (e) {
      if (window._showToast) window._showToast('Could not accept chat: ' + e.message, 'error');
    });
  }

  function declineInvite(sessionId, timedOut) {
    dismissInviteBanner(sessionId);
    var uid     = getAdminId();
    var updates = {};
    // Remove from assignment index so their inbox subscription drops it.
    updates[ASSIGNMENTS_ROOT + '/' + uid + '/' + sessionId]                            = null;
    updates['chat_inbox/' + sessionId + '/assignedAdmins/' + uid]                      = null;
    updates[window._CHAT_ROOT + '/' + sessionId + '/meta/invites/' + uid + '/status']  = timedOut ? 'timed_out' : 'declined';
    rtdb.ref('/').update(updates).catch(function () {});
    if (window._showToast) {
      window._showToast(timedOut ? 'Chat invite expired. Janedore has been notified.' : 'Chat declined.', 'info');
    }
  }

  // ── Human handoff alert (Super Admin) ───────────────────────────
  // When a customer asks for a human, chat-logic.js writes
  // chat_inbox/{sid}/needsHuman = true and needsHumanAt = <server ts>.
  // Super Admin already sees every inbox entry live, but that alone
  // is silent — this plays the notification sound and shows a toast
  // the moment a genuinely NEW handoff request comes in, so it can't
  // go unnoticed just because the admin isn't looking at that card.
  // Tracks the last-notified timestamp per session so a re-render of
  // the same inbox entry (new message, unread count, etc.) doesn't
  // re-trigger the alert for a request already seen.
  var _humanRequestNotified = {};

  function checkHumanRequest(sid, data) {
    if (!(window._isSuperAdmin && window._isSuperAdmin())) return;
    if (!data || !data.needsHuman) return;
    var ts = data.needsHumanAt || 0;
    if (_humanRequestNotified[sid] === ts) return;
    _humanRequestNotified[sid] = ts;
    _playNotifSound();
    if (showToast) showToast('A customer is asking to speak with your team.', 'info');
  }

  // ── Notification sound ────────────────────────────────────────
  var _audioCtx = null;

  function _unlockAudio() {
    if (_audioCtx) {
      if (_audioCtx.state === 'suspended') {
        _audioCtx.resume().catch(function(e) { console.warn('[audio] resume failed', e); });
      }
      return;
    }
    try {
      _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var buf = _audioCtx.createBuffer(1, 1, 22050);
      var src = _audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(_audioCtx.destination);
      src.start(0);
      _audioCtx.resume().then(function() {
        console.log('[audio] context unlocked, state:', _audioCtx.state);
      }).catch(function(e) { console.warn('[audio] unlock resume failed', e); });
    } catch(e) { console.warn('[audio] context creation failed', e); }
  }
  document.addEventListener('touchstart', _unlockAudio);
  document.addEventListener('mousedown',  _unlockAudio);

  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible' && _audioCtx && _audioCtx.state === 'suspended') {
      console.log('[audio] page foregrounded, context suspended — will recover on next tap');
    }
  });

  function _playNotifSound() {
    if (!_audioCtx) { console.warn('[audio] no context — user has not tapped yet'); return; }
    if (_audioCtx.state !== 'running') { console.warn('[audio] context not running, state:', _audioCtx.state); return; }
    try {
      var oscillator = _audioCtx.createOscillator();
      var gainNode   = _audioCtx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(_audioCtx.destination);
      oscillator.type            = 'sine';
      oscillator.frequency.value = 1200;
      gainNode.gain.setValueAtTime(0.15, _audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, _audioCtx.currentTime + 0.3);
      oscillator.start();
      oscillator.stop(_audioCtx.currentTime + 0.3);
    } catch(e) { console.warn('[audio] playback failed', e); }
  }

  // ── Config ────────────────────────────────────────────────────
  var Cfg = Object.freeze({
    MSG_INITIAL:        80,
    MSG_PAGE:           50,
    MSG_MAX_MEMORY:     500,
    INBOX_PAGE:         100,
    TYPING_MS:          3000,
    SEARCH_DEBOUNCE_MS: 300,
    LS_DEBOUNCE_MS:     2000,
    SCROLL_THRESH:      60,
    RETRY_BASE_MS:      1000,
    RETRY_MAX_MS:       30000,
    RETRY_MAX_ATTEMPTS: 5,
    LS_KEY:             'jd_chat_inbox_v4',
    LS_TTL_MS:          5 * 60 * 1000,
  });

  var U = {
    debounce: function (fn, ms) {
      var t;
      return function () {
        var args = arguments;
        var ctx  = this;
        clearTimeout(t);
        t = setTimeout(function () { fn.apply(ctx, args); }, ms);
      };
    },
    retryDelay: function (n) {
      return Math.min(Cfg.RETRY_BASE_MS * Math.pow(2, n), Cfg.RETRY_MAX_MS);
    },
    isNearBottom: function (el) {
      return el.scrollTop + el.clientHeight >= el.scrollHeight - Cfg.SCROLL_THRESH;
    },
    scrollToBottom: function (el, smooth) {
      try { el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); }
      catch (_) { el.scrollTop = el.scrollHeight; }
    },
    groupMessages: function (msgs) {
      var groups = [];
      var cur = null;
      for (var i = 0; i < msgs.length; i++) {
        var m = msgs[i];
        if (!cur || cur.sender !== m.sender) {
          cur = { sender: m.sender, items: [] };
          groups.push(cur);
        }
        cur.items.push(m);
      }
      return groups;
    },
    replaceChildren: function (parent, newChild) {
      if (typeof parent.replaceChildren === 'function') {
        newChild !== undefined ? parent.replaceChildren(newChild) : parent.replaceChildren();
      } else {
        while (parent.firstChild) parent.removeChild(parent.firstChild);
        if (newChild !== undefined) parent.appendChild(newChild);
      }
    },
    cssEscape: function (s) {
      if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(s);
      return String(s).replace(/[!"#$%&'()*+,.\/:;<=>?@[\\\]^`{|}~]/g, '\\$&');
    },
    sdkHasStartAfter: (function () {
      try {
        var testRef = rtdb.ref('/');
        var q = testRef.orderByKey();
        return typeof q.startAfter === 'function';
      } catch (_) { return false; }
    }()),
    lsSet: (function () {
      var pending = {};
      var timers  = {};
      return function (key, data) {
        pending[key] = data;
        clearTimeout(timers[key]);
        timers[key] = setTimeout(function () {
          try {
            var nowTs    = Date.now();
            var existing = U._lsRaw(key);
            if (existing && existing._ts > nowTs) return;
            localStorage.setItem(key, JSON.stringify({ _ts: nowTs, data: pending[key] }));
          } catch (_) {}
          delete pending[key];
          delete timers[key];
        }, Cfg.LS_DEBOUNCE_MS);
      };
    }()),
    lsGet: function (key, ttl) {
      var raw = this._lsRaw(key);
      if (!raw) return null;
      if (Date.now() - raw._ts > ttl) {
        try { localStorage.removeItem(key); } catch (_) {}
        return null;
      }
      return raw.data;
    },
    _lsRaw: function (key) {
      try { var s = localStorage.getItem(key); return s ? JSON.parse(s) : null; }
      catch (_) { return null; }
    },
    raf: function (fn) {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fn);
      else setTimeout(fn, 16);
    }
  };

  // ── State ─────────────────────────────────────────────────────
  var ChatState = (function () {
    var _sessions       = {};
    var _activeSid      = null;
    var _activeMsgs     = [];
    var _seenKeys       = new Set();
    var _optimisticKeys = new Set();
    var _oldestKey      = null;
    var _hasMore        = false;
    var _isLoadingOlder = false;
    var _filterTab      = 'all';
    var _searchQuery    = '';
    var _isSending      = false;
    var _subs           = { inboxAdded: null, inboxChanged: null, inboxRemoved: null, msgAdded: null, typing: null, status: null, connected: null };
    var _typingTimer    = null;
    var _readGeneration = 0;
    // Tracks which sessions this admin has already sent a "joined" message for
    // so we don't repeat it on every open.
    var _joinedSessions = {};

    return {
      getSessions:       function () { return Object.assign({}, _sessions); },
      getActiveSid:      function () { return _activeSid; },
      getOldestKey:      function () { return _oldestKey; },
      hasMore:           function () { return _hasMore; },
      isLoadingOlder:    function () { return _isLoadingOlder; },
      getFilterTab:      function () { return _filterTab; },
      getSearchQuery:    function () { return _searchQuery; },
      isSending:         function () { return _isSending; },
      getReadGen:        function () { return _readGeneration; },
      getActiveMessages: function () { return _activeMsgs.slice(); },
      getSub:            function (n) { return _subs[n] || null; },
      getTypingTimer:    function () { return _typingTimer; },
      setFilterTab:      function (v) { _filterTab = v; },
      setSearchQuery:    function (v) { _searchQuery = v; },
      setActiveSid:      function (v) { _activeSid = v; },
      setTypingTimer:    function (v) { _typingTimer = v; },
      setSending:        function (v) { _isSending = v; },
      setLoadingOlder:   function (v) { _isLoadingOlder = v; },
      setHasMore:        function (v) { _hasMore = v; },
      bumpReadGen:       function () { return ++_readGeneration; },
      hasJoinedSession:  function (sid) { return !!_joinedSessions[sid]; },
      markJoinedSession: function (sid) { _joinedSessions[sid] = true; },
      upsertSession: function (sid, data) {
        _sessions[sid] = Object.assign({}, _sessions[sid] || {}, data);
        return Object.assign({}, _sessions[sid]);
      },
      getSession:    function (sid) { return _sessions[sid] ? Object.assign({}, _sessions[sid]) : null; },
      removeSession: function (sid) { delete _sessions[sid]; },
      setSessions:   function (obj) { _sessions = Object.assign({}, obj); },
      setActiveMessages: function (msgs) {
        if (msgs.length > Cfg.MSG_MAX_MEMORY) msgs = msgs.slice(msgs.length - Cfg.MSG_MAX_MEMORY);
        _activeMsgs     = msgs;
        _seenKeys       = new Set(msgs.map(function (m) { return m._key; }));
        _oldestKey      = msgs.length > 0 ? msgs[0]._key : null;
        _optimisticKeys = new Set();
      },
      registerOptimistic: function (tempKey) { _seenKeys.add(tempKey); _optimisticKeys.add(tempKey); },
      confirmOptimistic: function (realMsg) {
        if (_optimisticKeys.size === 0) return null;
        var tempKey = _optimisticKeys.values().next().value;
        _seenKeys.delete(tempKey);
        _optimisticKeys.delete(tempKey);
        _activeMsgs = _activeMsgs.filter(function (m) { return m._key !== tempKey; });
        return tempKey;
      },
      appendMessage: function (msg) {
        if (!msg._key || _seenKeys.has(msg._key)) return false;
        _seenKeys.add(msg._key);
        _activeMsgs.push(msg);
        if (_activeMsgs.length > Cfg.MSG_MAX_MEMORY) {
          var removed = _activeMsgs.shift();
          _seenKeys.delete(removed._key);
          _oldestKey = _activeMsgs.length > 0 ? _activeMsgs[0]._key : null;
        }
        return true;
      },
      prependMessages: function (msgs) {
        var newMsgs = msgs.filter(function (m) { return m._key && !_seenKeys.has(m._key); });
        newMsgs.forEach(function (m) { _seenKeys.add(m._key); });
        _activeMsgs = newMsgs.concat(_activeMsgs);
        if (newMsgs.length > 0) _oldestKey = newMsgs[0]._key;
        return newMsgs;
      },
      registerSub: function (name, sub) { _subs[name] = sub; },
      clearSub:    function (name) { _subs[name] = null; },
      resetSession: function () {
        _activeSid = null; _activeMsgs = []; _seenKeys = new Set();
        _optimisticKeys = new Set(); _oldestKey = null; _hasMore = false;
        _isLoadingOlder = false; _isSending = false;
      }
    };
  }());

  // ── Database layer ────────────────────────────────────────────
  var ChatDB = {
    detach: function (sub, eventType) {
      if (!sub || !sub.ref || !sub.cb) return;
      try { sub.ref.off(eventType, sub.cb); } catch (e) {}
    },

    // Super Admin and Admin see different sets of sessions.
    // Super Admin: subscribes to all of chat_inbox.
    // Admin: subscribes ONLY to /admin_assignments/{uid} — a flat list of
    // sessionIds assigned to them. For each assignment, the inbox entry is
    // fetched from chat_inbox and kept live. This means Admin never receives
    // sessions they were not explicitly assigned to — zero leakage.
    subscribeInbox: function (onAdded, onChanged, onRemoved, onError) {
      var isSuper = window._isSuperAdmin && window._isSuperAdmin();
      var uid     = getAdminId();

      if (isSuper) {
        // Super Admin — full inbox, all sessions.
        var ref       = rtdb.ref(INBOX_ROOT).orderByChild('lastMessageAt').limitToLast(Cfg.INBOX_PAGE);
        var addedCb   = function (s) { if (s.val()) onAdded(s.key,   s.val()); };
        var changedCb = function (s) { if (s.val()) onChanged(s.key, s.val()); };
        var removedCb = function (s) { onRemoved(s.key); };
        ref.on('child_added',   addedCb,   function (e) { onError && onError(e); });
        ref.on('child_changed', changedCb, function (e) { onError && onError(e); });
        ref.on('child_removed', removedCb, function (e) { onError && onError(e); });
        return {
          added:   { ref: ref, cb: addedCb,   event: 'child_added'   },
          changed: { ref: ref, cb: changedCb, event: 'child_changed' },
          removed: { ref: ref, cb: removedCb, event: 'child_removed' }
        };
      }

      // Admin — subscribe to their personal assignment index.
      // /admin_assignments/{uid}/{sessionId}: true
      // When a session is assigned, fetch its inbox entry and surface it.
      // When removed, remove it from the inbox view.
      var assignRef   = rtdb.ref('admin_assignments/' + uid);
      var addedCb     = function (s) {
        if (!s.val()) return;
        var sid = s.key;
        rtdb.ref(INBOX_ROOT + '/' + sid).once('value')
          .then(function (snap) { if (snap.val()) onAdded(sid, snap.val()); })
          .catch(function () {});
        // Keep the inbox entry live so changes (new messages, unread count) update.
        rtdb.ref(INBOX_ROOT + '/' + sid).on('value', function (snap) {
          if (snap.val()) onChanged(sid, snap.val());
        });
      };
      var removedCb   = function (s) {
        rtdb.ref(INBOX_ROOT + '/' + s.key).off('value');
        onRemoved(s.key);
      };
      assignRef.on('child_added',   addedCb,   function (e) { onError && onError(e); });
      assignRef.on('child_removed', removedCb, function (e) { onError && onError(e); });
      return {
        added:   { ref: assignRef, cb: addedCb,   event: 'child_added'   },
        changed: { ref: assignRef, cb: null,       event: 'child_changed' },
        removed: { ref: assignRef, cb: removedCb, event: 'child_removed' }
      };
    },

    loadAndSubscribeMessages: function (sessionId, onInitial, onNewMessage, onSubReady, onError) {
      var msgsRef = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/messages');
      msgsRef.orderByKey().limitToLast(Cfg.MSG_INITIAL).once('value').then(function (snap) {
        var msgs = [];
        snap.forEach(function (child) {
          msgs.push(Object.assign({ _key: child.key }, child.val()));
        });
        msgs.sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
        var hasMore = snap.numChildren() >= Cfg.MSG_INITIAL;
        onInitial(msgs, hasMore);
        var liveRef = msgsRef.orderByKey();
        var liveCb  = function (childSnap) {
          onNewMessage(Object.assign({ _key: childSnap.key }, childSnap.val()));
        };
        liveRef.on('child_added', liveCb, function (e) { onError && onError(e); });
        onSubReady({ ref: liveRef, cb: liveCb, event: 'child_added' });
      }).catch(function (err) { onError && onError(err); });
    },

    loadOlderMessages: function (sessionId, beforeKey, onMessages, onError) {
      rtdb.ref(CHAT_ROOT + '/' + sessionId + '/messages')
        .orderByKey().endBefore(beforeKey).limitToLast(Cfg.MSG_PAGE)
        .once('value').then(function (snap) {
          var msgs = [];
          snap.forEach(function (child) { msgs.push(Object.assign({ _key: child.key }, child.val())); });
          msgs.sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
          onMessages(msgs, msgs.length >= Cfg.MSG_PAGE);
        }).catch(function (err) { onError && onError(err); });
    },

    subscribeTyping: function (sessionId, onChange) {
      var ref = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/meta/customerTyping');
      var cb  = function (snap) { onChange(snap.val() === true); };
      ref.on('value', cb);
      return { ref: ref, cb: cb, event: 'value' };
    },

    // Mirrors subscribeTyping, but for the session's resolved/open
    // status. Lets the open session panel react live if a customer
    // reopens a resolved chat, instead of leaving the Resolve button
    // stuck disabled until the admin navigates away and back.
    subscribeStatus: function (sessionId, onChange) {
      var ref = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/meta/status');
      var cb  = function (snap) { onChange(snap.val()); };
      ref.on('value', cb);
      return { ref: ref, cb: cb, event: 'value' };
    },

    subscribeConnected: function (onChange) {
      var ref = rtdb.ref('.info/connected');
      var cb  = function (snap) { onChange(snap.val() === true); };
      ref.on('value', cb);
      return { ref: ref, cb: cb, event: 'value' };
    },

    sendMessage: function (sessionId, text, senderName) {
      var msgRef  = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/messages').push();
      var ts      = firebase.database.ServerValue.TIMESTAMP;
      var updates = {};
      updates[CHAT_ROOT  + '/' + sessionId + '/messages/' + msgRef.key] = {
        text:       text,
        sender:     'admin',
        senderName: senderName || PLATFORM_NAME,
        createdAt:  ts,
        read:       true,
        delivered:  true,
        sessionId:  sessionId
      };
      updates[CHAT_ROOT  + '/' + sessionId + '/meta/adminTyping/' + getAdminId()] = null;
      updates[INBOX_ROOT + '/' + sessionId + '/lastMessage']                       = text;
      updates[INBOX_ROOT + '/' + sessionId + '/lastMessageAt']                     = ts;
      updates[INBOX_ROOT + '/' + sessionId + '/unreadCount']                       = 0;
      return rtdb.ref('/').update(updates).then(function (result) {
        notifyCustomerPhone(sessionId, text);
        return result;
      });
    },

    // Writes a system message visible to both admin and customer.
    sendSystemMessage: function (sessionId, text) {
      var msgRef  = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/messages').push();
      var ts      = firebase.database.ServerValue.TIMESTAMP;
      var updates = {};
      updates[CHAT_ROOT + '/' + sessionId + '/messages/' + msgRef.key] = {
        text:      text,
        sender:    'system',
        createdAt: ts,
        read:      true,
        delivered: true,
        sessionId: sessionId
      };
      updates[INBOX_ROOT + '/' + sessionId + '/lastMessage']    = text;
      updates[INBOX_ROOT + '/' + sessionId + '/lastMessageAt']  = ts;
      return rtdb.ref('/').update(updates);
    },

    markSessionAsRead: function (sessionId, gen) {
      rtdb.ref(CHAT_ROOT + '/' + sessionId + '/messages').once('value').then(function (snap) {
        if (ChatState.getReadGen() !== gen) return;
        var updates = {};
        snap.forEach(function (child) {
          var msg = child.val();
          if (msg && msg.sender === 'customer' && msg.read === false) {
            updates[CHAT_ROOT + '/' + sessionId + '/messages/' + child.key + '/read'] = true;
          }
        });
        if (Object.keys(updates).length > 0) {
          updates[INBOX_ROOT + '/' + sessionId + '/unreadCount'] = 0;
          return rtdb.ref('/').update(updates);
        }
      }).catch(function (e) { console.warn('[admin-inbox] markSessionAsRead error:', e.message); });
    },

    setAdminTyping: function (sessionId, val) {
      return rtdb.ref(CHAT_ROOT + '/' + sessionId + '/meta/adminTyping/' + getAdminId())
        .set(val ? true : null).catch(function (e) {});
    },

    saveNote: function (sessionId, text) {
      var updates = {};
      updates[CHAT_ROOT + '/' + sessionId + '/meta/adminNote']  = text;
      updates[CHAT_ROOT + '/' + sessionId + '/meta/noteLocked'] = null;
      return rtdb.ref('/').update(updates);
    },
    loadNote: function (sessionId) {
      return rtdb.ref(CHAT_ROOT + '/' + sessionId + '/meta/adminNote').once('value');
    },
    lockNote: function (sessionId) {
      var ref = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/meta/noteLocked');
      return ref.once('value').then(function (snap) {
        var lock    = snap.val();
        var adminId = getAdminId();
        if (lock && lock.adminId && lock.adminId !== adminId) {
          var since = lock.ts ? Math.round((Date.now() - lock.ts) / 1000) : '?';
          return { locked: true, by: lock.adminId, since: since };
        }
        return ref.set({ adminId: adminId, ts: firebase.database.ServerValue.TIMESTAMP })
          .then(function () { return { locked: false }; });
      });
    },
    unlockNote: function (sessionId) {
      var ref = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/meta/noteLocked');
      return ref.once('value').then(function (snap) {
        var lock = snap.val();
        if (lock && lock.adminId === getAdminId()) return ref.set(null);
      }).catch(function (e) {});
    },
    togglePin: function (sessionId, currentlyPinned) {
      var pinned  = !currentlyPinned;
      var updates = {};
      updates[CHAT_ROOT  + '/' + sessionId + '/meta/pinned'] = pinned;
      updates[INBOX_ROOT + '/' + sessionId + '/pinned']       = pinned;
      return rtdb.ref('/').update(updates).then(function () { return pinned; });
    },
    lookupOrders: function (customerEmail) {
      return ordersRef.where('customerEmail', '==', customerEmail).limit(10).get();
    },

    // Invite admin to session.
    // Writes to meta/invites AND to chat_inbox assignedAdmins map
    // so the invited admin's inbox subscription picks up the session.
    inviteAdmin: function (sessionId, invitedAdminId, inviterName) {
      var ts      = firebase.database.ServerValue.TIMESTAMP;
      var updates = {};

      // Mark invite in the session metadata.
      updates[CHAT_ROOT + '/' + sessionId + '/meta/invites/' + invitedAdminId] = {
        invitedBy: inviterName,
        invitedAt: ts,
        status:    'pending'
      };

      // Add to assignedAdmins flat map on the inbox entry (legacy compat).
      updates[INBOX_ROOT + '/' + sessionId + '/assignedAdmins/' + invitedAdminId] = true;
      // Write to the personal assignment index — this is what the Admin's
      // subscribeInbox() actually listens to.
      updates['admin_assignments/' + invitedAdminId + '/' + sessionId] = true;

      // System message — uses inviter's display name.
      var msgRef = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/messages').push();
      updates[CHAT_ROOT + '/' + sessionId + '/messages/' + msgRef.key] = {
        text:      inviterName + ' invited a team member to this conversation.',
        sender:    'system',
        createdAt: ts,
        read:      true,
        delivered: true,
        sessionId: sessionId
      };

      return rtdb.ref('/').update(updates);
    },

    loadAdmins: function () {
      return window._adminDB.collection('admins').get();
    }
  };

  // ── Renderer ──────────────────────────────────────────────────
  var ChatRenderer = {
    renderInboxShell: function (container) {
      var isAdmin = !window._isSuperAdmin || !window._isSuperAdmin();
      container.innerHTML =
        '<div class="section-header" style="margin-bottom:12px;">'
          + '<div class="section-title">Inbox</div>'
          + '<div class="section-actions" style="display:flex;gap:8px;align-items:center;">'
            + '<input class="search-input" id="chat-search" placeholder="Search..." autocomplete="off" style="min-width:140px;max-width:200px;">'
            // Availability toggle — Admin only, Super Admin never sees this.
            + (isAdmin
                ? '<button class="btn btn-sm btn-primary" id="availability-toggle" data-available="1">Available</button>'
                : '')
          + '</div>'
        + '</div>'
        + '<div id="chat-offline-banner" style="display:none;background:var(--warning,#f59e0b);color:#fff;font-size:11px;padding:6px 12px;border-radius:4px;margin-bottom:8px;">'
          + '<i class="ph-light ph-warning" style="margin-right:4px;"></i> Offline, showing cached data'
        + '</div>'
        + '<div style="display:flex;gap:6px;margin-bottom:12px;" id="chat-tab-bar">'
          + '<button class="btn btn-sm btn-primary" data-tab="all"      id="chat-tab-all">All</button>'
          + '<button class="btn btn-sm btn-ghost"   data-tab="unread"   id="chat-tab-unread">Unread</button>'
          + '<button class="btn btn-sm btn-ghost"   data-tab="pinned"   id="chat-tab-pinned">Pinned</button>'
          + '<button class="btn btn-sm btn-ghost"   data-tab="resolved" id="chat-tab-resolved">Resolved</button>'
        + '</div>'
        + '<div id="chat-sessions-wrap" class="chat-sessions-wrap"></div>';
    },

    renderSessionsList: function (sessions) {
      var wrap = safeEl('chat-sessions-wrap');
      if (!wrap) return;
      var ids = this._filteredSortedIds(sessions);
      if (ids.length === 0) {
        wrap.innerHTML =
          '<div class="empty-state">'
            + '<div class="empty-state-icon"><i class="ph-light ph-chat-circle-dots" style="font-size:32px;color:var(--muted);"></i></div>'
            + '<div class="empty-state-text">No conversations yet</div>'
          + '</div>';
        return;
      }
      var frag = document.createDocumentFragment();
      for (var i = 0; i < ids.length; i++) frag.appendChild(this._buildCard(ids[i], sessions[ids[i]]));
      wrap.innerHTML = '';
      wrap.appendChild(frag);
    },

    updateCard: function (sid, data, sessions) {
      var wrap = safeEl('chat-sessions-wrap');
      if (!wrap) return;
      if (wrap.querySelector('.empty-state') || wrap.innerHTML.trim() === '') wrap.innerHTML = '';
      var existing = wrap.querySelector('[data-sid="' + U.cssEscape(sid) + '"]');
      var newCard  = this._buildCard(sid, data);
      if (existing) existing.replaceWith(newCard);
      else wrap.appendChild(newCard);
      this._repositionCard(sid, sessions, wrap);
    },

    _repositionCard: function (sid, sessions, wrap) {
      var card = wrap.querySelector('[data-sid="' + U.cssEscape(sid) + '"]');
      if (!card) return;
      var ids      = this._filteredSortedIds(sessions);
      var pos      = ids.indexOf(sid);
      if (pos === -1) { card.remove(); return; }
      var allCards = wrap.querySelectorAll('[data-sid]');
      var domSids  = [];
      for (var i = 0; i < allCards.length; i++) { if (allCards[i] !== card) domSids.push(allCards[i].dataset.sid); }
      var insertBefore = null;
      for (var j = 0; j < domSids.length; j++) {
        if (ids.indexOf(domSids[j]) > pos) { insertBefore = wrap.querySelector('[data-sid="' + U.cssEscape(domSids[j]) + '"]'); break; }
      }
      if (insertBefore) wrap.insertBefore(card, insertBefore);
      else wrap.appendChild(card);
    },

    removeCard: function (sid) {
      var el = (safeEl('chat-sessions-wrap') || document).querySelector('[data-sid="' + U.cssEscape(sid) + '"]');
      if (el) el.remove();
    },

    _filteredSortedIds: function (sessions) {
      var tab    = ChatState.getFilterTab();
      var search = ChatState.getSearchQuery().toLowerCase();
      var ids    = Object.keys(sessions).filter(function (sid) {
        var s          = sessions[sid];
        var isResolved = s.status === 'resolved';
        // Resolved tab shows only resolved. All other tabs hide resolved.
        if (tab === 'resolved' && !isResolved)  return false;
        if (tab !== 'resolved' && isResolved)   return false;
        if (tab === 'unread'   && !s.unreadCount) return false;
        if (tab === 'pinned'   && !s.pinned)      return false;
        if (search && ((s.customerName || '') + ' ' + sid).toLowerCase().indexOf(search) === -1) return false;
        return true;
      });
      ids.sort(function (a, b) {
        var sa = sessions[a], sb = sessions[b];
        if (sb.pinned && !sa.pinned) return  1;
        if (sa.pinned && !sb.pinned) return -1;
        return (sb.lastMessageAt || 0) - (sa.lastMessageAt || 0);
      });
      return ids;
    },

    _buildCard: function (sid, s) {
      var avClass = avatarClass(sid);
      var avInit  = avatarInitials(sid);
      var time    = s.lastMessageAt ? fmtDateShort(s.lastMessageAt) : '';
      var preview = (s.lastMessage || '').substring(0, 70);
      var name    = s.customerName || sid.substring(0, 22);
      var badge   = s.unreadCount > 0
        ? '<span class="session-unread-count">' + Number(s.unreadCount) + '</span>'
        : s.status === 'resolved'
          ? '<span class="badge badge-delivered" style="font-size:9px;">Resolved</span>'
          : (s.pinned ? '<span class="badge badge-processing" style="font-size:9px;">Pinned</span>' : '');
      var card = document.createElement('div');
      card.className = 'chat-session-card' + (s.unreadCount > 0 ? ' unread' : '');
      card.setAttribute('data-sid',  sid);
      card.setAttribute('role',      'button');
      card.setAttribute('tabindex',  '0');
      card.innerHTML =
        '<div class="chat-avatar ' + esc(avClass) + '">' + esc(avInit) + '</div>'
        + '<div class="session-info">'
          + '<div class="session-id-label">' + esc(name) + '</div>'
          + '<div class="session-preview">' + esc(preview) + (preview.length >= 70 ? '...' : '') + '</div>'
        + '</div>'
        + '<div class="session-right"><span class="session-time">' + esc(time) + '</span>' + badge + '</div>';
      return card;
    },

    renderSessionShell: function (container, sessionId, isPinned) {
      var avClass = esc(avatarClass(sessionId));
      var avInit  = esc(avatarInitials(sessionId));
      var name    = esc(sessionId.substring(0, 26));

      container.innerHTML =
        '<button class="back-link" id="chat-back-btn">'
          + '<i class="ph-light ph-arrow-left" style="margin-right:4px;"></i> Inbox'
        + '</button>'
        + '<div class="section-header">'
          + '<div style="display:flex;align-items:center;gap:10px;">'
            + '<div class="chat-avatar ' + avClass + '" style="width:36px;height:36px;font-size:12px;">' + avInit + '</div>'
            + '<div>'
              + '<div style="font-size:14px;font-weight:500;" id="session-name-label">' + name + '</div>'
              + '<div id="session-status-label" style="font-size:11px;color:var(--muted);margin-top:1px;">Live Session</div>'
            + '</div>'
          + '</div>'
          + '<div style="display:flex;gap:8px;">'
            + '<button class="btn btn-sm btn-ghost" id="chat-invite-btn">'
              + '<i class="ph-light ph-user-plus" style="margin-right:4px;"></i>Invite'
            + '</button>'
            + '<button class="btn btn-sm btn-ghost" id="chat-pin-btn" data-pinned="' + (isPinned ? '1' : '0') + '">'
              + (isPinned ? 'Unpin' : 'Pin')
            + '</button>'
            + '<button class="btn btn-sm btn-danger" id="chat-resolve-btn">'
              + '<i class="ph-light ph-check-circle" style="margin-right:4px;"></i>Resolve'
            + '</button>'
          + '</div>'
        + '</div>'
        + '<div class="chat-view-wrap">'
          + '<div id="chat-load-more-wrap" style="text-align:center;padding:6px;display:none;">'
            + '<button class="btn btn-sm btn-ghost" id="chat-load-more-btn">Load older messages</button>'
          + '</div>'
          + '<div id="chat-history-start" style="display:none;text-align:center;color:var(--muted);font-size:10.5px;padding:8px 0;">Beginning of conversation</div>'
          + '<div class="chat-messages-panel" id="chat-messages-panel">'
            + '<div style="text-align:center;color:var(--muted);font-size:11px;padding:24px;">Loading...</div>'
          + '</div>'
          + '<div id="chat-new-msg-banner" style="display:none;text-align:center;padding:4px 0;">'
            + '<button class="btn btn-sm btn-primary" id="chat-scroll-down-btn">'
              + '<i class="ph-light ph-arrow-down" style="margin-right:4px;"></i> New messages'
            + '</button>'
          + '</div>'
          + '<div class="typing-indicator" id="typing-indicator" style="display:none;align-items:center;gap:2px;">'
            + '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>'
            + '<em style="font-size:10px;margin-left:6px;">Customer is typing...</em>'
          + '</div>'
          + '<div class="quick-replies" id="quick-replies-row">'
            + QUICK_REPLIES.map(function (r) { return '<button class="quick-reply-btn" data-reply="' + esc(r) + '">' + esc(r) + '</button>'; }).join('')
          + '</div>'
          + '<div class="reply-box">'
            + '<input id="reply-input" placeholder="Write a reply..." autocomplete="off">'
            + '<button class="chat-send-btn" id="chat-send-btn">Send</button>'
          + '</div>'
        + '</div>'
        + '<div class="card" style="margin-top:12px;">'
          + '<div class="card-header"><span class="card-title">Customer</span></div>'
          + '<div style="padding:12px 14px;">'
            + '<div class="info-row" style="background:none;border:none;padding:6px 0;display:flex;flex-direction:column;gap:2px;">'
              + '<span class="label" style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);">Name</span>'
              + '<span id="cinfo-name" style="font-size:12px;font-weight:400;word-break:break-all;">-</span>'
            + '</div>'
            + '<div class="info-row" style="background:none;border:none;padding:6px 0;display:flex;flex-direction:column;gap:2px;">'
              + '<span class="label" style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);">Email</span>'
              + '<span id="cinfo-email" style="font-size:12px;font-weight:400;word-break:break-all;">-</span>'
            + '</div>'
            + '<div class="info-row" style="background:none;border:none;padding:6px 0;display:flex;flex-direction:column;gap:2px;">'
              + '<span class="label" style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);">Session</span>'
              + '<span style="font-size:12px;font-weight:400;word-break:break-all;">' + esc(sessionId) + '</span>'
            + '</div>'
            + '<div style="margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px;">'
              + '<div style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:6px;">Page when they messaged</div>'
              + '<div id="cinfo-page"><span style="font-size:10.5px;color:var(--muted);">Loading...</span></div>'
            + '</div>'
            + '<div style="margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px;">'
              + '<div style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:6px;">Cart when they messaged</div>'
              + '<div id="cinfo-cart"><span style="font-size:10.5px;color:var(--muted);">Loading...</span></div>'
            + '</div>'
            + '<div style="margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px;">'
              + '<div style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:6px;">Order history</div>'
              + '<div id="cinfo-orders"><span style="font-size:10.5px;color:var(--muted);">Loading...</span></div>'
            + '</div>'
            + '<div style="margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px;">'
              + '<div style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:6px;">Reviews</div>'
              + '<div id="cinfo-reviews"><span style="font-size:10.5px;color:var(--muted);">Loading...</span></div>'
            + '</div>'
            + '<div style="margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px;">'
              + '<div style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:6px;">Customer satisfaction</div>'
              + '<div id="cinfo-satisfaction"><span style="font-size:10.5px;color:var(--muted);">Loading...</span></div>'
            + '</div>'
          + '</div>'
        + '</div>'
        + '<div class="card" style="margin-top:12px;">'
          + '<div class="card-header">'
            + '<span class="card-title">Support Notes</span>'
            + '<span id="note-lock-indicator" style="font-size:9px;color:var(--warning,#f59e0b);margin-left:8px;display:none;">Locked by another admin</span>'
          + '</div>'
          + '<div style="padding:12px 14px;">'
            + '<textarea id="chat-note" style="width:100%;border:0.5px solid var(--border-med);padding:8px;font-family:Inter,sans-serif;font-size:11.5px;font-weight:300;min-height:80px;background:var(--surface2);outline:none;border-radius:7px;resize:vertical;" placeholder="Internal notes..."></textarea>'
            + '<button class="btn btn-sm btn-ghost" id="chat-save-note-btn" style="margin-top:7px;width:100%;">Save Note</button>'
          + '</div>'
        + '</div>';
    },

    renderInviteModal: function (admins, sessionId, inviterName) {
      var existing = document.getElementById('admin-invite-modal-backdrop');
      if (existing) existing.remove();

      var currentUid = getAdminId();
      var options    = admins.filter(function(a) { return a.id !== currentUid; });

      var optionsHtml = options.length === 0
        ? '<div style="font-size:11px;color:var(--muted);padding:8px 0;">No other admins available.</div>'
        : options.map(function(a) {
            var displayName = a.data.name || a.data.email || a.id;
            var available   = a.available !== false; // default true if not set
            return '<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:0.5px solid var(--border);">'
              + '<div>'
                + '<div style="font-size:12px;font-weight:500;">' + esc(displayName) + '</div>'
                + '<div style="font-size:10px;color:var(--muted);display:flex;align-items:center;gap:4px;">'
                  + '<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:' + (available ? 'var(--success,#22c55e)' : 'var(--danger,#ef4444)') + ';"></span>'
                  + (available ? 'Available' : 'Busy')
                + '</div>'
              + '</div>'
              + (available
                  ? '<button class="btn btn-sm btn-ghost invite-admin-confirm-btn"'
                      + ' data-uid="'  + esc(a.id)          + '"'
                      + ' data-name="' + esc(displayName)    + '">'
                      + '<i class="ph-light ph-user-plus" style="margin-right:4px;"></i>Invite'
                    + '</button>'
                  : '<span style="font-size:10px;color:var(--muted);">Unavailable</span>')
            + '</div>';
          }).join('');

      var backdrop = document.createElement('div');
      backdrop.id  = 'admin-invite-modal-backdrop';
      backdrop.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;';
      backdrop.innerHTML =
        '<div style="background:var(--surface,#fff);border:0.5px solid var(--border);border-radius:10px;padding:24px;width:100%;max-width:380px;position:relative;">'
          + '<div style="font-size:10px;letter-spacing:0.2em;text-transform:uppercase;color:var(--muted);margin-bottom:16px;">Invite to Chat</div>'
          + '<div id="invite-admins-list">' + optionsHtml + '</div>'
          + '<button class="btn btn-sm btn-ghost" id="invite-modal-close-btn" style="margin-top:16px;width:100%;">Cancel</button>'
        + '</div>';

      document.body.appendChild(backdrop);

      document.getElementById('invite-modal-close-btn').addEventListener('click', function() { backdrop.remove(); });
      backdrop.addEventListener('click', function(e) { if (e.target === backdrop) backdrop.remove(); });

      var btns = backdrop.querySelectorAll('.invite-admin-confirm-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].addEventListener('click', function(e) {
          var btn  = e.currentTarget;
          var uid  = btn.getAttribute('data-uid');
          var name = btn.getAttribute('data-name');
          btn.disabled    = true;
          btn.textContent = 'Sending...';
          ChatDB.inviteAdmin(sessionId, uid, inviterName || PLATFORM_NAME)
            .then(function() {
              showToast('Invite sent to ' + name);
              backdrop.remove();
            })
            .catch(function(err) {
              showToast('Failed to invite: ' + err.message, 'error');
              btn.disabled = false;
              btn.innerHTML = '<i class="ph-light ph-user-plus" style="margin-right:4px;"></i>Invite';
            });
        });
      }
    },

    renderCustomerInfo: function (sessionData, sessionId) {
      var nameEl    = safeEl('cinfo-name');
      var emailEl   = safeEl('cinfo-email');
      var cartEl    = safeEl('cinfo-cart');
      var ordersEl  = safeEl('cinfo-orders');
      var reviewsEl = safeEl('cinfo-reviews');
      // Only a real logged-in account carries customerEmail (chat.js
      // only fills it in for a non-anonymous user) — guests have nothing
      // here to match an account's order/review history against.
      var custEmail = (sessionData.customerEmail || '').trim().toLowerCase();

      if (nameEl)  nameEl.textContent  = sessionData.customerName  || 'Guest';
      if (emailEl) emailEl.textContent = sessionData.customerEmail || '-';

      // The page they were on when they last sent a message (chat.js
      // saveChatPage()), linked so the team can open it.
      var pageEl = safeEl('cinfo-page');
      if (pageEl) {
        var pg = sessionData.page;
        if (pg && pg.label) {
          var href = /^\//.test(pg.url || '') ? 'https://janedore.co.za' + pg.url : '';
          pageEl.innerHTML = (href
            ? '<a href="' + esc(href) + '" target="_blank" rel="noopener" style="font-size:10.5px;color:var(--text);text-decoration:underline;text-underline-offset:2px;">' + esc(pg.label) + '</a>'
            : '<span style="font-size:10.5px;color:var(--text);">' + esc(pg.label) + '</span>');
        } else {
          pageEl.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">Not recorded</span>';
        }
      }

      if (cartEl) {
        var cart = sessionData.cart;
        if (!cart || !Array.isArray(cart) || cart.length === 0) {
          cartEl.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">Empty cart</span>';
        } else {
          var cartTotal = cart.reduce(function(sum, i) { return sum + (i.price || 0) * (i.qty || 1); }, 0);
          var cartHtml  = cart.map(function(i) {
            var label = esc(i.name || '');
            if (i.color) label += ' · ' + esc(i.color);
            if (i.size && i.size !== 'OS') label += ' / ' + esc(i.size);
            if (i.qty > 1) label += ' x' + i.qty;
            return '<div style="display:flex;justify-content:space-between;font-size:10.5px;padding:2px 0;">'
              + '<span style="color:var(--text);">' + label + '</span>'
              + '<span style="color:var(--muted);">R' + Number((i.price || 0) * (i.qty || 1)).toLocaleString('en-ZA') + '</span>'
              + '</div>';
          }).join('');
          cartHtml += '<div style="display:flex;justify-content:space-between;font-size:10px;font-weight:500;margin-top:4px;border-top:0.5px solid var(--border);padding-top:4px;">'
            + '<span>Total</span><span>R' + Number(cartTotal).toLocaleString('en-ZA') + '</span></div>';
          cartEl.innerHTML = cartHtml;
        }
      }

      if (ordersEl) {
        if (custEmail) {
          window._ordersRef.where('customerEmail', '==', custEmail)
            .orderBy('createdAt', 'desc').limit(5).get()
            .then(function(snap) {
              var el = safeEl('cinfo-orders');
              if (!el) return;
              if (snap.empty) {
                el.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">No orders from this customer</span>';
                return;
              }
              var html = snap.docs.map(function(d) {
                var o       = d.data();
                var status  = o.status || 'pending';
                var raw     = o.createdAt;
                var date    = raw ? (raw.toDate ? raw.toDate() : new Date(raw)) : null;
                var dateStr = date ? date.toLocaleDateString('en-ZA', { day:'2-digit', month:'short', year:'numeric' }) : '-';
                var total   = 'R' + Number(o.subtotal || o.total || 0).toLocaleString('en-ZA');
                return '<div style="padding:4px 0;border-bottom:0.5px solid var(--border);">'
                  + '<div style="display:flex;justify-content:space-between;font-size:10.5px;">'
                  + '<span style="font-weight:500;">' + esc(o.orderNumber || d.id.substring(0, 10)) + '</span>'
                  + '<span>' + total + '</span></div>'
                  + '<div style="display:flex;justify-content:space-between;font-size:9.5px;color:var(--muted);margin-top:1px;">'
                  + '<span>' + dateStr + '</span>'
                  + '<span class="badge badge-' + esc(status) + '" style="font-size:8px;">' + esc(status) + '</span>'
                  + '</div></div>';
              }).join('');
              el.innerHTML = html;
            })
            .catch(function() {
              var el = safeEl('cinfo-orders');
              if (el) el.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">Could not load orders</span>';
            });
        } else {
          ordersEl.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">Guest, not signed in</span>';
        }
      }

      if (reviewsEl) {
        if (custEmail) {
          window._reviewsRef.where('email', '==', custEmail)
            .orderBy('createdAt', 'desc').limit(5).get()
            .then(function(snap) {
              var el = safeEl('cinfo-reviews');
              if (!el) return;
              if (snap.empty) {
                el.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">No reviews from this customer</span>';
                return;
              }
              var html = snap.docs.map(function(d) {
                var r       = d.data();
                var raw     = r.createdAt;
                var date    = raw ? (raw.toDate ? raw.toDate() : new Date(raw)) : null;
                var dateStr = date ? date.toLocaleDateString('en-ZA', { day:'2-digit', month:'short', year:'numeric' }) : '-';
                var stars   = '★'.repeat(r.rating || 0) + '☆'.repeat(5 - (r.rating || 0));
                return '<div style="padding:4px 0;border-bottom:0.5px solid var(--border);">'
                  + '<div style="font-size:10.5px;">' + stars + '</div>'
                  + '<div style="font-size:10px;color:var(--text);margin-top:1px;">' + esc(r.text || 'No comment') + '</div>'
                  + '<div style="font-size:9.5px;color:var(--muted);margin-top:1px;">' + dateStr + '</div>'
                  + '</div>';
              }).join('');
              el.innerHTML = html;
            })
            .catch(function() {
              var el = safeEl('cinfo-reviews');
              if (el) el.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">Could not load reviews</span>';
            });
        } else {
          reviewsEl.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">Guest, not signed in</span>';
        }
      }

      // Satisfaction result.
      var satEl = safeEl('cinfo-satisfaction');
      if (satEl && sessionId) {
        rtdb.ref(window._CHAT_ROOT + '/' + sessionId + '/meta/satisfaction').once('value')
          .then(function (snap) {
            var el = safeEl('cinfo-satisfaction');
            if (!el) return;
            var sat = snap.val();
            if (!sat) {
              el.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">Not yet rated</span>';
              return;
            }
            var dot   = sat.satisfied
              ? '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--success,#22c55e);margin-right:5px;vertical-align:middle;"></span>'
              : '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--danger,#ef4444);margin-right:5px;vertical-align:middle;"></span>';
            var label = sat.satisfied ? 'Satisfied' : 'Needs follow-up';
            var time  = sat.respondedAt ? ' · ' + window._fmtTime(sat.respondedAt) : '';
            el.innerHTML = '<span style="font-size:10.5px;">' + dot + label + '<span style="color:var(--muted);">' + time + '</span></span>';
          })
          .catch(function () {
            var el = safeEl('cinfo-satisfaction');
            if (el) el.innerHTML = '<span style="font-size:10.5px;color:var(--muted);">Could not load</span>';
          });
      }
    },

    renderMessages: function (msgs, panel) {
      if (!panel) return;
      if (!msgs || msgs.length === 0) {
        panel.innerHTML = '<div style="text-align:center;color:var(--muted);font-size:11px;padding:24px;">No messages yet.</div>';
        return;
      }
      var frag   = document.createDocumentFragment();
      var groups = U.groupMessages(msgs);
      for (var i = 0; i < groups.length; i++) frag.appendChild(this._buildGroup(groups[i]));
      panel.innerHTML = '';
      panel.appendChild(frag);
      U.scrollToBottom(panel);
    },

    appendMessage: function (msg, panel, tempKey) {
      if (!panel) return;
      var wasAtBottom = U.isNearBottom(panel);
      if (tempKey) {
        var optEl = panel.querySelector('[data-key="' + tempKey + '"]');
        if (optEl) { optEl.replaceWith(this._buildBubble(msg)); if (wasAtBottom) U.scrollToBottom(panel, true); return; }
      }
      var isAdmin  = msg.sender !== 'customer';
      var groupCls = isAdmin ? 'msg-group--admin' : 'msg-group--customer';
      var lastGroup = panel.querySelector('.msg-group:last-child');
      if (lastGroup && lastGroup.classList.contains(groupCls)) lastGroup.appendChild(this._buildBubble(msg));
      else { var g = document.createElement('div'); g.className = 'msg-group ' + groupCls; g.appendChild(this._buildBubble(msg)); panel.appendChild(g); }
      if (wasAtBottom) { U.scrollToBottom(panel, true); var banner = safeEl('chat-new-msg-banner'); if (banner) banner.style.display = 'none'; }
      else { var banner2 = safeEl('chat-new-msg-banner'); if (banner2) banner2.style.display = 'block'; }
    },

    prependMessages: function (msgs, panel) {
      if (!panel || !msgs || msgs.length === 0) return;
      var prevTop       = panel.scrollTop;
      var groups        = U.groupMessages(msgs);
      var frag          = document.createDocumentFragment();
      var firstOldGroup = panel.querySelector('.msg-group:first-child');
      for (var i = 0; i < groups.length; i++) {
        var group   = groups[i];
        var isAdmin = group.sender !== 'customer';
        var cls     = isAdmin ? 'msg-group--admin' : 'msg-group--customer';
        if (i === groups.length - 1 && firstOldGroup && firstOldGroup.classList.contains(cls)) {
          for (var j = 0; j < group.items.length; j++) firstOldGroup.insertBefore(this._buildBubble(group.items[j]), firstOldGroup.firstChild);
          break;
        }
        frag.appendChild(this._buildGroup(group));
      }
      panel.insertBefore(frag, panel.firstChild);
      U.raf(function () { panel.scrollTop = prevTop + (panel.scrollHeight - prevTop - panel.clientHeight); });
    },

    appendOptimisticMessage: function (text, panel, senderName) {
      if (!panel) return null;
      var tempKey = '__opt_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      var bubble  = this._buildBubble({
        _key: tempKey, text: text, sender: 'admin',
        senderName: senderName || PLATFORM_NAME,
        createdAt: Date.now(), read: false, delivered: false
      });
      bubble.style.opacity = '0.6';
      var lastGroup = panel.querySelector('.msg-group:last-child');
      if (lastGroup && lastGroup.classList.contains('msg-group--admin')) lastGroup.appendChild(bubble);
      else { var g = document.createElement('div'); g.className = 'msg-group msg-group--admin'; g.appendChild(bubble); panel.appendChild(g); }
      U.scrollToBottom(panel, true);
      return tempKey;
    },

    _buildGroup: function (group) {
      var el = document.createElement('div');
      el.className = 'msg-group' + (group.sender !== 'customer' ? ' msg-group--admin' : ' msg-group--customer');
      for (var i = 0; i < group.items.length; i++) el.appendChild(this._buildBubble(group.items[i]));
      return el;
    },

    _buildBubble: function (m) {
      var isSystem = m.sender === 'system';
      var isAdmin  = m.sender === 'admin';

      // System messages — centred pill, no bubble.
      if (isSystem) {
        var sysWrap = document.createElement('div');
        sysWrap.style.cssText = 'text-align:center;padding:6px 0;';
        sysWrap.innerHTML = '<span style="font-size:10px;color:var(--muted);background:var(--surface2);padding:3px 10px;border-radius:20px;">' + esc(m.text || '') + '</span>';
        return sysWrap;
      }

      var wrap   = document.createElement('div');
      wrap.className = 'chat-msg-admin' + (isAdmin ? '' : ' customer-msg');
      if (m._key) wrap.setAttribute('data-key', m._key);

      var isImage = m.type === 'image' && m.imageUrl;

      var bubble = document.createElement('div');
      bubble.className = 'chat-bubble' + (isImage ? ' chat-bubble-image' : '');
      if (isImage) {
        // src is a stored URL, never user-authored HTML — same safe
        // pattern as every other image rendered from stored data
        // elsewhere in admin (product/vendor thumbnails, etc.).
        var img = document.createElement('img');
        img.src = m.imageUrl;
        img.alt = 'Photo from customer';
        img.loading = 'lazy';
        img.onclick = function () { window.open(m.imageUrl, '_blank', 'noopener'); };
        bubble.appendChild(img);
      } else {
        bubble.textContent = m.text || '';
      }

      var statusHtml = '';
      if (isAdmin) {
        if (m.read)           statusHtml = '<span class="msg-status msg-status--read"      title="Read">&#10003;&#10003;</span>';
        else if (m.delivered) statusHtml = '<span class="msg-status msg-status--delivered" title="Delivered">&#10003;&#10003;</span>';
        else                  statusHtml = '<span class="msg-status msg-status--sent"      title="Sent">&#10003;</span>';
      }

      // Display name: use senderName if stored on message, otherwise
      // fall back to sync cache. Customers show as "Customer".
      var displayName = isAdmin
        ? (m.senderName || getAdminDisplayNameSync())
        : 'Customer';

      var meta = document.createElement('div');
      meta.className = 'msg-meta';
      meta.innerHTML = esc(displayName) + ' · ' + esc(m.createdAt ? fmtTime(m.createdAt) : '') + statusHtml;

      wrap.appendChild(bubble);
      // Product cards JAI (the AI) suggested alongside this reply —
      // m.products is a trimmed snapshot written at send time (chat.js's
      // buildProductCardSnapshot()), not a live re-match against the
      // message text, so this always shows exactly what the customer
      // was shown, even if the catalog has changed since. Previously
      // nothing was ever saved here, so a conversation that referenced
      // a product never showed it on this side at all.
      if (m.products && m.products.length) wrap.appendChild(this._buildProductCards(m.products));
      wrap.appendChild(meta);
      return wrap;
    },

    _buildProductCards: function (products) {
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin:6px 0;';
      products.forEach(function (p) {
        var price = (p.salePrice != null)
          ? '<span style="text-decoration:line-through;color:var(--muted);margin-right:5px;">R' + Number(p.price || 0).toLocaleString('en-ZA') + '</span>R' + Number(p.salePrice).toLocaleString('en-ZA')
          : 'R' + Number(p.price || 0).toLocaleString('en-ZA');
        var card = document.createElement('div');
        card.style.cssText = 'display:flex;align-items:center;gap:8px;background:var(--surface2);border:0.5px solid var(--border);border-radius:8px;padding:6px 8px;max-width:240px;';
        card.innerHTML =
          (p.image ? '<img src="' + esc(p.image) + '" alt="" style="width:36px;height:36px;object-fit:cover;border-radius:5px;flex-shrink:0;">' : '') +
          '<div style="min-width:0;">' +
            '<div style="font-size:11px;font-weight:500;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(p.name || '') + '</div>' +
            '<div style="font-size:10px;color:var(--muted);">' + esc(p.brand || '') + ' · ' + price + '</div>' +
          '</div>';
        row.appendChild(card);
      });
      return row;
    },

    setTypingVisible:   function (v) { var el = safeEl('typing-indicator'); if (el) el.style.display = v ? 'flex' : 'none'; },
    setLoadMoreVisible: function (v) { var w = safeEl('chat-load-more-wrap'); if (w) w.style.display = v ? 'block' : 'none'; var h = safeEl('chat-history-start'); if (h) h.style.display = v ? 'none' : 'block'; },
    setSendLock:        function (locked) { var input = safeEl('reply-input'); var btn = safeEl('chat-send-btn'); if (input) input.disabled = locked; if (btn) btn.disabled = locked; },
    setOfflineBanner:   function (offline) { var el = safeEl('chat-offline-banner'); if (el) el.style.display = offline ? 'block' : 'none'; },
    setPinButton:       function (pinned)  { var btn = safeEl('chat-pin-btn'); if (btn) { btn.textContent = pinned ? 'Unpin' : 'Pin'; btn.setAttribute('data-pinned', pinned ? '1' : '0'); } },
    setTabActive:       function (tab)     { ['all','unread','pinned','resolved'].forEach(function (t) { var b = safeEl('chat-tab-' + t); if (b) b.className = 'btn btn-sm ' + (t === tab ? 'btn-primary' : 'btn-ghost'); }); },
    setNoteLock:        function (locked)  { var indicator = safeEl('note-lock-indicator'); var noteEl = safeEl('chat-note'); var saveBtn = safeEl('chat-save-note-btn'); if (indicator) indicator.style.display = locked ? 'inline' : 'none'; if (noteEl) noteEl.disabled = locked; if (saveBtn) saveBtn.disabled = locked; },
    // Reflect live status on the open session panel — re-enables the
    // Resolve button and restores the "Live Session" label if a customer
    // reopens a conversation the admin had already resolved.
    setResolvedState:   function (isResolved) {
      var resolveBtn = safeEl('chat-resolve-btn');
      var statusEl   = safeEl('session-status-label');
      if (resolveBtn) resolveBtn.disabled = isResolved;
      if (statusEl) {
        statusEl.textContent = isResolved ? 'Resolved' : 'Live Session';
        statusEl.style.color = isResolved ? 'var(--success)' : '';
      }
    }
  };

  // ── Controller ────────────────────────────────────────────────
  var ChatController = {
    _detachInbox: function () {
      var map = { inboxAdded: 'child_added', inboxChanged: 'child_changed', inboxRemoved: 'child_removed' };
      Object.keys(map).forEach(function (name) { var sub = ChatState.getSub(name); if (sub) { ChatDB.detach(sub, map[name]); ChatState.clearSub(name); } });
    },
    _detachMsgSub: function () { var sub = ChatState.getSub('msgAdded'); if (sub) { ChatDB.detach(sub, 'child_added'); ChatState.clearSub('msgAdded'); } },
    _detachSession: function (sessionId) {
      this._detachMsgSub();
      var typing = ChatState.getSub('typing');
      if (typing) { ChatDB.detach(typing, 'value'); ChatState.clearSub('typing'); }
      var status = ChatState.getSub('status');
      if (status) { ChatDB.detach(status, 'value'); ChatState.clearSub('status'); }
      if (sessionId) { ChatDB.setAdminTyping(sessionId, false); ChatDB.unlockNote(sessionId); }
      var t = ChatState.getTypingTimer(); if (t) { clearTimeout(t); ChatState.setTypingTimer(null); }
    },
    _initConnectionMonitor: function () {
      var existing = ChatState.getSub('connected'); if (existing) { ChatDB.detach(existing, 'value'); ChatState.clearSub('connected'); }
      var firstEvent = true;
      ChatState.registerSub('connected', ChatDB.subscribeConnected(function (online) {
        if (firstEvent) { firstEvent = false; return; }
        ChatRenderer.setOfflineBanner(!online);
        if (online) { var sid = ChatState.getActiveSid(); if (sid) { var gen = ChatState.bumpReadGen(); ChatDB.markSessionAsRead(sid, gen); } }
      }));
    },

    loadInbox: function () {
      var self = this;
      var mc   = safeEl('main-content');
      if (!mc) return;
      self._detachSession(ChatState.getActiveSid());
      self._detachInbox();
      ChatState.resetSession();
      ChatRenderer.renderInboxShell(mc);
      self._bindInboxEvents();
      self._initConnectionMonitor();
      initPresence();
      listenForInvites();
      var cached = U.lsGet(Cfg.LS_KEY, Cfg.LS_TTL_MS);
      if (cached) {
        ChatState.setSessions(cached);
        ChatRenderer.renderSessionsList(cached);
      } else {
        var wrap = safeEl('chat-sessions-wrap');
        if (wrap) wrap.innerHTML =
          '<div class="empty-state">'
            + '<div class="empty-state-icon"><i class="ph-light ph-spinner" style="font-size:24px;color:var(--muted);"></i></div>'
            + '<div class="empty-state-text">Loading conversations...</div>'
          + '</div>';
      }
      self._subscribeInbox();
    },

    _subscribeInbox: function () {
      var self = this;
      self._detachInbox();
      var subs = ChatDB.subscribeInbox(
        function (sid, data) { checkHumanRequest(sid, data); var entry = ChatState.upsertSession(sid, data); ChatRenderer.updateCard(sid, entry, ChatState.getSessions()); U.lsSet(Cfg.LS_KEY, ChatState.getSessions()); },
        function (sid, data) { checkHumanRequest(sid, data); var entry = ChatState.upsertSession(sid, data); ChatRenderer.updateCard(sid, entry, ChatState.getSessions()); U.lsSet(Cfg.LS_KEY, ChatState.getSessions()); },
        function (sid)       { ChatState.removeSession(sid); ChatRenderer.removeCard(sid); U.lsSet(Cfg.LS_KEY, ChatState.getSessions()); },
        function ()          { self._retryInbox(0); }
      );
      ChatState.registerSub('inboxAdded',   subs.added);
      ChatState.registerSub('inboxChanged', subs.changed);
      ChatState.registerSub('inboxRemoved', subs.removed);
    },

    _retryInbox: function (attempt) {
      var self = this;
      if (attempt >= Cfg.RETRY_MAX_ATTEMPTS) { showToast('Inbox connection lost. Please reload.', 'error'); return; }
      setTimeout(function () { self._subscribeInbox(); }, U.retryDelay(attempt));
    },

    openSession: function (sessionId) {
      var self = this;
      if (!sessionId || ChatState.getActiveSid() === sessionId) return;
      self._detachSession(ChatState.getActiveSid());
      ChatState.resetSession();
      ChatState.setActiveSid(sessionId);
      var mc = safeEl('main-content'); if (!mc) return;
      var sessionData = ChatState.getSession(sessionId);
      ChatRenderer.renderSessionShell(mc, sessionId, sessionData ? !!sessionData.pinned : false);
      self._bindSessionEvents(sessionId);
      ChatRenderer.setTypingVisible(false);
      var gen = ChatState.bumpReadGen(); ChatDB.markSessionAsRead(sessionId, gen);
      ChatDB.loadNote(sessionId).then(function (snap) { var el = safeEl('chat-note'); if (el && snap.val()) el.value = snap.val(); }).catch(function () {});
      if (sessionData) {
        if (sessionData.customerName) { var nameEl = safeEl('session-name-label'); if (nameEl) nameEl.textContent = sessionData.customerName; }
        ChatRenderer.renderCustomerInfo(sessionData, sessionId);
        ChatRenderer.setResolvedState(sessionData.status === 'resolved');
      }
      rtdb.ref(INBOX_ROOT + '/' + sessionId).once('value').then(function(snap) {
        if (ChatState.getActiveSid() !== sessionId) return;
        var fresh = snap.val();
        if (!fresh) return;
        ChatState.upsertSession(sessionId, fresh);
        ChatRenderer.renderCustomerInfo(fresh, sessionId);
        var nameEl2 = safeEl('session-name-label');
        if (nameEl2 && fresh.customerName) nameEl2.textContent = fresh.customerName;
      }).catch(function() {});

      // "X joined the chat" fires inside acceptInvite() — not here.
      // Super Admin opens silently. Admin only announces after accepting.
      ChatState.markJoinedSession(sessionId);

      ChatDB.loadAndSubscribeMessages(sessionId,
        function (msgs, hasMore) {
          if (ChatState.getActiveSid() !== sessionId) return;
          ChatState.setActiveMessages(msgs);
          ChatState.setHasMore(hasMore);
          ChatRenderer.renderMessages(msgs, safeEl('chat-messages-panel'));
          ChatRenderer.setLoadMoreVisible(hasMore);
        },
        function (msg) {
          if (ChatState.getActiveSid() !== sessionId) return;
          var tempKey = (msg.sender === 'admin') ? ChatState.confirmOptimistic(msg) : null;
          var added   = ChatState.appendMessage(msg);
          if (!added && !tempKey) return;
          ChatRenderer.appendMessage(msg, safeEl('chat-messages-panel'), tempKey);
          if (msg.sender === 'customer') {
            _playNotifSound();
            ChatDB.markSessionAsRead(sessionId, ChatState.bumpReadGen());
          }
        },
        function (sub) {
          if (ChatState.getActiveSid() !== sessionId) { ChatDB.detach(sub, 'child_added'); return; }
          var existing = ChatState.getSub('msgAdded');
          if (existing) ChatDB.detach(existing, 'child_added');
          ChatState.clearSub('msgAdded');
          ChatState.registerSub('msgAdded', sub);
        },
        function () {
          if (ChatState.getActiveSid() !== sessionId) return;
          self._retryMsgSub(sessionId, 0);
        }
      );
      ChatState.registerSub('typing', ChatDB.subscribeTyping(sessionId, function (isTyping) {
        if (ChatState.getActiveSid() === sessionId) ChatRenderer.setTypingVisible(isTyping);
      }));
      // Keep the Resolve button and status label in sync with the
      // conversation's live status, so a customer reopening a resolved
      // chat doesn't leave the admin's panel stuck in the resolved state.
      ChatState.registerSub('status', ChatDB.subscribeStatus(sessionId, function (status) {
        if (ChatState.getActiveSid() !== sessionId) return;
        ChatRenderer.setResolvedState(status === 'resolved');
      }));
    },

    _retryMsgSub: function (sessionId, attempt) {
      var self = this;
      if (attempt >= Cfg.RETRY_MAX_ATTEMPTS || ChatState.getActiveSid() !== sessionId) return;
      self._detachMsgSub();
      setTimeout(function () {
        if (ChatState.getActiveSid() !== sessionId) return;
        ChatDB.loadAndSubscribeMessages(sessionId,
          function (msgs, hasMore) { if (ChatState.getActiveSid() !== sessionId) return; ChatState.setActiveMessages(msgs); ChatState.setHasMore(hasMore); ChatRenderer.renderMessages(msgs, safeEl('chat-messages-panel')); ChatRenderer.setLoadMoreVisible(hasMore); },
          function (msg) { if (ChatState.getActiveSid() !== sessionId) return; var tempKey = (msg.sender === 'admin') ? ChatState.confirmOptimistic(msg) : null; var added = ChatState.appendMessage(msg); if (!added && !tempKey) return; ChatRenderer.appendMessage(msg, safeEl('chat-messages-panel'), tempKey); },
          function (sub) { if (ChatState.getActiveSid() !== sessionId) { ChatDB.detach(sub, 'child_added'); return; } var existing = ChatState.getSub('msgAdded'); if (existing) ChatDB.detach(existing, 'child_added'); ChatState.clearSub('msgAdded'); ChatState.registerSub('msgAdded', sub); },
          function () { self._retryMsgSub(sessionId, attempt + 1); }
        );
      }, U.retryDelay(attempt));
    },

    sendMessage: function (sessionId) {
      if (ChatState.isSending()) return;
      var input = safeEl('reply-input');
      var text  = input && input.value.trim();
      if (!text || !sessionId) return;
      var senderName = getAdminDisplayNameSync();
      ChatState.setSending(true); ChatRenderer.setSendLock(true); input.value = '';
      var panel   = safeEl('chat-messages-panel');
      var tempKey = ChatRenderer.appendOptimisticMessage(text, panel, senderName);
      if (tempKey) ChatState.registerOptimistic(tempKey);
      ChatDB.sendMessage(sessionId, text, senderName).catch(function (err) {
        showToast('Failed to send: ' + err.message, 'error');
        if (tempKey && panel) { var el = panel.querySelector('[data-key="' + tempKey + '"]'); if (el) el.remove(); }
        if (tempKey) ChatState.confirmOptimistic({ _key: '__evict__' });
        if (input) input.value = text;
      }).finally(function () { ChatState.setSending(false); ChatRenderer.setSendLock(false); if (input && !input.disabled) input.focus(); });
    },

    handleAdminTyping: function (sessionId) {
      ChatDB.setAdminTyping(sessionId, true);
      var t = ChatState.getTypingTimer(); if (t) clearTimeout(t);
      ChatState.setTypingTimer(setTimeout(function () { ChatDB.setAdminTyping(sessionId, false); ChatState.setTypingTimer(null); }, Cfg.TYPING_MS));
    },

    loadOlderMessages: function (sessionId) {
      if (ChatState.isLoadingOlder() || !ChatState.hasMore() || !ChatState.getOldestKey()) return;
      ChatState.setLoadingOlder(true);
      var btn = safeEl('chat-load-more-btn'); if (btn) { btn.disabled = true; btn.textContent = 'Loading...'; }
      ChatDB.loadOlderMessages(sessionId, ChatState.getOldestKey(), function (msgs, hasMore) {
        ChatState.setLoadingOlder(false);
        if (ChatState.getActiveSid() !== sessionId) return;
        var added = ChatState.prependMessages(msgs); ChatState.setHasMore(hasMore);
        ChatRenderer.prependMessages(added, safeEl('chat-messages-panel')); ChatRenderer.setLoadMoreVisible(hasMore);
        if (btn) { btn.disabled = false; btn.textContent = 'Load older messages'; }
      }, function () { ChatState.setLoadingOlder(false); showToast('Failed to load older messages', 'error'); if (btn) { btn.disabled = false; btn.textContent = 'Load older messages'; } });
    },

    openInviteModal: function (sessionId) {
      getAdminDisplayName().then(function (inviterName) {
        ChatDB.loadAdmins()
          .then(function(snap) {
            var admins = snap.docs.map(function(d) { return { id: d.id, data: d.data() }; });
            // Fetch availability for each admin from RTDB presence node.
            var presencePromises = admins.map(function (a) {
              return rtdb.ref(PRESENCE_ROOT + '/' + a.id + '/available').once('value')
                .then(function (s) { a.available = s.val() !== false; })
                .catch(function () { a.available = true; });
            });
            return Promise.all(presencePromises).then(function () {
              ChatRenderer.renderInviteModal(admins, sessionId, inviterName);
            });
          })
          .catch(function(err) { showToast('Could not load admins: ' + err.message, 'error'); });
      });
    },

    resolveSession: function (sessionId) {
      var self = this;

      // Guard against double-resolve — checks the button's current
      // disabled state (fast double-click) and the last-known session
      // status (stale/cached view) before doing anything.
      var resolveBtn  = safeEl('chat-resolve-btn');
      if (resolveBtn && resolveBtn.disabled) return;
      var sessionData = ChatState.getSession(sessionId);
      if (sessionData && sessionData.status === 'resolved') {
        showToast('This conversation is already resolved', 'info');
        return;
      }

      if (!confirm('Mark this conversation as resolved? The customer will be asked to rate their experience.')) return;

      // Disable immediately so a second click before the write completes
      // can't fire a second resolve.
      if (resolveBtn) resolveBtn.disabled = true;

      var ts      = firebase.database.ServerValue.TIMESTAMP;
      var updates = {};
      updates[CHAT_ROOT  + '/' + sessionId + '/meta/status']     = 'resolved';
      updates[CHAT_ROOT  + '/' + sessionId + '/meta/resolvedAt'] = ts;
      updates[INBOX_ROOT + '/' + sessionId + '/status']          = 'resolved';
      // System message visible to customer — triggers satisfaction prompt in chat.js.
      var msgRef = rtdb.ref(CHAT_ROOT + '/' + sessionId + '/messages').push();
      updates[CHAT_ROOT + '/' + sessionId + '/messages/' + msgRef.key] = {
        text:      'This conversation has been marked as resolved.',
        sender:    'system',
        type:      'resolved',
        createdAt: ts,
        read:      true,
        delivered: true,
        sessionId: sessionId
      };
      rtdb.ref('/').update(updates)
        .then(function () {
          showToast('Conversation resolved');
          ChatRenderer.setResolvedState(true);
        })
        .catch(function (e) {
          showToast('Error: ' + e.message, 'error');
          // The write failed, so it's not actually resolved — re-enable.
          var btn = safeEl('chat-resolve-btn');
          if (btn) btn.disabled = false;
        });
    },

    togglePin: function (sessionId) {
      var btn = safeEl('chat-pin-btn');
      ChatDB.togglePin(sessionId, btn ? btn.getAttribute('data-pinned') === '1' : false)
        .then(function (newPinned) { ChatRenderer.setPinButton(newPinned); showToast(newPinned ? 'Chat pinned' : 'Chat unpinned'); })
        .catch(function (e) { showToast('Error: ' + e.message, 'error'); });
    },
    saveNote:        function (sessionId) { var el = safeEl('chat-note'); if (el) ChatDB.saveNote(sessionId, el.value).then(function () { showToast('Note saved'); }).catch(function (e) { showToast('Error: ' + e.message, 'error'); }); },
    handleNoteFocus: function (sessionId) { ChatDB.lockNote(sessionId).then(function (result) { if (result.locked) { ChatRenderer.setNoteLock(true); showToast('Note is being edited by another admin', 'info'); } }).catch(function () {}); },
    handleNoteBlur:  function (sessionId) { ChatDB.unlockNote(sessionId); ChatRenderer.setNoteLock(false); },
    lookupOrders:    function (sessionId) {
      // Orders aren't tagged with the chat session they came from, so
      // this matches on the customer's account email instead — the same
      // field the Customer card's Order history/Reviews blocks use.
      // That email only exists once a real (non-anonymous) account is
      // behind the chat; guests have nothing to match against.
      var emailEl = safeEl('cinfo-email');
      var email   = emailEl ? emailEl.textContent.trim() : '';
      if (!email || email === '-') { showToast('No account email for this chat', 'info'); return; }
      ChatDB.lookupOrders(email.toLowerCase()).then(function (snap) { showToast(snap.empty ? 'No orders found' : 'Found ' + snap.size + ' order(s)', 'info'); }).catch(function () {});
    },
    setFilterTab:    function (tab) { ChatState.setFilterTab(tab); ChatRenderer.setTabActive(tab); ChatRenderer.renderSessionsList(ChatState.getSessions()); },
    setSearchQuery:  U.debounce(function (q) { ChatState.setSearchQuery(q); ChatRenderer.renderSessionsList(ChatState.getSessions()); }, Cfg.SEARCH_DEBOUNCE_MS),

    _bindInboxEvents: function () {
      var self = this;
      var tabBar   = safeEl('chat-tab-bar'); if (tabBar) tabBar.addEventListener('click', function (e) { var btn = e.target.closest('[data-tab]'); if (btn) self.setFilterTab(btn.dataset.tab); });
      var searchEl = safeEl('chat-search');  if (searchEl) searchEl.addEventListener('input', function (e) { self.setSearchQuery(e.target.value || ''); });
      var avToggle = safeEl('availability-toggle');
      if (avToggle) {
        avToggle.addEventListener('click', function () {
          var current = avToggle.getAttribute('data-available') === '1';
          setAvailability(!current);
        });
      }
      var wrap     = safeEl('chat-sessions-wrap');
      if (wrap) {
        wrap.addEventListener('click',   function (e) { var card = e.target.closest('[data-sid]'); if (card) self.openSession(card.dataset.sid); });
        wrap.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var card = e.target.closest('[data-sid]'); if (card) self.openSession(card.dataset.sid); } });
      }
    },

    _bindSessionEvents: function (sessionId) {
      var self = this;
      var on = function (id, ev, fn) { var el = safeEl(id); if (el) el.addEventListener(ev, fn); };

      // Back button — directly loads the inbox view without going through
      // switchTab(). This avoids the permission re-check that was incorrectly
      // denying access when returning from an open session.
      on('chat-back-btn', 'click', function () {
        self._detachSession(sessionId);
        ChatState.resetSession();
        self.loadInbox();
      });

      on('chat-pin-btn',       'click',   function () { self.togglePin(sessionId); });
      on('chat-resolve-btn',   'click',   function () { self.resolveSession(sessionId); });
      on('chat-invite-btn',    'click',   function () { self.openInviteModal(sessionId); });
      on('chat-orders-btn',    'click',   function () { self.lookupOrders(sessionId); });
      on('chat-send-btn',      'click',   function () { self.sendMessage(sessionId); });
      on('chat-save-note-btn', 'click',   function () { self.saveNote(sessionId); });
      on('chat-load-more-btn', 'click',   function () { self.loadOlderMessages(sessionId); });
      on('reply-input', 'keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); self.sendMessage(sessionId); } });
      on('reply-input', 'input',   function ()  { self.handleAdminTyping(sessionId); });
      on('chat-note',   'focus',   function ()  { self.handleNoteFocus(sessionId); });
      on('chat-note',   'blur',    function ()  { self.handleNoteBlur(sessionId); });
      on('quick-replies-row', 'click', function (e) { var btn = e.target.closest('[data-reply]'); if (btn) { var input = safeEl('reply-input'); if (input) { input.value = btn.dataset.reply; input.focus(); } } });
      on('chat-scroll-down-btn', 'click', function () { var panel = safeEl('chat-messages-panel'); if (panel) U.scrollToBottom(panel, true); var banner = safeEl('chat-new-msg-banner'); if (banner) banner.style.display = 'none'; });
    }
  };

  window._renderMessagesTab         = function () { ChatController.loadInbox(); };
  window._openChatSession           = function (sid) { ChatController.openSession(sid); };
  window._detachActiveChatListeners = function () { ChatController._detachSession(ChatState.getActiveSid()); ChatController._detachInbox(); };

  }

  initWhenReady();

})();
