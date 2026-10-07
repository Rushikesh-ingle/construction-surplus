// ============================================================
// Construction Surplus Marketplace
// Authentication & Session Manager
// ============================================================

const Auth = {

    // --------------------------------------------------------
    // Get authentication token
    // --------------------------------------------------------
    getToken() {
        return localStorage.getItem('cs_token');
    },


    // --------------------------------------------------------
    // Get logged-in user
    // --------------------------------------------------------
    getUser() {
        const userStr = localStorage.getItem('cs_user');

        if (!userStr) {
            return null;
        }

        try {
            return JSON.parse(userStr);
        } catch (error) {
            console.error('Invalid user session data:', error);

            // Remove corrupted session data
            localStorage.removeItem('cs_user');

            return null;
        }
    },


    // --------------------------------------------------------
    // Check whether user is logged in
    // --------------------------------------------------------
    isLoggedIn() {
        const token = this.getToken();
        const user = this.getUser();

        return !!token && !!user;
    },


    // --------------------------------------------------------
    // Save login session
    // --------------------------------------------------------
    setSession(token, user) {

        if (!token || !user) {
            console.error('Cannot create session: token or user missing');
            return false;
        }

        try {
            localStorage.setItem('cs_token', token);
            localStorage.setItem('cs_user', JSON.stringify(user));

            return true;
        } catch (error) {
            console.error('Failed to save authentication session:', error);
            return false;
        }
    },


    // --------------------------------------------------------
    // Clear login session
    // --------------------------------------------------------
    clearSession() {

        localStorage.removeItem('cs_token');
        localStorage.removeItem('cs_user');
    },


    // --------------------------------------------------------
    // Login
    // --------------------------------------------------------
    async login(email, password) {

        try {

            const res = await API.post('/login', {
                email: email,
                password: password
            });

            console.log('Login response:', res);

            if (res && res.success && res.token && res.user) {

                const sessionSaved = this.setSession(
                    res.token,
                    res.user
                );

                if (!sessionSaved) {
                    throw new Error(
                        'Login successful but session could not be saved.'
                    );
                }

                console.log('Login successful.');
                console.log('Logged-in user:', res.user);

                return res.user;
            }

            throw new Error(
                (res && res.message) || 'Invalid login response'
            );

        } catch (error) {

            console.error('Login error:', error);

            throw error;
        }
    },


    // --------------------------------------------------------
    // Register
    // --------------------------------------------------------
    async register(data) {

        try {

            const res = await API.post('/register', data);

            console.log('Register response:', res);

            if (res && res.success && res.token && res.user) {

                const sessionSaved = this.setSession(
                    res.token,
                    res.user
                );

                if (!sessionSaved) {
                    throw new Error(
                        'Registration successful but session could not be saved.'
                    );
                }

                console.log('Registration successful.');
                console.log('Registered user:', res.user);

                return res.user;
            }

            throw new Error(
                (res && res.message) || 'Invalid registration response'
            );

        } catch (error) {

            console.error('Registration error:', error);

            throw error;
        }
    },


    // --------------------------------------------------------
    // Logout
    // --------------------------------------------------------
    logout() {

        this.clearSession();

        // Always go directly to login page
        window.location.href = '/pages/login.html';
    },


    // --------------------------------------------------------
    // Require Login
    // --------------------------------------------------------
    requireLogin() {

        // User is already logged in
        if (this.isLoggedIn()) {
            return true;
        }

        // Current page URL
        const currentUrl = window.location.href;

        // Don't create redirect loop if already on login page
        if (
            window.location.pathname.endsWith('/login.html') ||
            window.location.pathname === '/login.html'
        ) {
            return false;
        }

        // Save current page so user can return after login
        const redirectUrl = encodeURIComponent(currentUrl);

        // Always use absolute login URL
        window.location.href =
            `/pages/login.html?redirect=${redirectUrl}`;

        return false;
    }
};


// ============================================================
// Make Auth available globally
// ============================================================

window.Auth = Auth;