/**
 * Shared CivicLink logo, white topbar, dark-navy app sidebar, and HTML escaping
 * matching the 8-page CivicLink visual mockup.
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

  function logoHtml() {
    return `
      <a class="brand" href="index.html">
        <svg width="38" height="34" viewBox="0 0 48 42" fill="none" aria-hidden="true">
          <rect x="6" y="14" width="8" height="16" rx="1" fill="#103A7A"/>
          <rect x="16" y="8" width="9" height="22" rx="1" fill="#1D63DC"/>
          <path d="M23 21L30 15L37 21V30H23V21Z" fill="#103A7A"/>
          <circle cx="37" cy="12" r="6" fill="#1D63DC"/>
          <circle cx="37" cy="12" r="2.3" fill="#FFFFFF"/>
          <path d="M2 32C14 26 28 36 46 28C34 38 16 39 2 32Z" fill="#1FA855"/>
        </svg>
        <span class="brand-wordmark"><span class="civic">Civic</span><span class="link">Link</span></span>
      </a>
    `;
  }

  const ICONS = {
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-10.5z"/></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 14.5-4 16 0"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 19c1.2-3.3 11.8-3.3 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 19c.6-2 4.8-2 5.5 0"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v9h9a9 9 0 1 1-9-9z"/></svg>',
    sms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  };

  function avatarNode(user) {
    if (!user) return '';
    if (user.profile_photo) {
      return `<img class="nav-avatar" src="${escapeHtml(user.profile_photo)}" alt="Profile avatar" />`;
    }
    const initial = (user.full_name || user.name || 'U').charAt(0).toUpperCase();
    return `<span class="nav-avatar" aria-hidden="true">${escapeHtml(initial)}</span>`;
  }

  /**
   * Initialize topbar and (when #app-sidebar is present) the dark-navy left sidebar.
   */
  function initNav(activePage, options = {}) {
    const header = document.getElementById('site-header');
    const sidebar = document.getElementById('app-sidebar');
    const user = window.CivicLinkApi ? window.CivicLinkApi.getStoredUser() : null;

    if (header) {
      const isPublicLanding = activePage === 'home';
      const isAuthPage = activePage === 'login' || activePage === 'register';

      let rightHtml = '';
      if (isAuthPage) {
        rightHtml = `<div class="public-actions"><a class="btn btn-soft-blue btn-sm" href="index.html">Home</a></div>`;
      } else if (isPublicLanding && !user) {
        rightHtml = `
          <nav class="public-nav" aria-label="Landing">
            <a href="index.html">Home</a>
            <a href="#about">About</a>
            <a href="#features">Features</a>
            <a href="#contact">Contact</a>
          </nav>
          <div class="public-actions">
            <a class="btn btn-soft-blue btn-sm" href="login.html">Login</a>
            <a class="btn btn-green btn-sm" href="register.html">Sign Up</a>
          </div>
        `;
      } else if (user) {
        const dashHref = user.role === 'admin' ? 'admin-dashboard.html' : 'dashboard.html';
        rightHtml = `
          ${
            isPublicLanding
              ? `<nav class="public-nav" aria-label="Landing">
                   <a href="index.html">Home</a>
                   <a href="#about">About</a>
                   <a href="#features">Features</a>
                   <a href="${dashHref}">Dashboard</a>
                 </nav>`
              : ''
          }
          <div class="user-chip-wrap">
            ${sidebar ? '<button id="sidebar-toggle" class="mobile-menu-btn" type="button">Menu</button>' : ''}
            <a class="user-chip" href="profile.html" title="Account Profile">
              ${avatarNode(user)}
              <span>${escapeHtml(user.full_name || user.name)} ▾</span>
            </a>
          </div>
        `;
      } else {
        rightHtml = `
          <div class="public-actions">
            <a class="btn btn-soft-blue btn-sm" href="login.html">Login</a>
            <a class="btn btn-green btn-sm" href="register.html">Sign Up</a>
          </div>
        `;
      }

      header.innerHTML = `
        <div class="topbar-inner">
          ${logoHtml()}
          ${rightHtml}
        </div>
      `;
    }

    if (sidebar) {
      const isAdmin = options.mode === 'admin' || user?.role === 'admin' && activePage.startsWith('admin');
      const items = isAdmin
        ? [
            { id: 'admin', href: 'admin-dashboard.html', icon: ICONS.dashboard, label: 'Dashboard' },
            { id: 'manage-reports', href: 'admin-dashboard.html#manage', icon: ICONS.list, label: 'Manage Reports' },
            { id: 'users', href: 'admin-users.html', icon: ICONS.users, label: 'Users' },
            { id: 'analytics', href: 'admin-dashboard.html#analytics', icon: ICONS.chart, label: 'Reports Analytics' },
            { id: 'sms', href: 'admin-dashboard.html#manage', icon: ICONS.sms, label: 'Send SMS' },
            { id: 'profile', href: 'profile.html', icon: ICONS.user, label: 'Profile' },
          ]
        : [
            { id: 'dashboard', href: 'dashboard.html', icon: ICONS.dashboard, label: 'Dashboard' },
            { id: 'submit', href: 'submit-report.html', icon: ICONS.report, label: 'Report a Problem' },
            { id: 'my-reports', href: 'my-reports.html', icon: ICONS.list, label: 'My Reports' },
            { id: 'notifications', href: 'my-reports.html', icon: ICONS.bell, label: 'Notifications' },
            { id: 'profile', href: 'profile.html', icon: ICONS.user, label: 'Profile' },
          ];

      sidebar.innerHTML = `
        ${items
          .map(
            (item) => `
            <a href="${item.href}" class="sidebar-link ${item.id === activePage ? 'active' : ''}">
              ${item.icon}
              <span>${item.label}</span>
            </a>
          `
          )
          .join('')}
        <div class="sidebar-spacer"></div>
        <button id="sidebar-logout-btn" class="sidebar-link" type="button">
          ${ICONS.logout}
          <span>Logout</span>
        </button>
      `;

      const toggleBtn = document.getElementById('sidebar-toggle');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          sidebar.classList.toggle('open');
        });
      }

      const logoutBtn = document.getElementById('sidebar-logout-btn');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
          if (window.CivicLinkApi) window.CivicLinkApi.clearSession();
          window.location.href = 'login.html';
        });
      }
    }

    const footer = document.getElementById('site-footer');
    if (footer) {
      footer.innerHTML = `
        <div class="container" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span><strong>CivicLink</strong> — Report • Track • Resolve</span>
          <span>Campus &amp; Community Problem Reporting Platform</span>
        </div>
      `;
    }
  }

  window.CivicLinkNav = { initNav, escapeHtml, logoHtml };
})(window);
