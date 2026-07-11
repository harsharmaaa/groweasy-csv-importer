import fs from 'fs';
import path from 'path';

async function testUpload(filePath) {
    const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
    const filename = path.basename(filePath);
    
    // Quick multipart construct
    const fileContent = fs.readFileSync(filePath, 'utf8');
    
    let body = `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n`;
    body += `Content-Type: text/csv\r\n\r\n`;
    body += fileContent + `\r\n`;
    body += `--${boundary}--\r\n`;

    const res = await fetch('http://localhost:5000/api/parse', {
        method: 'POST',
        headers: {
            'Content-Type': `multipart/form-data; boundary=${boundary}`
        },
        body: body
    });

    const data = await res.json();
    console.log(`\n================================`);
    console.log(`Testing: ${filename}`);
    console.log(`Status: ${res.status}`);
    console.log(`Success: ${data.success}`);
    console.log(`Count: ${data.count || 0}`);
    console.log(`Data preview (first row):`);
    console.log(JSON.stringify(data.records?.[0] || data, null, 2));
    console.log(`================================`);
}

async function runTests() {
    try {
        await testUpload('./test1.csv');
        await testUpload('./test2.csv');
        await testUpload('./test_empty.csv');
        await testUpload('./test_txt.txt');
    } catch (e) {
        console.error("Test error:", e);
    }
}

runTests();
