(function () {
  const HASH_PREFIX = '#share=';

  const shareBtn = document.getElementById('share-brief-btn');
  const shareModal = document.getElementById('share-modal');
  const closeModalBtn = document.getElementById('close-share-modal-btn');
  const linkInput = document.getElementById('share-link-input');
  const copyLinkBtn = document.getElementById('copy-share-link-btn');
  const feedbackEl = document.getElementById('share-feedback');
  const nativeBtn = document.getElementById('share-native-btn');
  const whatsappLink = document.getElementById('share-whatsapp-link');
  const emailLink = document.getElementById('share-email-link');
  const localNoteEl = document.getElementById('share-local-note');
  const chatInput = document.getElementById('chat-input');
  const followupOutput = document.getElementById('followup-output');
  const copyMarkdownBtn = document.getElementById('copy-markdown-btn');
  const sampleButtonsEl = document.getElementById('sample-buttons');

  if (!shareBtn || !shareModal || !chatInput) return;

  let currentShareUrl = '';
  let toastTimer = null;

  function showToast(message) {
    let toast = document.getElementById('share-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'share-toast';
      toast.className = 'share-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 2800);
  }

  function encodePayload(data) {
    const json = JSON.stringify(data);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  function decodePayload(encoded) {
    let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  function buildShareUrl() {
    const text = (chatInput.value || '').trim();
    if (!text) return '';

    const payload = { v: 1, t: chatInput.value };
    const encoded = encodePayload(payload);
    const baseUrl = window.location.href.split('#')[0];
    return `${baseUrl}${HASH_PREFIX}${encoded}`;
  }

  function syncShareButtonState() {
    const hasText = Boolean((chatInput.value || '').trim());
    const markdownDisabled = copyMarkdownBtn ? copyMarkdownBtn.disabled : !hasText;
    shareBtn.disabled = !hasText && markdownDisabled;
  }

  function openShareModal() {
    const url = buildShareUrl();
    if (!url) return;

    currentShareUrl = url;
    linkInput.value = url;
    feedbackEl.hidden = true;
    feedbackEl.textContent = '';
    copyLinkBtn.textContent = 'Copy Link';

    const shareMessage = `Here is the structured project brief on BriefReady:\n${url}`;
    whatsappLink.href = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
    emailLink.href = `mailto:?subject=${encodeURIComponent('Project Brief — BriefReady')}&body=${encodeURIComponent(shareMessage)}`;

    if (typeof navigator.share === 'function') {
      nativeBtn.hidden = false;
    } else {
      nativeBtn.hidden = true;
    }

    const isLocal =
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === 'localhost' ||
      window.location.protocol === 'file:';
    localNoteEl.hidden = !isLocal;

    shareModal.hidden = false;
    linkInput.focus();
    linkInput.select();
  }

  function closeShareModal() {
    shareModal.hidden = true;
  }

  async function copyShareLink() {
    if (!currentShareUrl) return;

    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(currentShareUrl);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      linkInput.focus();
      linkInput.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }

    if (copied) {
      copyLinkBtn.textContent = 'Copied!';
      feedbackEl.textContent = 'Share link copied to clipboard.';
      feedbackEl.hidden = false;
      setTimeout(() => {
        copyLinkBtn.textContent = 'Copy Link';
      }, 2000);
    } else {
      feedbackEl.textContent = 'Press Ctrl+C to copy the selected link.';
      feedbackEl.hidden = false;
    }
  }

  async function triggerNativeShare() {
    if (typeof navigator.share !== 'function' || !currentShareUrl) return;
    try {
      await navigator.share({
        title: 'Project Brief — BriefReady',
        text: 'Review this structured project brief on BriefReady:',
        url: currentShareUrl
      });
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        copyShareLink();
      }
    }
  }

  function applySharedText(text) {
    chatInput.value = text;
    chatInput.dispatchEvent(new Event('input', { bubbles: true }));
    syncShareButtonState();
    showToast('Shared project brief loaded');
  }

  function loadFromHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith(HASH_PREFIX)) return;

    const encoded = hash.slice(HASH_PREFIX.length).trim();
    if (!encoded) return;

    try {
      const payload = decodePayload(encoded);
      if (!payload || typeof payload.t !== 'string' || !payload.t.trim()) return;

      // Wait for app.js to finish loading rules.json & samples before triggering analysis
      if (sampleButtonsEl && sampleButtonsEl.children.length === 0) {
        let applied = false;
        const finish = () => {
          if (applied) return;
          applied = true;
          applySharedText(payload.t);
        };

        const observer = new MutationObserver(() => {
          if (sampleButtonsEl.children.length > 0) {
            observer.disconnect();
            setTimeout(finish, 60);
          }
        });
        observer.observe(sampleButtonsEl, { childList: true });
        setTimeout(() => {
          observer.disconnect();
          finish();
        }, 1200);
      } else {
        setTimeout(() => applySharedText(payload.t), 60);
      }
    } catch {
      showToast('Invalid or broken share link');
    }
  }

  // Event listeners
  shareBtn.addEventListener('click', openShareModal);
  closeModalBtn.addEventListener('click', closeShareModal);
  copyLinkBtn.addEventListener('click', copyShareLink);
  nativeBtn.addEventListener('click', triggerNativeShare);

  shareModal.addEventListener('click', (e) => {
    if (e.target === shareModal) {
      closeShareModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !shareModal.hidden) {
      closeShareModal();
    }
  });

  chatInput.addEventListener('input', () => {
    syncShareButtonState();
    // Clear old #share hash if user starts editing a different brief
    if (window.location.hash.startsWith(HASH_PREFIX)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  });

  if (copyMarkdownBtn) {
    const btnObserver = new MutationObserver(syncShareButtonState);
    btnObserver.observe(copyMarkdownBtn, { attributes: true, attributeFilter: ['disabled'] });
  }

  window.addEventListener('hashchange', loadFromHash);

  syncShareButtonState();
  loadFromHash();
})();
