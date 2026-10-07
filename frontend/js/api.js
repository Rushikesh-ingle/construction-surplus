// ============================================================
// Construction Surplus Marketplace
// Central API Client
// ============================================================

const API_BASE = '/api';

const API = {

  async request(endpoint, options = {}) {

    const url = endpoint.startsWith('http')
      ? endpoint
      : `${API_BASE}${endpoint}`;

    const token = localStorage.getItem('cs_token');

    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    // Attach JWT token when available
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {

      const response = await fetch(url, {
        ...options,
        headers
      });

      // Safely parse JSON
      let data = {};

      try {
        data = await response.json();
      } catch (jsonError) {
        data = {};
      }

      // ------------------------------------------------------
      // Handle HTTP errors
      // ------------------------------------------------------

      if (!response.ok) {

        /*
         * IMPORTANT:
         *
         * Do NOT automatically remove cs_token/cs_user here.
         *
         * A single API request returning 401 should not
         * destroy the complete frontend login session.
         *
         * The authentication page itself is responsible for
         * deciding whether the session is actually invalid.
         */

        if (response.status === 401) {
          console.warn(
            `Authentication rejected by API: ${endpoint}`
          );
        }

        throw new Error(
          data.message ||
          `Request failed with status ${response.status}`
        );
      }

      return data;

    } catch (err) {

      console.error(`API Error [${endpoint}]:`, err);

      throw err;
    }
  },


  // ----------------------------------------------------------
  // GET
  // ----------------------------------------------------------

  get(endpoint, params = {}) {

    const query = new URLSearchParams(params).toString();

    const fullUrl = query
      ? `${endpoint}?${query}`
      : endpoint;

    return this.request(fullUrl, {
      method: 'GET'
    });
  },


  // ----------------------------------------------------------
  // POST
  // ----------------------------------------------------------

  post(endpoint, body) {

    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },


  // ----------------------------------------------------------
  // PUT
  // ----------------------------------------------------------

  put(endpoint, body) {

    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body)
    });
  },


  // ----------------------------------------------------------
  // PATCH
  // ----------------------------------------------------------

  patch(endpoint, body) {

    return this.request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body)
    });
  },


  // ----------------------------------------------------------
  // DELETE
  // ----------------------------------------------------------

  delete(endpoint) {

    return this.request(endpoint, {
      method: 'DELETE'
    });
  }

};


// Make API globally available
window.API = API;