import { test } from 'node:test';
import assert from 'node:assert';

// Pure function extracted for unit testing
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

test('CSV Parser: parses basic line correctly', () => {
    const parsed = parseCsvLine("John,Doe,john@example.com");
    assert.deepStrictEqual(parsed, ["John", "Doe", "john@example.com"]);
});

test('CSV Parser: handles quoted commas', () => {
    const parsed = parseCsvLine('John,"Doe, Jr.",john@example.com');
    assert.deepStrictEqual(parsed, ["John", "Doe, Jr.", "john@example.com"]);
});

test('CSV Parser: parses multi-line content to objects', () => {
    const csvContent = "First Name,Last Name\nAlice,Smith\nBob,Jones";
    const parsed = parseCsvContent(csvContent);
    
    assert.strictEqual(parsed.length, 2);
    assert.strictEqual(parsed[0]["First Name"], "Alice");
    assert.strictEqual(parsed[1]["Last Name"], "Jones");
});

test('Schema Validation: Fallback skip logic works for missing contact info', () => {
    const recordWithoutContact = {
        name: "No Contact Info",
        city: "Mumbai"
    };
    
    let email = '';
    let mobile = '';
    for (const [k, v] of Object.entries(recordWithoutContact)) {
        const vS = String(v || '').trim().toLowerCase();
        if (vS.includes('@')) email = vS;
        if (/^\d{7,15}$/.test(vS.replace(/[^0-9]/g, ''))) mobile = vS;
    }

    assert.strictEqual(email, '');
    assert.strictEqual(mobile, '');
    assert.strictEqual(!email && !mobile, true); // Should trigger skip
});

test('Schema Validation: Fallback skip logic detects valid email', () => {
    const recordWithEmail = {
        name: "Has Email",
        contact: "test@example.com"
    };
    
    let email = '';
    let mobile = '';
    for (const [k, v] of Object.entries(recordWithEmail)) {
        const vS = String(v || '').trim().toLowerCase();
        if (vS.includes('@')) email = vS;
        if (/^\d{7,15}$/.test(vS.replace(/[^0-9]/g, ''))) mobile = vS;
    }

    assert.strictEqual(email, 'test@example.com');
    assert.strictEqual(!email && !mobile, false); // Should NOT skip
});
