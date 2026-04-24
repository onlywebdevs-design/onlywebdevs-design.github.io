/**
 * NexVault – Core Client-Side Module
 */
(function() {
  'use strict';

  // ── Mobile nav toggle ────────────────────────────────────
  const mobileToggle = document.getElementById('mobileMenuToggle');
  const mobileNav = document.getElementById('mobileNav');
  if (mobileToggle && mobileNav) {
    mobileToggle.addEventListener('click', () => {
      mobileNav.classList.toggle('hidden');
      mobileToggle.setAttribute('aria-expanded', !mobileNav.classList.contains('hidden'));
    });
  }

  // ── Header scroll effect ─────────────────────────────────
  const mainHeader = document.getElementById('mainHeader');
  if (mainHeader) {
    const handleScroll = () => {
      mainHeader.style.top = window.scrollY > 20 ? '0' : '0.5rem';
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
  }

  // ── Dropdown: Notifications ──────────────────────────────
  const notifToggle = document.getElementById('notifToggle');
  const notifDropdown = document.getElementById('notifDropdown');
  if (notifToggle && notifDropdown) {
    notifToggle.addEventListener('click', async (e) => {
      e.stopPropagation();
      const hidden = notifDropdown.classList.toggle('hidden');
      notifToggle.setAttribute('aria-expanded', !hidden);
      if (!hidden) await loadNotifications();
    });
  }

  // ── Dropdown: User menu ──────────────────────────────────
  const userMenuToggle = document.getElementById('userMenuToggle');
  const userDropdown = document.getElementById('userDropdown');
  if (userMenuToggle && userDropdown) {
    userMenuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      userDropdown.classList.toggle('hidden');
      userMenuToggle.setAttribute('aria-expanded', !userDropdown.classList.contains('hidden'));
    });
  }

  // Close dropdowns on outside click
  document.addEventListener('click', () => {
    notifDropdown?.classList.add('hidden');
    userDropdown?.classList.add('hidden');
  });

  // ── Load notifications ───────────────────────────────────
  async function loadNotifications() {
    const list = document.getElementById('notifList');
    if (!list) return;
    try {
      const resp = await fetch('/api/v1/notifications');
      if (!resp.ok) return;
      const { data } = await resp.json();

      if (!data.length) {
        list.innerHTML = '<p class="text-sm text-gray-400 p-4">No new notifications.</p>';
        return;
      }

      list.innerHTML = data.map(n => `
        <div class="flex items-start gap-3 px-4 py-3 border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors">
          <div class="flex-1 min-w-0">
            <p class="text-sm font-semibold text-white">${escapeHtml(n.title)}</p>
            <p class="text-xs text-gray-400 mt-0.5">${escapeHtml(n.message)}</p>
            <p class="text-xs text-gray-600 mt-1">${timeAgo(n.created_at)}</p>
          </div>
          ${n.link ? `<a href="${escapeHtml(n.link)}" class="text-gold text-xs shrink-0">View</a>` : ''}
        </div>
      `).join('');

      // Update dot
      const dot = document.getElementById('notifDot');
      if (dot) dot.classList.toggle('hidden', data.length === 0);
    } catch (err) {
      list.innerHTML = '<p class="text-sm text-gray-400 p-4">Failed to load.</p>';
    }
  }

  // Mark all read
  const markAllRead = document.getElementById('markAllRead');
  if (markAllRead) {
    markAllRead.addEventListener('click', async () => {
      await fetch('/api/v1/notifications/read-all', { method: 'POST' });
      document.getElementById('notifDot')?.classList.add('hidden');
      await loadNotifications();
    });
  }

  // ── Password visibility toggle ───────────────────────────
  document.querySelectorAll('.nv-password-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isPass = input.type === 'password';
      input.type = isPass ? 'text' : 'password';
      btn.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
    });
  });

  // ── Password strength indicator ──────────────────────────
  const passInput = document.getElementById('password');
  const passStrength = document.getElementById('passStrength');
  if (passInput && passStrength) {
    passInput.addEventListener('input', () => {
      const v = passInput.value;
      const strength = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/, /.{8,}/].filter(r => r.test(v)).length;
      passStrength.classList.remove('hidden');
      const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#00E676'];
      passStrength.style.background = `linear-gradient(to right, ${colors[strength - 1] || '#ef4444'} ${strength * 20}%, rgba(255,255,255,0.1) ${strength * 20}%)`;
    });
  }

  // ── FAQ accordion (on FAQ page) ──────────────────────────
  document.querySelectorAll('.nv-faq-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const body = btn.nextElementSibling;
      if (!body) return;
      body.classList.toggle('hidden');
      const icon = btn.querySelector('.nv-faq-icon');
      if (icon) icon.style.transform = body.classList.contains('hidden') ? '' : 'rotate(180deg)';
    });
  });

  // ── Initial notifications count ──────────────────────────
  (async () => {
    if (document.getElementById('notifDot')) {
      try {
        const resp = await fetch('/api/v1/notifications');
        if (resp.ok) {
          const { data } = await resp.json();
          const dot = document.getElementById('notifDot');
          if (dot && data.length > 0) dot.classList.remove('hidden');
        }
      } catch {}
    }
  })();

  // ── Utilities ────────────────────────────────────────────
  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str || '';
    return d.innerHTML;
  }

  function timeAgo(iso) {
    const diff = (Date.now() - new Date(iso)) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  }

  window.NVUtils = { escapeHtml, timeAgo };
})();
