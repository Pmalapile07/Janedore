// The website's customer chat (chat-widget.html + chat.js: live chat with
// the team over Realtime Database, AI replies through the bridge in
// index.html) inside the app. It opens from "Chat with us" on the Account
// tab; the website's floating bubble is hidden here (styles.css).
(function () {
  window._firebaseConfig = window._firebaseConfig || (typeof appFirebaseConfig !== 'undefined' ? appFirebaseConfig : null);
  try {
    if (typeof firebase !== 'undefined' && typeof firebase.appCheck === 'function') firebase.appCheck().activate('6Lcws70tAAAAAHkOHW258mogHkJ0RvHXqslHzAL6', true);
  } catch (e) { /* already active */ }
  let ready = null;
  function loadChat() {
    if (ready) return ready;
    ready = fetch('/chat-widget.html', { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error('Chat unavailable'); return r.text(); })
      .then(html => {
        const box = document.getElementById('chat-container');
        box.innerHTML = html;
        // Scripts inside the widget markup don't run from innerHTML.
        box.querySelectorAll('script').forEach(old => {
          const s = document.createElement('script');
          [...old.attributes].forEach(a => s.setAttribute(a.name, a.value));
          s.textContent = old.textContent;
          old.replaceWith(s);
        });
        return new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = '/chat.js';
          s.onload = resolve;
          s.onerror = () => reject(new Error('Chat unavailable'));
          document.body.appendChild(s);
        });
      })
      .catch(error => { ready = null; throw error; });
    return ready;
  }
  window.appOpenChat = function () {
    loadChat().then(() => {
      if (typeof toggleChat === 'function' && !document.body.classList.contains('chat-is-open')) toggleChat();
    }).catch(() => { if (typeof appShowToast === 'function') appShowToast('Chat isn’t available right now. Please try again.'); });
  };
  document.addEventListener('click', event => {
    if (event.target.closest('[data-chat-open]')) { event.preventDefault(); window.appOpenChat(); }
  });
  // Load quietly after the app has settled, so replies from the team
  // still arrive and the chat opens instantly.
  setTimeout(() => loadChat().catch(() => {}), 4000);
})();
