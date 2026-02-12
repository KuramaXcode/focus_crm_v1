const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(process.cwd(), 'data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Helper to get file path
const getPath = (type) => {
    // Handle subdirectories for batches if needed, but for now we stick to simple types
    return path.join(DATA_DIR, `${type}.json`);
};

const DB = {
    // Read all data from a file
    read: (type) => {
        const filePath = getPath(type);
        if (!fs.existsSync(filePath)) return [];
        try {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        } catch (e) {
            console.error(`Error reading ${type}:`, e);
            return [];
        }
    },

    // Save (overwrite) data
    write: (type, data) => {
        const filePath = getPath(type);
        try {
            fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
            return true;
        } catch (e) {
            console.error(`Error writing ${type}:`, e);
            throw new Error(`Failed to save ${type}`);
        }
    },

    // Append data (must be array)
    append: (type, newData) => {
        const current = DB.read(type);
        const updated = [...current, ...newData];
        DB.write(type, updated);
        return updated.length;
    },

    // Clear data
    clear: (type) => {
        DB.write(type, []);
    },

    // Specific logic for directories (Batches)
    readBatch: (batchId) => {
        const p = path.join(DATA_DIR, 'batches', `batch_${batchId}.json`);
        if (!fs.existsSync(p)) return null;
        return JSON.parse(fs.readFileSync(p, 'utf8'));
    }
};

module.exports = DB;
