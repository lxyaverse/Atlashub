import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyA5tK-Q3dm5IyG68Bdd6j7NXxdGJYJX5cY",
    authDomain: "atlashub.firebaseapp.com",
    projectId: "atlashub",
    storageBucket: "atlashub.firebasestorage.app",
    messagingSenderId: "590467480687",
    appId: "1:590467480687:web:e237f18492dc9d0845a19a"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const ATLASHUB_APP_ID = "atlashub";

const addressBar = document.getElementById('address-bar');
const homeSearchBar = document.getElementById('home-search-bar');
const homeScreen = document.getElementById('home-screen');
const searchOverlay = document.getElementById('search-overlay');
const searchResults = document.getElementById('search-results');
const crawlerStatus = document.getElementById('crawler-status');
const loadingBar = document.getElementById('loading-bar');
const iframeContainer = document.getElementById('iframe-container');

// NATIVE APP DOM ELEMENTS
const wordScreen = document.getElementById('word-screen');
const receiptScreen = document.getElementById('receipt-screen');
const timetableScreen = document.getElementById('timetable-screen');
const googleScreen = document.getElementById('google-screen');
const nativeScreens = [homeScreen, wordScreen, receiptScreen, timetableScreen, googleScreen];

const HOME_URL = 'atlashubic://home';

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
        <td class="border-2 border-t-0 border-r-0 border-gray-900 p-2 text-right receipt-line-total p-4">$0.00</td>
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
        tr.querySelector('.receipt-line-total').innerText = '$' + sub.toFixed(2);
        total += sub;
    });
    document.getElementById('receipt-subtotal').innerText = '$' + total.toFixed(2);
    document.getElementById('receipt-grand-total').innerText = '$' + total.toFixed(2);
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
        span.innerHTML = input.value.replace(/\n/g, '<br>');
        span.className = input.className;
        input.parentNode.replaceChild(span, input);
    });

    const win = window.open('', '', 'width=1000,height=800');
    win.document.write(`
        <html><head><title>Export</title>
        <script src="https://cdn.tailwindcss.com"><\/script>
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
    if (url === 'atlashubic://word') return 'Word Processor';
    if (url === 'atlashubic://receipt') return 'Receipt Maker';
    if (url === 'atlashubic://timetable') return 'Timetable';
    if (url === 'atlashubic://google') return 'Google Search';
    try {
        if (url.includes('netlify.app')) return 'AtlasHub Lab';
        if (!url.startsWith('http') && url.includes('.html')) return url.replace('.html', '').toUpperCase();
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
        
        let iconClass = 'fa-globe text-gray-400';
        if (tab.url === HOME_URL) iconClass = 'fa-house text-blue-400';
        else if (tab.url === 'atlashubic://google' || tab.url.includes('google.com')) iconClass = 'fa-google text-blue-500';
        else if (tab.url.startsWith('atlashubic://')) iconClass = 'fa-laptop-code text-green-500';
        else if (tab.url.includes('netlify.app')) iconClass = 'fa-microscope text-blue-500';

        tabEl.innerHTML = `
            <div class="flex items-center gap-2 truncate pointer-events-none">
                <i class="fab ${iconClass} text-xs"></i>
                <span class="truncate font-medium">${tab.title}</span>
            </div>
            <button onclick="window.closeTab(event, '${tab.id}')" class="opacity-0 group-hover:opacity-100 hover:bg-gray-300 rounded-md w-5 h-5 flex items-center justify-center transition-all text-gray-500">
                <i class="fas fa-times text-[10px]"></i>
            </button>
        `;
        container.appendChild(tabEl);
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

    // Show appropriate content
    addressBar.value = tab.url === HOME_URL ? '' : tab.url;

    if (tab.url === HOME_URL) {
        homeScreen.classList.remove('hidden');
        homeSearchBar.value = '';
    } else if (tab.url === 'atlashubic://google') {
        googleScreen.classList.remove('hidden');
        googleScreen.classList.add('flex');
    } else if (tab.url === 'atlashubic://word') {
        wordScreen.classList.remove('hidden');
        wordScreen.classList.add('flex');
    } else if (tab.url === 'atlashubic://receipt') {
        receiptScreen.classList.remove('hidden');
        receiptScreen.classList.add('flex');
        setTimeout(initSignatureCanvas, 100);
        if(document.querySelectorAll('#receipt-items-body tr').length === 0) window.addReceiptItem();
    } else if (tab.url === 'atlashubic://timetable') {
        timetableScreen.classList.remove('hidden');
        timetableScreen.classList.add('flex');
        if(document.querySelectorAll('#timetable-body tr').length === 0) {
            window.addTimetableRow();
            window.addTimetableRow();
            window.addTimetableRow();
        }
    } else {
        if (!tab.iframe) {
            const iframe = document.createElement('iframe');
            iframe.className = 'w-full h-full border-none absolute inset-0 bg-white';
            iframe.src = tab.url;
            iframeContainer.appendChild(iframe);
            tab.iframe = iframe;
        }
        tab.iframe.classList.remove('hidden');
    }
};

window.closeTab = function(e, id) {
    e.stopPropagation(); 
    if (tabs.length === 1) {
        const tab = tabs[0];
        if (tab.iframe) tab.iframe.remove();
        tabs = [];
        window.createNewTab();
        return;
    }
    const tabIndex = tabs.findIndex(t => t.id === id);
    const tab = tabs[tabIndex];
    if (tab.iframe) tab.iframe.remove();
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
    if (input.startsWith('atlashubic://')) {
        window.loadWebPage(input);
    } else if (urlPattern.test(input) || input.startsWith('http')) {
        let finalUrl = input.startsWith('http') ? input : 'https://' + input;
        window.loadWebPage(finalUrl);
    } else {
        executeCrawler(input);
    }
}

window.loadWebPage = function(url) {
    const tab = tabs.find(t => t.id === activeTabId);
    if (!tab) return;
    tab.url = url;
    tab.title = url === HOME_URL ? 'New Tab' : getDomain(url);
    if (tab.history[tab.historyIndex] !== url) {
        tab.history = tab.history.slice(0, tab.historyIndex + 1);
        tab.history.push(url);
        tab.historyIndex++;
    }
    if (tab.iframe && url !== HOME_URL && !url.startsWith('atlashubic://')) tab.iframe.src = url;
    window.switchTab(activeTabId);
};

window.goBack = function() {
    const tab = tabs.find(t => t.id === activeTabId);
    if (tab && tab.historyIndex > 0) {
        tab.historyIndex--;
        triggerLoadAnimation();
        tab.url = tab.history[tab.historyIndex];
        tab.title = tab.url === HOME_URL ? 'New Tab' : getDomain(tab.url);
        if(tab.iframe && tab.url !== HOME_URL && !tab.url.startsWith('atlashubic://')) tab.iframe.src = tab.url;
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
        if(tab.iframe && tab.url !== HOME_URL && !tab.url.startsWith('atlashubic://')) tab.iframe.src = tab.url;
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

async function executeCrawler(query) {
    const tab = tabs.find(t => t.id === activeTabId);
    if (tab && tab.iframe) tab.iframe.classList.add('hidden');
    nativeScreens.forEach(s => s.classList.add('hidden')); 
    searchOverlay.classList.remove('hidden'); 
    
    addressBar.value = query;
    searchResults.innerHTML = '';
    crawlerStatus.textContent = `Deploying crawler nodes for: "${query}"...`;
    setTimeout(() => { crawlerStatus.textContent = `Indexing global databases for: "${query}"...`; }, 600);

    try {
        const response = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&utf8=&format=json&origin=*`);
        const data = await response.json();
        setTimeout(() => { renderSearchResults(data.query.search, query); }, 1200);
    } catch (error) {
        crawlerStatus.textContent = `Crawler encountered an anomaly. Connection failed.`;
        crawlerStatus.classList.remove('typing-cursor');
        searchResults.innerHTML = `<div class="text-red-500 bg-red-50 p-4 rounded-xl border border-red-100">Unable to index the web at this moment.</div>`;
    }
}

function renderSearchResults(results, query) {
    crawlerStatus.textContent = `Index complete. Found ${results.length} highly relevant nodes for "${query}".`;
    crawlerStatus.classList.remove('typing-cursor');

    if (results.length === 0) {
        searchResults.innerHTML = `
            <div class="text-center py-12">
                <i class="fas fa-ghost text-4xl text-gray-300 mb-4 block"></i>
                <h3 class="text-lg text-gray-600">No nodes found for "${query}"</h3>
            </div>`;
        return;
    }

    results.forEach((result, index) => {
        const articleUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(result.title)}`;
        const delay = index * 100; 
        const card = document.createElement('div');
        card.className = `group bg-white p-6 border-4 border-gray-900 shadow-[6px_6px_0_0_rgba(17,24,39,1)] hover:shadow-[2px_2px_0_0_rgba(17,24,39,1)] hover:translate-y-[4px] hover:translate-x-[4px] transition-all duration-150 transform opacity-0`;
        card.style.animation = `fadeUp 0.5s ease forwards ${delay}ms`;
        card.innerHTML = `
            <div class="flex items-start gap-4">
                <div class="pt-1 hidden sm:block">
                    <div class="w-10 h-10 bg-gray-100 border-2 border-gray-900 flex items-center justify-center text-gray-900 group-hover:bg-blue-400 transition-colors">
                        <i class="fas fa-globe text-sm"></i>
                    </div>
                </div>
                <div class="flex-1">
                    <div class="flex items-center gap-2 mb-2">
                        <span class="text-xs font-mono text-gray-900 bg-gray-200 px-2 py-0.5 border border-gray-900">NODE:${result.pageid}</span>
                        <span class="text-xs text-blue-600 font-bold uppercase tracking-wider">AtlasHub Index</span>
                    </div>
                    <a href="#" onclick="window.loadWebPage('${articleUrl}'); return false;" class="text-xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors block mb-2 font-mono">
                        ${result.title}
                    </a>
                    <p class="text-gray-700 text-sm leading-relaxed font-sans">${result.snippet}...</p>
                </div>
            </div>
        `;
        searchResults.appendChild(card);
    });
}

const style = document.createElement('style');
style.innerHTML = `@keyframes fadeUp { to { opacity: 1; transform: translateY(0); } }`;
document.head.appendChild(style);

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

onAuthStateChanged(auth, (user) => {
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
});

async function loadUserData() {
    if (!currentUser) return;
    const profileRef = doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', currentUser.uid, 'profile', 'main');
    unsubscribeDoc = onSnapshot(profileRef, (docSnap) => {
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
            const cred = await createUserWithEmailAndPassword(auth, email, password);
            const finalPfp = authCustomPfpBase64 || `https://api.dicebear.com/7.x/bottts/svg?seed=${rawUsername}`;
            await setDoc(doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', cred.user.uid, 'profile', 'main'), {
                username: displayName,
                bio: "",
                pfp: finalPfp,
                streak: 1,
                createdAt: new Date().toISOString()
            });
        } else {
            await signInWithEmailAndPassword(auth, email, password);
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
    try { await signOut(auth); } 
    catch (error) { console.error("Logout Error", error); }
};

window.saveBio = async function() {
    if (!currentUser) return;
    const bio = document.getElementById('user-bio').value;
    const profileRef = doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', currentUser.uid, 'profile', 'main');
    await setDoc(profileRef, { bio }, { merge: true });
};

window.saveUsername = async function() {
    if (!currentUser) return;
    const newUsername = document.getElementById('display-username').innerText.trim();
    if (!newUsername) return; 
    const profileRef = doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', currentUser.uid, 'profile', 'main');
    await setDoc(profileRef, { username: newUsername }, { merge: true });
};

window.previewPFP = function(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = async function(e) {
            pfpImage.src = e.target.result;
            if (currentUser) {
                const profileRef = doc(db, 'artifacts', ATLASHUB_APP_ID, 'users', currentUser.uid, 'profile', 'main');
                await setDoc(profileRef, { pfp: e.target.result }, { merge: true });
            }
        }
        reader.readAsDataURL(file);
    }
};

document.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        window.createNewTab();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (activeTabId) window.closeTab(e, activeTabId);
    }
});

// System Boot
window.createNewTab();
