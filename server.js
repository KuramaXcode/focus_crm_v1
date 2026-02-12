const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { parse } = require('csv-parse/sync');

const app = express();
const PORT = 3000;

// --- DATA ACCESS ---
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'master_db.json');
const CALLS_DB = path.join(DATA_DIR, 'calls.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const QUEUE_STATE_FILE = path.join(DATA_DIR, 'queue_state.json');
const CONVERSION_RULES_FILE = path.join(DATA_DIR, 'conversion_rules.json');
const DISPOSITIONS_FILE = path.join(DATA_DIR, 'dispositions.json');
const INGESTION_LOG_FILE = path.join(DATA_DIR, 'ingestion_log.json');
const UPLOAD_ERRORS_DIR = path.join(DATA_DIR, 'upload_errors');
const COMPANY_CONTROL_FILE = path.join(DATA_DIR, 'company_controls.json');
const QUEUE_ENGINE_FILE = path.join(DATA_DIR, 'queue_engine_v2.json');
const AGENT_AUX_FILE = path.join(DATA_DIR, 'agent_aux_log.json');

// Ensure DB exists
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
if (!fs.existsSync(CALLS_DB)) fs.writeFileSync(CALLS_DB, JSON.stringify([], null, 2));
if (!fs.existsSync(INGESTION_LOG_FILE)) fs.writeFileSync(INGESTION_LOG_FILE, JSON.stringify([], null, 2));
if (!fs.existsSync(UPLOAD_ERRORS_DIR)) fs.mkdirSync(UPLOAD_ERRORS_DIR, { recursive: true });
if (!fs.existsSync(COMPANY_CONTROL_FILE)) fs.writeFileSync(COMPANY_CONTROL_FILE, JSON.stringify({}, null, 2));
if (!fs.existsSync(AGENT_AUX_FILE)) fs.writeFileSync(AGENT_AUX_FILE, JSON.stringify([], null, 2));
const DEFAULT_QUEUE_ENGINE_V2 = {
    version: 2,
    active: true,
    global: {
        max_attempts_daily: 2,
        max_attempts_lifetime: 10,
        cooldown_minutes: 0,
        lock_ttl_minutes: 60,
        fairness_pool_size: 5
    },
    templates: {
        balanced: {
            label: 'Balanced Default',
            global: { cooldown_minutes: 0, fairness_pool_size: 5 },
            sources: {
                RBL: { weights: { stage: 0.35, recency: 0.2, contactability: 0.2, campaign: 0.1, sla: 0.1, manual: 0.05 } },
                CUB: { weights: { stage: 0.35, recency: 0.2, contactability: 0.2, campaign: 0.1, sla: 0.1, manual: 0.05 } },
                HDFC: { weights: { stage: 0.3, recency: 0.15, contactability: 0.15, campaign: 0.15, sla: 0.2, manual: 0.05 } }
            }
        },
        fresh_first: {
            label: 'Fresh Lead First',
            global: { cooldown_minutes: 0, fairness_pool_size: 6 },
            sources: {
                RBL: { weights: { stage: 0.25, recency: 0.35, contactability: 0.2, campaign: 0.1, sla: 0.05, manual: 0.05 } },
                CUB: { weights: { stage: 0.25, recency: 0.35, contactability: 0.2, campaign: 0.1, sla: 0.05, manual: 0.05 } },
                HDFC: { weights: { stage: 0.2, recency: 0.35, contactability: 0.15, campaign: 0.1, sla: 0.15, manual: 0.05 } }
            }
        },
        sla_rescue: {
            label: 'SLA Rescue',
            global: { cooldown_minutes: 0, fairness_pool_size: 4 },
            sources: {
                RBL: { weights: { stage: 0.25, recency: 0.1, contactability: 0.15, campaign: 0.1, sla: 0.35, manual: 0.05 } },
                CUB: { weights: { stage: 0.25, recency: 0.1, contactability: 0.15, campaign: 0.1, sla: 0.35, manual: 0.05 } },
                HDFC: { weights: { stage: 0.2, recency: 0.1, contactability: 0.15, campaign: 0.15, sla: 0.35, manual: 0.05 } }
            }
        }
    },
    sources: {
        RBL: {
            weights: { stage: 0.35, recency: 0.2, contactability: 0.2, campaign: 0.1, sla: 0.1, manual: 0.05 },
            stage_scores: { NEW: 85, FOLLOW_UP: 70, CALLBACK: 60, NOT_REACHABLE: 50, NOT_INTERESTED: 10, REJECTED: 5, CLOSED: 0 },
            app_status_scores: {
                'RBL LOW INITIATED': 10,
                'LOW INITIATED': 10,
                RBL_DATA_CAPTURED: 25,
                RBL_QDE_1_SUCCESS: 45,
                RBL_QDE_2_SUCCESS: 60,
                RBL_REDIRECTION_LINK_GENERATED: 80,
                RBL_VKYC_PENDING: 95,
                BLANK: 1
            },
            disposition_scores: { SALE: 95, CALLBACK: 75, FOLLOW_UP: 70, NOT_REACHABLE: 35, NOT_INTERESTED: 10, REJECTED: 5 },
            campaign_weights: {},
            sla_hours: 24
        },
        CUB: {
            weights: { stage: 0.35, recency: 0.2, contactability: 0.2, campaign: 0.1, sla: 0.1, manual: 0.05 },
            stage_scores: { NEW: 85, FOLLOW_UP: 70, CALLBACK: 60, NOT_REACHABLE: 50, NOT_INTERESTED: 10, REJECTED: 5, CLOSED: 0 },
            app_status_scores: {
                INITIATED: 10,
                CUB_DATA_CAPTURED: 20,
                CUB_DEDUPE_CHECK_COMPLETED: 35,
                CUB_HUNTER_CHECK_COMPLETED: 50,
                CUB_CIF_CREATED: 65,
                CUB_BRE_COMPLETED: 80,
                CUB_AGREEMENT_SIGNED: 95,
                BLANK: 1
            },
            disposition_scores: { SALE: 95, CALLBACK: 75, FOLLOW_UP: 70, NOT_REACHABLE: 35, NOT_INTERESTED: 10, REJECTED: 5 },
            campaign_weights: {},
            sla_hours: 24
        },
        HDFC: {
            weights: { stage: 0.3, recency: 0.15, contactability: 0.15, campaign: 0.15, sla: 0.2, manual: 0.05 },
            stage_scores: { NEW: 80, FOLLOW_UP: 65, CALLBACK: 60, NOT_REACHABLE: 45, NOT_INTERESTED: 10, REJECTED: 5, CLOSED: 0 },
            app_status_scores: {
                CURABLE: 20,
                'DAP BLANK': 50,
                'KYC PENDING': 95,
                BLANK: 1
            },
            disposition_scores: { SALE: 95, CALLBACK: 75, FOLLOW_UP: 70, NOT_REACHABLE: 35, NOT_INTERESTED: 10, REJECTED: 5 },
            campaign_weights: {},
            sla_hours: 18
        }
    }
};
if (!fs.existsSync(QUEUE_ENGINE_FILE)) fs.writeFileSync(QUEUE_ENGINE_FILE, JSON.stringify(DEFAULT_QUEUE_ENGINE_V2, null, 2));
if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([
        { username: 'admin', role: 'admin', password: 'admin', campaigns: ['RBL', 'HDFC', 'CUB'] },
        { username: 'agent1', role: 'agent', password: '123', campaigns: ['RBL'] }
    ], null, 2));
}
if (!fs.existsSync(QUEUE_STATE_FILE)) {
    fs.writeFileSync(QUEUE_STATE_FILE, JSON.stringify({
        RBL: { active: true },
        HDFC: { active: true },
        CUB: { active: true }
    }, null, 2));
}
if (!fs.existsSync(CONVERSION_RULES_FILE)) {
    fs.writeFileSync(CONVERSION_RULES_FILE, JSON.stringify({
        global: { requires_connected_call: true, window_hours: 48 },
        sources: {
            RBL: [
                { name: 'Converted', field: 'normalized_status', operator: 'equals', value: 'COMPLETED' },
                { name: 'Submitted', field: 'normalized_status', operator: 'equals', value: 'SUBMITTED_TO_BANK' },
                { name: 'UPI Linked', field: 'normalized_status', operator: 'equals', value: 'UPI_LINKED' },
                { name: 'Failed + Limit', field: 'normalized_status', operator: 'equals', value: 'FAILED', requires_limit: true }
            ],
            HDFC: [
                { name: 'KYC Done', field: 'KYC Status', operator: 'contains', value: 'DONE' }
            ],
            CUB: [
                { name: 'Converted', field: 'application_status', operator: 'equals', value: 'COMPLETED' }
            ]
        }
    }, null, 2));
}
if (!fs.existsSync(DISPOSITIONS_FILE)) {
    fs.writeFileSync(DISPOSITIONS_FILE, JSON.stringify({
        primary: ['SALE', 'CALLBACK', 'NOT_INTERESTED', 'NOT_REACHABLE', 'FOLLOW_UP', 'REJECTED'],
        secondary: [
            'Call Not Picked/Received',
            'Switched Off',
            'Busy',
            'Wrong Number',
            'Not Eligible',
            'Already Has Card',
            'Will Apply Later',
            'Call Disconnected Early'
        ]
    }, null, 2));
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Configure Multer (Memory Storage for instant parsing)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

// Load Schema Config
const SCHEMA = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'schema_config.json'), 'utf8'));

// Helpers
const readJson = (file, fallback) => {
    try {
        if (!fs.existsSync(file)) return fallback;
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        return fallback;
    }
};

const writeJson = (file, data) => {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
};

const csvEscape = (val) => {
    const str = (val === undefined || val === null) ? '' : String(val);
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
};

const parseFlexibleDateToIso = (raw) => {
    if (!raw) return null;
    const s = String(raw).trim();
    if (!s) return null;

    // ISO or RFC-ish formats: let Date handle it.
    if (/^\d{4}-\d{2}-\d{2}/.test(s) || s.includes('T')) {
        const d = new Date(s);
        if (!Number.isNaN(d.getTime())) return d.toISOString();
    }

    // DD-MM-YYYY [HH:MM[:SS]]
    let m = s.match(/^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (m) {
        const dd = Number(m[1]);
        const mm = Number(m[2]);
        const yyyy = Number(m[3]);
        const hh = Number(m[4] || 0);
        const min = Number(m[5] || 0);
        const sec = Number(m[6] || 0);
        const d = new Date(yyyy, mm - 1, dd, hh, min, sec);
        if (!Number.isNaN(d.getTime())) return d.toISOString();
    }

    // DD/MM/YYYY [HH:MM[:SS]]
    m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (m) {
        const dd = Number(m[1]);
        const mm = Number(m[2]);
        const yyyy = Number(m[3]);
        const hh = Number(m[4] || 0);
        const min = Number(m[5] || 0);
        const sec = Number(m[6] || 0);
        const d = new Date(yyyy, mm - 1, dd, hh, min, sec);
        if (!Number.isNaN(d.getTime())) return d.toISOString();
    }

    // Fall back to Date() parsing as last resort.
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
    return null;
};

const isLaterIso = (candidateIso, currentIso) => {
    if (!candidateIso) return false;
    if (!currentIso) return true;
    const a = new Date(candidateIso).getTime();
    const b = new Date(currentIso).getTime();
    if (Number.isNaN(a)) return false;
    if (Number.isNaN(b)) return true;
    return a > b;
};

// Helper: Map Record based on Type
function mapRecord(raw, type) {
    const map = SCHEMA.mappings[type];
    if (!map) return null;

    const record = {
        id: crypto.randomUUID(),
        source: type.toUpperCase(),
        normalized_status: 'NEW', // Internal queue status
        history: [{ stage: 'IMPORTED', timestamp: new Date().toISOString() }]
    };

    // Standard Fields
    for (const [key, rawKey] of Object.entries(map)) {
        if (key === 'variables') continue;
        if (raw[rawKey]) record[key] = raw[rawKey];
    }

    if (record.app_updated_at) {
        record.app_updated_at = parseFlexibleDateToIso(record.app_updated_at) || record.app_updated_at;
    }

    // Variable Fields (Agent Card Extras)
    const variables = {};
    if (map.variables) {
        map.variables.forEach(vKey => {
            if (raw[vKey]) variables[vKey] = raw[vKey];
        });
    }
    record.variables = variables;

    // Application Status (per source) - stored separately from queue status
    const appStatus = record.status || raw['Application Status'] || raw['application_status'] || '';
    record.application_status = appStatus;
    record.original_application_status = appStatus;
    record.current_application_status = appStatus;

    return record;
}

// --- INGESTION ENDPOINTS ---

app.post('/api/ingest/:type', upload.single('file'), (req, res) => {
    try {
        const type = req.params.type; // rbl, cub, hdfc
        if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
        if (!SCHEMA.mappings[type]) return res.status(400).json({ success: false, message: 'Invalid data type' });

        const batchTime = new Date().toISOString();
        const useUploadDate = (req.body && req.body.use_upload_date === 'true');
        const uploadDateColumn = (req.body && req.body.upload_date_column) ? req.body.upload_date_column : '';
        const fileContent = req.file.buffer.toString('utf8');
        const records = parse(fileContent, {
            columns: true,
            skip_empty_lines: true,
            relax_quotes: true,
            trim: true
        });

        // Load existing DB
        let db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));

        // Build Lookup Map (Phone+Source -> Index) for O(1) access
        const lookup = new Map();
        db.forEach((rec, idx) => {
            if (rec.phone && rec.source) {
                lookup.set(`${rec.phone}_${rec.source}`, idx);
            }
        });

        // Process Records
        let newCount = 0;
        let updateCount = 0;
        let skippedCount = 0;

        records.forEach(raw => {
            const clean = mapRecord(raw, type);
            if (!clean || !clean.phone) return;

            const key = `${clean.phone}_${type.toUpperCase()}`;
            const rawUploadDate = uploadDateColumn ? (raw[uploadDateColumn] || '') : (clean.upload_date || '');
            const effectiveUploadDate = (useUploadDate && rawUploadDate) ? rawUploadDate : batchTime;

            if (lookup.has(key)) {
                // --- UPDATE EXISTING ---
                const idx = lookup.get(key);
                const existing = db[idx];

                // Check 1: Has anything changed?
                // Check 1: Has anything changed?
                // Smart Compare: Only check if NEW data contradicts or updates EXISTING data
                const cleanKeys = Object.keys(clean.variables || {});
                const existingVars = existing.variables || {};

                let varsChanged = false;
                for (const k of cleanKeys) {
                    // Use loose equality (==) to handle cases like "100" vs 100
                    if (existingVars[k] != clean.variables[k]) {
                        varsChanged = true;
                        break;
                    }
                }

                const incomingAppStatus = (clean.application_status || '').toString().trim();
                const hasIncomingAppStatus = incomingAppStatus !== '';
                const statusChanged = hasIncomingAppStatus && existing.current_application_status !== incomingAppStatus;

                if (!varsChanged && !statusChanged) {
                    skippedCount++;
                    return; // EXACT MATCH - NO OP
                }

                // Update Variables
                if (varsChanged) {
                    // Merge new variables into existing
                    existing.variables = { ...existing.variables, ...clean.variables };
                }

                // Update Status (Smart Tracking)
                if (statusChanged) {
                    if (!existing.original_application_status) {
                        existing.original_application_status = existing.current_application_status || incomingAppStatus;
                    }

                    existing.current_application_status = incomingAppStatus;
                    existing.application_status = incomingAppStatus;

                    if (clean.app_updated_at && isLaterIso(clean.app_updated_at, existing.app_updated_at)) {
                        existing.app_updated_at = clean.app_updated_at;
                    } else if (!existing.app_updated_at) {
                        existing.app_updated_at = nowIso();
                    }

                    existing.history.push({
                        stage: 'APPLICATION_STATUS_CHANGE',
                        from: existing.original_application_status,
                        to: incomingAppStatus,
                        timestamp: new Date().toISOString()
                    });
                } else if (varsChanged) {
                    existing.history.push({
                        stage: 'VARS_UPDATED',
                        timestamp: new Date().toISOString()
                    });
                }

                if (clean.app_updated_at && isLaterIso(clean.app_updated_at, existing.app_updated_at)) {
                    existing.app_updated_at = clean.app_updated_at;
                }

                // Always update "last seen" or similar if needed, but for now we track batch date in variables if mapped
                existing.last_upload_date = effectiveUploadDate;
                updateCount++;

            } else {
                // --- INSERT NEW ---
                // Set initial state
                clean.original_status = clean.normalized_status;
                clean.current_status = clean.normalized_status;
                clean.upload_date = effectiveUploadDate;
                clean.last_upload_date = effectiveUploadDate;
                if (!clean.app_updated_at) clean.app_updated_at = parseFlexibleDateToIso(effectiveUploadDate) || effectiveUploadDate;
                db.push(clean);
                newCount++;
            }
        });

        // Save DB
        fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));

        // Run Attribution Logic Automatically
        runAttributionLogic();

        // Log Ingestion Run
        const log = readJson(INGESTION_LOG_FILE, []);
        log.unshift({
            timestamp: batchTime,
            source: type.toUpperCase(),
            filename: req.file.originalname,
            use_upload_date: useUploadDate,
            upload_date_column: uploadDateColumn || null,
            total: records.length,
            new: newCount,
            updated: updateCount,
            skipped: skippedCount
        });
        writeJson(INGESTION_LOG_FILE, log.slice(0, 200));

        res.json({
            success: true,
            message: `Processed ${records.length} rows.`,
            stats: {
                total: records.length,
                new: newCount,
                updated: updateCount,
                skipped: skippedCount
            }
        });

    } catch (e) {
        console.error("Ingest Error:", e);
        res.status(500).json({ success: false, message: 'Ingestion failed: ' + e.message });
    }
});

// --- GENERIC PREVIEW (Still useful for debugging) ---
app.post('/api/preview-csv', upload.single('file'), (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

        const fileContent = req.file.buffer.toString('utf8');

        // Robust Parsing (relaxed mode for messy CSVs)
        const records = parse(fileContent, {
            columns: true,
            skip_empty_lines: true,
            trim: true,
            relax_quotes: true,
            relax_column_count: true
        });

        // Return first 5 rows and total count for preview
        res.json({
            success: true,
            totalRows: records.length,
            headers: Object.keys(records[0] || {}),
            preview: records.slice(0, 5)
        });

    } catch (e) {
        console.error("CSV Parse Error:", e);
        res.status(500).json({ success: false, message: 'Parse Error: ' + e.message });
    }
});

// --- AUTH ---
app.post('/api/login', (req, res) => {
    try {
        const { username, password } = req.body;
        if (!fs.existsSync(USERS_FILE)) {
            return res.status(500).json({ success: false, message: 'System Error: Users DB missing' });
        }

        const users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
        const user = users.find(u => u.username === username && u.password === password);

        if (user) {
            res.json({
                success: true,
                user: {
                    name: user.username,
                    role: user.role,
                    campaigns: user.campaigns || []
                }
            });
        } else {
            res.status(401).json({ success: false, message: 'Invalid Credentials' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ success: false, message: 'Login Error' });
    }
});

// --- USERS & CAMPAIGNS (TL ADMIN) ---
app.get('/api/users', (req, res) => {
    try {
        const users = readJson(USERS_FILE, []);
        const clean = users.map(u => ({
            username: u.username,
            role: u.role,
            campaigns: u.campaigns || []
        }));
        res.json(clean);
    } catch (e) {
        res.status(500).json({ error: 'Users fetch failed' });
    }
});

app.post('/api/users/update', (req, res) => {
    try {
        const { username, role, campaigns, password } = req.body;
        if (!username) return res.status(400).json({ error: 'Missing username' });

        const users = readJson(USERS_FILE, []);
        const idx = users.findIndex(u => u.username === username);
        if (idx === -1) return res.status(404).json({ error: 'User not found' });

        users[idx].role = role || users[idx].role;
        users[idx].campaigns = Array.isArray(campaigns) ? campaigns : users[idx].campaigns;
        if (password) users[idx].password = password;

        writeJson(USERS_FILE, users);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'User update failed' });
    }
});

app.post('/api/users/create', (req, res) => {
    try {
        const { username, password, role, campaigns } = req.body;
        if (!username || !password || !role) {
            return res.status(400).json({ error: 'Missing username/password/role' });
        }

        const users = readJson(USERS_FILE, []);
        if (users.some(u => u.username === username)) {
            return res.status(409).json({ error: 'Username already exists' });
        }

        users.push({
            username: username.trim(),
            password: String(password),
            role: role,
            campaigns: Array.isArray(campaigns) ? campaigns : []
        });
        writeJson(USERS_FILE, users);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'User create failed' });
    }
});

app.get('/api/queue-state', (req, res) => {
    const state = readJson(QUEUE_STATE_FILE, {});
    res.json(state);
});

app.post('/api/queue-state', (req, res) => {
    try {
        const { source, active } = req.body;
        if (!source) return res.status(400).json({ error: 'Missing source' });
        const state = readJson(QUEUE_STATE_FILE, {});
        state[source] = { active: !!active };
        writeJson(QUEUE_STATE_FILE, state);
        res.json({ success: true, state });
    } catch (e) {
        res.status(500).json({ error: 'Queue state update failed' });
    }
});

app.get('/api/dispositions', (req, res) => {
    const dispositions = readJson(DISPOSITIONS_FILE, { primary: [], secondary: [] });
    res.json(dispositions);
});



// --- STATS ENDPOINT ---
app.get('/api/stats', (req, res) => {
    try {
        if (!fs.existsSync(DB_FILE)) {
            return res.json({ total: 0, pending: 0, completed: 0, callsTotal: 0, bySource: { RBL: 0, CUB: 0, HDFC: 0 } });
        }

        const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        const calls = readJson(CALLS_DB, []);
        const queueState = readJson(QUEUE_STATE_FILE, {});
        const bySource = { RBL: 0, CUB: 0, HDFC: 0 };
        const appStatus = {};
        const byDisposition = {};
        const byDispositionMatched = {};
        const byDispositionOrphan = {};
        let connectedCalls = 0;
        let connectedCallsMatched = 0;
        let totalDuration = 0;
        let matchedCalls = 0;
        let orphanCalls = 0;
        const leadPhones = new Set();

        // Calculate counts
        const total = db.length;
        db.forEach(r => {
            if (bySource[r.source] !== undefined) bySource[r.source]++;
            if (r.phone) leadPhones.add(String(r.phone));
            const app = (r.current_application_status || r.application_status || r.status || 'Unknown').toString().trim() || 'Unknown';
            appStatus[app] = (appStatus[app] || 0) + 1;
        });

        const pending = db.filter(r => {
            const k = (r.kyc_status || '').toString().toUpperCase();
            return !k || k.includes('PENDING');
        }).length;
        const completed = db.filter(r => {
            const k = (r.kyc_status || '').toString().toUpperCase();
            return k.includes('COMPLETED') || k.includes('DONE');
        }).length;

        calls.forEach(c => {
            const disp = (c.disposition || 'Unknown').toString().toUpperCase();
            const isMatched = !!(c.phone && leadPhones.has(String(c.phone)));
            byDisposition[disp] = (byDisposition[disp] || 0) + 1;
            if (isMatched) {
                matchedCalls++;
                byDispositionMatched[disp] = (byDispositionMatched[disp] || 0) + 1;
            } else {
                orphanCalls++;
                byDispositionOrphan[disp] = (byDispositionOrphan[disp] || 0) + 1;
            }
            if (disp !== 'UNREACHABLE') connectedCalls++;
            if (isMatched && disp !== 'UNREACHABLE') connectedCallsMatched++;
            totalDuration += (c.duration || 0);
        });

        const topDisposition = Object.entries(byDisposition).sort((a, b) => b[1] - a[1]).slice(0, 6);
        const topAppStatus = Object.entries(appStatus).sort((a, b) => b[1] - a[1]).slice(0, 6);
        const activeQueues = ['RBL', 'HDFC', 'CUB'].filter(s => !queueState[s] || queueState[s].active !== false).length;

        res.json({
            total,
            pending,
            completed,
            bySource,
            callsTotal: calls.length,
            uniqueAgents: new Set(calls.map(c => c.agent)).size,
            connectedRate: calls.length ? Math.round((connectedCalls / calls.length) * 100) : 0,
            connectedRateMatched: matchedCalls ? Math.round((connectedCallsMatched / matchedCalls) * 100) : 0,
            avgCallDuration: calls.length ? Math.round(totalDuration / calls.length) : 0,
            callsMatched: matchedCalls,
            callsOrphan: orphanCalls,
            topDisposition,
            topDispositionMatched: Object.entries(byDispositionMatched).sort((a, b) => b[1] - a[1]).slice(0, 6),
            topDispositionOrphan: Object.entries(byDispositionOrphan).sort((a, b) => b[1] - a[1]).slice(0, 6),
            topAppStatus,
            activeQueues
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Stats Error' });
    }
});

app.get('/api/campaign-breakup', (req, res) => {
    try {
        const db = readJson(DB_FILE, []);
        const calls = readJson(CALLS_DB, []);
        const bucket = new Map();
        const leadsById = new Map();
        const leadsByPhone = new Map();
        const leadsByPhoneLast10 = new Map();

        const normalizeBucket = (value) => (value || '')
            .toString()
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
        const normalizeSource = (value) => (value || '').toString().trim().toUpperCase();
        const normalizePhoneDigits = (value) => (value || '').toString().replace(/\D/g, '');
        const last10 = (digits) => {
            const clean = normalizePhoneDigits(digits);
            return clean.length > 10 ? clean.slice(-10) : clean;
        };
        const normalizeCampaignLabel = (value) => {
            const v = (value || '').toString().trim();
            return v || 'Unassigned';
        };
        const campaignAliasMap = {
            ALLELIGIBLE: 'All Eligible',
            RBLPREQDE2: 'RBL PreQDE2',
            RBLPOSTQDE2: 'RBL PostQDE2',
            RBLFAILEDHDFCAPPROVED: 'RBL Failed, HDFC Approved',
            RBLREJECTEDHDFC: 'RBL Failed, HDFC Approved',
            HDFCIPAPPROVED: 'HDFC IP Approved',
            HDFCIPA: 'HDFC IP Approved',
            'HDFCIPA+': 'HDFC IP Approved',
            HDFCVKYCPENDING: 'HDFC VKYC Pending',
            HDFCCURINGPENDING: 'HDFC Curing Pending',
            CUBINFUNNEL: 'CUB_Infunnel',
            CUBELIGIBLE: 'CUB_Eligible'
        };
        const canonicalCampaign = (source, campaignValue) => {
            const raw = normalizeCampaignLabel(campaignValue);
            const alias = campaignAliasMap[normalizeBucket(raw)];
            if (alias) return alias;
            if (normalizeSource(source) === 'CUB') {
                return normalizeBucket(raw).includes('ELIGIBLE') ? 'CUB_Eligible' : 'CUB_Infunnel';
            }
            return raw;
        };
        const inferSourceFromCampaign = (campaignValue) => {
            const key = normalizeBucket(campaignValue);
            if (!key) return '';
            if (key.startsWith('RBL')) return 'RBL';
            if (key.startsWith('HDFC') || key.includes('VKYC') || key.includes('CURING') || key.includes('DAP')) return 'HDFC';
            if (key.startsWith('CUB')) return 'CUB';
            if (key === 'SALARYSE' || key === 'ONGROUND' || key === 'CALLCAMP' || key === 'MANNUAL') return 'RBL';
            return '';
        };

        const getTargetConvPct = (source, campaign) => {
            const src = normalizeSource(source);
            const key = normalizeBucket(campaign);
            if (src === 'RBL') {
                if (key === 'ALLELIGIBLE') return 4;
                if (key === 'RBLPREQDE2') return 10;
                if (key === 'RBLPOSTQDE2') return 60;
                if (key === 'RBLFAILEDHDFCAPPROVED' || key === 'RBLREJECTEDHDFC') return 4;
            }
            if (src === 'HDFC') {
                if (key === 'HDFCIPAPPROVED' || key === 'HDFCIPA' || key === 'HDFCIPA+') return 25;
                if (key === 'HDFCVKYCPENDING') return 60;
            }
            if (src === 'CUB') {
                if (key === 'CUBINFUNNEL') return 50;
            }
            return null;
        };

        const isQualifiedConversionCall = (call) => {
            const disp = toUpper(call.disposition || '');
            const sub = toUpper(call.sub_disposition || '');
            const specificDisposition = disp.includes('COMPLETED - WA ASSISTED KYC') || disp.includes('COMPLETED - CALL ASSISTED KYC');
            const completedBase = disp === 'COMPLETED' || disp.startsWith('COMPLETED ');
            const specificSubDisposition = sub.includes('WA ASSISTED KYC') || sub.includes('CALL ASSISTED KYC');
            return specificDisposition || (completedBase && specificSubDisposition);
        };
        const add = (source, campaign) => {
            const safeSource = normalizeSource(source) || 'UNKNOWN';
            const safeCampaign = canonicalCampaign(safeSource, campaign);
            const key = `${safeSource}__${safeCampaign}`;
            const current = bucket.get(key) || {
                source: safeSource,
                campaign: safeCampaign,
                campaign_label: safeCampaign.replaceAll('_', ' '),
                total_leads: 0,
                converted_keys: new Set()
            };
            current.total_leads += 1;
            bucket.set(key, current);
            return current;
        };

        const campaignFromLead = (lead) => {
            const source = (lead.source || '').toString().toUpperCase();
            const v = lead.variables || {};
            if (source === 'CUB') {
                const appStatus = (
                    lead.current_application_status
                    || lead.application_status
                    || lead.status
                    || v['application_status']
                    || ''
                ).toString().trim();
                return appStatus ? 'CUB_Infunnel' : 'CUB_Eligible';
            }
            return canonicalCampaign(source,
                v['Campaign Name']
                || v['campaign']
                || v['Campaign']
                || lead.campaign
            );
        };

        const bucketFromCall = (call) => {
            const campaignRaw = normalizeCampaignLabel(call.campaign || '');
            const inferredSource = inferSourceFromCampaign(campaignRaw);
            const source = normalizeSource(call.source || '') || inferredSource;
            if (!source) return null;
            const campaign = canonicalCampaign(source, campaignRaw);
            if (source === 'RBL' || source === 'HDFC' || source === 'CUB') return { source, campaign };
            return null;
        };

        db.forEach(lead => {
            const source = normalizeSource(lead.source || '');
            const campaign = campaignFromLead(lead);
            add(source || 'UNKNOWN', campaign);
            if (lead.id) leadsById.set(String(lead.id), lead);
            const phone = normalizePhoneDigits(lead.phone);
            if (phone && !leadsByPhone.has(phone)) {
                leadsByPhone.set(phone, lead);
            }
            const phone10 = last10(phone);
            if (phone10 && !leadsByPhoneLast10.has(phone10)) {
                leadsByPhoneLast10.set(phone10, lead);
            }
        });

        // Trust-agent conversion count first from call logs, then map into campaign bucket.
        calls.forEach(call => {
            if (!isQualifiedConversionCall(call)) return;

            let mapped = bucketFromCall(call);
            let matchedLead = null;
            if (call.lead_id && leadsById.has(String(call.lead_id))) {
                matchedLead = leadsById.get(String(call.lead_id));
            } else if (call.phone) {
                const callPhone = normalizePhoneDigits(call.phone);
                const callPhone10 = last10(call.phone);
                if (callPhone && leadsByPhone.has(callPhone)) matchedLead = leadsByPhone.get(callPhone);
                else if (callPhone10 && leadsByPhoneLast10.has(callPhone10)) matchedLead = leadsByPhoneLast10.get(callPhone10);
            }
            if (!mapped && matchedLead) {
                mapped = {
                    source: normalizeSource(matchedLead.source || 'UNKNOWN'),
                    campaign: campaignFromLead(matchedLead)
                };
            }
            if (!mapped) return;

            const key = `${normalizeSource(mapped.source)}__${canonicalCampaign(mapped.source, mapped.campaign)}`;
            const row = bucket.get(key);
            if (!row) return;
            const conversionKey = call.lead_id
                ? `ID:${call.lead_id}`
                : (() => {
                    const digits = normalizePhoneDigits(call.phone);
                    if (digits) return `PHONE:${last10(digits) || digits}`;
                    return `CALL:${call.id || crypto.randomUUID()}`;
                })();
            row.converted_keys.add(conversionKey);
        });

        const rows = Array.from(bucket.values()).map(item => {
            const convertedLeads = item.converted_keys.size;
            const currentConvPct = item.total_leads > 0
                ? Number(((convertedLeads / item.total_leads) * 100).toFixed(2))
                : 0;
            return {
                source: item.source,
                campaign: item.campaign,
                campaign_label: item.campaign_label,
                total_leads: item.total_leads,
                converted_leads: convertedLeads,
                target_conv_pct: getTargetConvPct(item.source, item.campaign),
                current_conv_pct: currentConvPct
            };
        }).sort((a, b) => {
            if (a.source !== b.source) return a.source.localeCompare(b.source);
            if (b.total_leads !== a.total_leads) return b.total_leads - a.total_leads;
            return a.campaign.localeCompare(b.campaign);
        });

        const totals = rows.reduce((acc, row) => {
            acc[row.source] = (acc[row.source] || 0) + row.total_leads;
            return acc;
        }, {});

        res.json({ rows, totals });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Campaign breakup failed' });
    }
});

app.get('/api/leads-trend', (req, res) => {
    try {
        const db = readJson(DB_FILE, []);
        const sources = new Set(['RBL', 'HDFC', 'CUB']);
        const byDay = {};
        let minTs = Number.POSITIVE_INFINITY;
        let maxTs = 0;

        const toDayKey = (ts) => {
            const d = new Date(ts);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            return `${yyyy}-${mm}-${dd}`;
        };

        db.forEach(lead => {
            const source = toUpper(lead.source);
            if (!sources.has(source)) return;
            const rawDate = lead.upload_date || lead.last_upload_date || lead.app_updated_at || lead.created_at || lead.uploaded_at || '';
            const iso = parseFlexibleDateToIso(rawDate) || null;
            if (!iso) return;
            const ts = new Date(iso).getTime();
            if (Number.isNaN(ts)) return;
            if (ts < minTs) minTs = ts;
            if (ts > maxTs) maxTs = ts;

            const key = toDayKey(ts);
            if (!byDay[key]) byDay[key] = { date: key, RBL: 0, HDFC: 0, CUB: 0, total: 0 };
            byDay[key][source] += 1;
            byDay[key].total += 1;
        });

        if (!Number.isFinite(minTs) || maxTs <= 0) {
            return res.json({
                range: null,
                points: [],
                totals: { RBL: 0, HDFC: 0, CUB: 0, overall: 0 },
                maxDailyTotal: 0
            });
        }

        const minDate = new Date(minTs);
        const start = new Date(minDate.getFullYear(), 0, 1, 0, 0, 0, 0);
        const end = new Date(maxTs);
        end.setHours(0, 0, 0, 0);

        const points = [];
        const totals = { RBL: 0, HDFC: 0, CUB: 0, overall: 0 };
        let maxDailyTotal = 0;
        for (let d = new Date(start); d.getTime() <= end.getTime(); d.setDate(d.getDate() + 1)) {
            const key = toDayKey(d.getTime());
            const row = byDay[key] || { date: key, RBL: 0, HDFC: 0, CUB: 0, total: 0 };
            points.push(row);
            totals.RBL += row.RBL;
            totals.HDFC += row.HDFC;
            totals.CUB += row.CUB;
            totals.overall += row.total;
            if (row.total > maxDailyTotal) maxDailyTotal = row.total;
        }

        res.json({
            range: { start: toDayKey(start.getTime()), end: toDayKey(end.getTime()) },
            points,
            totals,
            maxDailyTotal
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Leads trend failed' });
    }
});

// --- INGESTION LOGS ---
app.get('/api/ingestion-log', (req, res) => {
    try {
        const log = readJson(INGESTION_LOG_FILE, []);
        res.json(log);
    } catch (e) {
        res.status(500).json({ error: 'Log fetch failed' });
    }
});

// --- RESET ENDPOINT (DANGER ZONE) ---
app.post('/api/reset', (req, res) => {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
        fs.writeFileSync(CALLS_DB, JSON.stringify([], null, 2));
        fs.writeFileSync(INGESTION_LOG_FILE, JSON.stringify([], null, 2));
        res.json({ success: true, message: 'Factory Reset Complete.' });
    } catch (e) {
        res.status(500).json({ error: 'Reset Failed' });
    }
});

// --- LEADS ENDPOINT ---
app.get('/api/leads', (req, res) => {
    try {
        if (!fs.existsSync(DB_FILE)) return res.json([]);

        const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        let { source, status, search } = req.query;

        let results = db;

        // Filter by Source
        if (source && source !== 'ALL') {
            results = results.filter(r => r.source === source);
        }

        // Filter by Search (Simple text match)
        if (search) {
            const q = search.toLowerCase();
            results = results.filter(r =>
                (r.cust_name && r.cust_name.toLowerCase().includes(q)) ||
                (r.phone && r.phone.includes(q)) ||
                (r.company && r.company.toLowerCase().includes(q))
            );
        }

        res.json(results);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Fetch Error' });
    }
});

// --- CUSTOMERS ENDPOINT (Unified View) ---
app.get('/api/customers', (req, res) => {
    try {
        if (!fs.existsSync(DB_FILE)) return res.json([]);

        const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        const customers = {};

        db.forEach(lead => {
            if (!lead.phone) return;

            if (!customers[lead.phone]) {
                customers[lead.phone] = {
                    name: lead.cust_name,
                    phone: lead.phone,
                    company: lead.company,
                    applications: [],
                    last_seen: lead.upload_date
                };
            }

            // Add Application Detail
            customers[lead.phone].applications.push({
                source: lead.source,
                status: lead.current_status || lead.normalized_status || 'NEW',
                original_status: lead.original_status
            });

            // Update name/company if missing from first entry
            if (!customers[lead.phone].name && lead.cust_name) customers[lead.phone].name = lead.cust_name;
        });

        res.json(Object.values(customers));
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Fetch Error' });
    }
});

// --- COMPANIES ENDPOINT ---
app.get('/api/companies', (req, res) => {
    try {
        const db = readJson(DB_FILE, []);
        const control = getCompanyControlMap();
        const companies = {};

        db.forEach(lead => {
            const name = (lead.company || 'Unknown').toString().trim() || 'Unknown';
            if (!companies[name]) {
                companies[name] = {
                    company: name,
                    total_leads: 0,
                    pending_leads: 0,
                    sources: {},
                    partnership_types: {},
                    excluded_from_queue: !!(control[name] && control[name].excluded),
                    updated_at: control[name] ? control[name].updated_at : null
                };
            }

            const c = companies[name];
            c.total_leads++;
            c.sources[lead.source] = (c.sources[lead.source] || 0) + 1;

            const s = (lead.normalized_status || '').toString().toUpperCase();
            if (!TERMINAL_QUEUE_STATUSES.has(s)) c.pending_leads++;

            const partner = getCompanyPartnership(lead);
            c.partnership_types[partner] = (c.partnership_types[partner] || 0) + 1;
        });

        const list = Object.values(companies).sort((a, b) => b.total_leads - a.total_leads);
        res.json(list);
    } catch (e) {
        res.status(500).json({ error: 'Companies fetch failed' });
    }
});

app.post('/api/company-control', (req, res) => {
    try {
        const { company, excluded } = req.body;
        if (!company) return res.status(400).json({ error: 'Missing company' });
        const control = getCompanyControlMap();
        control[company] = {
            excluded: !!excluded,
            updated_at: new Date().toISOString()
        };
        writeJson(COMPANY_CONTROL_FILE, control);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Company control update failed' });
    }
});

// --- QUEUE VIEW ---
app.get('/api/queue-view', (req, res) => {
    try {
        const db = readJson(DB_FILE, []);
        const users = readJson(USERS_FILE, []);
        const queueState = readJson(QUEUE_STATE_FILE, {});
        const engineConfig = getQueueEngineConfig();
        const companyControl = getCompanyControlMap();
        const queues = ['RBL', 'HDFC', 'CUB'];

        const view = queues.map(source => {
            const leads = db.filter(l => l.source === source);
            const activeLocks = leads
                .filter(l => l.locked_by)
                .map(l => ({
                    lead_id: l.id,
                    agent: l.locked_by,
                    customer: l.cust_name || 'Unknown',
                    phone: l.phone || '',
                    status: l.normalized_status || 'NEW',
                    lock_time: l.lock_time || null
                }));

            const pending = leads.filter(l => !TERMINAL_QUEUE_STATUSES.has((l.normalized_status || '').toString().toUpperCase())).length;
            const deployed = users.filter(u => u.role === 'agent' && (u.campaigns || []).includes(source)).length;
            const lockedMap = new Map(activeLocks.map(lock => [lock.lead_id, lock]));
            const leadById = new Map(leads.map(lead => [lead.id, lead]));
            // Keep queue view in the exact same order as queue preview (callable/eligible list).
            const preview = getQueuePreview(db, source, 'admin', companyControl, engineConfig, 20);
            let queueLines = (preview.eligible || []).map(item => {
                const lock = lockedMap.get(item.id);
                const lead = leadById.get(item.id) || null;
                const callState = getLeadCallStatus(lead);
                return {
                    lead_id: item.id,
                    name: item.name || 'Unknown',
                    agent: lock ? (lock.agent || '-') : '-',
                    application_status: item.application_status || 'BLANK',
                    queue_status: lock ? 'LOCKED' : 'READY',
                    call_status: callState.status,
                    call_duration_sec: callState.duration_sec
                };
            });

            // Fallback for edge data states: still render top non-terminal leads instead of empty lanes.
            if (!queueLines.length) {
                const pendingLeads = leads.filter(l => !TERMINAL_QUEUE_STATUSES.has((l.normalized_status || '').toString().toUpperCase()));
                const scored = pendingLeads.map(lead => {
                    const evaluation = scoreLeadV2(lead, source, engineConfig);
                    return {
                        lead,
                        score: evaluation.score,
                        breakdown: evaluation.breakdown,
                        fresh: evaluation.fresh,
                        upload_ts: evaluation.upload_ts,
                        next_action_ts: evaluation.next_action_ts,
                        fresh_app_priority: evaluation.fresh_app_priority
                    };
                });
                scored.sort(compareQueueCandidates);
                queueLines = scored.slice(0, 20).map(entry => {
                    const lead = entry.lead;
                    const lock = lockedMap.get(lead.id);
                    const callState = getLeadCallStatus(lead);
                    return {
                        lead_id: lead.id,
                        name: lead.cust_name || lead.name || 'Unknown',
                        agent: lock ? (lock.agent || '-') : '-',
                        application_status: getLeadAppStatus(lead),
                        queue_status: lock ? 'LOCKED' : 'READY',
                        call_status: callState.status,
                        call_duration_sec: callState.duration_sec
                    };
                });
            }

            return {
                source,
                active: !queueState[source] || queueState[source].active !== false,
                total_leads: leads.length,
                pending_leads: pending,
                deployed_agents: deployed,
                active_agents: new Set(activeLocks.map(a => a.agent)).size,
                active_assignments: activeLocks,
                queue_lines: queueLines
            };
        });

        res.json({ generatedAt: new Date().toISOString(), queues: view });
    } catch (e) {
        res.status(500).json({ error: 'Queue view failed' });
    }
});

app.post('/api/call-state', (req, res) => {
    try {
        const { id, agent_id, action } = req.body || {};
        if (!id || !agent_id || !action) return res.status(400).json({ error: 'Missing id/agent_id/action' });
        if (action !== 'start' && action !== 'end') return res.status(400).json({ error: 'Invalid action' });

        const db = readJson(DB_FILE, []);
        const lead = db.find(l => l.id === id);
        if (!lead) return res.status(404).json({ error: 'Lead not found' });

        if (action === 'start') {
            if (lead.locked_by && lead.locked_by !== agent_id) {
                return res.status(403).json({ error: 'Lead is locked by another agent' });
            }
            lead.call_live_status = 'ON_CALL';
            lead.call_live_started_at = nowIso();
            lead.call_live_agent = agent_id;
            lead.call_live_updated_at = nowIso();
        } else {
            if (lead.call_live_status === 'ON_CALL' && lead.call_live_agent && lead.call_live_agent !== agent_id) {
                return res.status(403).json({ error: 'Lead call is owned by another agent' });
            }
            lead.call_live_status = null;
            lead.call_live_started_at = null;
            lead.call_live_agent = null;
            lead.call_live_updated_at = nowIso();
        }

        writeJson(DB_FILE, db);
        const state = getLeadCallStatus(lead);
        res.json({ success: true, call_status: state.status, call_duration_sec: state.duration_sec });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Call state update failed' });
    }
});

app.get('/api/agent-aux-state', (req, res) => {
    try {
        const agent = (req.query.agent || '').toString().trim();
        if (!agent) return res.status(400).json({ error: 'Missing agent' });
        const logs = readJson(AGENT_AUX_FILE, []);
        const open = [...logs].reverse().find(entry => entry.agent === agent && !entry.ended_at);

        const byAux = {};
        const nowTs = Date.now();
        logs.forEach(entry => {
            if (entry.agent !== agent) return;
            const code = entry.aux_code || 'UNKNOWN';
            const startTs = new Date(entry.started_at || '').getTime();
            const endTs = entry.ended_at ? new Date(entry.ended_at).getTime() : nowTs;
            if (Number.isNaN(startTs) || Number.isNaN(endTs) || endTs < startTs) return;
            const durationSec = Number(entry.duration_sec || Math.floor((endTs - startTs) / 1000));
            byAux[code] = (byAux[code] || 0) + Math.max(0, durationSec);
        });

        const totalSec = Object.values(byAux).reduce((sum, val) => sum + Number(val || 0), 0);
        res.json({
            active: open ? { aux_code: open.aux_code, started_at: open.started_at } : null,
            total_aux_sec: totalSec,
            by_aux_sec: byAux
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Agent AUX state failed' });
    }
});

app.post('/api/agent-aux', (req, res) => {
    try {
        const { agent, action, aux_code } = req.body || {};
        const agentId = (agent || '').toString().trim();
        const normalizedAction = (action || '').toString().trim().toLowerCase();
        const auxCode = (aux_code || '').toString().trim().toUpperCase();

        if (!agentId) return res.status(400).json({ error: 'Missing agent' });
        if (normalizedAction !== 'start' && normalizedAction !== 'end') return res.status(400).json({ error: 'Invalid action' });
        if (normalizedAction === 'start' && !AUX_REASONS.has(auxCode)) {
            return res.status(400).json({ error: 'Invalid AUX reason' });
        }

        const logs = readJson(AGENT_AUX_FILE, []);
        const now = nowIso();
        const open = [...logs].reverse().find(entry => entry.agent === agentId && !entry.ended_at);

        if (normalizedAction === 'start') {
            if (open) {
                const startTs = new Date(open.started_at || '').getTime();
                const endTs = new Date(now).getTime();
                open.ended_at = now;
                open.duration_sec = Number.isNaN(startTs) ? 0 : Math.max(0, Math.floor((endTs - startTs) / 1000));
                open.auto_closed = true;
            }
            logs.push({
                id: crypto.randomUUID(),
                agent: agentId,
                aux_code: auxCode,
                started_at: now,
                ended_at: null,
                duration_sec: 0
            });
            writeJson(AGENT_AUX_FILE, logs);
            return res.json({ success: true, active: { aux_code: auxCode, started_at: now } });
        }

        if (!open) return res.json({ success: true, active: null });
        const startTs = new Date(open.started_at || '').getTime();
        const endTs = new Date(now).getTime();
        open.ended_at = now;
        open.duration_sec = Number.isNaN(startTs) ? 0 : Math.max(0, Math.floor((endTs - startTs) / 1000));
        writeJson(AGENT_AUX_FILE, logs);
        return res.json({ success: true, active: null });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Agent AUX update failed' });
    }
});

// --- ANALYTICS ENDPOINT ---
app.get('/api/analytics', (req, res) => {
    try {
        if (!fs.existsSync(DB_FILE)) return res.json({});

        const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        const calls = readJson(CALLS_DB, []);

        const stats = {
            generatedAt: new Date().toISOString(),
            total: db.length,
            bySource: { RBL: 0, CUB: 0, HDFC: 0 },
            leaderboard: {}, // Agent Sales
            calls: {
                total: calls.length,
                matchedTotal: 0,
                orphanTotal: 0,
                bySource: { RBL: 0, CUB: 0, HDFC: 0, UNKNOWN: 0 },
                bySourceDisposition: { RBL: {}, CUB: {}, HDFC: {}, UNKNOWN: {} },
                uniqueAgents: new Set(calls.map(c => c.agent)).size,
                uniqueCustomers: new Set(calls.map(c => c.phone)).size,
                uniqueCustomersMatched: 0,
                uniqueCustomersOrphan: 0,
                avgDuration: 0,
                connectedRate: 0,
                connectedRateMatched: 0,
                byDisposition: {},
                byDispositionMatched: {},
                byDispositionOrphan: {},
                bySubDisposition: {},
                byCampaign: {}
            },
            appStatusTop: {},
            rbl: {
                income: {},
                score: {},
                campaigns: {},
                appStatus: {}
            },
            hdfc: {
                custType: {},
                sourceCode: {},
                campaigns: {},
                appStatus: {},
                product: {}
            },
            cub: {
                partnership: {},
                appStatus: {}
            }
        };

        const phoneToSource = {};
        db.forEach(row => {
            const phone = String(row.phone || '').trim();
            if (!phone || phoneToSource[phone]) return;
            const source = (row.source || '').toString().toUpperCase();
            if (source === 'RBL' || source === 'CUB' || source === 'HDFC') phoneToSource[phone] = source;
        });

        const leadPhones = new Set(db.map(r => String(r.phone || '')).filter(Boolean));
        let connectedCalls = 0;
        let connectedCallsMatched = 0;
        let totalDuration = 0;
        const matchedCustomerSet = new Set();
        const orphanCustomerSet = new Set();
        calls.forEach(c => {
            const disp = (c.disposition || 'Unknown').toString().toUpperCase();
            const sub = (c.sub_disposition || 'Unknown').toString();
            const camp = (c.campaign || 'Unknown').toString();
            const isMatched = !!(c.phone && leadPhones.has(String(c.phone)));
            const rawSource = (c.source || '').toString().toUpperCase();
            const inferredSource = c.phone ? phoneToSource[String(c.phone)] : null;
            const sourceKey = (rawSource === 'RBL' || rawSource === 'CUB' || rawSource === 'HDFC')
                ? rawSource
                : (inferredSource || 'UNKNOWN');
            stats.calls.byDisposition[disp] = (stats.calls.byDisposition[disp] || 0) + 1;
            stats.calls.bySource[sourceKey] = (stats.calls.bySource[sourceKey] || 0) + 1;
            stats.calls.bySourceDisposition[sourceKey][disp] = (stats.calls.bySourceDisposition[sourceKey][disp] || 0) + 1;
            if (isMatched) {
                stats.calls.matchedTotal++;
                stats.calls.byDispositionMatched[disp] = (stats.calls.byDispositionMatched[disp] || 0) + 1;
                if (c.phone) matchedCustomerSet.add(String(c.phone));
            } else {
                stats.calls.orphanTotal++;
                stats.calls.byDispositionOrphan[disp] = (stats.calls.byDispositionOrphan[disp] || 0) + 1;
                if (c.phone) orphanCustomerSet.add(String(c.phone));
            }
            stats.calls.bySubDisposition[sub] = (stats.calls.bySubDisposition[sub] || 0) + 1;
            stats.calls.byCampaign[camp] = (stats.calls.byCampaign[camp] || 0) + 1;
            if (disp !== 'UNREACHABLE') connectedCalls++;
            if (isMatched && disp !== 'UNREACHABLE') connectedCallsMatched++;
            totalDuration += (c.duration || 0);
        });
        if (calls.length > 0) {
            stats.calls.avgDuration = Math.round(totalDuration / calls.length);
            stats.calls.connectedRate = Math.round((connectedCalls / calls.length) * 100);
        }
        stats.calls.uniqueCustomersMatched = matchedCustomerSet.size;
        stats.calls.uniqueCustomersOrphan = orphanCustomerSet.size;
        stats.calls.connectedRateMatched = stats.calls.matchedTotal > 0
            ? Math.round((connectedCallsMatched / stats.calls.matchedTotal) * 100)
            : 0;

        db.forEach(row => {
            // Source Count
            if (stats.bySource[row.source] !== undefined) stats.bySource[row.source]++;

            // Sales Leaderboard
            if (row.attributed_agent) {
                const agent = row.attributed_agent;
                stats.leaderboard[agent] = (stats.leaderboard[agent] || 0) + 1;
            }

            const v = row.variables || {};
            const appStatus = (row.current_application_status || row.application_status || row.status || 'Unknown').toString().trim() || 'Unknown';
            stats.appStatusTop[appStatus] = (stats.appStatusTop[appStatus] || 0) + 1;

            // RBL Analytics
            if (row.source === 'RBL') {
                // Income Group
                const inc = v['income_group'] || 'Unknown';
                stats.rbl.income[inc] = (stats.rbl.income[inc] || 0) + 1;

                // Credit Score
                const score = v['credit_score_group'] || 'Unknown';
                stats.rbl.score[score] = (stats.rbl.score[score] || 0) + 1;

                // Campaign
                const camp = v['Campaign Name'] || 'Unassigned';
                stats.rbl.campaigns[camp] = (stats.rbl.campaigns[camp] || 0) + 1;
                stats.rbl.appStatus[appStatus] = (stats.rbl.appStatus[appStatus] || 0) + 1;
            }

            // HDFC Analytics
            if (row.source === 'HDFC') {
                // Customer Type (ETB/NTB)
                const type = v['CUSTOMER_TYPE'] || 'Unknown';
                stats.hdfc.custType[type] = (stats.hdfc.custType[type] || 0) + 1;

                // Source Code (LC2)
                const lc2 = (
                    v['LC2_CODE']
                    || v['LC2 Source Code']
                    || v['LC2_SOURCE_CODE']
                    || v['SOURCE_CODE']
                    || v['Source Code']
                    || v['source_code']
                    || row['LC2_CODE']
                    || row['LC2 Source Code']
                    || row['LC2_SOURCE_CODE']
                    || row['SOURCE_CODE']
                    || row['Source Code']
                    || row['source_code']
                    || 'Unknown'
                );
                stats.hdfc.sourceCode[lc2] = (stats.hdfc.sourceCode[lc2] || 0) + 1;

                // Campaign
                const camp = v['Campaign Name'] || 'Unassigned';
                stats.hdfc.campaigns[camp] = (stats.hdfc.campaigns[camp] || 0) + 1;
                stats.hdfc.appStatus[appStatus] = (stats.hdfc.appStatus[appStatus] || 0) + 1;

                const product = v['Product Des'] || 'Unknown';
                stats.hdfc.product[product] = (stats.hdfc.product[product] || 0) + 1;
            }

            // CUB Analytics
            if (row.source === 'CUB') {
                const part = v['company_partnership_type'] || 'Unknown';
                stats.cub.partnership[part] = (stats.cub.partnership[part] || 0) + 1;
                stats.cub.appStatus[appStatus] = (stats.cub.appStatus[appStatus] || 0) + 1;
            }
        });

        const takeTop = (obj, n = 12) => {
            const entries = Object.entries(obj || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
            return Object.fromEntries(entries);
        };

        stats.appStatusTop = takeTop(stats.appStatusTop, 12);
        stats.calls.bySubDisposition = takeTop(stats.calls.bySubDisposition, 12);
        stats.calls.byCampaign = takeTop(stats.calls.byCampaign, 12);
        stats.calls.byDispositionMatched = takeTop(stats.calls.byDispositionMatched, 10);
        stats.calls.byDispositionOrphan = takeTop(stats.calls.byDispositionOrphan, 10);
        stats.calls.bySourceDisposition.RBL = takeTop(stats.calls.bySourceDisposition.RBL, 10);
        stats.calls.bySourceDisposition.CUB = takeTop(stats.calls.bySourceDisposition.CUB, 10);
        stats.calls.bySourceDisposition.HDFC = takeTop(stats.calls.bySourceDisposition.HDFC, 10);
        stats.calls.bySourceDisposition.UNKNOWN = takeTop(stats.calls.bySourceDisposition.UNKNOWN, 10);
        stats.rbl.appStatus = takeTop(stats.rbl.appStatus, 8);
        stats.hdfc.appStatus = takeTop(stats.hdfc.appStatus, 8);
        stats.hdfc.product = takeTop(stats.hdfc.product, 8);
        stats.cub.appStatus = takeTop(stats.cub.appStatus, 8);

        res.json(stats);

    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Analytics Error' });
    }
});

// --- AGENT QUEUE ENDPOINTS ---

const RULES_FILE = path.join(__dirname, 'data', 'priority_rules.json');
const TERMINAL_QUEUE_STATUSES = new Set(['S6', 'CLOSED', 'REJECTED', 'NOT_INTERESTED', 'SALE', 'DNC']);

// Helper: Get Config
const getRules = () => {
    if (fs.existsSync(RULES_FILE)) return JSON.parse(fs.readFileSync(RULES_FILE, 'utf8'));
    return {};
};

const getCompanyControlMap = () => readJson(COMPANY_CONTROL_FILE, {});

const getCompanyPartnership = (lead) => {
    const v = lead.variables || {};
    if (lead.source === 'RBL') {
        return v['company - company identifier__company_partnership_type']
            || v['company_partnership_type']
            || 'Unknown';
    }
    if (lead.source === 'CUB') {
        return v['company_partnership_type']
            || v['company - company identifier__company_partnership_type']
            || 'Unknown';
    }
    return 'Unknown';
};

const nowIso = () => new Date().toISOString();
const AUX_REASONS = new Set([
    'BREAK',
    'LUNCH',
    'QUALITY_SESSION',
    'TEAM_SESSION',
    'SYSTEM_ISSUE',
    'TRAINING',
    'BIO_BREAK'
]);

const getLeadCallStatus = (lead) => {
    if (!lead || lead.call_live_status !== 'ON_CALL' || !lead.call_live_started_at) {
        return { status: 'IDLE', duration_sec: 0 };
    }
    const startedAt = new Date(lead.call_live_started_at).getTime();
    if (Number.isNaN(startedAt)) return { status: 'IDLE', duration_sec: 0 };
    const durationSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    return { status: 'ON_CALL', duration_sec: durationSec };
};

const getQueueEngineConfig = () => {
    const config = readJson(QUEUE_ENGINE_FILE, DEFAULT_QUEUE_ENGINE_V2);
    if (!config || typeof config !== 'object') return DEFAULT_QUEUE_ENGINE_V2;
    return { ...DEFAULT_QUEUE_ENGINE_V2, ...config };
};

const clamp01 = (val) => Math.max(0, Math.min(1, Number(val) || 0));

const toUpper = (val) => (val || '').toString().trim().toUpperCase();

const toCanonicalState = (primaryDisposition, subDisposition) => {
    const primary = toUpper(primaryDisposition);
    const sub = toUpper(subDisposition);

    if (primary === 'INTERESTED') {
        if (sub.includes('REQUESTED CALLBACK')) return 'S3';
        if (sub.includes('KYC / VKYC TO BE COMPLETED')) return 'S2';
        return 'S1';
    }
    if (primary === 'OPEN / UNDECIDED') return 'S3';
    if (primary === 'UNREACHABLE') return 'S4';
    if (primary === 'PROCESS BLOCKED') return 'S5';
    if (primary === 'NEGATIVE / TERMINAL' || primary === 'COMPLETED' || primary === 'REJECTED' || primary === 'DNC') return 'S6';

    // Backward compatibility for older quick dispositions.
    if (primary === 'CALLBACK' || primary === 'FOLLOW_UP') return 'S3';
    if (primary === 'NOT_REACHABLE' || primary === 'UNREACHABLE') return 'S4';
    if (primary === 'SALE' || primary === 'CLOSED' || primary === 'NOT_INTERESTED') return 'S6';

    return 'S1';
};

const getLeadStage = (lead) => toUpper(lead.current_status || lead.normalized_status || 'NEW');

const getLeadAppStatus = (lead) => {
    const status = toUpper(lead.current_application_status || lead.application_status || lead.original_application_status || '');
    return status || 'BLANK';
};

const getLeadCampaign = (lead) => {
    const v = lead.variables || {};
    return (v['Campaign Name'] || v['campaign'] || v['Campaign'] || '').toString().trim();
};

const getLeadUploadDate = (lead) => {
    const v = lead.variables || {};
    return lead.upload_date
        || lead.last_upload_date
        || v['Upload Date']
        || lead.app_updated_at
        || lead.created_at
        || '';
};

const minutesSince = (isoString) => {
    if (!isoString) return null;
    const ts = new Date(isoString).getTime();
    if (!ts || Number.isNaN(ts)) return null;
    return Math.floor((Date.now() - ts) / 60000);
};

const getLeadUploadAgeHours = (lead) => {
    const raw = lead.upload_date || lead.uploaded_at || lead.created_at || lead.lock_time || '';
    const parsed = new Date(raw);
    if (!raw || Number.isNaN(parsed.getTime())) return 999;
    return Math.floor((Date.now() - parsed.getTime()) / 3600000);
};

const getLeadAppUpdateAgeHours = (lead) => {
    const raw = lead.app_updated_at || lead.upload_date || lead.uploaded_at || lead.created_at || lead.lock_time || '';
    const parsed = new Date(raw);
    if (!raw || Number.isNaN(parsed.getTime())) return 999;
    return Math.floor((Date.now() - parsed.getTime()) / 3600000);
};

const recencyScore = (ageHours) => {
    if (ageHours <= 6) return 100;
    if (ageHours <= 24) return 80;
    if (ageHours <= 48) return 60;
    if (ageHours <= 96) return 40;
    return 20;
};

const isNotPickedAttemptStatus = (primaryDisposition) => {
    const s = toUpper(primaryDisposition);
    return s === 'UNREACHABLE' || s === 'NOT_REACHABLE';
};

const CALLBACK_WINDOW_START_HOUR = 11;
const CALLBACK_WINDOW_END_HOUR = 19;
const CALLBACK_REQUIRED_KEY = 'INTERESTED|REQUESTED CALLBACK (SPECIFIC TIME)';
const CALLBACK_OPTIONAL_KEYS = new Set([
    'INTERESTED|KYC / VKYC TO BE COMPLETED',
    'PROCESS BLOCKED|VKYC PENDING',
    'PROCESS BLOCKED|VKYC AGENT NOT CONNECTING',
    'PROCESS BLOCKED|VKYC DOCUMENT ISSUE',
    'PROCESS BLOCKED|VKYC LINK NOT WORKING / EXPIRED',
    'PROCESS BLOCKED|EMAIL NOT RECEIVING OTP / LINK',
    'PROCESS BLOCKED|SS APP / DEVICE / TECHNICAL ISSUE',
    'PROCESS BLOCKED|BANK SYSTEM ISSUE'
]);

const callbackRuleFor = (primaryDisposition, secondaryDisposition) => {
    const key = `${toUpper(primaryDisposition)}|${toUpper(secondaryDisposition)}`;
    if (key === CALLBACK_REQUIRED_KEY) return 'required';
    if (CALLBACK_OPTIONAL_KEYS.has(key)) return 'optional';
    return 'forbidden';
};

const isCallbackWithinWindow = (isoLike) => {
    const ts = toTsOrNull(isoLike);
    if (!ts) return false;
    const dt = new Date(ts);
    const hour = dt.getHours();
    return hour >= CALLBACK_WINDOW_START_HOUR && hour < CALLBACK_WINDOW_END_HOUR;
};

const isNonPartnerType = (partnershipType) => {
    const p = toUpper(partnershipType || '');
    return p.includes('NON_PARTNER');
};

const isPartnerLead = (lead) => {
    if (lead.source !== 'RBL' && lead.source !== 'CUB') return null;
    const p = getCompanyPartnership(lead);
    if (!p || p === 'Unknown') return null;
    return !isNonPartnerType(p);
};

const toTsOrNull = (raw) => {
    if (!raw) return null;
    const ts = new Date(raw).getTime();
    return Number.isNaN(ts) ? null : ts;
};

const getFreshLeadAppPriority = (lead, sourceCfg) => {
    const status = getLeadAppStatus(lead);
    if (!status) return 0;
    if (status === 'BLANK') return 1;
    return Number((sourceCfg.app_status_scores || {})[status] || 20);
};

const evaluateEligibility = (lead, source, agentId, companyControl, engineConfig) => {
    const globalConfig = engineConfig.global || {};
    const reasons = [];
    const stage = getLeadStage(lead);

    if (lead.source !== source) reasons.push('Wrong source');
    if (lead.locked_by && lead.locked_by !== agentId) reasons.push('Locked by another agent');
    if (TERMINAL_QUEUE_STATUSES.has(stage)) reasons.push(`Terminal stage: ${stage}`);
    if (lead.company && companyControl[lead.company] && companyControl[lead.company].excluded) reasons.push('Company excluded');

    const dailyCap = Number(globalConfig.max_attempts_daily || 2);
    const lifeCap = Number(globalConfig.max_attempts_lifetime || 10);
    const cooldownMins = Number(globalConfig.cooldown_minutes || 0);
    const nowTs = Date.now();

    if (dailyCap > 0 && Number(lead.not_picked_daily_count || 0) >= dailyCap && lead.not_picked_daily_date === new Date().toISOString().slice(0, 10)) {
        reasons.push('Max attempts daily reached');
    }
    const partnerFlag = isPartnerLead(lead);
    if (partnerFlag === true && lifeCap > 0 && Number(lead.not_picked_lifetime_count || 0) >= lifeCap) {
        reasons.push('Partner lifetime attempts reached');
    }

    if (cooldownMins > 0) {
        const mins = minutesSince(lead.last_contact_at);
        if (mins !== null && mins < cooldownMins) reasons.push(`In cooldown (${cooldownMins - mins}m left)`);
    }
    if (lead.next_action_at) {
        const nextActionTs = toTsOrNull(lead.next_action_at);
        if (nextActionTs && nowTs < nextActionTs) reasons.push('Next action time not reached');
    }
    if (lead.cooldown_until) {
        const cts = toTsOrNull(lead.cooldown_until);
        if (cts && nowTs < cts) reasons.push('Cooling timer active');
    }

    return { eligible: reasons.length === 0, reasons };
};

const scoreLeadV2 = (lead, source, engineConfig) => {
    const sourceCfg = (engineConfig.sources || {})[source] || {};
    const weights = sourceCfg.weights || {};
    const normWeights = {
        stage: clamp01(weights.stage ?? 0.35),
        recency: clamp01(weights.recency ?? 0.2),
        contactability: clamp01(weights.contactability ?? 0.2),
        campaign: clamp01(weights.campaign ?? 0.1),
        sla: clamp01(weights.sla ?? 0.1),
        manual: clamp01(weights.manual ?? 0.05)
    };
    const totalWeight = Object.values(normWeights).reduce((a, b) => a + b, 0) || 1;
    Object.keys(normWeights).forEach(k => { normWeights[k] = normWeights[k] / totalWeight; });

    const stage = getLeadStage(lead);
    const appStatus = getLeadAppStatus(lead);
    const lastDisposition = toUpper(lead.last_disposition || '');
    const campaign = getLeadCampaign(lead);

    const stageBase = Number((sourceCfg.stage_scores || {})[stage] ?? 45);
    const appBase = Number((sourceCfg.app_status_scores || {})[appStatus] ?? 45);
    const stageScore = Math.round((stageBase * 0.55) + (appBase * 0.45));
    const recencyAge = getLeadUploadAgeHours(lead);
    const appUpdateAge = getLeadAppUpdateAgeHours(lead);
    const recency = recencyScore(recencyAge);
    const contactability = Number((sourceCfg.disposition_scores || {})[lastDisposition] ?? (Number(lead.attempts_lifetime || 0) > 0 ? 45 : 70));
    const campaignScore = Number((sourceCfg.campaign_weights || {})[campaign] ?? 50);

    const slaHours = Number(sourceCfg.sla_hours || 24);
    const age = recencyAge;
    const slaScore = age >= slaHours ? Math.min(100, 55 + Math.floor(((age - slaHours) / Math.max(slaHours, 1)) * 45)) : Math.max(20, Math.floor((age / Math.max(slaHours, 1)) * 55));

    const manualBoost = Number(lead.manual_boost || 0);
    const manualScore = Math.max(0, Math.min(100, 50 + manualBoost));

    const score = Math.round(
        (stageScore * normWeights.stage) +
        (recency * normWeights.recency) +
        (contactability * normWeights.contactability) +
        (campaignScore * normWeights.campaign) +
        (slaScore * normWeights.sla) +
        (manualScore * normWeights.manual)
    );
    const fresh = !lead.first_contact_at;
    const uploadTs = toTsOrNull(lead.upload_date || lead.uploaded_at || lead.created_at);
    const nextActionTs = toTsOrNull(lead.next_action_at);
    const freshAppPriority = getFreshLeadAppPriority(lead, sourceCfg);

    return {
        score,
        fresh,
        upload_ts: uploadTs,
        next_action_ts: nextActionTs,
        fresh_app_priority: freshAppPriority,
        breakdown: {
            stage: { score: stageScore, stage, app_status: appStatus, weight: normWeights.stage },
            recency: { score: recency, upload_age_hours: age, app_update_age_hours: appUpdateAge, weight: normWeights.recency },
            contactability: { score: contactability, last_disposition: lastDisposition || 'NONE', weight: normWeights.contactability },
            campaign: { score: campaignScore, campaign: campaign || 'Unassigned', weight: normWeights.campaign },
            sla: { score: slaScore, sla_hours: slaHours, weight: normWeights.sla },
            manual: { score: manualScore, manual_boost: manualBoost, weight: normWeights.manual }
        }
    };
};

const compareQueueCandidates = (a, b) => {
    const aNext = a.next_action_ts;
    const bNext = b.next_action_ts;
    if (aNext && bNext && aNext !== bNext) return aNext - bNext;
    if (aNext && !bNext) return -1;
    if (!aNext && bNext) return 1;

    if (a.fresh !== b.fresh) return a.fresh ? -1 : 1;
    if (a.fresh && b.fresh) {
        const aU = a.upload_ts || 0;
        const bU = b.upload_ts || 0;
        if (aU !== bU) return bU - aU; // latest upload first
        if (a.fresh_app_priority !== b.fresh_app_priority) return b.fresh_app_priority - a.fresh_app_priority;
    }
    return b.score - a.score;
};

const canAgentRetainLead = (lead) => {
    const stage = getLeadStage(lead);
    if (TERMINAL_QUEUE_STATUSES.has(stage)) return false;
    if (stage === 'S3') return true;
    return Boolean(toTsOrNull(lead.next_action_at));
};

const applyFairnessCursor = (scored, source, queueState, engineConfig) => {
    if (!scored.length) return null;
    const poolSize = Math.max(1, Number((engineConfig.global || {}).fairness_pool_size || 5));
    const pool = scored.slice(0, poolSize);
    const state = queueState[source] || {};
    const cursor = Number(state.rr_cursor || 0);
    const pickIdx = cursor % pool.length;
    const chosen = pool[pickIdx];
    queueState[source] = { ...state, rr_cursor: cursor + 1 };
    return chosen;
};

const getQueuePreview = (db, source, agentId, companyControl, engineConfig, limit = 50) => {
    const preview = [];
    db.forEach(lead => {
        if (lead.source !== source) return;
        const eligibility = evaluateEligibility(lead, source, agentId, companyControl, engineConfig);
        if (!eligibility.eligible) {
            const appStatus = getLeadAppStatus(lead);
            preview.push({
                id: lead.id,
                phone: lead.phone || '',
                name: lead.name || lead.cust_name || '',
                upload_date: getLeadUploadDate(lead),
                application_status: appStatus,
                eligible: false,
                score: null,
                exclusion_reasons: eligibility.reasons
            });
            return;
        }
        const scored = scoreLeadV2(lead, source, engineConfig);
        preview.push({
            id: lead.id,
            phone: lead.phone || '',
            name: lead.name || lead.cust_name || '',
            upload_date: getLeadUploadDate(lead),
            application_status: scored.breakdown?.stage?.app_status || getLeadAppStatus(lead),
            eligible: true,
            score: scored.score,
            breakdown: scored.breakdown
        });
    });

    const eligible = preview.filter(p => p.eligible).sort(compareQueueCandidates);
    const excluded = preview.filter(p => !p.eligible).slice(0, 20);
    return { eligible: eligible.slice(0, limit), excluded };
};


// GET NEXT LEAD (Dynamic Engine)
app.get('/api/next-lead', (req, res) => {
    try {
        const { source, agent_id } = req.query;
        if (!source || !agent_id) return res.status(400).json({ error: 'Missing source/agent' });
        const sourceKey = toUpper(source);

        // Enforce campaign access server-side so multi-agent traffic cannot fetch unauthorized queues.
        const users = readJson(USERS_FILE, []);
        const agent = users.find(u => u.username === agent_id);
        if (agent && agent.role === 'agent') {
            const campaigns = agent.campaigns || [];
            if (campaigns.length > 0 && !campaigns.includes(sourceKey)) {
                return res.status(403).json({ error: 'Agent not assigned to this queue' });
            }
        }

        const queueState = readJson(QUEUE_STATE_FILE, {});
        const companyControl = getCompanyControlMap();
        if (queueState[sourceKey] && queueState[sourceKey].active === false) {
            return res.json({ paused: true });
        }
        const engineConfig = getQueueEngineConfig();

        if (!fs.existsSync(DB_FILE)) return res.json(null);
        const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));

        const LOCK_TTL_MINUTES = Number((engineConfig.global || {}).lock_ttl_minutes || 60);
        const now = Date.now();
        let lockPruned = false;
        db.forEach(l => {
            if (l.locked_by && l.lock_time) {
                const ageMin = (now - new Date(l.lock_time).getTime()) / 60000;
                if (ageMin > LOCK_TTL_MINUTES) {
                    l.locked_by = null;
                    l.lock_time = null;
                    lockPruned = true;
                }
            }
        });

        // 1. Agent can retain a lead only for callback/S3 style follow-up work.
        let retainedLock = null;
        db.forEach(l => {
            if (l.locked_by !== agent_id) return;
            if (!retainedLock && canAgentRetainLead(l)) {
                retainedLock = l;
                return;
            }
            l.locked_by = null;
            l.lock_time = null;
            lockPruned = true;
        });
        if (retainedLock) {
            if (lockPruned) fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
            return res.json(retainedLock);
        }

        // 2. Filter Candidates
        const candidates = db.filter(l => !l.locked_by && evaluateEligibility(l, sourceKey, agent_id, companyControl, engineConfig).eligible);

        if (candidates.length === 0) {
            if (lockPruned) fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
            return res.json(null);
        }

        // 3. Queue Engine V2 scoring with explainable breakdown.
        const scored = candidates.map(lead => {
            const evaluation = scoreLeadV2(lead, sourceKey, engineConfig);
            return {
                lead,
                score: evaluation.score,
                breakdown: evaluation.breakdown,
                fresh: evaluation.fresh,
                upload_ts: evaluation.upload_ts,
                next_action_ts: evaluation.next_action_ts,
                fresh_app_priority: evaluation.fresh_app_priority
            };
        });

        scored.sort(compareQueueCandidates);

        // 4. Pick Winner using fairness cursor from top-N pool.
        const chosen = applyFairnessCursor(scored, sourceKey, queueState, engineConfig) || scored[0];
        const winner = chosen.lead;

        winner.locked_by = agent_id;
        winner.lock_time = nowIso();
        winner.last_queue_score = chosen.score;
        winner.last_queue_breakdown = chosen.breakdown;
        winner.last_queued_at = nowIso();

        writeJson(QUEUE_STATE_FILE, queueState);
        fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
        res.json({ ...winner, queue_score: chosen.score, queue_breakdown: chosen.breakdown });

    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Queue Error' });
    }
});

// UPDATE LEAD (Disposition)
app.post('/api/update-lead', (req, res) => {
    try {
        const { id, agent_id, status, notes, sub_disposition, remarks, duration_sec, source, campaign, next_action_at, cooldown_until, call_started_at, call_ended_at, call_attempted } = req.body;
        const primaryDisposition = (status || '').toString().trim().toUpperCase();
        const secondaryDisposition = (sub_disposition || '').toString().trim();
        const normalizedRemarks = (remarks || notes || '').toString().trim();
        if (!primaryDisposition) return res.status(400).json({ error: 'Missing status' });
        if (!secondaryDisposition) return res.status(400).json({ error: 'Sub disposition is mandatory' });
        if (!normalizedRemarks) return res.status(400).json({ error: 'Remarks are mandatory' });
        const dispositionCfg = readJson(DISPOSITIONS_FILE, { by_disposition: {} });
        const byDisposition = dispositionCfg.by_disposition || {};
        const primaryKey = Object.keys(byDisposition).find(k => toUpper(k) === primaryDisposition);
        const allowedSecondary = primaryKey ? (byDisposition[primaryKey] || []) : [];
        if (!primaryKey || !allowedSecondary.some(item => toUpper(item) === toUpper(secondaryDisposition))) {
            return res.status(400).json({ error: 'Invalid sub disposition for selected disposition' });
        }
        const canonicalState = toCanonicalState(primaryDisposition, secondaryDisposition);

        const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        const lead = db.find(l => l.id === id);

        if (!lead) return res.status(404).json({ error: 'Lead not found' });

        const parsedNextActionAt = next_action_at ? (parseFlexibleDateToIso(next_action_at) || next_action_at) : null;
        const parsedCooldownUntil = cooldown_until ? (parseFlexibleDateToIso(cooldown_until) || cooldown_until) : null;
        const callbackRule = callbackRuleFor(primaryDisposition, secondaryDisposition);

        if (callbackRule === 'required' && !parsedNextActionAt) {
            return res.status(400).json({ error: 'Callback time is mandatory for this disposition' });
        }
        if (callbackRule === 'forbidden' && parsedNextActionAt) {
            return res.status(400).json({ error: 'Callback time is not allowed for this disposition' });
        }
        if (parsedNextActionAt && !isCallbackWithinWindow(parsedNextActionAt)) {
            return res.status(400).json({ error: 'Callback must be between 11:00 AM and 7:00 PM' });
        }
        if (!call_attempted) {
            return res.status(400).json({ error: 'Mark call as attempted before submitting disposition' });
        }
        const startedTs = toTsOrNull(call_started_at);
        const endedTs = toTsOrNull(call_ended_at) || Date.now();
        if (!startedTs || endedTs < startedTs) {
            return res.status(400).json({ error: 'Invalid call timing data' });
        }
        const effectiveDuration = Number(duration_sec || Math.floor((endedTs - startedTs) / 1000));
        if (effectiveDuration < 5) {
            return res.status(400).json({ error: 'Call duration too short. Complete the call before disposition.' });
        }

        // Update canonical state for queue engine.
        lead.normalized_status = canonicalState;
        lead.current_status = canonicalState;
        lead.last_disposition_primary = primaryDisposition;
        lead.last_disposition_secondary = secondaryDisposition;

        // End-of-interaction: release lock after every disposition submission.
        lead.locked_by = null;
        lead.lock_time = null;
        lead.call_live_status = null;
        lead.call_live_started_at = null;
        lead.call_live_agent = null;

        // Track first contact boundary and contextual call timestamps.
        if (!lead.first_contact_at) lead.first_contact_at = nowIso();
        lead.last_contact_at = nowIso();
        lead.last_disposition = primaryDisposition;
        lead.last_contact_by = agent_id;

        // Default clear scheduling fields unless explicitly set again.
        lead.next_action_at = parsedNextActionAt;
        lead.cooldown_until = parsedCooldownUntil;

        // Attempt counters apply to NOT PICKED / UNREACHABLE attempts only.
        const today = new Date().toISOString().slice(0, 10);
        if (isNotPickedAttemptStatus(primaryDisposition)) {
            if (lead.not_picked_daily_date !== today) {
                lead.not_picked_daily_date = today;
                lead.not_picked_daily_count = 0;
            }
            lead.not_picked_daily_count = (lead.not_picked_daily_count || 0) + 1;
            lead.not_picked_lifetime_count = (lead.not_picked_lifetime_count || 0) + 1;
            lead.last_not_picked_attempt_at = nowIso();

            // Minimum 4h retry gap.
            if (!lead.cooldown_until) {
                lead.cooldown_until = new Date(Date.now() + (4 * 60 * 60 * 1000)).toISOString();
            }
        } else if (canonicalState === 'S3') {
            // Default 24h action deadline when callback/follow-up is logged and no explicit deadline sent.
            if (!lead.next_action_at) lead.next_action_at = new Date(Date.now() + (24 * 60 * 60 * 1000)).toISOString();
            // Keep blocked until action deadline to avoid early resurfacing.
            if (!lead.cooldown_until) lead.cooldown_until = lead.next_action_at;
        }

        if (lead.next_action_at && !lead.cooldown_until) {
            lead.cooldown_until = lead.next_action_at;
        }

        // Log History
        lead.history.push({
            stage: 'DISPOSITION',
            action: primaryDisposition,
            canonical_state: canonicalState,
            by: agent_id,
            timestamp: new Date().toISOString()
        });

        // Log Call Interaction
        const callsDb = readJson(CALLS_DB, []);
        callsDb.push({
            id: crypto.randomUUID(),
            lead_id: id,
            matched_to_lead: true,
            phone: lead.phone,
            customer_name: lead.cust_name || lead.name || '',
            agent: agent_id,
            source: source || lead.source,
            campaign: campaign || (lead.variables || {})['Campaign Name'] || '',
            disposition: primaryDisposition,
            sub_disposition: secondaryDisposition,
            canonical_state: canonicalState,
            remarks: normalizedRemarks,
            duration: parseInt(effectiveDuration || 0),
            next_action_at: lead.next_action_at || null,
            cooldown_until: lead.cooldown_until || null,
            call_started_at: call_started_at || null,
            call_ended_at: call_ended_at || null,
            timestamp: new Date().toISOString()
        });
        writeJson(CALLS_DB, callsDb);

        fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
        res.json({ success: true });

    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Update Error' });
    }
});

// --- RULES API ---
app.get('/api/rules', (req, res) => {
    res.json(getRules());
});

app.post('/api/save-rules', (req, res) => {
    try {
        fs.writeFileSync(RULES_FILE, JSON.stringify(req.body, null, 2));
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Save failed' });
    }
});

// --- QUEUE ENGINE V2 API ---
app.get('/api/queue-engine-config', (req, res) => {
    res.json(getQueueEngineConfig());
});

app.post('/api/queue-engine-config', (req, res) => {
    try {
        const incoming = req.body || {};
        const current = getQueueEngineConfig();
        const merged = {
            ...current,
            ...incoming,
            global: { ...(current.global || {}), ...(incoming.global || {}) },
            sources: { ...(current.sources || {}), ...(incoming.sources || {}) }
        };
        writeJson(QUEUE_ENGINE_FILE, merged);
        res.json({ success: true, config: merged });
    } catch (e) {
        res.status(500).json({ error: 'Save failed' });
    }
});

app.post('/api/queue-engine-template', (req, res) => {
    try {
        const { source, template } = req.body || {};
        const sourceKey = toUpper(source);
        const current = getQueueEngineConfig();
        const tpl = (current.templates || {})[template];
        if (!tpl) return res.status(400).json({ error: 'Template not found' });
        if (!['RBL', 'CUB', 'HDFC'].includes(sourceKey)) return res.status(400).json({ error: 'Invalid source' });

        const updated = {
            ...current,
            global: { ...(current.global || {}), ...(tpl.global || {}) },
            sources: {
                ...(current.sources || {}),
                [sourceKey]: {
                    ...((current.sources || {})[sourceKey] || {}),
                    ...(((tpl.sources || {})[sourceKey]) || {})
                }
            }
        };
        writeJson(QUEUE_ENGINE_FILE, updated);
        res.json({ success: true, config: updated });
    } catch (e) {
        res.status(500).json({ error: 'Template apply failed' });
    }
});

app.get('/api/queue-explain', (req, res) => {
    try {
        const sourceKey = toUpper(req.query.source || '');
        const agentId = (req.query.agent_id || 'admin').toString();
        const limit = Math.max(1, Math.min(100, Number(req.query.limit || 50)));
        if (!['RBL', 'CUB', 'HDFC'].includes(sourceKey)) return res.status(400).json({ error: 'Invalid source' });

        const db = readJson(DB_FILE, []);
        const queueState = readJson(QUEUE_STATE_FILE, {});
        const companyControl = getCompanyControlMap();
        const engineConfig = getQueueEngineConfig();
        const preview = getQueuePreview(db, sourceKey, agentId, companyControl, engineConfig, limit);

        res.json({
            generatedAt: nowIso(),
            source: sourceKey,
            queue_active: !(queueState[sourceKey] && queueState[sourceKey].active === false),
            global: engineConfig.global || {},
            eligible_count: preview.eligible.length,
            excluded_count: preview.excluded.length,
            top: preview.eligible,
            excluded: preview.excluded
        });
    } catch (e) {
        res.status(500).json({ error: 'Explain failed' });
    }
});

// --- CONVERSION RULES API ---
app.get('/api/conversion-rules', (req, res) => {
    const rules = readJson(CONVERSION_RULES_FILE, { global: {}, sources: {} });
    res.json(rules);
});

app.post('/api/save-conversion-rules', (req, res) => {
    try {
        writeJson(CONVERSION_RULES_FILE, req.body || {});
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Save failed' });
    }
});

// --- CALL DUMP ENDPOINTS ---

app.post('/api/upload-calls', upload.single('file'), (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

        const fileContent = req.file.buffer.toString('utf8');
        const records = parse(fileContent, {
            columns: true,
            skip_empty_lines: true,
            relax_quotes: true,
            trim: true
        });

        const callsDb = JSON.parse(fs.readFileSync(CALLS_DB, 'utf8'));
        const leadDb = readJson(DB_FILE, []);
        const leadPhones = new Set(leadDb.map(r => String(r.phone || '')).filter(Boolean));
        const dispositions = readJson(DISPOSITIONS_FILE, { primary: [], secondary: [], by_disposition: {} });
        const primarySet = new Set((dispositions.primary || []).map(v => String(v).toUpperCase()));
        const byDisposition = dispositions.by_disposition || {};
        const subMap = {};
        Object.keys(byDisposition).forEach(k => {
            subMap[k.toUpperCase()] = new Set((byDisposition[k] || []).map(s => String(s).toUpperCase()));
        });

        // Build Hash Set for existing calls (Phone + Timestamp + Agent)
        const existingHashes = new Set(callsDb.map(c => c.hash));

        let newCount = 0;
        let skippedCount = 0;
        let errorCount = 0;
        const errorRows = [];
        const headers = Object.keys(records[0] || {});

        records.forEach((row, idx) => {
            // Map Columns (Based on User's CSV)
            const phone = row['Phone Number'] || row['Phone'] || '';
            const timestamp = `${row['Call Date'] || ''} ${(row['Call_ Start_ Time'] || '')}`.trim();
            const agent = row['Agent Name'] || row['Agent I D'] || 'Unknown';
            const dispositionRaw = (row['Disposition'] || '').toString().trim();
            const subDispositionRaw = (row['Sub Disposition'] || '').toString().trim();
            const disposition = dispositionRaw.toUpperCase();
            const subDisposition = subDispositionRaw.toUpperCase();

            const pushError = (reason) => {
                errorCount++;
                errorRows.push({
                    row_number: idx + 2,
                    error: reason,
                    row
                });
            };

            if (!phone) {
                pushError('Missing phone number');
                return;
            }
            if (!timestamp) {
                pushError('Missing call date/time');
                return;
            }
            if (!dispositionRaw) {
                pushError('Missing disposition');
                return;
            }
            if (!primarySet.has(disposition)) {
                pushError(`Invalid disposition: ${dispositionRaw}`);
                return;
            }
            if (!subDispositionRaw) {
                pushError('Missing sub disposition');
                return;
            }
            if (subMap[disposition] && !subMap[disposition].has(subDisposition)) {
                pushError(`Invalid sub disposition for ${dispositionRaw}: ${subDispositionRaw}`);
                return;
            }

            // Create a unique signature
            const rawHash = `${phone}_${timestamp}_${agent}`;
            const hash = crypto.createHash('md5').update(rawHash).digest('hex');

            if (existingHashes.has(hash)) {
                skippedCount++;
                return;
            }

            // Create Clean Record
            const callRecord = {
                id: crypto.randomUUID(),
                hash: hash,
                matched_to_lead: leadPhones.has(String(phone)),
                phone: phone,
                customer_name: row['Customer Name'] || '',
                agent: agent,
                disposition: disposition,
                sub_disposition: subDispositionRaw,
                campaign: row['Campaign_ Name'] || '',
                duration: parseInt(row['Call_ Length_ Seconds'] || '0'),
                timestamp: timestamp || row['Call Date'] || new Date().toISOString(),
                raw_data: row
            };

            callsDb.push(callRecord);
            existingHashes.add(hash);
            newCount++;
        });

        fs.writeFileSync(CALLS_DB, JSON.stringify(callsDb, null, 2));

        // Run Attribution Logic Automatically
        runAttributionLogic();

        let errorFileId = null;
        if (errorRows.length > 0) {
            errorFileId = crypto.randomUUID();
            const errorFile = path.join(UPLOAD_ERRORS_DIR, `${errorFileId}.csv`);
            const errorHeaders = ['row_number', 'error', ...headers];
            const csvRows = [errorHeaders.join(',')];
            errorRows.forEach(er => {
                const values = [er.row_number, er.error, ...headers.map(h => er.row[h] || '')];
                csvRows.push(values.map(csvEscape).join(','));
            });
            fs.writeFileSync(errorFile, csvRows.join('\n'));
        }

        res.json({
            success: true,
            message: `Processed Call Dump.`,
            stats: {
                total: records.length,
                new: newCount,
                duplicates: skippedCount,
                errors: errorCount
            },
            error_file_id: errorFileId
        });

    } catch (e) {
        console.error("Call Upload Error", e);
        res.status(500).json({ success: false, message: 'Upload Failed' });
    }
});

app.get('/api/upload-errors/:id', (req, res) => {
    try {
        const id = req.params.id;
        if (!id) return res.status(400).json({ error: 'Missing id' });
        const file = path.join(UPLOAD_ERRORS_DIR, `${id}.csv`);
        if (!fs.existsSync(file)) return res.status(404).json({ error: 'Error file not found' });
        res.download(file, `call_dump_errors_${id}.csv`);
    } catch (e) {
        res.status(500).json({ error: 'Download failed' });
    }
});

app.get('/api/calls', (req, res) => {
    try {
        if (!fs.existsSync(CALLS_DB)) return res.json([]);
        const db = JSON.parse(fs.readFileSync(CALLS_DB, 'utf8'));
        const leads = readJson(DB_FILE, []);
        const leadPhones = new Set(leads.map(r => String(r.phone || '')).filter(Boolean));
        const scope = (req.query.scope || 'all').toString().toLowerCase();
        let filtered = db;
        if (scope === 'matched') filtered = db.filter(c => c.phone && leadPhones.has(String(c.phone)));
        if (scope === 'orphan') filtered = db.filter(c => !c.phone || !leadPhones.has(String(c.phone)));

        // Optional: Pagination or limiting can go here
        // For MVP, return last 2000 calls to avoid crashing UI
        const recent = filtered.slice(-2000).reverse();

        res.json(recent);
    } catch (e) {
        res.status(500).json({ error: 'Fetch failed' });
    }
});

app.get('/api/lead-calls', (req, res) => {
    try {
        const leadId = (req.query.lead_id || '').toString().trim();
        const phone = (req.query.phone || '').toString().trim();
        if (!leadId && !phone) return res.status(400).json({ error: 'Missing lead_id or phone' });
        const calls = readJson(CALLS_DB, []);
        const matched = calls.filter(c => {
            const byLeadId = leadId && String(c.lead_id || '') === leadId;
            const byPhone = phone && String(c.phone || '') === phone;
            return byLeadId || byPhone;
        });
        matched.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
        res.json(matched.slice(0, 200));
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Lead calls fetch failed' });
    }
});

app.get('/api/agent-callbacks', (req, res) => {
    try {
        const agentId = (req.query.agent_id || '').toString().trim();
        const source = toUpper((req.query.source || '').toString().trim());
        const limit = Math.max(1, Math.min(200, Number(req.query.limit || 80)));
        if (!agentId) return res.status(400).json({ error: 'Missing agent_id' });

        const db = readJson(DB_FILE, []);
        const now = Date.now();

        const rows = db
            .filter(lead => {
                if (!lead) return false;
                if ((lead.last_contact_by || '').toString() !== agentId) return false;
                if (source && toUpper(lead.source || '') !== source) return false;

                const stage = getLeadStage(lead);
                if (TERMINAL_QUEUE_STATUSES.has(stage)) return false;

                const nextTs = toTsOrNull(lead.next_action_at);
                return Boolean(nextTs);
            })
            .map(lead => {
                const nextTs = toTsOrNull(lead.next_action_at);
                const overdue = Boolean(nextTs && nextTs <= now);
                return {
                    lead_id: lead.id,
                    name: lead.cust_name || lead.name || '-',
                    phone: lead.phone || '-',
                    source: lead.source || '-',
                    stage: getLeadStage(lead),
                    next_action_at: lead.next_action_at,
                    overdue,
                    last_disposition: lead.last_disposition_primary || lead.last_disposition || '-',
                    last_sub_disposition: lead.last_disposition_secondary || '-'
                };
            })
            .sort((a, b) => {
                const at = toTsOrNull(a.next_action_at) || 0;
                const bt = toTsOrNull(b.next_action_at) || 0;
                return at - bt;
            })
            .slice(0, limit);

        res.json({
            agent_id: agentId,
            source: source || null,
            total: rows.length,
            overdue: rows.filter(r => r.overdue).length,
            upcoming: rows.filter(r => !r.overdue).length,
            rows
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Agent callbacks fetch failed' });
    }
});

app.get('/api/call-stats', (req, res) => {
    try {
        if (!fs.existsSync(CALLS_DB)) return res.json({});
        const db = JSON.parse(fs.readFileSync(CALLS_DB, 'utf8'));

        const stats = {
            totalCalls: db.length,
            uniqueAgents: new Set(db.map(c => c.agent)).size,
            uniqueCustomers: new Set(db.map(c => c.phone)).size,
            byAgent: {},
            byDisposition: {},
            byCampaign: {},
            avgDuration: 0
        };

        let totalDuration = 0;

        db.forEach(c => {
            // By Agent
            stats.byAgent[c.agent] = (stats.byAgent[c.agent] || 0) + 1;

            // By Disposition
            const disp = c.disposition || 'Unknown';
            stats.byDisposition[disp] = (stats.byDisposition[disp] || 0) + 1;

            // By Campaign
            const camp = c.campaign || 'Unknown';
            stats.byCampaign[camp] = (stats.byCampaign[camp] || 0) + 1;

            totalDuration += (c.duration || 0);
        });

        if (db.length > 0) stats.avgDuration = Math.round(totalDuration / db.length);

        res.json(stats);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Stats failed' });
    }
});

// --- AGENT PERFORMANCE ---
app.get('/api/agent-stats', (req, res) => {
    try {
        const agent = (req.query.agent || '').toString();
        if (!agent) return res.status(400).json({ error: 'Missing agent' });

        const calls = readJson(CALLS_DB, []);
        const db = readJson(DB_FILE, []);
        const auxLogs = readJson(AGENT_AUX_FILE, []);

        const agentCalls = calls.filter(c => c.agent === agent);
        const totalCalls = agentCalls.length;
        const uniqueCustomers = new Set(agentCalls.map(c => c.phone)).size;
        const byDisposition = {};
        const byCampaign = {};
        let totalDuration = 0;
        let connected = 0;
        let sales = 0;
        let callbacks = 0;

        agentCalls.forEach(c => {
            const disp = (c.disposition || 'Unknown').toUpperCase();
            byDisposition[disp] = (byDisposition[disp] || 0) + 1;
            const camp = c.campaign || 'Unknown';
            byCampaign[camp] = (byCampaign[camp] || 0) + 1;
            totalDuration += (c.duration || 0);
            if (disp.includes('CONNECTED') || disp.includes('SALE')) connected++;
            if (disp.includes('SALE')) sales++;
            if (disp.includes('CALLBACK')) callbacks++;
        });

        const avgDuration = totalCalls ? Math.round(totalDuration / totalCalls) : 0;
        const connectedRate = totalCalls ? Math.round((connected / totalCalls) * 100) : 0;

        const attributedSales = db.filter(l => l.attributed_agent === agent).length;
        const auxByType = {};
        let auxTotalSec = 0;

        auxLogs.forEach(entry => {
            if (entry.agent !== agent) return;
            const code = entry.aux_code || 'UNKNOWN';
            const startTs = new Date(entry.started_at || '').getTime();
            const endTs = entry.ended_at ? new Date(entry.ended_at).getTime() : Date.now();
            if (Number.isNaN(startTs) || Number.isNaN(endTs) || endTs < startTs) return;
            const durationSec = Number(entry.duration_sec || Math.floor((endTs - startTs) / 1000));
            auxByType[code] = (auxByType[code] || 0) + Math.max(0, durationSec);
            auxTotalSec += Math.max(0, durationSec);
        });

        res.json({
            totalCalls,
            uniqueCustomers,
            avgDuration,
            connectedRate,
            sales,
            callbacks,
            attributedSales,
            byDisposition,
            byCampaign,
            auxTotalSec,
            auxByType
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Agent stats failed' });
    }
});
// --- REUSABLE ATTRIBUTION LOGIC ---
const runAttributionLogic = () => {
    try {
        if (!fs.existsSync(DB_FILE) || !fs.existsSync(CALLS_DB)) return 0;

        const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        const calls = JSON.parse(fs.readFileSync(CALLS_DB, 'utf8'));
        const convRules = readJson(CONVERSION_RULES_FILE, { global: {}, sources: {} });
        let attributedCount = 0;

        // 1. Build Call Lookup
        const callsMap = {};
        calls.forEach(c => {
            if (!callsMap[c.phone]) callsMap[c.phone] = [];
            callsMap[c.phone].push(c);
        });

        const windowHours = convRules.global && convRules.global.window_hours ? convRules.global.window_hours : 48;
        const MS_IN_WINDOW = windowHours * 60 * 60 * 1000;
        const requiresCall = convRules.global && convRules.global.requires_connected_call !== false;

        db.forEach(lead => {
            const sourceRules = (convRules.sources || {})[lead.source] || [];
            if (sourceRules.length === 0) return;

            const leadData = { ...lead, ...(lead.variables || {}) };
            let isConverted = false;

            for (const rule of sourceRules) {
                const fieldVal = (leadData[rule.field] || '').toString().toUpperCase();
                const targetVal = (rule.value || '').toString().toUpperCase();
                let match = false;
                if (rule.operator === 'equals' && fieldVal === targetVal) match = true;
                if (rule.operator === 'contains' && fieldVal.includes(targetVal)) match = true;

                if (match) {
                    if (rule.requires_limit) {
                        const limit = leadData['rbl credit limit'] || leadData['user_credit_limit'];
                        if (!limit || limit === '0' || limit === 0) continue;
                    }
                    isConverted = true;
                    break;
                }
            }

            if (!isConverted) return;

            // Find Matching Call
            const leadCalls = callsMap[lead.phone] || [];
            if (leadCalls.length === 0 && requiresCall) return;

            leadCalls.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            let conversionTime = new Date();
            const targetStatus = (lead.current_application_status || lead.application_status || lead.normalized_status || '').toString();
            const statusLog = [...(lead.history || [])].reverse().find(h =>
                (h.stage === 'APPLICATION_STATUS_CHANGE' || h.stage === 'STATUS_CHANGE') && h.to === targetStatus
            );
            if (statusLog && statusLog.timestamp) conversionTime = new Date(statusLog.timestamp);

            const validCall = leadCalls.find(c => {
                const disp = (c.disposition || '').toUpperCase();
                const isConnected = disp.includes('CONNECTED') || disp.includes('SALE');
                const callTime = new Date(c.timestamp);
                const diff = conversionTime - callTime;
                const inWindow = diff >= 0 && diff <= MS_IN_WINDOW;
                return requiresCall ? (isConnected && inWindow) : inWindow;
            });

            if (validCall || !requiresCall) {
                if (lead.attributed_agent !== (validCall ? validCall.agent : 'SYSTEM')) {
                    lead.attributed_agent = validCall ? validCall.agent : 'SYSTEM';
                    lead.attribution_date = new Date().toISOString();
                    lead.attribution_call_id = validCall ? validCall.id : null;
                    attributedCount++;
                }
            }
        });

        if (attributedCount > 0) {
            fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
            console.log(`[ATTRIBUTION] Logic Ran. Updated ${attributedCount} leads.`);
        }
        return attributedCount;
    } catch (e) {
        console.error("Attribution Error", e);
        return 0;
    }
};

// --- ATTRIBUTION ENDPOINT (MANUAL TRIGGER) ---
app.post('/api/run-attribution', (req, res) => {
    const count = runAttributionLogic();
    res.json({ success: true, message: `Attribution Run Complete. Credited ${count} sales.` });
});

// Serve frontend
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start
app.listen(PORT, () => {
    console.log(`
    TERMINAL ONLINE
    PORT: ${PORT}
    MODE: PRO
    `);
});
