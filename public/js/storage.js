/**
 * Lite CRM - Storage API
 * Communicates with local Express server for data persistence
 */

const Storage = {
    // Base API URL
    API_BASE: '/api',

    // Data types
    TYPES: {
        LEADS: 'leads',
        CALLS: 'calls',
        CONVERSIONS: 'conversions',
        USERS: 'users'
    },

    // Generic fetch wrapper with error handling
    async request(endpoint, options = {}) {
        try {
            const response = await fetch(`${this.API_BASE}${endpoint}`, {
                headers: {
                    'Content-Type': 'application/json',
                    ...options.headers
                },
                ...options
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'API request failed');
            }

            return data;
        } catch (error) {
            console.error('Storage API Error:', error);
            throw error;
        }
    },

    // ============================================
    // GET data
    // ============================================

    async getLeads() {
        const result = await this.request('/leads');
        return result.data || [];
    },

    async getCalls() {
        const result = await this.request('/calls');
        return result.data || [];
    },

    async getConversions() {
        const result = await this.request('/conversions');
        return result.data || [];
    },

    async getData(type) {
        if (!Object.values(this.TYPES).includes(type)) {
            throw new Error('Invalid data type');
        }
        const result = await this.request(`/${type}`);
        return result.data || [];
    },

    async getAllData() {
        const [leads, calls, conversions] = await Promise.all([
            this.getLeads(),
            this.getCalls(),
            this.getConversions()
        ]);
        return { leads, calls, conversions };
    },

    // ============================================
    // SAVE data (replace all)
    // ============================================

    async saveLeads(data) {
        return this.request('/leads', {
            method: 'POST',
            body: JSON.stringify({ data })
        });
    },

    async saveCalls(data) {
        return this.request('/calls', {
            method: 'POST',
            body: JSON.stringify({ data })
        });
    },

    async saveConversions(data) {
        return this.request('/conversions', {
            method: 'POST',
            body: JSON.stringify({ data })
        });
    },

    async saveData(type, data) {
        if (!Object.values(this.TYPES).includes(type)) {
            throw new Error('Invalid data type');
        }
        return this.request(`/${type}`, {
            method: 'POST',
            body: JSON.stringify({ data })
        });
    },

    // ============================================
    // APPEND data
    // ============================================

    async appendLeads(data) {
        return this.request('/leads/append', {
            method: 'PUT',
            body: JSON.stringify({ data })
        });
    },

    async appendCalls(data) {
        return this.request('/calls/append', {
            method: 'PUT',
            body: JSON.stringify({ data })
        });
    },

    async appendConversions(data) {
        return this.request('/conversions/append', {
            method: 'PUT',
            body: JSON.stringify({ data })
        });
    },

    async appendData(type, data) {
        if (!Object.values(this.TYPES).includes(type)) {
            throw new Error('Invalid data type');
        }
        return this.request(`/${type}/append`, {
            method: 'PUT',
            body: JSON.stringify({ data })
        });
    },

    // ============================================
    // CLEAR data
    // ============================================

    async clearLeads() {
        return this.request('/leads', { method: 'DELETE' });
    },

    async clearCalls() {
        return this.request('/calls', { method: 'DELETE' });
    },

    async clearConversions() {
        return this.request('/conversions', { method: 'DELETE' });
    },

    async clearData(type) {
        if (!Object.values(this.TYPES).includes(type)) {
            throw new Error('Invalid data type');
        }
        return this.request(`/${type}`, { method: 'DELETE' });
    },

    async clearAllData() {
        await Promise.all([
            this.clearLeads(),
            this.clearCalls(),
            this.clearConversions()
        ]);
    },

    // ============================================
    // BATCH APIs
    // ============================================

    async getAllBatches() {
        const result = await this.request('/batches');
        return result.batches || [];
    },

    async getBatchDetails(batchId) {
        const result = await this.request(`/batches/${batchId}`);
        return result.batch || null;
    },

    // ============================================
    // CUB Lead APIs
    // ============================================

    async uploadCubBatch(leads, filename) {
        const uploadTimestamp = DataCleaner.extractTimestampFromFilename(filename) || new Date().toISOString();

        return this.request('/cub/upload', {
            method: 'POST',
            body: JSON.stringify({
                leads,
                filename,
                uploadTimestamp
            })
        });
    },

    async getCubLeads(filters = {}) {
        const params = new URLSearchParams(filters).toString();
        const endpoint = params ? `/cub/leads?${params}` : '/cub/leads';
        const result = await this.request(endpoint);
        return result.leads || [];
    },

    async getCubNewLeads() {
        return this.getCubLeads({ new_only: 'true' });
    },

    async getCubProgressedLeads() {
        return this.getCubLeads({ progressed_only: 'true' });
    },

    async getCubLeadsByStage(stage) {
        return this.getCubLeads({ stage });
    },

    async getCubLeadsByBatch(batchId) {
        return this.getCubLeads({ batch_id: batchId });
    },

    // ============================================
    // STATS
    // ============================================

    async getStats() {
        const result = await this.request('/stats/summary');
        return result.stats || {};
    }
};

// Make Storage globally available
window.Storage = Storage;
