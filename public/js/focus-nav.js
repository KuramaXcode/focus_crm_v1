(function () {
    const STORAGE_KEY = 'focus_nav_collapsed';

    function getCurrentPage() {
        const path = (window.location.pathname || '').split('/').pop();
        return path || 'dashboard.html';
    }

    function getNavHost() {
        const host = document.querySelector('.nav-panel, .sidebar');
        if (!host) return null;
        return host;
    }

    function getSupervisorNavConfig() {
        return [
            {
                id: 'workspace',
                group: 'Workspace',
                links: [
                    { href: 'queue.html', label: 'Agent Workstation' },
                    { href: 'queue_view.html', label: 'Queue View (Live)' },
                    { href: 'dashboard.html', label: 'Overview' }
                ]
            },
            {
                id: 'customers',
                group: 'Customers',
                links: [
                    { href: 'customers.html', label: 'Unified Customers' },
                    { href: 'leads.html', label: 'Raw Data Explorer' }
                ]
            },
            {
                id: 'control',
                group: 'Control Center',
                links: [
                    { href: 'campaigns.html', label: 'Campaign Control' },
                    { href: 'queue_engine_v3.html', label: 'Manage Queue (Basic)' },
                    { href: 'queue_engine.html', label: 'Manage Queue (Advanced)' },
                    { href: 'conversion.html', label: 'Conversion Logic' },
                    { href: 'companies.html', label: 'Companies' }
                ]
            },
            {
                id: 'insights',
                group: 'Insights',
                links: [
                    { href: 'analytics.html', label: 'Macro Analytics' },
                    { href: 'call_analytics.html', label: 'Team Performance' },
                    { href: 'calls.html', label: 'Call Logs' }
                ]
            },
            {
                id: 'admin',
                group: 'Admin',
                links: [
                    { href: 'user_control.html', label: 'User Control' },
                    { href: 'upload.html', label: 'Data Ingestion' }
                ]
            }
        ];
    }

    function loadCollapsedMap() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return {};
            return JSON.parse(raw);
        } catch (_e) {
            return {};
        }
    }

    function saveCollapsedMap(map) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    }

    function renderSupervisorNav(host) {
        const current = getCurrentPage();
        const groups = getSupervisorNavConfig();
        const collapsedMap = loadCollapsedMap();
        host.classList.add('focus-nav-host');

        const navHtml = groups.map((section) => {
            const hasActive = section.links.some((item) => item.href === current);
            const collapsed = hasActive ? false : Boolean(collapsedMap[section.id]);
            const links = section.links.map((item) => {
                const active = current === item.href ? ' active' : '';
                return `<button type="button" class="nav-item nav-link${active}" data-href="${item.href}">${item.label}</button>`;
            }).join('');

            return `
                <div class="nav-group" data-group="${section.id}">
                    <button type="button" class="nav-group-toggle" data-group-toggle="${section.id}" aria-expanded="${collapsed ? 'false' : 'true'}">
                        <span>${section.group}</span>
                        <span class="nav-caret">▾</span>
                    </button>
                    <div class="nav-group-links ${collapsed ? 'collapsed' : ''}" data-group-links="${section.id}">
                        ${links}
                    </div>
                </div>
            `;
        }).join('');

        host.innerHTML = `
            <div class="focus-nav">
                <div class="nav-brand">FOCUS <span>Control</span></div>
                <div class="nav-groups">${navHtml}</div>
                <button type="button" class="nav-item nav-link nav-logout" data-action="logout">Logout</button>
            </div>
        `;

        host.addEventListener('click', function (event) {
            const toggle = event.target.closest('[data-group-toggle]');
            if (toggle) {
                const groupId = toggle.getAttribute('data-group-toggle');
                const links = host.querySelector(`[data-group-links="${groupId}"]`);
                const isCollapsed = links.classList.toggle('collapsed');
                toggle.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');

                const map = loadCollapsedMap();
                map[groupId] = isCollapsed;
                saveCollapsedMap(map);
                return;
            }

            const button = event.target.closest('.nav-link');
            if (!button) return;

            if (button.dataset.action === 'logout') {
                if (typeof window.logout === 'function') {
                    window.logout();
                    return;
                }
                localStorage.removeItem('lumon_user');
                window.location.href = 'index.html';
                return;
            }

            const href = button.dataset.href;
            if (href) window.location.href = href;
        });
    }

    document.addEventListener('DOMContentLoaded', function () {
        const host = getNavHost();
        if (!host) return;
        renderSupervisorNav(host);
    });
})();
