const DB = require('../models/db');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(process.cwd(), 'data');

// Helpers for Batches
const getBatches = () => {
    const p = path.join(DATA_DIR, 'batches', 'batches.json');
    if (!fs.existsSync(p)) return [];
    try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return []; }
};

const saveBatches = (batches) => {
    const dir = path.join(DATA_DIR, 'batches');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'batches.json'), JSON.stringify(batches, null, 2));
};

// Helpers for CUB Leads
const getCubLeads = () => {
    const p = path.join(DATA_DIR, 'cub_leads.json');
    if (!fs.existsSync(p)) return [];
    try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return []; }
};

const saveCubLeads = (leads) => {
    fs.writeFileSync(path.join(DATA_DIR, 'cub_leads.json'), JSON.stringify(leads, null, 2));
};


exports.uploadBatch = (req, res) => {
    try {
        const { leads: newLeads, filename, uploadTimestamp } = req.body;

        if (!Array.isArray(newLeads) || newLeads.length === 0) {
            return res.status(400).json({ error: 'Invalid leads data' });
        }

        const batchId = `batch_${Date.now()}`;
        const timestamp = uploadTimestamp || new Date().toISOString();

        const existingLeads = getCubLeads();
        const existingMap = new Map(existingLeads.map(lead => [lead.reference_id, lead]));

        const changes = { new: [], progressed: [], unchanged: [] };
        const updatedLeads = [];

        newLeads.forEach(newLead => {
            const existing = existingMap.get(newLead.reference_id);

            if (!existing) {
                // NEW
                const lead = {
                    ...newLead,
                    _metadata: {
                        first_seen_batch: batchId,
                        first_seen_at: timestamp,
                        first_seen_stage: newLead.application_status,
                        last_updated_batch: batchId,
                        last_updated_at: timestamp,
                        current_stage: newLead.application_status,
                        is_new_in_latest_batch: true,
                        stage_changed_in_latest_batch: false
                    },
                    _history: [{
                        batch_id: batchId,
                        timestamp,
                        stage: newLead.application_status,
                        change_type: 'NEW'
                    }]
                };
                updatedLeads.push(lead);
                changes.new.push(lead);
            } else {
                // EXISTING
                const stageChanged = existing._metadata.current_stage !== newLead.application_status;

                const lead = {
                    ...newLead,
                    _metadata: {
                        ...existing._metadata,
                        last_updated_batch: batchId,
                        last_updated_at: timestamp,
                        current_stage: newLead.application_status,
                        is_new_in_latest_batch: false,
                        stage_changed_in_latest_batch: stageChanged
                    },
                    _history: existing._history || []
                };

                if (stageChanged) {
                    lead._history.push({
                        batch_id: batchId,
                        timestamp,
                        stage: newLead.application_status,
                        change_type: 'PROGRESSION',
                        previous_stage: existing._metadata.current_stage
                    });
                    changes.progressed.push(lead);
                } else {
                    changes.unchanged.push(lead);
                }

                updatedLeads.push(lead);
                existingMap.delete(newLead.reference_id);
            }
        });

        // Keep old
        existingMap.forEach(oldLead => {
            updatedLeads.push({
                ...oldLead,
                _metadata: { ...oldLead._metadata, is_new_in_latest_batch: false, stage_changed_in_latest_batch: false }
            });
        });

        saveCubLeads(updatedLeads);

        // Metadata
        const batchMetadata = {
            id: batchId,
            filename: filename || 'unknown',
            upload_timestamp: timestamp,
            card_type: 'CUB',
            total_records: newLeads.length,
            changes: {
                new: changes.new.length,
                progressed: changes.progressed.length,
                unchanged: changes.unchanged.length
            },
            stage_distribution: {}
        };

        newLeads.forEach(lead => {
            const stage = lead.application_status || 'UNKNOWN';
            batchMetadata.stage_distribution[stage] = (batchMetadata.stage_distribution[stage] || 0) + 1;
        });

        // Save Batch File
        const batchDir = path.join(DATA_DIR, 'batches');
        if (!fs.existsSync(batchDir)) fs.mkdirSync(batchDir, { recursive: true });

        fs.writeFileSync(path.join(batchDir, `batch_${batchId}.json`), JSON.stringify({
            ...batchMetadata,
            changes: {
                new: changes.new.map(l => l.reference_id),
                progressed: changes.progressed.map(l => ({
                    reference_id: l.reference_id,
                    from: l._history[l._history.length - 1].previous_stage,
                    to: l.application_status
                })),
                unchanged: changes.unchanged.map(l => l.reference_id)
            }
        }, null, 2));

        const batches = getBatches();
        batches.unshift(batchMetadata);
        saveBatches(batches);

        res.json({
            success: true,
            batch: batchMetadata,
            message: `Batch uploaded: ${changes.new.length} new, ${changes.progressed.length} progressed`
        });

    } catch (error) {
        console.error('Error uploading CUB batch:', error);
        res.status(500).json({ error: 'Failed to upload batch', details: error.message });
    }
};

exports.getLeads = (req, res) => {
    try {
        let leads = getCubLeads();
        const { new_only, progressed_only, stage, batch_id } = req.query;

        if (new_only === 'true') leads = leads.filter(l => l._metadata.is_new_in_latest_batch);
        if (progressed_only === 'true') leads = leads.filter(l => l._metadata.stage_changed_in_latest_batch);
        if (stage) leads = leads.filter(l => l._metadata.current_stage === stage);
        if (batch_id) leads = leads.filter(l => l._metadata.first_seen_batch === batch_id || l._metadata.last_updated_batch === batch_id);

        res.json({ success: true, leads, count: leads.length });
    } catch (error) {
        res.status(500).json({ error: 'Failed to read CUB leads' });
    }
};

exports.getBatches = (req, res) => {
    try {
        const batches = getBatches();
        res.json({ success: true, batches });
    } catch (e) { res.status(500).json({ error: 'Failed to read batches' }); }
};

exports.getBatchDetails = (req, res) => {
    try {
        const { batchId } = req.params;
        const p = path.join(DATA_DIR, 'batches', `batch_${batchId}.json`);
        if (!fs.existsSync(p)) return res.status(404).json({ error: 'Batch not found' });

        res.json({ success: true, batch: JSON.parse(fs.readFileSync(p, 'utf8')) });
    } catch (e) { res.status(500).json({ error: 'Failed to read batch' }); }
};
