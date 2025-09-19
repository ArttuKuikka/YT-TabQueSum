// popup.js


function formatSeconds(sec) {
if (!isFinite(sec) || sec === null) return '--:--';
sec = Math.round(sec);
const h = Math.floor(sec / 3600);
const m = Math.floor((sec % 3600) / 60);
const s = sec % 60;
if (h > 0) return `${h}h ${String(m).padStart(2,'0')}m ${String(s).padStart(2,'0')}s`;
return `${m}m ${String(s).padStart(2,'0')}s`;
}


async function getYouTubeTabs() {
return new Promise((resolve) => {
chrome.tabs.query({ url: ["*://*.youtube.com/watch*", "*://youtube.com/watch*"] }, (tabs) => {
resolve(tabs || []);
});
});
}


// This function will be serialized and executed inside the page context.
function extractDurationInSeconds() {
try {
// Try the <video> duration property first
const v = document.querySelector('video');
if (v && isFinite(v.duration) && v.duration > 0) return v.duration;


// Try the player UI duration text like "12:34" or "1:02:03"
const ui = document.querySelector('.ytp-time-duration');
if (ui && ui.textContent) {
const parts = ui.textContent.trim().split(':').map(p => Number(p));
if (parts.every(p => !Number.isNaN(p))) {
let s = 0;
for (let i=0;i<parts.length;i++) s = s*60 + parts[i];
return s;
}
}


// Try meta[itemprop="duration"] which often contains ISO 8601: PT1H2M3S
const meta = document.querySelector('meta[itemprop="duration"]');
if (meta) {
const c = meta.getAttribute('content') || '';
const m = c.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
if (m) return (Number(m[1]||0)*3600 + Number(m[2]||0)*60 + Number(m[3]||0));
}


// Try the JSON config (best-effort, may break if YouTube changes layout)
try {
const ytConfig = window.ytplayer && window.ytplayer.config;
if (ytConfig && ytConfig.args && ytConfig.args.length_seconds) {
const secs = Number(ytConfig.args.length_seconds);
if (isFinite(secs)) return secs;
}
} catch(e){}


return null;
} catch (e) {
return null;
}
}


async function sumDurations() {
const listEl = document.getElementById('list');
const totalEl = document.getElementById('total');
const countEl = document.getElementById('count');
listEl.innerHTML = '';
totalEl.textContent = 'Calculating…';


const tabs = await getYouTubeTabs();
countEl.textContent = `Tabs found: ${tabs.length}`;
if (tabs.length === 0) {
totalEl.textContent = 'No YouTube watch tabs open';
return;
}


let total = 0;
for (const tab of tabs) {
try {
const results = await chrome.scripting.executeScript({
target: { tabId: tab.id },
func: extractDurationInSeconds,
});
// executeScript returns an array of results (one per frame); take first non-null
let secs = null;
if (Array.isArray(results)) {
for (const r of results) {
if (r && r.result != null) { secs = r.result; break; }
}
} else if (results && results.result != null) {
secs = results.result;
}
const li = document.createElement('li');
li.textContent = `${tab.title || tab.url} — ${secs ? formatSeconds(secs) : 'unknown'}`;
listEl.appendChild(li);
if (secs && isFinite(secs)) total += Number(secs);
} catch (err) {
const li = document.createElement('li');
li.textContent = `${tab.title || tab.url} — error`;
listEl.appendChild(li);
console.error('Error extracting from tab', tab, err);
}
}


const totalMinutes = Math.round(total / 60);
totalEl.textContent = `Total: ${formatSeconds(total)} (${totalMinutes} minutes)`;
}


document.getElementById('refresh').addEventListener('click', sumDurations);
window.addEventListener('load', sumDurations);