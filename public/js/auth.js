/**
 * Lite CRM - Authentication Module
 * Mock authentication with role-based access control
 */

const Auth = {
    // User roles
    ROLES: {
        ADMIN: 'admin',
        AGENT: 'agent',
        ANALYST: 'analyst'
    },

    // Role-based landing pages
    LANDING_PAGES: {
        admin: '/dashboard.html',
        agent: '/calling-queue.html',
        analyst: '/data-upload.html'
    },

    // Get current user from session
    getCurrentUser() {
        const userStr = sessionStorage.getItem('crm_user');
        if (!userStr) return null;
        try {
            return JSON.parse(userStr);
        } catch {
            return null;
        }
    },

    // Check if user is logged in
    isLoggedIn() {
        return this.getCurrentUser() !== null;
    },

    // Get current user's role
    getRole() {
        const user = this.getCurrentUser();
        return user ? user.role : null;
    },

    // Mock login - In real app, this would call backend
    login(name, role) {
        if (!name || !role) {
            throw new Error('Name and role are required');
        }

        if (!Object.values(this.ROLES).includes(role)) {
            throw new Error('Invalid role');
        }

        const user = {
            id: Date.now(),
            name: name.trim(),
            role: role,
            loginTime: new Date().toISOString()
        };

        sessionStorage.setItem('crm_user', JSON.stringify(user));
        return user;
    },

    // Logout user
    logout() {
        sessionStorage.removeItem('crm_user');
        window.location.href = '/';
    },

    // Redirect to appropriate landing page based on role
    redirectToLanding() {
        const role = this.getRole();
        if (!role) {
            window.location.href = '/';
            return;
        }
        window.location.href = this.LANDING_PAGES[role] || '/';
    },

    // Protect a page - redirect to login if not authenticated
    requireAuth(allowedRoles = null) {
        if (!this.isLoggedIn()) {
            window.location.href = '/';
            return false;
        }

        // Check role-based access if specified
        if (allowedRoles) {
            const userRole = this.getRole();
            const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
            if (!roles.includes(userRole)) {
                // Redirect to their landing page instead
                this.redirectToLanding();
                return false;
            }
        }

        return true;
    },

    // Get role display name
    getRoleDisplayName(role) {
        const names = {
            admin: 'Administrator',
            agent: 'Agent',
            analyst: 'Data Analyst'
        };
        return names[role] || role;
    },

    // Get role color for UI
    getRoleColor(role) {
        const colors = {
            admin: 'var(--accent-primary)',
            agent: 'var(--accent-success)',
            analyst: 'var(--accent-secondary)'
        };
        return colors[role] || 'var(--text-secondary)';
    }
};

// Make Auth globally available
window.Auth = Auth;
