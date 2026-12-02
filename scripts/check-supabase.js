// Checks that .env.local points at a working Supabase project.
// Run with:  node scripts/check-supabase.js
// It never prints your key.
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env.local');
if (!fs.existsSync(envPath)) {
  console.log('✗ No .env.local file. Copy .env.example to .env.local and fill it in.');
  process.exit(1);
}
const env = Object.fromEntries(
  fs.readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith('#') && line.includes('='))
    .map((line) => {
      const i = line.indexOf('=');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
    }),
);
const url = env.EXPO_PUBLIC_SUPABASE_URL || '';
const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) || url.includes('your-project-ref')) {
  console.log('✗ EXPO_PUBLIC_SUPABASE_URL should look like https://abcdefgh.supabase.co');
  process.exit(1);
}
if (!key || key.includes('your_key_here')) {
  console.log('✗ EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is still empty or the example value.');
  process.exit(1);
}
if (key.startsWith('sb_secret_')) {
  console.log('✗ That is the SECRET key. Use the publishable key (sb_publishable_...) instead, and keep the secret one private.');
  process.exit(1);
}

const base = url.replace(/\/$/, '');

// After the connection works: are the tables, products and photos there yet?
async function checkSetup() {
  const res = await fetch(base + '/rest/v1/products?select=id', {
    headers: { apikey: key, Prefer: 'count=exact', Range: '0-0' },
  });
  if (res.ok) {
    const total = (res.headers.get('content-range') || '').split('/')[1] || '?';
    console.log('✓ Database: products table found, ' + total + ' products for sale');
  } else if (res.status === 404) {
    console.log('… Database: tables not created yet. Run supabase/01_schema.sql in the SQL Editor.');
    return;
  } else {
    console.log('✗ Database: products could not be read (status ' + res.status + ').');
    return;
  }
  const photo = await fetch(base + '/storage/v1/object/public/product-images/p1.jpg', { method: 'HEAD' });
  console.log(photo.ok
    ? '✓ Storage: product photos are uploaded and public'
    : '… Storage: photos not uploaded yet (upload assets/images/products/*.jpg to the product-images bucket).');
}

fetch(base + '/auth/v1/settings', { headers: { apikey: key } })
  .then(async (res) => {
    if (res.ok) {
      console.log('✓ Connected to Supabase project ' + new URL(url).hostname.split('.')[0]);
      console.log('  The URL and publishable key work.');
      await checkSetup();
    } else if (res.status === 401 || res.status === 403) {
      console.log('✗ Supabase answered, but rejected the key (' + res.status + '). Copy the publishable key again.');
      process.exitCode = 1;
    } else {
      console.log('✗ Supabase answered with status ' + res.status + '. Is the project still starting up?');
      process.exitCode = 1;
    }
  })
  .catch((err) => {
    console.log('✗ Could not reach ' + url + ' (' + err.message + '). Check the URL and your internet connection.');
    process.exitCode = 1;
  });
