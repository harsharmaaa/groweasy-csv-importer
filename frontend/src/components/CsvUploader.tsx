'use client';
import { useState, useRef } from 'react';
import { UploadCloud, AlertCircle, Download } from 'lucide-react';

interface CsvUploaderProps {
  onFileLoaded: (file: File) => void;
  isLoading?: boolean;
}

export default function CsvUploader({ onFileLoaded, isLoading }: CsvUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    setError('');
    if (!file) return;
    
    if (file.type !== 'text/csv' && file.type !== 'application/vnd.ms-excel' && !file.name.endsWith('.csv')) {
      setError('Please upload a valid .csv file.');
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) {
      setError('File is too large. Maximum size is 5MB.');
      return;
    }

    onFileLoaded(file);
  };

  const handleDownloadSample = () => {
    const csvContent = "First_Name,Last_Name,Email,Phone,Campaign_Name,Internal_Notes\nJohn,Doe,john.doe@example.com,9876543210,leads_on_demand,VIP client\nAlice,Smith,alice@example.com,,meridian_tower,Call back tomorrow";
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="glass-card">
      <div className="header-actions">
        <h2>Import Leads via CSV</h2>
        <button className="btn btn-secondary" onClick={handleDownloadSample} style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}>
          <Download size={16} /> Sample Template
        </button>
      </div>
      
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      <div 
        className={`dropzone ${isDragging ? 'active' : ''}`}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <UploadCloud className="icon" />
        <h3>Drag & Drop your CSV file here</h3>
        <p>Supported file: .csv (max 5MB)</p>
        <button type="button" className="btn btn-secondary" style={{ marginTop: '0.5rem' }} disabled={isLoading}>
          Browse Files
        </button>
        <input 
          type="file" 
          accept=".csv"
          className="file-input" 
          ref={fileInputRef}
          onChange={(e) => {
            if (e.target.files?.[0]) handleFile(e.target.files[0]);
            e.target.value = ''; // reset
          }}
          disabled={isLoading}
        />
      </div>
    </div>
  );
}
