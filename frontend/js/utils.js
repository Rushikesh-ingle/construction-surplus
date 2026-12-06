// Common Formatting & UI Utilities
const Utils = {
  formatCurrency(amount) {
    if (amount === null || amount === undefined || isNaN(amount)) return '₹0.00';
    return '₹' + parseFloat(amount).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },

  formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  },

  formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '⚠️';

    const iconSpan = document.createElement('span');
    iconSpan.textContent = icon;
    const msgSpan = document.createElement('span');
    msgSpan.textContent = message;
    toast.appendChild(iconSpan);
    toast.appendChild(msgSpan);
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  },

  renderStatusBadge(status) {
    const s = (status || '').toUpperCase();
    let badgeClass = 'badge-neutral';
    if (['AVAILABLE', 'ACCEPTED', 'CONFIRMED', 'COMPLETED', 'PAID', 'SOURCED', 'FULFILLED'].includes(s)) {
      badgeClass = 'badge-success';
    } else if (['PENDING', 'PLANNED', 'COUNTERED'].includes(s)) {
      badgeClass = 'badge-warning';
    } else if (['REJECTED', 'CANCELLED', 'SOLD', 'FAILED'].includes(s)) {
      badgeClass = 'badge-danger';
    } else if (['IN_PROGRESS', 'SHIPPED'].includes(s)) {
      badgeClass = 'badge-info';
    }
    return `<span class="badge ${badgeClass}">${s}</span>`;
  },

  renderStars(rating) {
    const r = Math.round(Number(rating) || 5);
    let stars = '';
    for (let i = 1; i <= 5; i++) {
      stars += i <= r ? '★' : '☆';
    }
    return `<span style="color: #f59e0b; font-size: 1.1rem; letter-spacing: 2px;">${stars}</span>`;
  },

  getUrlParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
  }
};

window.Utils = Utils;
