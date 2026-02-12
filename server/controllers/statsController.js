const DB = require('../models/db');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(process.cwd(), 'data');

exports.getSummary = (req, res) => {
    try {
        const stats = {};
        const types = ['leads', 'calls', 'conversions', 'users']; // Add users

        types.forEach(type => {
            const p = path.join(DATA_DIR, `${type}.json`);
            if (fs.existsSync(p)) {
                const data = JSON.parse(fs.readFileSync(p, 'utf8'));
                stats[type] = { count: data.length, lastUpdated: fs.statSync(p).mtime };
            } else {
                stats[type] = { count: 0, lastUpdated: null };
            }
        });

        // CUB Stats
        const cubPath = path.join(DATA_DIR, 'cub_leads.json');
        const cubLeads = fs.existsSync(cubPath) ? JSON.parse(fs.readFileSync(cubPath, 'utf8')) : [];

        const batchesPath = path.join(DATA_DIR, 'batches', 'batches.json');
        const batches = fs.existsSync(batchesPath) ? JSON.parse(fs.readFileSync(batchesPath, 'utf8')) : [];

        stats.cub = {
            total_leads: cubLeads.length,
            new_in_latest: cubLeads.filter(l => l._metadata?.is_new_in_latest_batch).length,
            progressed_in_latest: cubLeads.filter(l => l._metadata?.stage_changed_in_latest_batch).length,
            total_batches: batches.length,
            latest_batch: batches[0] || null
        };

        res.json({ success: true, stats });
    } catch (error) {
        console.error('Error getting stats:', error);
        res.status(500).json({ error: 'Failed to get stats' });
    }
};
