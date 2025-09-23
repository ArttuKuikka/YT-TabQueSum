// popup.js


function formatSeconds(sec) {
if (!isFinite(sec) || sec === null) return '--:--';
sec = Math.round(sec);
const h = Math.floor(sec / 3600);
const m = Math.floor((sec % 3600) / 60);
const s = sec % 60;
if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
return `${m}:${String(s).padStart(2,'0')}`;
}


async function getYouTubeTabs() {
return new Promise((resolve) => {
chrome.tabs.query({ url: ["*://*.youtube.com/watch*", "*://youtube.com/watch*"] }, (tabs) => {
resolve(tabs || []);
});
});
}


// This function will be serialized and executed inside the page context.
function extractVideoProgress() {
try {
const v = document.querySelector('video');
if (v && isFinite(v.duration) && v.duration > 0) {
return { duration: v.duration, currentTime: v.currentTime };
}


// fallback: duration only from UI
const ui = document.querySelector('.ytp-time-duration');
const current = document.querySelector('.ytp-time-current');
let durationSec = null;
let currentSec = null;


if (ui && ui.textContent) {
const parts = ui.textContent.trim().split(':').map(Number);
if (parts.every(p => !Number.isNaN(p))) {
durationSec = 0;
for (let i = 0; i < parts.length; i++) durationSec = durationSec * 60 + parts[i];
}
}


if (current && current.textContent) {
const parts = current.textContent.trim().split(':').map(Number);
if (parts.every(p => !Number.isNaN(p))) {
currentSec = 0;
for (let i = 0; i < parts.length; i++) currentSec = currentSec * 60 + parts[i];
}
}


return { duration: durationSec, currentTime: currentSec };
} catch (e) {
return { duration: null, currentTime: null };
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
let watched = 0;
for (const tab of tabs) {
try {
const results = await chrome.scripting.executeScript({
target: { tabId: tab.id },
func: extractVideoProgress,
});


let duration = null;
let current = null;
if (Array.isArray(results)) {
for (const r of results) {
if (r && r.result) {
duration = r.result.duration;
current = r.result.currentTime;
break;
}
}
} else if (results && results.result) {
duration = results.result.duration;
current = results.result.currentTime;
}


const li = document.createElement('li');
li.textContent = `${tab.title || tab.url} — ${duration ? formatSeconds(duration) : 'unknown'} (watched: ${current ? formatSeconds(current) : 'unknown'})`;
listEl.appendChild(li);


if (duration && isFinite(duration)) total += duration;
if (current && isFinite(current)) watched += current;
} catch (err) {
const li = document.createElement('li');
li.textContent = `${tab.title || tab.url} — error`;
listEl.appendChild(li);
console.error('Error extracting from tab', tab, err);
}
}


const totalMinutes = Math.round(total / 60);
const watchedMinutes = Math.round(watched / 60);
const remaining = total - watched;
const remainingMinutes = Math.round(remaining / 60);


totalEl.textContent = `Total: ${formatSeconds(total)} (${totalMinutes} minutes) | Watched: ${formatSeconds(watched)} (${watchedMinutes} minutes) | Remaining: ${formatSeconds(remaining)} (${remainingMinutes} minutes)`;
}


document.getElementById('refresh').addEventListener('click', sumDurations);
window.addEventListener('load', sumDurations);