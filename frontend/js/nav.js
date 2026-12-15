/**
 * Shared responsive header navigation and active-page highlighting.
 */
(function (window) {
  function initNav(activePage) {
    const header = document.getElementById('site-header');
    if (!header) return;

    const state = window.CivicLinkMock ? window.CivicLinkMock.getState() : null;
    const user = state?.currentUser;

    const links = [
      { id: 'home', href: 'index.html', label: 'Home' },
      { id: 'dashboard', href: 'dashboard.html', label: 'User Dashboard' },
      { id: 'submit', href: 'submit-report.html', label: 'Submit Report' },
      { id: 'my-reports', href: 'my-reports.html', label: 'My Reports' },
      { id: 'admin', href: 'admin-dashboard.html', label: 'Admin Dashboard' },
      { id: 'login', href: 'login.html', label: 'Login' },
      { id: 'register', href: 'register.html', label: 'Register' },
    ];

    header.innerHTML = `
      <div class="container nav-wrap">
        <a class="brand" href="index.html">
          <span class="brand-mark" aria-hidden="true">CL</span>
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

    const footer = document.getElementById('site-footer');
    if (footer) {
      footer.innerHTML = `
        <div class="container" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span><strong>CivicLink</strong> — Campus &amp; Community Problem Reporting Prototype (Sample Data Mode)</span>
          <span>Signed in as: <strong>${user ? `${user.name} (${user.role})` : 'Guest'}</strong></span>
        </div>
      `;
    }
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.CivicLinkNav = { initNav, escapeHtml };
})(window);
