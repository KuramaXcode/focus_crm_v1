# Lite CRM (TeleSales SuperDashboard)

A dedicated, high-performance CRM for telesales operations, featuring "Severance" aesthetics and a Smart Priority Engine.

## Quick Start Guide

### 1. Installation
Ensure you have Node.js installed.
```bash
cd crm
npm install
```

### 2. Running the System
Start the server (default port 3000).
```bash
npm start
```

### 3. Usage Flow
Open `http://localhost:3000` in your browser.

**A. Ingestion (Manager)**
1.  Login (Default: User `admin`, any password).
2.  Go to **Upload Data**.
3.  Upload CSVs for RBL, HDFC, or CUB.
4.  System will deduplicate and merge records automatically.

**B. Configuration (Supervisor)**
1.  Go to **Priority Engine**.
2.  Define your rules (e.g., "Urgent" leads get Score 100).
3.  These rules decide the order of calls.

**C. Execution (Agent)**
1.  Go to **Agent Workstation**.
2.  Select a Queue (RBL/HDFC/CUB).
3.  Click "Start". The system feeds the highest-priority lead.
4.  Dispose lead (Sale/Callback/Reject) to get the next one.

**D. Analysis (Supervisor)**
1.  Go to **Macro Analytics**.
2.  View real-time breakdowns of campaigns, quality, and performance.

## Project Structure
- `server.js`: Main backend logic (Ingestion, Priority Engine, API).
- `public/`: Frontend HTML/CSS/JS files.
- `data/`: Database (`master_db.json`) and Config (`priority_rules.json`).
