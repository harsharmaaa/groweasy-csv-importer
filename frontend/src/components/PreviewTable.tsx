'use client';

interface PreviewTableProps {
  headers: string[];
  records: any[];
}

export default function PreviewTable({ headers, records }: PreviewTableProps) {
  if (records.length === 0) {
    return (
      <div className="glass-card">
        <h2>CSV Preview</h2>
        <div className="table-container empty-state">
          No valid records found in the CSV.
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <h2>CSV Preview</h2>
      <p className="subtitle" style={{ marginBottom: '1rem' }}>
        Review your data before confirming the import. (Showing first {Math.min(records.length, 50)} rows)
      </p>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              {headers.map((header, i) => (
                <th key={i}>{header || `Column ${i+1}`}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.slice(0, 50).map((row, rowIndex) => (
              <tr key={rowIndex}>
                {headers.map((header, colIndex) => (
                  <td key={`${rowIndex}-${colIndex}`}>{row[header] || ''}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
