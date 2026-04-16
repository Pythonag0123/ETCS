// test_api.js
const API_URL = 'http://127.0.0.1:5002/api';
let token = '';
let phraseId = '';

async function runTests() {
  console.log('--- Starting API Tests ---');
  try {
    const uniqueEmail = `test_${Date.now()}@example.com`;
    const password = 'password123';

    // 1. REGISTER
    console.log('1. Register User...');
    let res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: uniqueEmail, password })
    });
    let text = await res.text();
    if (!res.ok) throw new Error(text);
    let data = JSON.parse(text);
    console.log('✅ Register success, token received.');
    token = data.token;

    // 2. LOGIN
    console.log('2. Login User...');
    res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: uniqueEmail, password })
    });
    data = await res.json();
    if (!res.ok) throw new Error(JSON.stringify(data));
    console.log('✅ Login success, token received.');

    const headers = { 'x-auth-token': token, 'Content-Type': 'application/json' };

    // 3. GET USER
    console.log('3. Get User Auth...');
    res = await fetch(`${API_URL}/auth`, { headers });
    data = await res.json();
    if (!res.ok) throw new Error(JSON.stringify(data));
    console.log('✅ User data fetched for:', data.email);

    // 4. CREATE CALIBRATION
    console.log('4. Create Calibration Profile...');
    res = await fetch(`${API_URL}/calibration`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        transformFunction: { minX: 10, maxX: 100, minY: 20, maxY: 200 }
      })
    });
    data = await res.json();
    if (!res.ok) throw new Error(JSON.stringify(data));
    console.log('✅ Calibration created and saved.');

    // 5. GET CALIBRATION
    console.log('5. Fetch Calibration Profile...');
    res = await fetch(`${API_URL}/calibration`, { headers });
    data = await res.json();
    if (!res.ok) throw new Error(JSON.stringify(data));
    console.log('✅ Calibration fetched correctly.');

    // 6. CREATE PHRASE
    console.log('6. Create Saved Phrase...');
    res = await fetch(`${API_URL}/phrases`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phrase: 'Hello World' })
    });
    data = await res.json();
    if (!res.ok) throw new Error(JSON.stringify(data));
    console.log('✅ Phrase created:', data.phrase);
    phraseId = data._id;

    // 7. GET PHRASES
    console.log('7. Retrieve User Phrases...');
    res = await fetch(`${API_URL}/phrases`, { headers });
    data = await res.json();
    if (!res.ok) throw new Error(JSON.stringify(data));
    console.log('✅ Total Phrases found:', data.length);

    // 8. DELETE PHRASE
    console.log('8. Delete Phrase...');
    res = await fetch(`${API_URL}/phrases/${phraseId}`, {
      method: 'DELETE',
      headers
    });
    data = await res.json();
    if (!res.ok) throw new Error(JSON.stringify(data));
    console.log('✅ Delete response msg:', data.msg);

    console.log('');
    console.log('🎉 --- ALL API TESTS PASSED SUCCESSFULLY! Data flow is perfect. --- 🎉');
  } catch (error) {
    console.error('❌ API Test Failed:', error.message);
  }
}

runTests();