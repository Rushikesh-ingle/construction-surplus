// Universal Navbar and Header Component
document.addEventListener('DOMContentLoaded', () => {
  renderNavbar();
  renderFooter();
});

function renderNavbar() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  const isPagesDir = window.location.pathname.includes('/pages/');
  const rootPrefix = isPagesDir ? '../' : '';
  const pagesPrefix = isPagesDir ? '' : 'pages/';

  const user = window.Auth ? window.Auth.getUser() : null;
  const currentPath = window.location.pathname;

  const navHtml = `
    <div class="app-container header-inner">

      <!-- Brand -->
      <a class="brand-logo" href="${rootPrefix}index.html">
        <div class="brand-badge">CS</div>
        <div class="brand-title">
          Construction<span>Surplus</span>
        </div>
      </a>

      <!-- Mobile Menu Button -->
      <button
        class="nav-toggle-btn"
        id="navToggleBtn"
        aria-label="Toggle navigation">
        ☰
      </button>

      <!-- Navigation Links -->
      <ul class="nav-links" id="navLinks">

        <li>
          <a
            href="${rootPrefix}index.html"
            class="${currentPath.endsWith('index.html') || currentPath.endsWith('/') ? 'active' : ''}">
            Home
          </a>
        </li>

        <li>
          <a
            href="${pagesPrefix}materials.html"
            class="${currentPath.includes('materials.html') ? 'active' : ''}">
            Marketplace
          </a>
        </li>

        <li>
          <a
            href="${pagesPrefix}sell-material.html"
            class="${currentPath.includes('sell-material.html') ? 'active' : ''}">
            Sell Surplus
          </a>
        </li>

        <li>
          <a
            href="${pagesPrefix}offers.html"
            class="${currentPath.includes('offers.html') ? 'active' : ''}">
            Offers
          </a>
        </li>

        <li>
          <a
            href="${pagesPrefix}projects.html"
            class="${
              currentPath.includes('projects.html') ||
              currentPath.includes('create-project.html') ||
              currentPath.includes('project-details.html') ||
              currentPath.includes('requirements.html')
                ? 'active'
                : ''
            }">
            Projects
          </a>
        </li>

        <li>
          <a
            href="${pagesPrefix}orders.html"
            class="${
              currentPath.includes('orders.html') ||
              currentPath.includes('order-details.html') ||
              currentPath.includes('receipts.html')
                ? 'active'
                : ''
            }">
            Orders
          </a>
        </li>

        <li>
          <a
            href="${pagesPrefix}messages.html"
            class="${currentPath.includes('messages.html') ? 'active' : ''}">
            Messages
          </a>
        </li>

        <li>
          <a
            href="${pagesPrefix}trust-score.html"
            class="${currentPath.includes('trust-score.html') ? 'active' : ''}">
            Trust Score
          </a>
        </li>

      </ul>

      <!-- Right Side Actions -->
      <div class="nav-actions">

        ${
          user
            ? `
          <div class="user-menu">

            <!-- Dashboard -->
            <a
              href="${pagesPrefix}dashboard.html"
              class="btn btn-outline btn-sm">
              Dashboard
            </a>

            <!-- Profile -->
            <a
              href="${pagesPrefix}profile.html"
              class="user-avatar-btn"
              title="View Profile">

              <span class="user-avatar">
                ${
                  user.full_name
                    ? user.full_name.charAt(0).toUpperCase()
                    : 'U'
                }
              </span>

              <span class="user-name-label">
                ${user.full_name ? user.full_name.split(' ')[0] : 'User'}
              </span>

            </a>

            <!-- Logout -->
            <button
              onclick="window.Auth.logout()"
              class="btn btn-secondary btn-sm"
              title="Sign Out">
              Logout
            </button>

          </div>
        `
            : `
          <!-- Logged Out -->
          <a
            href="${pagesPrefix}login.html"
            class="btn btn-outline btn-sm">
            Sign In
          </a>

          <a
            href="${pagesPrefix}register.html"
            class="btn btn-primary btn-sm">
            Register
          </a>
        `
        }

      </div>

    </div>
  `;

  header.innerHTML = navHtml;

  // Mobile Navigation Toggle
  const toggleBtn = document.getElementById('navToggleBtn');
  const navLinks = document.getElementById('navLinks');

  if (toggleBtn && navLinks) {
    toggleBtn.addEventListener('click', () => {
      navLinks.classList.toggle('show');
      toggleBtn.classList.toggle('active');
    });
  }
}


// ===============================
// Footer Component
// ===============================

function renderFooter() {
  const footer = document.querySelector('.site-footer');
  if (!footer) return;

  const isPagesDir = window.location.pathname.includes('/pages/');
  const rootPrefix = isPagesDir ? '../' : '';
  const pagesPrefix = isPagesDir ? '' : 'pages/';

  footer.innerHTML = `
    <div class="app-container">

      <div class="footer-inner">

        <div>

          <div class="footer-brand">
            ConstructionSurplus
          </div>

          <p class="footer-desc">
            Professional construction material surplus marketplace.
            Build smart, waste less.
          </p>

        </div>

        <ul class="footer-links">

          <li>
            <a href="${rootPrefix}index.html">
              Home
            </a>
          </li>

          <li>
            <a href="${pagesPrefix}materials.html">
              Browse Materials
            </a>
          </li>

          <li>
            <a href="${pagesPrefix}sell-material.html">
              List Surplus
            </a>
          </li>

          <li>
            <a href="${pagesPrefix}projects.html">
              Projects
            </a>
          </li>

          <li>
            <a href="${pagesPrefix}reviews.html">
              Reviews
            </a>
          </li>

          <li>
            <a href="${pagesPrefix}trust-score.html">
              Trust System
            </a>
          </li>

        </ul>

      </div>

      <div class="footer-copy">
        &copy; ${new Date().getFullYear()}
        Construction Surplus Marketplace.
        Powered by MySQL & Express. All rights reserved.
      </div>

    </div>
  `;
}