const express = require('express');
const cors = require('cors');
const path = require('path');
const apiRoutes = require('./server/routes/api');

const app = express();
const PORT = 3001; // TEST PORT

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Mount API Routes
app.use('/api', apiRoutes);

// Serve Frontend Entry
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`TEST SERVER RUNNING ON PORT ${PORT}`);
});
