/**
 * Shared responsive header navigation, footer, and HTML escaping.
 */
(function (window) {
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initNav(activePage) {
    const header = document.getElementById('site-header');
    const user = window.CivicLinkApi
      ? window.CivicLinkApi.getStoredUser()
      : window.CivicLinkMock?.getState()?.currentUser || null;

    if (header) {
      const links = user
        ? user.role === 'admin'
          ? [
              { id: 'home', href: 'index.html', label: 'Home' },
              { id: 'admin', href: 'admin-dashboard.html', label: 'Admin Queue' },
            ]
          : [
              { id: 'home', href: 'index.html', label: 'Home' },
              { id: 'dashboard', href: 'dashboard.html', label: 'Dashboard' },
              { id: 'submit', href: 'submit-report.html', label: 'Submit Report' },
              { id: 'my-reports', href: 'my-reports.html', label: 'My Reports' },
            ]
        : [
            { id: 'home', href: 'index.html', label: 'Home' },
            { id: 'login', href: 'login.html', label: 'Sign In' },
            { id: 'register', href: 'register.html', label: 'Register' },
          ];

      header.innerHTML = `
        <div class="container nav-wrap">
          <a class="brand" href="index.html">
            <span class="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"></path>
                <circle cx="12" cy="10" r="2.5"></circle>
              </svg>
            </span>
            <span class="brand-text">
              <strong>CivicLink</strong>
              <span>Campus &amp; Community Ledger</span>
            </span>
          </a>

          <button id="nav-toggle" class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav-links">
            Menu
          </button>

          <nav id="nav-links" class="nav-links" aria-label="Primary">
            ${links
              .map(
                (l) =>
                  `<a href="${l.href}" class="${l.id === activePage ? 'active' : ''}">${l.label}</a>`
              )
              .join('')}
            ${
              user
                ? `<span class="nav-user-pill">${escapeHtml(user.full_name || user.name)} · ${escapeHtml(user.role)}</span>
                   <button id="nav-logout-btn" class="nav-logout" type="button">Sign out</button>`
                : ''
            }
          </nav>
        </div>
      `;

      const toggle = document.getElementById('nav-toggle');
      const navLinks = document.getElementById('nav-links');
      if (toggle && navLinks) {
        toggle.addEventListener('click', () => {
          const isOpen = navLinks.classList.toggle('open');
          toggle.setAttribute('aria-expanded', String(isOpen));
        });
      }

      const logoutBtn = document.getElementById('nav-logout-btn');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
          if (window.CivicLinkApi) window.CivicLinkApi.clearSession();
          window.location.href = 'login.html';
        });
      }
    }

    const footer = document.getElementById('site-footer');
    if (footer) {
      const displayName = user
        ? `${escapeHtml(user.full_name || user.name)} (${escapeHtml(user.role)})`
        : 'Guest';
      footer.innerHTML = `
        <div class="container" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span><strong>CivicLink</strong> — Campus &amp; Community Problem Reporting &amp; Tracking System</span>
          <span>Session: <strong>${displayName}</strong></span>
        </div>
      `;
    }
  }

  window.CivicLinkNav = { initNav, escapeHtml };
})(window);
