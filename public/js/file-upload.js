/**
 * Lite CRM - File Upload Handler
 * Handles CSV and Excel file uploads
 */

const FileUpload = {
    // Supported file types
    SUPPORTED_TYPES: ['.csv', '.xlsx', '.xls'],

    /**
     * Initialize file upload for a drop zone
     */
    init(dropZoneId, options = {}) {
        const dropZone = document.getElementById(dropZoneId);
        if (!dropZone) {
            console.error(`Drop zone not found: ${dropZoneId}`);
            return;
        }

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = this.SUPPORTED_TYPES.join(',');
        fileInput.style.display = 'none';
        dropZone.appendChild(fileInput);

        // Click to upload
        dropZone.addEventListener('click', () => fileInput.click());

        // Handle file selection
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.processFile(file, options);
            }
            fileInput.value = ''; // Reset for same file re-upload
        });

        // Drag and drop
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('dragover');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');

            const file = e.dataTransfer.files[0];
            if (file) {
                this.processFile(file, options);
            }
        });
    },

    /**
     * Process an uploaded file
     */
    async processFile(file, options = {}) {
        const { onStart, onProgress, onComplete, onError, dataType } = options;

        try {
            if (onStart) onStart(file);

            // Check file type
            const ext = '.' + file.name.split('.').pop().toLowerCase();
            if (!this.SUPPORTED_TYPES.includes(ext)) {
                throw new Error(`Unsupported file type: ${ext}. Please upload CSV or Excel files.`);
            }

            // Parse file
            let rawData;
            if (ext === '.csv') {
                rawData = await this.parseCSV(file, onProgress);
            } else {
                rawData = await this.parseExcel(file, onProgress);
            }

            if (!rawData || rawData.length === 0) {
                throw new Error('No data found in file');
            }

            // Clean data if dataType is specified
            let cleanedData = rawData;
            if (dataType && window.DataCleaner) {
                cleanedData = window.DataCleaner.clean(rawData, dataType);
            }

            if (onComplete) {
                onComplete({
                    fileName: file.name,
                    rawData,
                    cleanedData,
                    rowCount: cleanedData.length,
                    columns: Object.keys(cleanedData[0] || {}).filter(k => k !== '_raw')
                });
            }

        } catch (error) {
            console.error('File processing error:', error);
            if (onError) onError(error);
        }
    },

    /**
     * Parse CSV file using PapaParse
     */
    parseCSV(file, onProgress) {
        return new Promise((resolve, reject) => {
            // Check if Papa is loaded
            if (typeof Papa === 'undefined') {
                reject(new Error('PapaParse library not loaded'));
                return;
            }

            Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                transformHeader: (header) => header.trim(),
                complete: (results) => {
                    if (results.errors.length > 0) {
                        console.warn('CSV parsing warnings:', results.errors);
                    }
                    resolve(results.data);
                },
                error: (error) => {
                    reject(new Error(`CSV parsing failed: ${error.message}`));
                }
            });
        });
    },

    /**
     * Parse Excel file using SheetJS
     */
    parseExcel(file, onProgress) {
        return new Promise((resolve, reject) => {
            // Check if XLSX is loaded
            if (typeof XLSX === 'undefined') {
                reject(new Error('SheetJS (XLSX) library not loaded'));
                return;
            }

            const reader = new FileReader();

            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });

                    // Get first sheet
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];

                    // Convert to JSON
                    const jsonData = XLSX.utils.sheet_to_json(worksheet, {
                        defval: '',
                        raw: false
                    });

                    resolve(jsonData);
                } catch (error) {
                    reject(new Error(`Excel parsing failed: ${error.message}`));
                }
            };

            reader.onerror = () => {
                reject(new Error('Failed to read file'));
            };

            reader.readAsArrayBuffer(file);
        });
    },

    /**
     * Format file size for display
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
};

// Make FileUpload globally available
window.FileUpload = FileUpload;
