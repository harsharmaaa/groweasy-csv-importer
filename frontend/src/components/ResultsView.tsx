'use client';
import { CheckCircle2, XCircle, FileSpreadsheet } from 'lucide-react';

interface ResultsViewProps {
  summary: { total: number; importedCount: number; skippedCount: number };
  imported: any[];
  skipped: any[];
  onStartOver: () => void;
}

export default function ResultsView({ summary, imported, skipped, onStartOver }: ResultsViewProps) {
  return (
    <div className="glass-card" style={{ animation: 'fadeIn 0.4s ease-out' }}>
      <div className="header-actions">
        <h2>Import Complete</h2>
        <button className="btn btn-secondary" onClick={onStartOver}>Upload Another CSV</button>
      </div>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ padding: '1.5rem', background: 'var(--surface)', borderRadius: '0.5rem', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <FileSpreadsheet size={20} color="var(--primary)" />
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Total Processed</h3>
          </div>
          <p style={{ fontSize: '2rem', fontWeight: 'bold', margin: 0 }}>{summary.total}</p>
        </div>
        <div style={{ padding: '1.5rem', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '0.5rem', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <CheckCircle2 size={20} color="var(--success)" />
            <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--success)' }}>Successfully Imported</h3>
          </div>
          <p style={{ fontSize: '2rem', fontWeight: 'bold', margin: 0, color: 'var(--success)' }}>{summary.importedCount}</p>
        </div>
        <div style={{ padding: '1.5rem', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '0.5rem', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <XCircle size={20} color="var(--danger)" />
            <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--danger)' }}>Skipped</h3>
          </div>
          <p style={{ fontSize: '2rem', fontWeight: 'bold', margin: 0, color: 'var(--danger)' }}>{summary.skippedCount}</p>
        </div>
      </div>

      {summary.importedCount > 0 && (
        <div style={{ marginBottom: '2.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>Imported CRM Records</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Source</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {imported.map((record, i) => (
                  <tr key={i}>
                    <td><span style={{ padding: '0.25rem 0.75rem', borderRadius: '1rem', fontSize: '0.75rem', fontWeight: 600, background: 'rgba(79, 70, 229, 0.1)', color: 'var(--primary)' }}>{record.crm_status}</span></td>
                    <td>{record.data_source || '-'}</td>
                    <td>{record.name}</td>
                    <td>{record.email}</td>
                    <td>{record.country_code} {record.mobile_without_country_code}</td>
                    <td style={{ maxWidth: '300px', whiteSpace: 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }}>{record.crm_note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {summary.skippedCount > 0 && (
        <div>
          <h3 style={{ marginBottom: '1rem', color: 'var(--danger)' }}>Skipped Records (Failed Validation)</h3>
          <div className="table-container" style={{ borderColor: 'rgba(239, 68, 68, 0.3)' }}>
            <table>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Skip Reason</th>
                  <th>Original Data Snippet</th>
                </tr>
              </thead>
              <tbody>
                {skipped.map((skip, i) => (
                  <tr key={i}>
                    <td>{skip.rowNumber}</td>
                    <td style={{ color: 'var(--danger)', fontWeight: 500 }}>{skip.reason}</td>
                    <td style={{ fontSize: '0.85rem', color: '#6b7280', maxWidth: '400px', whiteSpace: 'normal' }}>
                      {JSON.stringify(skip.originalData).substring(0, 100)}...
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
