import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import { mapRecordsWithGemini } from './services/geminiService.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

// Enable CORS for frontend integration
app.use(cors());
app.use(express.json({ limit: '10mb' })); // Support large CSV uploads in JSON format

// Multer setup for in-memory file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.mimetype === 'application/vnd.ms-excel' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only .csv files are allowed.'));
    }
  }
});

// CSV parser helper
function parseCsvContent(csvText) {
  const lines = csvText.split(/\r?\n/);
  if (lines.length === 0) return [];
  
  const headers = parseCsvLine(lines[0]);
  const records = [];
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const cells = parseCsvLine(line);
    const record = {};
    headers.forEach((header, index) => {
      const h = header || `column_${index}`;
      record[h] = cells[index] !== undefined ? cells[index] : '';
    });
    records.push(record);
  }
  return records;
}

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  
  return result.map(val => {
    if (val.startsWith('"') && val.endsWith('"')) {
      return val.slice(1, -1);
    }
    return val;
  });
}

// Validator helper: Checks if record has at least one email or one mobile number
function hasContactInfo(record) {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  
  for (const [key, val] of Object.entries(record)) {
    const valStr = String(val || '').trim();
    if (!valStr) continue;

    // Check if it matches email
    if (emailRegex.test(valStr)) {
      return true;
    }
    // Check if it's a potential phone number (at least 7 digits, allowing spaces/hyphens/pluses)
    const digits = valStr.replace(/[^0-9]/g, '');
    if (digits.length >= 7 && digits.length <= 15) {
      return true;
    }
  }
  return false;
}

/**
 * POST /api/parse
 * Accepts a CSV file upload, parses it, and returns the dynamic row objects.
 * No AI processing is done here.
 */
app.post('/api/parse', (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, error: 'File is too large. Maximum size is 5MB.' });
      }
      return res.status(400).json({ success: false, error: err.message });
    } else if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }
    
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded.' });
    }

    try {
      const csvText = req.file.buffer.toString('utf-8');
      
      if (!csvText.trim()) {
        return res.status(400).json({ success: false, error: 'The uploaded file is empty.' });
      }

      const parsedRecords = parseCsvContent(csvText);

      if (parsedRecords.length === 0) {
          return res.status(400).json({ success: false, error: 'No valid records found in the CSV.' });
      }

      return res.json({
        success: true,
        count: parsedRecords.length,
        records: parsedRecords
      });
    } catch (parseError) {
      console.error('CSV Parsing Error:', parseError);
      return res.status(400).json({ success: false, error: 'Failed to parse CSV: ' + parseError.message });
    }
  });
});

/**
 * Endpoint for CSV importing and LLM mapping
 */
app.post('/api/import', (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, error: 'File is too large. Maximum size is 5MB.' });
      }
      return res.status(400).json({ success: false, error: err.message });
    } else if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }

    try {
      let rawRecords = [];

      // 1. Extract records from multipart file or JSON body
      if (req.file) {
        const csvText = req.file.buffer.toString('utf-8');
        if (!csvText.trim()) {
          return res.status(400).json({ success: false, error: 'The uploaded file is empty.' });
        }
        rawRecords = parseCsvContent(csvText);
      } else if (req.body.records && Array.isArray(req.body.records)) {
        rawRecords = req.body.records;
      } else {
        return res.status(400).json({
          success: false,
          error: 'Missing file upload or records array in body.'
        });
      }

      if (rawRecords.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No valid records found to process.'
        });
      }

      const totalRecords = rawRecords.length;
      const skippedRecords = [];

      // Attach original row index so we can map back the results accurately
      const recordsToProcess = rawRecords.map((record, index) => {
        const cleanRecord = { ...record };
        delete cleanRecord._originalRowIndex;
        return {
          ...cleanRecord,
          _originalRowIndex: index
        };
      });

      const importedResults = [];
      const batchSize = 15;

      // 2. Batch processing with Gemini
      for (let i = 0; i < recordsToProcess.length; i += batchSize) {
        const batch = recordsToProcess.slice(i, i + batchSize);
        
        try {
          console.log(`Processing batch ${Math.floor(i / batchSize) + 1} of ${Math.ceil(recordsToProcess.length / batchSize)} (size: ${batch.length})...`);
          const mappedBatch = await mapRecordsWithGemini(batch);
          
          // 3. Process LLM results and separate skipped vs imported
          mappedBatch.forEach(item => {
            const originalItem = batch[item.originalRowIndex];
            if (!originalItem) return; // Failsafe

            if (item.is_skipped) {
              skippedRecords.push({
                rowNumber: originalItem._originalRowIndex + 1,
                reason: item.skip_reason || 'Missing both email and mobile',
                originalData: originalItem
              });
            } else {
              // Guarantee target schema
              importedResults.push({
                created_at: item.created_at || new Date().toISOString(),
                name: item.name || '',
                email: item.email || '',
                country_code: item.country_code || '',
                mobile_without_country_code: item.mobile_without_country_code || '',
                company: item.company || '',
                city: item.city || '',
                state: item.state || '',
                country: item.country || '',
                lead_owner: item.lead_owner || '',
                crm_status: item.crm_status || 'GOOD_LEAD_FOLLOW_UP',
                crm_note: item.crm_note || '',
                data_source: item.data_source || '',
                possession_time: item.possession_time || '',
                description: item.description || ''
              });
            }
          });
        } catch (err) {
          console.error(`Error mapping batch starting at index ${i}:`, err);
          // If LLM totally fails on this batch after retries, return a 500 so the client knows it failed.
          return res.status(502).json({
             success: false,
             error: 'Failed to extract CRM data from the LLM after multiple retries. Please try again later.'
          });
        }
      }

      // 4. Send response back
      res.json({
        success: true,
        summary: {
          total: totalRecords,
          importedCount: importedResults.length,
          skippedCount: skippedRecords.length
        },
        data: {
          imported: importedResults,
          skipped: skippedRecords
        }
      });

    } catch (error) {
      console.error('Import route error:', error);
      res.status(500).json({
        success: false,
        error: 'An internal error occurred while processing the CSV data.'
      });
    }
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', time: new Date().toISOString() });
});

// Hello placeholder route
app.get('/', (req, res) => {
  res.send('Hello from Backend!');
});

// Start the server
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
