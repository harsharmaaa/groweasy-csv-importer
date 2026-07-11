import fs from 'fs';
import path from 'path';

async function testUpload(filePath) {
    const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
    const filename = path.basename(filePath);
    const fileContent = fs.readFileSync(filePath, 'utf8');
    
    let body = `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n`;
    body += `Content-Type: text/csv\r\n\r\n`;
    body += fileContent + `\r\n`;
    body += `--${boundary}--\r\n`;

    console.log(`Sending ${filename} to /api/import...`);
    
    const res = await fetch('http://localhost:5000/api/import', {
        method: 'POST',
        headers: {
            'Content-Type': `multipart/form-data; boundary=${boundary}`
        },
        body: body
    });

    const data = await res.json();
    console.log(`\n================================`);
    console.log(`Testing: ${filename}`);
    console.log(`Success: ${data.success}`);
    console.log(`Total: ${data.summary?.total}`);
    console.log(`Imported: ${data.summary?.importedCount}`);
    console.log(`Skipped: ${data.summary?.skippedCount}`);
    console.log(`\n--- IMPORTED RECORDS (First 2) ---`);
    console.log(JSON.stringify(data.data?.imported?.slice(0, 2), null, 2));
    console.log(`\n--- SKIPPED RECORDS ---`);
    console.log(JSON.stringify(data.data?.skipped, null, 2));
    console.log(`================================`);
}

testUpload('./test_ai.csv').catch(console.error);
