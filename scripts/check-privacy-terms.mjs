import https from 'node:https';

for (const u of ['https://gamepad.win/privacy.html', 'https://gamepad.win/terms.html']) {
  https.get(u, (res) => {
    console.log(`${u} -> ${res.statusCode} (location: ${res.headers.location || 'none'})`);
  });
}
