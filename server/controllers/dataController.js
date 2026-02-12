const DB = require('../models/db');

const ALLOWED_TYPES = ['leads', 'calls', 'conversions', 'users'];

exports.getAll = (req, res) => {
    const { type } = req.params;
    if (!ALLOWED_TYPES.includes(type)) return res.status(400).json({ error: 'Invalid data type' });

    const data = DB.read(type);
    res.json({ success: true, data });
};

exports.saveAll = (req, res) => {
    const { type } = req.params;
    const { data } = req.body;

    if (!ALLOWED_TYPES.includes(type)) return res.status(400).json({ error: 'Invalid data type' });
    if (!Array.isArray(data)) return res.status(400).json({ error: 'Data must be an array' });

    try {
        DB.write(type, data);
        res.json({ success: true, message: `${type} saved`, count: data.length });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.append = (req, res) => {
    const { type } = req.params;
    const { data } = req.body;

    if (!ALLOWED_TYPES.includes(type)) return res.status(400).json({ error: 'Invalid data type' });
    if (!Array.isArray(data)) return res.status(400).json({ error: 'Data must be an array' });

    try {
        const count = DB.append(type, data);
        res.json({ success: true, message: `Appended to ${type}`, count });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.clear = (req, res) => {
    const { type } = req.params;
    if (!ALLOWED_TYPES.includes(type)) return res.status(400).json({ error: 'Invalid data type' });

    DB.clear(type);
    res.json({ success: true, message: `${type} cleared` });
};
