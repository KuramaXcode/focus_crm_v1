const express = require('express');
const router = express.Router();
const dataCtrl = require('../controllers/dataController');
const cubCtrl = require('../controllers/cubController');
const statsCtrl = require('../controllers/statsController');

// --- Specific Routes (High Priority) ---

// Stats
router.get('/stats/summary', statsCtrl.getSummary);

// CUB / Batches
router.get('/batches', cubCtrl.getBatches);
router.get('/batches/:batchId', cubCtrl.getBatchDetails);
router.get('/cub/leads', cubCtrl.getLeads);
router.post('/cub/upload', cubCtrl.uploadBatch);

// --- Generic Routes (Low Priority) ---
// These capture /api/:type, so :type could be 'leads', 'calls', etc.
// But could also match 'batches' if we didn't handle it above?
// Actually, 'batches' route is '/batches', but typically mounted at '/api'.
// So request is '/api/batches'.
// If I requested '/api/leads', it hits '/:type' with type='leads'.
// If I requested '/api/batches', it HITS '/batches' first if matched?
// No, router path is relative.
// If mounted at '/api':
// '/stats/summary' matches '/api/stats/summary'.
// '/batches' matches '/api/batches'.
// '/:type' matches '/api/batches' too!
// So order matters. Since '/batches' is defined first, it wins.
// Correct.

router.get('/:type', dataCtrl.getAll);
router.post('/:type', dataCtrl.saveAll);
router.put('/:type/append', dataCtrl.append);
router.delete('/:type', dataCtrl.clear);

module.exports = router;
