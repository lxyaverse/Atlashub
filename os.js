// AtlasHub OS: tabs, lab search, built-in apps and profile.
import { store, findLab, searchLabs, recordOpen } from "./os-data.js";
import { toast } from "./os-dom.js";

// Firebase is only needed for the profile, so it loads when someone opens it (or was signed in last time).
const firebaseConfig = {
    apiKey: "AIzaSyA5tK-Q3dm5IyG68Bdd6j7NXxdGJYJX5cY",
    authDomain: "atlashub.firebaseapp.com",
    projectId: "atlashub",
    storageBucket: "atlashub.firebasestorage.app",
    messagingSenderId: "590467480687",
    appId: "1:590467480687:web:e237f18492dc9d0845a19a"
};
let auth, db, fb;
let firebaseReady = null;
function loadFirebase() {
    if (!firebaseReady) {
        const base = "https://www.gstatic.com/firebasejs/11.6.1/firebase-";
        firebaseReady = Promise.all([import(base + "app.js"), import(base + "auth.js"), import(base + "firestore.js")])
            .then(([appMod, authMod, storeMod]) => {
                fb = { ...authMod, ...storeMod };
                const app = appMod.initializeApp(firebaseConfig);
                auth = fb.getAuth(app);
                db = fb.getFirestore(app);
                fb.onAuthStateChanged(auth, onUser);
            })
            .catch((error) => { firebaseReady = null; throw error; });
    }
    return firebaseReady;
}
const ATLASHUB_APP_ID = "atlashub";

const addressBar = document.getElementById('address-bar');
const homeSearchBar = document.getElementById('home-search-bar');
const homeScreen = document.getElementById('home-screen');
const searchOverlay = document.getElementById('search-overlay');
const searchResults = document.getElementById('search-results');
const crawlerStatus = document.getElementById('crawler-status');
const loadingBar = document.getElementById('loading-bar');
const iframeContainer = document.getElementById('iframe-container');

const HOME_URL = 'atlashubic://home';

// Built-in apps: tab title, icon, the screen that shows the app, and what to do each time it opens.
export const APPS = {
    'atlashubic://labs': { title: 'Lab library', icon: 'fa-flask', screen: 'labs-screen', show: () => window.renderLabs() },
    'atlashubic://calculator': { title: 'Calculator', icon: 'fa-calculator', screen: 'calc-screen', show: () => window.showCalculator() },
    'atlashubic://whiteboard': { title: 'Whiteboard', icon: 'fa-chalkboard', screen: 'board-screen', show: () => window.showWhiteboard() },
    'atlashubic://planner': { title: 'Exam planner', icon: 'fa-list-check', screen: 'planner-screen', show: () => window.renderPlanner() },
    'atlashubic://timer': { title: 'Study timer', icon: 'fa-stopwatch', screen: 'timer-screen' },
    'atlashubic://word': { title: 'Word Processor', icon: 'fa-file-word', screen: 'word-screen' },
    'atlashubic://receipt': { title: 'Receipt Maker', icon: 'fa-file-invoice-dollar', screen: 'receipt-screen', show: showReceipt },
    'atlashubic://timetable': { title: 'Timetable', icon: 'fa-calendar-alt', screen: 'timetable-screen', show: showTimetable },
    'atlashubic://google': { title: 'Google Search', icon: 'fa-google', screen: 'google-screen' },
};
const nativeScreens = [homeScreen, ...Object.values(APPS).map(app => document.getElementById(app.screen))];

function showReceipt() {
    setTimeout(initSignatureCanvas, 100);
    if (document.querySelectorAll('#receipt-items-body tr').length === 0) window.addReceiptItem();
}

function showTimetable() {
    if (document.querySelectorAll('#timetable-body tr').length === 0 && !window.loadTimetable()) {
        window.addTimetableRow();
        window.addTimetableRow();
        window.addTimetableRow();
    }
}

let tabs = [];
let activeTabId = null;

// ---- NATIVE APPS LOGIC ---- //

// Google Search Launcher
window.executeGoogleSearch = function() {
    const input = document.getElementById('google-internal-search');
    const query = input.value.trim();
    if (query) {
        window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');
        input.value = ''; // clear after search
    } else {
        window.open('https://www.google.com', '_blank');
    }
};

// 1. Word Processor
window.insertWordTable = function() {
    const rows = prompt("Number of rows?", "3") || 3;
    const cols = prompt("Number of columns?", "3") || 3;
    let html = `<table class="w-full border-collapse border-4 border-gray-900 my-4 text-left"><tbody>`;
    for(let i=0; i<rows; i++){
        html += '<tr>';
        for(let j=0; j<cols; j++) html += `<td class="border-2 border-gray-900 p-3 min-w-[50px]"><br></td>`;
        html += '</tr>';
    }
    html += '</tbody></table><p><br></p>';
    document.execCommand('insertHTML', false, html);
};

window.downloadWordDoc = function() {
    const content = document.getElementById('word-editor').innerHTML;
    const blob = new Blob(['\ufeff', `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"></head><body>${content}</body></html>`], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AtlasHub_Document.doc';
    a.click();
};

// 2. Receipt Maker
window.updateReceiptLogo = function(url) {
    const img = document.getElementById('receipt-logo');
    if (url.trim() !== '') { img.src = url; img.classList.remove('hidden'); }
    else { img.classList.add('hidden'); }
};

window.addReceiptItem = function() {
    const tbody = document.getElementById('receipt-items-body');
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td class="border-2 border-t-0 border-l-0 border-gray-900 p-2"><input type="text" class="w-full outline-none bg-transparent hover:bg-yellow-50 focus:bg-yellow-100 p-2" placeholder="Enter item description..."></td>
        <td class="border-2 border-t-0 border-gray-900 p-2"><input type="number" class="w-full outline-none bg-transparent hover:bg-yellow-50 focus:bg-yellow-100 p-2 text-center receipt-qty" value="1" min="1" oninput="window.calcReceiptTotal()"></td>
        <td class="border-2 border-t-0 border-gray-900 p-2"><input type="number" class="w-full outline-none bg-transparent hover:bg-yellow-50 focus:bg-yellow-100 p-2 text-right receipt-price" value="0" min="0" oninput="window.calcReceiptTotal()"></td>
        <td class="border-2 border-t-0 border-r-0 border-gray-900 p-2 text-right receipt-line-total p-4">${store.get("currency", "₹")}0.00</td>
        <td class="text-center no-print"><button onclick="this.parentElement.parentElement.remove(); window.calcReceiptTotal();" class="text-red-500 hover:text-red-700 w-8 h-8 rounded-full hover:bg-red-100 transition-colors"><i class="fas fa-trash"></i></button></td>
    `;
    tbody.appendChild(tr);
};

window.calcReceiptTotal = function() {
    let total = 0;
    document.querySelectorAll('#receipt-items-body tr').forEach(tr => {
        const qty = parseFloat(tr.querySelector('.receipt-qty').value) || 0;
        const price = parseFloat(tr.querySelector('.receipt-price').value) || 0;
        const sub = qty * price;
        tr.querySelector('.receipt-line-total').innerText = store.get('currency', '₹') + sub.toFixed(2);
        total += sub;
    });
    document.getElementById('receipt-subtotal').innerText = store.get('currency', '₹') + total.toFixed(2);
    document.getElementById('receipt-grand-total').innerText = store.get('currency', '₹') + total.toFixed(2);
};

// Signature Canvas
let signCanvas, signCtx, isDrawing = false;
function initSignatureCanvas() {
    signCanvas = document.getElementById('sign-canvas');
    if(signCanvas.dataset.init) return;
    signCanvas.dataset.init = "true";
    signCtx = signCanvas.getContext('2d');
    signCtx.lineWidth = 3;
    signCtx.lineCap = "round";
    signCtx.strokeStyle = "#111827";

    const getPos = (e) => {
        const rect = signCanvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const startPos = (e) => { isDrawing = true; const {x,y} = getPos(e); signCtx.beginPath(); signCtx.moveTo(x,y); e.preventDefault(); };
    const draw = (e) => { if(!isDrawing) return; const {x,y} = getPos(e); signCtx.lineTo(x,y); signCtx.stroke(); e.preventDefault(); };
    const stopPos = () => { isDrawing = false; signCtx.closePath(); };

    signCanvas.addEventListener('mousedown', startPos);
    signCanvas.addEventListener('mousemove', draw);
    signCanvas.addEventListener('mouseup', stopPos);
    signCanvas.addEventListener('mouseout', stopPos);
    signCanvas.addEventListener('touchstart', startPos, {passive: false});
    signCanvas.addEventListener('touchmove', draw, {passive: false});
    signCanvas.addEventListener('touchend', stopPos);
}

window.clearSignature = function() {
    if(signCtx && signCanvas) signCtx.clearRect(0, 0, signCanvas.width, signCanvas.height);
};

// 3. Timetable Maker
window.addTimetableRow = function() {
    const tbody = document.getElementById('timetable-body');
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td class="border-4 border-gray-900 p-0 bg-gray-100"><input type="text" class="w-full h-full p-4 text-center bg-transparent outline-none uppercase font-black" value="00:00"></td>
        <td class="border-4 border-gray-900 p-0"><div contenteditable="true" class="w-full h-full p-4 min-h-[60px] outline-none focus:bg-blue-50"></div></td>
        <td class="border-4 border-gray-900 p-0"><div contenteditable="true" class="w-full h-full p-4 min-h-[60px] outline-none focus:bg-blue-50"></div></td>
        <td class="border-4 border-gray-900 p-0"><div contenteditable="true" class="w-full h-full p-4 min-h-[60px] outline-none focus:bg-blue-50"></div></td>
        <td class="border-4 border-gray-900 p-0"><div contenteditable="true" class="w-full h-full p-4 min-h-[60px] outline-none focus:bg-blue-50"></div></td>
        <td class="border-4 border-gray-900 p-0"><div contenteditable="true" class="w-full h-full p-4 min-h-[60px] outline-none focus:bg-blue-50"></div></td>
        <td class="text-center no-print"><button onclick="this.parentElement.parentElement.remove();" class="text-red-500 hover:text-red-700 w-8 h-8 rounded-full hover:bg-red-100 transition-colors"><i class="fas fa-trash"></i></button></td>
    `;
    tbody.appendChild(tr);
};

// Generic OS Print Exporter
window.printAppArea = function(elementId) {
    const elem = document.getElementById(elementId);
    const clone = elem.cloneNode(true);
    
    // Handle canvas for receipt
    if(elementId === 'receipt-content') {
        const canvas = document.getElementById('sign-canvas');
        const dataUrl = canvas.toDataURL();
        const img = document.createElement('img');
        img.src = dataUrl;
        img.style.maxHeight = '100px';
        img.style.borderBottom = '4px solid #111827';
        
        const canvasClone = clone.querySelector('#sign-canvas');
        canvasClone.parentNode.replaceChild(img, canvasClone);
    }

    // Convert inputs/textareas to div text for clean printing
    clone.querySelectorAll('input:not([type="checkbox"]), textarea').forEach(input => {
        const span = document.createElement('div');
        span.textContent = input.value;
        span.style.whiteSpace = 'pre-wrap';
        span.className = input.className;
        input.parentNode.replaceChild(span, input);
    });

    const win = window.open('', '', 'width=1000,height=800');
    win.document.write(`
        <html><head><title>Export</title>
        <link href="${new URL('os.css', location.href)}" rel="stylesheet">
        <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet">
        <style>
            body { font-family: monospace; padding: 40px; background: white; }
            .no-print { display: none !important; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        </style>
        </head><body onload="setTimeout(()=>{window.print(); window.close();}, 800)">
        ${clone.outerHTML}
        </body></html>
    `);
    win.document.close();
};

// ---- CORE OS TABS AND NAVIGATION ---- //

function triggerLoadAnimation() {
    loadingBar.classList.remove('loading-active');
    void loadingBar.offsetWidth; 
    loadingBar.classList.add('loading-active');
}

function generateId() { return 'tab-' + Math.random().toString(36).substr(2, 9); }

window.createNewTab = function(url = HOME_URL) {
    recordOpen(url);
    const tab = {
        id: generateId(),
        url: url,
        title: url === HOME_URL ? 'New Tab' : getDomain(url),
        history: [url],
        historyIndex: 0,
        iframe: null
    };
    tabs.push(tab);
    window.switchTab(tab.id);
};

function getDomain(url) {
    if (APPS[url]) return APPS[url].title;
    if (url.startsWith('chapters.html')) return 'NCERT chapters';
    if (url.startsWith('medicof all.html')) return 'Medical labs';
    if (findLab(url)) return findLab(url).title;
    try {
        if (url.includes('netlify.app')) return 'AtlasHub Lab';
        if (!url.startsWith('http') && url.includes('.html')) return url.replace(/\.html.*$/, '');
        return new URL(url).hostname.replace('www.', '');
    } catch (e) { return url; }
}

window.renderTabs = function() {
    const container = document.getElementById('tabs-container');
    container.innerHTML = '';
    
    tabs.forEach(tab => {
        const isActive = tab.id === activeTabId;
        const tabEl = document.createElement('div');
        
        const activeClasses = 'bg-white border-2 border-gray-900 border-b-0 relative z-10 before:absolute before:-bottom-1 before:left-0 before:right-0 before:h-1.5 before:bg-white text-gray-900 font-bold';
        const inactiveClasses = 'bg-gray-300 border-2 border-transparent border-b-gray-900 text-gray-600 hover:bg-gray-400 font-medium';
        
        tabEl.className = `group flex items-center justify-between px-3 py-2 min-w-[150px] max-w-[220px] cursor-pointer transition-colors text-sm ${isActive ? activeClasses : inactiveClasses}`;
        tabEl.onclick = () => window.switchTab(tab.id);
        tabEl.onmousedown = (e) => { if (e.button === 1) e.preventDefault(); }; // no auto-scroll on middle-click
        tabEl.onauxclick = (e) => { if (e.button === 1) window.closeTab(e, tab.id); };

        let iconClass = 'fa-globe text-gray-400';
        if (tab.url === HOME_URL) iconClass = 'fa-house text-blue-400';
        else if (tab.url === 'atlashubic://google') iconClass = 'fa-google text-blue-500';
        else if (APPS[tab.url]) iconClass = APPS[tab.url].icon + ' text-green-600';
        else if (findLab(tab.url)) iconClass = 'fa-flask text-orange-500';
        else if (tab.url.includes('netlify.app')) iconClass = 'fa-microscope text-blue-500';

        tabEl.innerHTML = `
            <div class="flex items-center gap-2 truncate pointer-events-none">
                <i class="${iconClass.startsWith('fa-google') ? 'fab' : 'fas'} ${iconClass} text-xs"></i>
                <span class="tab-title truncate font-medium"></span>
            </div>
            <button onclick="window.closeTab(event, '${tab.id}')" aria-label="Close tab" class="opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-gray-300 rounded-md w-5 h-5 flex items-center justify-center transition-all text-gray-500">
                <i class="fas fa-times text-[10px]"></i>
            </button>
        `;
        tabEl.querySelector('.tab-title').textContent = tab.title;
        tabEl.title = tab.title;
        container.appendChild(tabEl);
        if (isActive) tabEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
};

window.switchTab = function(id) {
    activeTabId = id;
    const tab = tabs.find(t => t.id === id);
    if (!tab) return;

    window.renderTabs();
    searchOverlay.classList.add('hidden'); 

    // Hide all native screens and iframes first
    nativeScreens.forEach(s => s.classList.add('hidden'));
    Array.from(iframeContainer.children).forEach(f => f.classList.add('hidden'));

    crawlerRun++; // drop any search still in progress
    window.updateToolbar(tab);
    saveSession();

    // Show appropriate content
    addressBar.value = tab.url === HOME_URL ? '' : tab.url;

    const app = APPS[tab.url];
    if (tab.url === HOME_URL) {
        homeScreen.classList.remove('hidden');
        homeSearchBar.value = '';
        window.renderHome();
    } else if (app) {
        const screen = document.getElementById(app.screen);
        screen.classList.remove('hidden');
        screen.classList.add('flex');
        if (app.show) app.show();
    } else {
        if (!tab.iframe) {
            const iframe = document.createElement('iframe');
            iframe.className = 'w-full h-full border-none absolute inset-0 bg-white';
            iframe.title = tab.title;
            iframe.allow = 'fullscreen; autoplay';
            iframe.addEventListener('load', () => followFrame(tab, iframe));
            iframe.src = tab.url;
            tab.frameUrl = tab.url;
            iframeContainer.appendChild(iframe);
            tab.iframe = iframe;
        }
        if (tab.frameUrl !== tab.url) { tab.iframe.src = tab.url; tab.frameUrl = tab.url; }
        tab.iframe.classList.remove('hidden');
    }
};

// Closed tabs, newest last, so Alt+Shift+T can bring them back with their Back history.
const closedTabs = [];
function forgetTab(tab) {
    if (tab.iframe) tab.iframe.remove();
    if (tab.url === HOME_URL) return;
    closedTabs.push({ url: tab.url, history: tab.history, historyIndex: tab.historyIndex });
    if (closedTabs.length > 20) closedTabs.shift();
}

window.reopenClosedTab = function() {
    const last = closedTabs.pop();
    if (!last) { toast('No closed tabs to reopen.'); return; }
    const tab = { id: generateId(), url: last.url, title: getDomain(last.url), history: last.history, historyIndex: last.historyIndex, iframe: null };
    tabs.push(tab);
    window.switchTab(tab.id);
};

window.closeTab = function(e, id) {
    if (e) e.stopPropagation();
    id = id || activeTabId;
    if (tabs.length === 1) {
        forgetTab(tabs[0]);
        tabs = [];
        window.createNewTab();
        return;
    }
    const tabIndex = tabs.findIndex(t => t.id === id);
    const tab = tabs[tabIndex];
    forgetTab(tab);
    tabs.splice(tabIndex, 1);
    if (activeTabId === id) {
        const newIndex = Math.max(0, tabIndex - 1);
        window.switchTab(tabs[newIndex].id);
    } else {
        window.renderTabs();
    }
};

addressBar.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') {
        e.preventDefault();
        if(this.value.trim() === '') window.loadWebPage(HOME_URL);
        else processInput(this.value.trim());
        this.blur();
    }
});

homeSearchBar.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') {
        e.preventDefault();
        if(this.value.trim() !== '') {
            addressBar.value = this.value.trim();
            processInput(this.value.trim());
        }
        this.blur();
    }
});

function processInput(input) {
    triggerLoadAnimation();
    const urlPattern = /^(https?:\/\/)?([\w.-]+)\.([a-z]{2,6}\.?)(\/[\w.-]*)*\/?$/i;
    if (input.startsWith('atlashubic://') || findLab(input)) {
        window.loadWebPage(input);
    } else if (urlPattern.test(input) || input.startsWith('http')) {
        let finalUrl = input.startsWith('http') ? input : 'https://' + input;
        window.loadWebPage(finalUrl);
    } else {
        executeCrawler(input);
    }
}
window.searchFor = processInput;

window.loadWebPage = function(url) {
    const tab = tabs.find(t => t.id === activeTabId);
    if (!tab) return;
    recordOpen(url);
    tab.url = url;
    tab.title = url === HOME_URL ? 'New Tab' : getDomain(url);
    if (tab.history[tab.historyIndex] !== url) {
        tab.history = tab.history.slice(0, tab.historyIndex + 1);
        tab.history.push(url);
        tab.historyIndex++;
    }
    window.switchTab(activeTabId);
};

window.goBack = function() {
    const tab = tabs.find(t => t.id === activeTabId);
    if (tab && tab.historyIndex > 0) {
        tab.historyIndex--;
        triggerLoadAnimation();
        tab.url = tab.history[tab.historyIndex];
        tab.title = tab.url === HOME_URL ? 'New Tab' : getDomain(tab.url);
        window.switchTab(activeTabId);
    }
};

window.goForward = function() {
    const tab = tabs.find(t => t.id === activeTabId);
    if (tab && tab.historyIndex < tab.history.length - 1) {
        tab.historyIndex++;
        triggerLoadAnimation();
        tab.url = tab.history[tab.historyIndex];
        tab.title = tab.url === HOME_URL ? 'New Tab' : getDomain(tab.url);
        window.switchTab(activeTabId);
    }
};

window.reloadPage = function() {
    triggerLoadAnimation();
    if(!searchOverlay.classList.contains('hidden')) {
        executeCrawler(addressBar.value);
    } else {
        const tab = tabs.find(t => t.id === activeTabId);
        if(tab && tab.iframe && tab.url !== HOME_URL && !tab.url.startsWith('atlashubic://')) tab.iframe.src = tab.iframe.src;
    }
};

window.goHome = function() {
    triggerLoadAnimation();
    window.loadWebPage(HOME_URL);
};

let crawlerRun = 0;

function resultCard(title, url, tag, text) {
    const card = document.createElement('button');
    card.className = 'block w-full text-left bg-white p-5 border-4 border-gray-900 shadow-[6px_6px_0_0_rgba(17,24,39,1)] hover:shadow-[2px_2px_0_0_rgba(17,24,39,1)] hover:translate-y-[4px] hover:translate-x-[4px] transition-all duration-150';
    const label = document.createElement('span');
    label.className = 'text-xs font-bold text-blue-700';
    label.textContent = tag;
    const heading = document.createElement('span');
    heading.className = 'block text-xl font-bold text-gray-900';
    heading.textContent = title;
    card.append(label, heading);
    if (text) {
        const p = document.createElement('span');
        p.className = 'block text-gray-700 text-sm mt-1';
        p.textContent = text;
        card.append(p);
    }
    card.onclick = () => window.loadWebPage(url);
    return card;
}

// Labs come first and appear at once; Wikipedia articles follow when they arrive.
async function executeCrawler(query) {
    const run = ++crawlerRun;
    const tab = tabs.find(t => t.id === activeTabId);
    if (tab && tab.iframe) tab.iframe.classList.add('hidden');
    nativeScreens.forEach(s => s.classList.add('hidden'));
    searchOverlay.classList.remove('hidden');
    searchOverlay.classList.add('flex');
    addressBar.value = query;

    const found = searchLabs(query).slice(0, 12);
    searchResults.replaceChildren(...found.map(lab => resultCard(lab.title, lab.page, lab.category + ' lab')));
    const labText = `${found.length} ${found.length === 1 ? 'lab' : 'labs'}`;
    crawlerStatus.classList.add('typing-cursor');
    crawlerStatus.textContent = `${labText} for "${query}". Searching Wikipedia...`;

    let articles = [];
    let failed = false;
    try {
        const response = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&utf8=&format=json&origin=*`);
        articles = (await response.json()).query.search;
    } catch (error) { failed = true; }
    if (run !== crawlerRun) return;

    crawlerStatus.classList.remove('typing-cursor');
    crawlerStatus.textContent = failed
        ? `${labText} for "${query}". Wikipedia could not be reached.`
        : `${labText} and ${articles.length} Wikipedia ${articles.length === 1 ? 'article' : 'articles'} for "${query}".`;
    articles.forEach(a => {
        const text = new DOMParser().parseFromString(a.snippet, 'text/html').body.textContent + '...';
        searchResults.append(resultCard(a.title, `https://en.wikipedia.org/wiki/${encodeURIComponent(a.title)}`, 'Wikipedia', text));
    });
}

// When a link inside a lab or the chapter list moves the frame, keep the tab title, address and Back button in step.
function followFrame(tab, iframe) {
    let page;
    try {
        const loc = iframe.contentWindow.location;
        if (loc.origin !== location.origin || !/\.html$/.test(loc.pathname)) return;
        page = decodeURIComponent(loc.pathname.split('/').pop()) + loc.search;
        iframe.contentWindow.addEventListener('keydown', onShortcut);
    } catch (e) { return; } // another site: the browser does not let us look
    if (page === tab.url || page === decodeURI(tab.url)) return;
    recordOpen(page);
    tab.url = tab.frameUrl = page;
    tab.title = getDomain(page);
    tab.history = tab.history.slice(0, tab.historyIndex + 1).concat(page);
    tab.historyIndex++;
    window.renderTabs();
    saveSession();
    if (tab.id === activeTabId) { addressBar.value = page; window.updateToolbar(tab); }
}

function saveSession() {
    store.set('session', { urls: tabs.map(t => t.url), active: tabs.findIndex(t => t.id === activeTabId) });
}

// --- DASHBOARD & AUTH LOGIC ---
const dashboardModal = document.getElementById('dashboard-modal');
const authView = document.getElementById('auth-view');
const dashboardView = document.getElementById('dashboard-view');
const authTitle = document.getElementById('auth-title');
const authSwitchText = document.getElementById('auth-switch-text');
const authUsername = document.getElementById('auth-username');
const displayUsername = document.getElementById('display-username');
const pfpImage = document.getElementById('user-pfp');
const authError = document.getElementById('auth-error');
const authBtnText = document.getElementById('auth-btn-text');

const registerFields = document.getElementById('register-fields');
const authPfpPreview = document.getElementById('auth-pfp-preview');
const authPfpIcon = document.getElementById('auth-pfp-icon');
const authDisplayName = document.getElementById('auth-display-name');
const toolbarProfileContainer = document.getElementById('toolbar-profile-container');
const toolbarPfp = document.getElementById('toolbar-pfp');

let isRegistering = false;
let currentUser = null;
let unsubscribeDoc = null;
let authCustomPfpBase64 = null;

function onUser(user) {
    store.set("signedIn", !!user);
    if (user) {
        currentUser = user;
        authView.classList.add('hidden');
        dashboardView.classList.remove('hidden');
        authError.classList.add('hidden');
        toolbarProfileContainer.classList.remove('hidden'); // Show in toolbar
        loadUserData();
    } else {
        currentUser = null;
        authView.classList.remove('hidden');
        dashboardView.classList.add('hidden');
        toolbarProfileContainer.classList.add('hidden'); // Hide from toolbar
        displayUsername.textContent = "Loading...";
        if (unsubscribeDoc) { unsubscribeDoc(); unsubscribeDoc = null; }
    }
}

async function loadUserData() {
    if (!currentUser) return;
    const profileRef = fb.doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', currentUser.uid, 'profile', 'main');
    unsubscribeDoc = fb.onSnapshot(profileRef, (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            
            // Prevent overwriting text if the user is currently typing in those fields
            if (document.activeElement !== document.getElementById('display-username')) {
                displayUsername.textContent = data.username || "User";
            }
            if (document.activeElement !== document.getElementById('user-bio')) {
                document.getElementById('user-bio').value = data.bio || "";
            }
            
            const userImageUrl = data.pfp || `https://api.dicebear.com/7.x/bottts/svg?seed=${data.username || 'atlashubic'}`;
            pfpImage.src = userImageUrl;
            toolbarPfp.src = userImageUrl; // Sync with toolbar
        }
    });
}

window.openDashboard = function() {
    dashboardModal.classList.remove('hidden');
    dashboardModal.classList.add('flex');
    window.renderDashboard();
    loadFirebase().catch(() => {});
    
    if (currentUser) {
        authView.classList.add('hidden');
        dashboardView.classList.remove('hidden');
    } else {
        authView.classList.remove('hidden');
        dashboardView.classList.add('hidden');
        // Reset auth fields
        authCustomPfpBase64 = null;
        authPfpPreview.classList.add('hidden');
        authPfpIcon.classList.remove('hidden');
        authDisplayName.value = "";
    }
};

window.closeDashboard = function() {
    dashboardModal.classList.add('hidden');
    dashboardModal.classList.remove('flex');
};

window.toggleAuthMode = function() {
    isRegistering = !isRegistering;
    authError.classList.add('hidden');
    if (isRegistering) {
        authTitle.textContent = "Register Identity";
        authSwitchText.textContent = "Existing User? System Login";
        registerFields.classList.remove('hidden');
        registerFields.classList.add('flex');
    } else {
        authTitle.textContent = "System Login";
        authSwitchText.textContent = "New User? Register Identity";
        registerFields.classList.add('hidden');
        registerFields.classList.remove('flex');
    }
};

window.previewAuthPFP = function(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            authCustomPfpBase64 = e.target.result;
            authPfpPreview.src = authCustomPfpBase64;
            authPfpPreview.classList.remove('hidden');
            authPfpIcon.classList.add('hidden');
        }
        reader.readAsDataURL(file);
    }
};

function showAuthError(msg) {
    authError.textContent = msg;
    authError.classList.remove('hidden');
    authBtnText.textContent = "START";
}

window.handleAuth = async function() {
    try { await loadFirebase(); } catch (e) { showAuthError("Could not reach the login service. Check your connection."); return; }
    const rawUsername = authUsername.value.trim();
    const password = document.getElementById('auth-password').value;
    const displayName = authDisplayName.value.trim() || rawUsername; // Use provided name or default to username
    
    authError.classList.add('hidden');

    if (!rawUsername || !password) {
        showAuthError("ERROR: Username and Password required.");
        return;
    }
    if (password.length < 6) {
        showAuthError("ERROR: Password must be at least 6 characters.");
        return;
    }

    const email = rawUsername.toLowerCase().replace(/[^a-z0-9]/g, '') + "@atlashub.os";
    authBtnText.textContent = "PROCESSING...";

    try {
        if (isRegistering) {
            const cred = await fb.createUserWithEmailAndPassword(auth, email, password);
            const finalPfp = authCustomPfpBase64 || `https://api.dicebear.com/7.x/bottts/svg?seed=${rawUsername}`;
            await fb.setDoc(fb.doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', cred.user.uid, 'profile', 'main'), {
                username: displayName,
                bio: "",
                pfp: finalPfp,
                streak: 1,
                createdAt: new Date().toISOString()
            });
        } else {
            await fb.signInWithEmailAndPassword(auth, email, password);
        }
        authUsername.value = "";
        document.getElementById('auth-password').value = "";
        authDisplayName.value = "";
    } catch (error) {
        if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found') {
            showAuthError("ERROR: Incorrect username or password.");
        } else if (error.code === 'auth/email-already-in-use') {
            showAuthError("ERROR: Username already taken. Please Login.");
        } else {
            showAuthError("AUTH FAILED: " + error.message);
        }
    }
    authBtnText.textContent = "START";
};

window.handleLogout = async function() {
    try { await fb.signOut(auth); } 
    catch (error) { console.error("Logout Error", error); }
};

window.saveBio = async function() {
    if (!currentUser) return;
    const bio = document.getElementById('user-bio').value;
    const profileRef = fb.doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', currentUser.uid, 'profile', 'main');
    await fb.setDoc(profileRef, { bio }, { merge: true });
};

window.saveUsername = async function() {
    if (!currentUser) return;
    const newUsername = document.getElementById('display-username').innerText.trim();
    if (!newUsername) return; 
    const profileRef = fb.doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', currentUser.uid, 'profile', 'main');
    await fb.setDoc(profileRef, { username: newUsername }, { merge: true });
};

window.previewPFP = function(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = async function(e) {
            pfpImage.src = e.target.result;
            if (currentUser) {
                const profileRef = fb.doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', currentUser.uid, 'profile', 'main');
                await fb.setDoc(profileRef, { pfp: e.target.result }, { merge: true });
            }
        }
        reader.readAsDataURL(file);
    }
};

function onShortcut(e) {
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]');
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') {
        e.preventDefault();
        window.openPalette();
        return;
    }
    if (e.key === '/' && !typing && e.view === window) {
        e.preventDefault();
        (homeScreen.classList.contains('hidden') ? addressBar : homeSearchBar).focus();
        return;
    }
    if (e.key === 'Escape') { window.closeSettings(); window.closePalette(); }
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'KeyT') { e.preventDefault(); if (e.shiftKey) window.reopenClosedTab(); else window.createNewTab(); }
    else if (e.code === 'KeyW') { e.preventDefault(); window.closeTab(e, activeTabId); }
    else if (/^Digit[1-9]$/.test(e.code)) {
        const tab = tabs[Number(e.code.slice(5)) - 1];
        if (tab) { e.preventDefault(); window.switchTab(tab.id); }
    }
}
document.addEventListener('keydown', onShortcut);

window.currentTab = () => tabs.find(t => t.id === activeTabId);

// Restore the last session, or start on the home screen.
export function boot() {
    const session = store.get('session', null);
    if (store.get('restore', true) && session && session.urls.length) {
        tabs = session.urls.slice(0, 20).map(url => ({
            id: generateId(), url, title: url === HOME_URL ? 'New Tab' : getDomain(url), history: [url], historyIndex: 0, iframe: null
        }));
        window.switchTab((tabs[session.active] || tabs[0]).id); // the other tabs load when they are opened
    } else {
        window.createNewTab();
    }
    if (store.get('signedIn', false)) loadFirebase().catch(() => {});
}
