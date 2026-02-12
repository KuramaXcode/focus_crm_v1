/**
 * Lite CRM - Data Cleaner Module
 * Cleans and normalizes messy data from uploaded files
 */

const DataCleaner = {
    // ============================================
    // Column Mapping Definitions
    // ============================================

    // Lead field mappings (messy name -> clean name)
    LEAD_MAPPINGS: {
        // Name variations
        'name': 'full_name',
        'full_name': 'full_name',
        'fullname': 'full_name',
        'customer_name': 'full_name',
        'customername': 'full_name',
        'customer': 'full_name',
        'lead_name': 'full_name',
        'leadname': 'full_name',
        'client_name': 'full_name',
        'clientname': 'full_name',
        'contact_name': 'full_name',
        'contactname': 'full_name',
        'first_name': 'first_name',
        'firstname': 'first_name',
        'last_name': 'last_name',
        'lastname': 'last_name',

        // Phone variations
        'phone': 'phone',
        'phone_number': 'phone',
        'phonenumber': 'phone',
        'mobile': 'phone',
        'mobile_number': 'phone',
        'mobilenumber': 'phone',
        'contact': 'phone',
        'contact_number': 'phone',
        'contactnumber': 'phone',
        'cell': 'phone',
        'cellphone': 'phone',
        'cell_phone': 'phone',
        'tel': 'phone',
        'telephone': 'phone',
        'number': 'phone',

        // Email variations
        'email': 'email',
        'email_address': 'email',
        'emailaddress': 'email',
        'mail': 'email',
        'e_mail': 'email',
        'e-mail': 'email',
        'contact_email': 'email',

        // Source variations
        'source': 'source',
        'lead_source': 'source',
        'leadsource': 'source',
        'campaign': 'source',
        'campaign_name': 'source',
        'utm_source': 'source',
        'medium': 'source',
        'channel': 'source',
        'origin': 'source',

        // Date variations
        'date': 'created_date',
        'created': 'created_date',
        'created_at': 'created_date',
        'createdat': 'created_date',
        'created_date': 'created_date',
        'createddate': 'created_date',
        'date_added': 'created_date',
        'dateadded': 'created_date',
        'add_date': 'created_date',
        'timestamp': 'created_date',
        'lead_date': 'created_date',

        // Status variations
        'status': 'status',
        'lead_status': 'status',
        'leadstatus': 'status',
        'state': 'status',
        'stage': 'status',
        'current_status': 'status'
    },

    // Call field mappings
    CALL_MAPPINGS: {
        // Agent variations
        'agent': 'agent_name',
        'agent_name': 'agent_name',
        'agentname': 'agent_name',
        'caller': 'agent_name',
        'caller_name': 'agent_name',
        'employee': 'agent_name',
        'employee_name': 'agent_name',
        'user': 'agent_name',
        'user_name': 'agent_name',
        'rep': 'agent_name',
        'representative': 'agent_name',

        // Phone variations
        'phone': 'phone',
        'phone_number': 'phone',
        'phonenumber': 'phone',
        'number': 'phone',
        'phone_no': 'phone',
        'phoneno': 'phone',
        'mobile': 'phone',
        'called_number': 'phone',
        'callednumber': 'phone',
        'destination': 'phone',
        'dest': 'phone',

        // Duration variations
        'duration': 'duration_seconds',
        'duration_seconds': 'duration_seconds',
        'durationseconds': 'duration_seconds',
        'dur': 'duration_seconds',
        'call_duration': 'duration_seconds',
        'callduration': 'duration_seconds',
        'talk_time': 'duration_seconds',
        'talktime': 'duration_seconds',
        'length': 'duration_seconds',
        'call_length': 'duration_seconds',

        // Status variations
        'status': 'call_status',
        'call_status': 'call_status',
        'callstatus': 'call_status',
        'result': 'call_status',
        'call_result': 'call_status',
        'outcome': 'call_status',
        'call_outcome': 'call_status',

        // Timestamp variations
        'timestamp': 'call_datetime',
        'date': 'call_datetime',
        'datetime': 'call_datetime',
        'date_time': 'call_datetime',
        'call_time': 'call_datetime',
        'calltime': 'call_datetime',
        'call_date': 'call_datetime',
        'calldate': 'call_datetime',
        'time': 'call_datetime',
        'start_time': 'call_datetime',
        'starttime': 'call_datetime',

        // Disposition variations
        'disposition': 'disposition',
        'dispo': 'disposition',
        'disp': 'disposition',
        'call_disposition': 'disposition',
        'calldisposition': 'disposition',
        'wrap_up': 'disposition',
        'wrapup': 'disposition',
        'notes': 'disposition',
        'call_notes': 'disposition'
    },

    // Conversion field mappings
    CONVERSION_MAPPINGS: {
        // Customer variations
        'customer': 'customer_name',
        'customer_name': 'customer_name',
        'customername': 'customer_name',
        'name': 'customer_name',
        'client': 'customer_name',
        'client_name': 'customer_name',
        'buyer': 'customer_name',
        'buyer_name': 'customer_name',

        // Phone variations
        'phone': 'phone',
        'phone_number': 'phone',
        'mobile': 'phone',
        'contact': 'phone',
        'customer_phone': 'phone',

        // Amount variations
        'amount': 'conversion_value',
        'value': 'conversion_value',
        'sale_amount': 'conversion_value',
        'saleamount': 'conversion_value',
        'sale_value': 'conversion_value',
        'revenue': 'conversion_value',
        'total': 'conversion_value',
        'total_amount': 'conversion_value',
        'price': 'conversion_value',
        'deal_value': 'conversion_value',
        'dealvalue': 'conversion_value',

        // Agent variations
        'agent': 'closed_by',
        'closed_by': 'closed_by',
        'closedby': 'closed_by',
        'sold_by': 'closed_by',
        'soldby': 'closed_by',
        'salesperson': 'closed_by',
        'sales_person': 'closed_by',
        'rep': 'closed_by',
        'representative': 'closed_by',

        // Date variations
        'date': 'conversion_date',
        'conversion_date': 'conversion_date',
        'conversiondate': 'conversion_date',
        'closed_date': 'conversion_date',
        'closeddate': 'conversion_date',
        'sale_date': 'conversion_date',
        'saledate': 'conversion_date',
        'purchase_date': 'conversion_date',

        // Product variations
        'product': 'product',
        'product_name': 'product',
        'productname': 'product',
        'service': 'product',
        'service_name': 'product',
        'plan': 'product',
        'plan_name': 'product',
        'item': 'product',
        'offering': 'product'
    },

    // CUB Lead Mappings (from Metabase export)
    CUB_MAPPINGS: {
        'id': 'id',
        'reference_id': 'reference_id',
        'created_at': 'created_at',
        'updated_at': 'updated_at',
        'version': 'version',
        'credit_card_master_id': 'credit_card_master_id',
        'salary_se_application_id': 'salary_se_application_id',
        'user_id': 'user_id',
        'partner_application_id': 'partner_application_id',
        'user_credit_limit': 'user_credit_limit',
        'application_status': 'application_status',
        'masked_card_number': 'masked_card_number',
        'error_reason': 'error_reason',
        'offer_id': 'offer_id',
        'journey_version': 'journey_version',
        'user_phone': 'user_phone',
        'user_name': 'user_name',
        'company_partnership_type': 'company_partnership_type',
        'company_name': 'company_name',
        'latest_kyc_status': 'latest_kyc_status'
    },

    // ============================================
    // Cleaning Functions
    // ============================================

    /**
     * Normalize a column header string
     */
    normalizeHeader(header) {
        if (!header || typeof header !== 'string') return '';
        return header
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9_]/g, '_')  // Replace special chars with underscore
            .replace(/_+/g, '_')           // Collapse multiple underscores
            .replace(/^_|_$/g, '');        // Trim leading/trailing underscores
    },

    /**
     * Map column names using a mapping dictionary
     */
    mapColumns(row, mappings) {
        const mapped = {};

        for (const [key, value] of Object.entries(row)) {
            const normalizedKey = this.normalizeHeader(key);
            const cleanKey = mappings[normalizedKey] || normalizedKey;

            // Handle first_name + last_name -> full_name
            if (cleanKey === 'first_name' || cleanKey === 'last_name') {
                if (!mapped.full_name) mapped.full_name = '';
                const separator = mapped.full_name ? ' ' : '';
                if (cleanKey === 'first_name') {
                    mapped.full_name = this.cleanString(value) + separator + mapped.full_name;
                } else {
                    mapped.full_name = mapped.full_name + separator + this.cleanString(value);
                }
            } else {
                mapped[cleanKey] = value;
            }
        }

        return mapped;
    },

    /**
     * Clean a string value
     */
    cleanString(value) {
        if (value === null || value === undefined) return '';
        return String(value).trim();
    },

    /**
     * Clean and format a phone number
     */
    cleanPhone(value) {
        if (!value) return '';
        // Remove all non-digit characters except +
        let phone = String(value).replace(/[^\d+]/g, '');
        // Basic formatting for Indian numbers
        if (phone.length === 10) {
            phone = '+91' + phone;
        }
        return phone;
    },

    /**
     * Clean and format an email
     */
    cleanEmail(value) {
        if (!value) return '';
        return String(value).toLowerCase().trim();
    },

    /**
     * Parse and format a date
     */
    cleanDate(value) {
        if (!value) return '';

        // Try to parse the date
        let date = new Date(value);

        // Handle DD/MM/YYYY or DD-MM-YYYY formats
        if (isNaN(date.getTime())) {
            const parts = String(value).split(/[\/\-\.]/);
            if (parts.length === 3) {
                // Assume DD/MM/YYYY
                date = new Date(parts[2], parts[1] - 1, parts[0]);
            }
        }

        if (isNaN(date.getTime())) return value; // Return original if unparseable

        // Return ISO date string
        return date.toISOString().split('T')[0];
    },

    /**
     * Clean and parse a number (for amounts, durations)
     */
    cleanNumber(value) {
        if (!value) return 0;
        // Remove currency symbols, commas, spaces
        const cleaned = String(value).replace(/[₹$€£,\s]/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? 0 : num;
    },

    /**
     * Clean a duration (could be in various formats)
     */
    cleanDuration(value) {
        if (!value) return 0;

        const str = String(value).toLowerCase().trim();

        // Already in seconds
        if (/^\d+$/.test(str)) {
            return parseInt(str);
        }

        // Format: MM:SS or HH:MM:SS
        if (str.includes(':')) {
            const parts = str.split(':').map(p => parseInt(p) || 0);
            if (parts.length === 2) {
                return parts[0] * 60 + parts[1];
            } else if (parts.length === 3) {
                return parts[0] * 3600 + parts[1] * 60 + parts[2];
            }
        }

        return parseInt(str) || 0;
    },

    /**
     * Normalize status values
     */
    cleanStatus(value, type = 'lead') {
        if (!value) return 'Unknown';

        const str = String(value).toLowerCase().trim();

        // Lead status normalization
        if (type === 'lead') {
            if (/new|fresh|uncontacted/.test(str)) return 'New';
            if (/contact|reached|called/.test(str)) return 'Contacted';
            if (/interest|warm|hot|qualified/.test(str)) return 'Interested';
            if (/follow|callback|pending/.test(str)) return 'Follow-up';
            if (/convert|won|closed|sale/.test(str)) return 'Converted';
            if (/lost|dead|invalid|dnc|dnd/.test(str)) return 'Lost';
        }

        // Call status normalization
        if (type === 'call') {
            if (/answer|connect|success/.test(str)) return 'Answered';
            if (/no.?answer|not.?answer|ring|ring/.test(str)) return 'No Answer';
            if (/busy/.test(str)) return 'Busy';
            if (/voice.?mail|vm|voicemail/.test(str)) return 'Voicemail';
            if (/invalid|wrong|disconnect/.test(str)) return 'Invalid';
            if (/callback|follow/.test(str)) return 'Callback';
        }

        // Return cleaned original if no match
        return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
    },

    // ============================================
    // Main Cleaning Functions
    // ============================================

    /**
     * Clean leads data
     */
    cleanLeads(rawData) {
        if (!Array.isArray(rawData)) return [];

        return rawData
            .map((row, index) => {
                const mapped = this.mapColumns(row, this.LEAD_MAPPINGS);

                return {
                    id: `lead_${Date.now()}_${index}`,
                    full_name: this.cleanString(mapped.full_name),
                    phone: this.cleanPhone(mapped.phone),
                    email: this.cleanEmail(mapped.email),
                    source: this.cleanString(mapped.source) || 'Unknown',
                    created_date: this.cleanDate(mapped.created_date),
                    status: this.cleanStatus(mapped.status, 'lead'),
                    _raw: row  // Keep original for reference
                };
            })
            .filter(row => row.full_name || row.phone || row.email); // Remove empty rows
    },

    /**
     * Clean call dump data
     */
    cleanCalls(rawData) {
        if (!Array.isArray(rawData)) return [];

        return rawData
            .map((row, index) => {
                const mapped = this.mapColumns(row, this.CALL_MAPPINGS);

                return {
                    id: `call_${Date.now()}_${index}`,
                    agent_name: this.cleanString(mapped.agent_name),
                    phone: this.cleanPhone(mapped.phone),
                    duration_seconds: this.cleanDuration(mapped.duration_seconds),
                    call_status: this.cleanStatus(mapped.call_status, 'call'),
                    call_datetime: this.cleanDate(mapped.call_datetime),
                    disposition: this.cleanString(mapped.disposition),
                    _raw: row
                };
            })
            .filter(row => row.phone || row.agent_name);
    },

    /**
     * Clean conversion data
     */
    cleanConversions(rawData) {
        if (!Array.isArray(rawData)) return [];

        return rawData
            .map((row, index) => {
                const mapped = this.mapColumns(row, this.CONVERSION_MAPPINGS);

                return {
                    id: `conv_${Date.now()}_${index}`,
                    customer_name: this.cleanString(mapped.customer_name),
                    phone: this.cleanPhone(mapped.phone),
                    conversion_value: this.cleanNumber(mapped.conversion_value),
                    closed_by: this.cleanString(mapped.closed_by),
                    conversion_date: this.cleanDate(mapped.conversion_date),
                    product: this.cleanString(mapped.product),
                    _raw: row
                };
            })
            .filter(row => row.customer_name || row.phone);
    },

    /**
     * Clean CUB leads data (from Metabase export)
     */
    cleanCubLeads(rawData) {
        if (!Array.isArray(rawData)) return [];

        return rawData
            .map((row, index) => {
                const mapped = this.mapColumns(row, this.CUB_MAPPINGS);

                return {
                    reference_id: this.cleanString(mapped.reference_id),
                    user_name: this.cleanString(mapped.user_name),
                    user_phone: this.cleanPhone(mapped.user_phone),
                    application_status: this.cleanString(mapped.application_status) || 'UNKNOWN',
                    user_credit_limit: this.cleanNumber(mapped.user_credit_limit),
                    company_name: this.cleanString(mapped.company_name),
                    company_partnership_type: this.cleanString(mapped.company_partnership_type),
                    latest_kyc_status: this.cleanString(mapped.latest_kyc_status),
                    created_at: this.cleanString(mapped.created_at),
                    updated_at: this.cleanString(mapped.updated_at),
                    salary_se_application_id: this.cleanString(mapped.salary_se_application_id),
                    partner_application_id: this.cleanString(mapped.partner_application_id),
                    masked_card_number: this.cleanString(mapped.masked_card_number),
                    offer_id: this.cleanString(mapped.offer_id),
                    _raw: row
                };
            })
            .filter(row => row.reference_id && row.user_phone); // Must have reference_id and phone
    },

    /**
     * Extract timestamp from filename
     * Format: cub_calling_list_2026-02-04T20_08_52.570191Z.csv
     */
    extractTimestampFromFilename(filename) {
        if (!filename) return null;

        // Try to match ISO timestamp pattern in filename
        const match = filename.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2})[_:](\d{2})[_:](\d{2})/);
        if (match) {
            const [, year, month, day, hour, minute, second] = match;
            return `${year}-${month}-${day}T${hour}:${minute}:${second}Z`;
        }

        return null;
    },

    /**
     * Generic clean function based on type
     */
    clean(rawData, type) {
        switch (type) {
            case 'leads':
                return this.cleanLeads(rawData);
            case 'calls':
                return this.cleanCalls(rawData);
            case 'conversions':
                return this.cleanConversions(rawData);
            case 'cub':
                return this.cleanCubLeads(rawData);
            default:
                throw new Error(`Unknown data type: ${type}`);
        }
    },

    /**
     * Get expected columns for each type
     */
    getExpectedColumns(type) {
        switch (type) {
            case 'leads':
                return ['full_name', 'phone', 'email', 'source', 'created_date', 'status'];
            case 'calls':
                return ['agent_name', 'phone', 'duration_seconds', 'call_status', 'call_datetime', 'disposition'];
            case 'conversions':
                return ['customer_name', 'phone', 'conversion_value', 'closed_by', 'conversion_date', 'product'];
            default:
                return [];
        }
    },

    /**
     * Get column display names
     */
    getColumnDisplayName(column) {
        const names = {
            full_name: 'Full Name',
            phone: 'Phone',
            email: 'Email',
            source: 'Source',
            created_date: 'Created Date',
            status: 'Status',
            agent_name: 'Agent',
            duration_seconds: 'Duration (sec)',
            call_status: 'Call Status',
            call_datetime: 'Call Time',
            disposition: 'Disposition',
            customer_name: 'Customer',
            conversion_value: 'Value',
            closed_by: 'Closed By',
            conversion_date: 'Date',
            product: 'Product',
            // CUB fields
            reference_id: 'Reference ID',
            user_name: 'Name',
            user_phone: 'Phone',
            application_status: 'Stage',
            user_credit_limit: 'Credit Limit',
            company_name: 'Company',
            company_partnership_type: 'Partnership Type',
            latest_kyc_status: 'KYC Status',
            created_at: 'Created',
            updated_at: 'Updated'
        };
        return names[column] || column;
    }
};

// Make DataCleaner globally available
window.DataCleaner = DataCleaner;
