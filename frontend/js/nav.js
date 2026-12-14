/**
 * Shared CivicLink navigation bar, SVG logo, footer, and HTML escaping.
 * Displays role-appropriate navigation links for guests, reporters, and admins.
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

  function getNavLinks(user) {
    if (!user) {
      return [
        { id: 'home', href: 'index.html', label: 'Home' },
        { id: 'login', href: 'login.html', label: 'Login' },
        { id: 'register', href: 'register.html', label: 'Register' },
      ];
    }

    if (user.role === 'admin') {
      return [
        { id: 'admin', href: 'admin-dashboard.html', label: 'Dashboard' },
        { id: 'manage-reports', href: 'admin-dashboard.html#manage', label: 'Manage Reports' },
        { id: 'users', href: 'admin-users.html', label: 'Users' },
      ];
    }

    return [
      { id: 'home', href: 'index.html', label: 'Home' },
      { id: 'dashboard', href: 'dashboard.html', label: 'Dashboard' },
      { id: 'submit', href: 'submit-report.html', label: 'Submit Report' },
      { id: 'my-reports', href: 'my-reports.html', label: 'My Reports' },
      { id: 'profile', href: 'profile.html', label: 'Profile' },
    ];
  }

  function initNav(activePage) {
    const header = document.getElementById('site-header');
    const user = window.CivicLinkApi
      ? window.CivicLinkApi.getStoredUser()
      : window.CivicLinkMock?.getState()?.currentUser || null;

    if (header) {
      const links = getNavLinks(user);
      header.innerHTML = `
        <div class="container nav-wrap">
          <a class="brand" href="index.html">
            <span class="brand-logo" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                <path d="m9 12 2 2 4-4"></path>
              </svg>
            </span>
            <span class="brand-text">
              <strong>CivicLink</strong>
              <span>Campus &amp; Community Reporting</span>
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
                ? `${
                    user.profile_photo
                      ? `<img class="nav-avatar" src="${escapeHtml(user.profile_photo)}" alt="Profile avatar" />`
                      : `<span class="nav-avatar" aria-hidden="true">${escapeHtml((user.full_name || user.name || 'U').charAt(0).toUpperCase())}</span>`
                  }<button id="nav-logout-btn" class="nav-logout" type="button">Logout</button>`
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
          if (window.CivicLinkApi) {
            window.CivicLinkApi.clearSession();
          }
          window.location.href = 'login.html';
        });
      }
    }

    const footer = document.getElementById('site-footer');
    if (footer) {
      const displayName = user ? `${escapeHtml(user.full_name || user.name)} (${escapeHtml(user.role)})` : 'Guest';
      footer.innerHTML = `
        <div class="container" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span><strong>CivicLink</strong> — Campus &amp; Community Problem Reporting Platform</span>
          <span>Session: <strong>${displayName}</strong></span>
        </div>
      `;
    }
  }

  window.CivicLinkNav = { initNav, escapeHtml };
})(window);
