import fs from 'node:fs';

const kidsHtml = fs.readFileSync('apps/web/kids.html', 'utf-8');
const learnHtml = fs.readFileSync('apps/web/learn.html', 'utf-8');
const landingHtml = fs.readFileSync('apps/web/landing.html', 'utf-8');

console.log('kids.html includes analytics:', /analytics/i.test(kidsHtml));
console.log('learn.html includes analytics:', /analytics/i.test(learnHtml));
console.log('landing.html includes analytics:', /analytics/i.test(landingHtml));

console.log('kids.html includes ads/trackers/external scripts:');
const scripts = [...kidsHtml.matchAll(/<script[^>]*src=["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);
console.log(scripts);
