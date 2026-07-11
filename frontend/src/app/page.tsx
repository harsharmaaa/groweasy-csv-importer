'use client';
import { useState } from 'react';
import Papa from 'papaparse';
import CsvUploader from '@/components/CsvUploader';
import PreviewTable from '@/components/PreviewTable';
import ResultsView from '@/components/ResultsView';
import { CheckCircle2, ArrowLeft, AlertCircle } from 'lucide-react';

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importResult, setImportResult] = useState<any>(null);

  const handleFileLoaded = (selectedFile: File) => {
    setFile(selectedFile);
    setIsParsing(true);
    setParseError('');
    setImportError('');
    setImportResult(null);

    Papa.parse(selectedFile, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setIsParsing(false);
        if (results.errors.length > 0 && results.data.length === 0) {
          setParseError('Failed to parse CSV. The file might be corrupted.');
          return;
        }
        
        if (results.data.length === 0) {
          setParseError('The CSV file is empty.');
          return;
        }

        setHeaders(results.meta.fields || []);
        setRecords(results.data);
      },
      error: (error: any) => {
        setIsParsing(false);
        setParseError(`Error reading CSV: ${error.message}`);
      }
    });
  };

  const handleReset = () => {
    setFile(null);
    setHeaders([]);
    setRecords([]);
    setParseError('');
    setImportError('');
    setImportResult(null);
  };

  const handleConfirmImport = async () => {
    setIsImporting(true);
    setImportError('');
    
    try {
      // Send the already parsed JSON records to the backend for AI mapping
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
      const response = await fetch(`${apiUrl}/api/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records })
      });

      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to import data due to a server error.');
      }
      
      setImportResult(data);
    } catch (err: any) {
      setImportError(err.message || 'Network error occurred while contacting the AI backend.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <main style={{ minHeight: '100vh', padding: '2rem 0' }}>
      <div className="container">
        <h1>GrowEasy CSV Importer</h1>
        <p className="subtitle">AI-powered intelligent extraction mapping.</p>
        
        {!file && (
          <CsvUploader onFileLoaded={handleFileLoaded} isLoading={isParsing} />
        )}

        {parseError && (
          <div className="alert alert-error">
            <AlertCircle size={20} />
            <span>{parseError}</span>
            <button className="btn btn-secondary" onClick={handleReset} style={{marginLeft: 'auto'}}>Try Again</button>
          </div>
        )}
        
        {importError && (
          <div className="alert alert-error">
            <AlertCircle size={20} />
            <span>{importError}</span>
            <button className="btn btn-secondary" onClick={handleConfirmImport} style={{marginLeft: 'auto'}}>Retry AI Import</button>
          </div>
        )}

        {isImporting && (
          <div className="glass-card loading-overlay">
            <div className="spinner"></div>
            <h3>Processing Records with AI...</h3>
            <p style={{ color: '#6b7280' }}>Please wait while the AI maps your messy data to the strict CRM schema.</p>
          </div>
        )}

        {importResult && !isImporting && (
          <ResultsView 
            summary={importResult.summary}
            imported={importResult.data.imported}
            skipped={importResult.data.skipped}
            onStartOver={handleReset}
          />
        )}

        {file && !parseError && !isImporting && !importResult && (
          <>
            <div className="header-actions glass-card" style={{ padding: '1rem 1.5rem', marginBottom: '1rem', display: 'flex', flexDirection: 'row', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                <span style={{ fontWeight: 600 }}>Selected File: </span> 
                <span style={{ color: 'var(--primary)', marginLeft: '0.5rem' }}>{file.name}</span>
                <span style={{ color: '#6b7280', marginLeft: '0.5rem' }}>({(file.size / 1024).toFixed(1)} KB)</span>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                 <button className="btn btn-secondary" onClick={handleReset}>
                   <ArrowLeft size={18} /> Cancel
                 </button>
                 <button className="btn" onClick={handleConfirmImport}>
                   <CheckCircle2 size={18} /> Confirm Import
                 </button>
              </div>
            </div>
            <PreviewTable headers={headers} records={records} />
          </>
        )}
      </div>
    </main>
  );
}
