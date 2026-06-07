const https = require('https');
function testQuery(q) {
  https.get('https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&countrycodes=es&q=' + encodeURIComponent(q), {
    headers: { 'User-Agent': 'mytestapp/1.0', 'Accept': 'application/json' }
  }, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => console.log('Query:', q, '\n', JSON.parse(data).map(it => it.display_name).join('\n')));
  });
}
testQuery('03005 Alicante');
testQuery('Avinguda de Salamanca, Alicante');
