// Home screen, lab library, study timer, settings, drafts and dashboard numbers.
import { store, labs, findLab, searchLabs, streak } from "./os-data.js";
import { boot } from "./os.js";

const $ = (id) => document.getElementById(id);
const CATS = { Physics: ["fa-atom", "#fde047"], Math: ["fa-square-root-variable", "#86efac"], Medical: ["fa-heart-pulse", "#fda4af"] };
const WALLPAPERS = { Blue: "#1CA5EB", Green: "#34d399", Orange: "#fb923c", Pink: "#f472b6", Grey: "#cbd5e1" };

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}
function icon(name) {
    const i = el("i", "fas " + name);
    i.setAttribute("aria-hidden", "true");
    return i;
}

/* ---- Home screen ---- */
function tile(label, iconName, color, onClick) {
    const b = el("button", "flex items-center gap-2 px-4 py-2 font-bold border-4 border-gray-900 rounded-2xl shadow-[4px_4px_0px_0px_#111827] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all");
    b.style.background = color;
    b.append(icon(iconName), el("span", "", label));
    b.onclick = onClick;
    return b;
}

window.renderHome = function () {
    $("home-screen").style.backgroundColor = store.get("wallpaper", WALLPAPERS.Blue);
    const openCategory = (cat) => () => { labCat = cat; window.loadWebPage("atlashubic://labs"); };
    $("home-tiles").replaceChildren(
        tile("Class 11 & 12 chapters", "fa-book-open", "#ffffff", () => window.loadWebPage("chapters.html")),
        ...Object.entries(CATS).map(([cat, [ic, color]]) => tile(cat, ic, color, openCategory(cat))),
        tile("Surprise me", "fa-shuffle", "#ffffff", () => window.loadWebPage(labs[Math.floor(Math.random() * labs.length)].page))
    );
    const rows = [["Favourites", store.get("favourites", [])], ["Recent", store.get("recent", []).slice(0, 5)]];
    $("home-recent").replaceChildren(...rows.filter(([, pages]) => pages.length).map(([name, pages]) => {
        const row = el("div", "flex flex-wrap items-center justify-center gap-2 mb-3");
        row.append(el("span", "font-black text-gray-900 mr-1", name));
        pages.map(findLab).filter(Boolean).forEach((lab) => {
            const b = el("button", "bg-white/90 hover:bg-white border-2 border-gray-900 rounded-xl px-3 py-1 text-sm font-bold", lab.title);
            b.onclick = () => window.loadWebPage(lab.page);
            row.append(b);
        });
        return row;
    }));
};

/* ---- Suggestions under both search boxes ---- */
function attachSuggestions(input, box) {
    let picked = -1;
    const close = () => { box.classList.add("hidden"); picked = -1; };
    const mark = () => [...box.children].forEach((b, i) => {
        b.classList.toggle("bg-yellow-200", i === picked);
        if (i === picked) b.scrollIntoView({ block: "nearest" });
    });
    input.addEventListener("input", () => {
        const found = searchLabs(input.value).slice(0, 7);
        picked = -1;
        box.replaceChildren(...found.map((lab) => {
            const b = el("button", "flex justify-between gap-3 w-full text-left px-4 py-2 font-bold hover:bg-yellow-100 border-b border-gray-200");
            b.append(el("span", "", lab.title), el("span", "text-sm font-normal text-gray-600", lab.category));
            b.onmousedown = (e) => e.preventDefault(); // keep focus so the click lands
            b.onclick = () => { close(); input.blur(); window.loadWebPage(lab.page); };
            return b;
        }));
        box.classList.toggle("hidden", !found.length);
    });
    input.addEventListener("keydown", (e) => {
        if (e.key === "Escape") return close();
        if (box.classList.contains("hidden")) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const n = box.children.length;
            picked = e.key === "ArrowDown" ? (picked + 1) % n : (picked <= 0 ? n : picked) - 1;
            mark();
        } else if (e.key === "Enter" && picked >= 0) {
            e.preventDefault();
            box.children[picked].click();
        }
    });
    input.addEventListener("blur", close);
}

/* ---- Lab library ---- */
let labCat = "All";
window.renderLabs = function () {
    const favourites = store.get("favourites", []);
    $("labs-cats").replaceChildren(...["All", ...Object.keys(CATS), "Favourites"].map((cat) => {
        const b = el("button", "border-4 border-gray-900 px-3 py-1 font-bold " + (cat === labCat ? "bg-gray-900 text-white" : "bg-white hover:bg-yellow-100"), cat);
        b.setAttribute("aria-pressed", String(cat === labCat));
        b.onclick = () => { labCat = cat; window.renderLabs(); };
        return b;
    }));
    const query = $("labs-filter").value.trim();
    const shown = (query ? searchLabs(query) : labs).filter((lab) =>
        labCat === "All" || (labCat === "Favourites" ? favourites.includes(lab.page) : lab.category === labCat));
    $("labs-count").textContent = shown.length + (shown.length === 1 ? " lab" : " labs");
    $("labs-grid").replaceChildren(...shown.map((lab) => {
        const card = el("div", "flex bg-white border-4 border-gray-900 shadow-[4px_4px_0_0_#111827]");
        const open = el("button", "flex-1 flex items-center gap-3 text-left p-3 font-bold hover:bg-yellow-50 min-w-0");
        const badge = el("span", "w-10 h-10 shrink-0 border-2 border-gray-900 flex items-center justify-center");
        badge.style.background = CATS[lab.category][1];
        badge.append(icon(CATS[lab.category][0]));
        open.append(badge, el("span", "", lab.title));
        open.onclick = () => window.createNewTab(lab.page);
        const isFav = favourites.includes(lab.page);
        const star = el("button", "px-3 hover:bg-yellow-100");
        star.append(el("i", (isFav ? "fas text-yellow-500" : "far text-gray-500") + " fa-star"));
        star.setAttribute("aria-label", (isFav ? "Remove from favourites: " : "Add to favourites: ") + lab.title);
        star.onclick = () => { toggleFavourite(lab.page); window.renderLabs(); };
        card.append(open, star);
        return card;
    }));
    if (!shown.length) {
        $("labs-grid").append(el("p", "font-bold", labCat === "Favourites" && !query ? "No favourites yet. Press the star on a lab to add it." : "No lab matches that. Try another word or pick All."));
    }
};
$("labs-filter").addEventListener("input", window.renderLabs);

function toggleFavourite(page) {
    const list = store.get("favourites", []);
    store.set("favourites", list.includes(page) ? list.filter((p) => p !== page) : list.concat(page));
}

/* ---- Toolbar ---- */
window.updateToolbar = function (tab) {
    const lab = findLab(tab.url);
    const isFav = lab && store.get("favourites", []).includes(lab.page);
    $("fav-btn").classList.toggle("hidden", !lab);
    $("fav-btn").firstElementChild.className = (isFav ? "fas text-yellow-500" : "far") + " fa-star text-sm";
    $("fav-btn").title = isFav ? "Remove from favourites" : "Add to favourites";
    $("fav-btn").setAttribute("aria-label", $("fav-btn").title);
    $("open-out-btn").classList.toggle("hidden", tab.url.startsWith("atlashubic://"));
};
window.toggleFavourite = function () {
    const tab = window.currentTab();
    toggleFavourite(findLab(tab.url).page);
    window.updateToolbar(tab);
};
window.openOutside = () => window.open(window.currentTab().url, "_blank", "noopener");
window.toggleFullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));

function showNetwork() {
    $("net-status").title = navigator.onLine ? "Online" : "Offline";
    $("net-status").firstElementChild.className = "fas fa-network-wired text-sm " + (navigator.onLine ? "text-green-600" : "text-red-600");
}
addEventListener("online", showNetwork);
addEventListener("offline", showNetwork);

/* ---- Study timer ---- */
const timer = { total: 25 * 60, left: 25 * 60, endsAt: 0, tick: 0, audio: null };
function showTimer() {
    const text = String(Math.floor(timer.left / 60)).padStart(2, "0") + ":" + String(timer.left % 60).padStart(2, "0");
    $("timer-display").textContent = text;
    $("timer-toggle").textContent = timer.tick ? "Pause" : "Start";
    $("timer-chip").textContent = text;
    $("timer-chip").classList.toggle("hidden", !timer.tick);
}
function stopTimer() { clearInterval(timer.tick); timer.tick = 0; }
function beep() {
    [0, 0.4, 0.8].forEach((at) => {
        const osc = timer.audio.createOscillator(), gain = timer.audio.createGain();
        osc.frequency.value = 880;
        gain.gain.value = 0.2;
        osc.connect(gain).connect(timer.audio.destination);
        osc.start(timer.audio.currentTime + at);
        osc.stop(timer.audio.currentTime + at + 0.2);
    });
}
$("timer-toggle").onclick = () => {
    if (timer.tick) {
        stopTimer();
    } else {
        if (!timer.left) timer.left = timer.total;
        timer.audio = timer.audio || new AudioContext();
        timer.endsAt = Date.now() + timer.left * 1000;
        timer.tick = setInterval(() => {
            timer.left = Math.max(0, Math.round((timer.endsAt - Date.now()) / 1000));
            if (!timer.left) { stopTimer(); beep(); }
            showTimer();
        }, 500);
    }
    showTimer();
};
$("timer-reset").onclick = () => { stopTimer(); timer.left = timer.total; showTimer(); };
document.querySelectorAll(".timer-preset").forEach((b) => {
    b.onclick = () => { stopTimer(); timer.total = timer.left = b.dataset.mins * 60; showTimer(); };
});

/* ---- Settings ---- */
window.openSettings = function () {
    $("settings-modal").classList.replace("hidden", "flex");
    $("set-restore").checked = store.get("restore", true);
    $("set-currency").value = store.get("currency", "₹");
    $("wallpapers").replaceChildren(...Object.entries(WALLPAPERS).map(([name, color]) => {
        const chosen = store.get("wallpaper", WALLPAPERS.Blue) === color;
        const b = el("button", "w-12 h-12 border-4 border-gray-900 " + (chosen ? "shadow-[4px_4px_0_0_#111827]" : ""));
        b.style.background = color;
        b.title = name;
        b.setAttribute("aria-label", name);
        b.setAttribute("aria-pressed", String(chosen));
        b.onclick = () => { store.set("wallpaper", color); window.renderHome(); window.openSettings(); };
        return b;
    }));
};
window.closeSettings = () => $("settings-modal").classList.replace("flex", "hidden");
$("settings-modal").onclick = (e) => { if (e.target === $("settings-modal")) window.closeSettings(); };
$("set-restore").onchange = (e) => store.set("restore", e.target.checked);
$("set-currency").onchange = (e) => { store.set("currency", e.target.value); window.calcReceiptTotal(); };
window.clearLocalData = function () {
    if (!confirm("Clear history, favourites, settings, and your Word and timetable drafts on this device?")) return;
    store.clear();
    location.reload();
};

/* ---- Drafts ---- */
const editor = $("word-editor");
editor.innerHTML = store.get("word", "");
let wordSave;
editor.addEventListener("input", () => {
    clearTimeout(wordSave);
    wordSave = setTimeout(() => {
        $("word-saved").textContent = store.set("word", editor.innerHTML) ? "Saved on this device" : "Too large to save here. Download it instead.";
    }, 500);
});
window.newWordDoc = function () {
    if (editor.textContent.trim() && !confirm("Start a new document? The current draft will be erased.")) return;
    editor.innerHTML = "";
    store.set("word", "");
    $("word-saved").textContent = "";
};

const timetable = $("timetable-body");
const readTimetable = () => [...timetable.rows].map((tr) => [tr.querySelector("input").value, ...[...tr.querySelectorAll("[contenteditable]")].map((d) => d.innerText)]);
window.loadTimetable = function () {
    const rows = store.get("timetable", []);
    rows.forEach((row) => {
        window.addTimetableRow();
        const tr = timetable.rows[timetable.rows.length - 1];
        tr.querySelector("input").value = row[0];
        tr.querySelectorAll("[contenteditable]").forEach((d, i) => { d.innerText = row[i + 1] || ""; });
    });
    return rows.length > 0;
};
timetable.addEventListener("input", () => store.set("timetable", readTimetable()));
timetable.addEventListener("click", () => setTimeout(() => store.set("timetable", readTimetable())));

/* ---- Dashboard numbers ---- */
window.renderDashboard = function () {
    $("dash-streak").textContent = streak();
    const opened = store.get("opened", {});
    const most = Math.max(1, ...Object.values(opened));
    $("dash-bars").replaceChildren(...Object.entries(CATS).map(([cat, [ic, color]]) => {
        const box = el("div"), head = el("div", "flex justify-between mb-3 text-gray-700 text-lg"), label = el("span");
        label.append(icon(ic), " " + cat);
        head.append(label, el("span", "", String(opened[cat] || 0)));
        const track = el("div", "h-5 w-full bg-gray-100 rounded-full overflow-hidden border-2 border-gray-200"), bar = el("div", "h-full");
        bar.style.cssText = `width:${((opened[cat] || 0) / most) * 100}%;background:${color}`;
        track.append(bar);
        box.append(head, track);
        return box;
    }));
    const col = new Date().getDay(); // Monday = 1 ... Friday = 5, matching the timetable columns
    const today = store.get("timetable", []).filter((row) => col >= 1 && col <= 5 && (row[col] || "").trim());
    $("dash-timetable").replaceChildren(...(today.length ? today.map((row) => {
        const item = el("div", "bg-white border-2 border-gray-200 p-4 rounded-2xl flex gap-4 items-center");
        item.append(el("div", "bg-[#1CA5EB] text-white font-mono font-black px-3 py-2 rounded-xl", row[0]), el("div", "font-black text-lg text-gray-700", row[col]));
        return item;
    }) : [el("p", "font-bold text-gray-700", "Nothing planned for today. Add classes in the timetable.")]));
};

attachSuggestions($("home-search-bar"), $("home-suggest"));
attachSuggestions($("address-bar"), $("address-suggest"));
showNetwork();
showTimer();
boot();
