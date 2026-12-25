// Quick actions (Ctrl+K): one box to open any lab, app or action.
import { store, labs, findLab, searchLabs } from "./os-data.js";
import { $, el, icon } from "./os-dom.js";
import { APPS } from "./os.js";

const HOME_URL = "atlashubic://home";
const PLACES = [
    ["Home", HOME_URL, "fa-house"],
    ["Class 11 & 12 chapters", "chapters.html", "fa-book-open"],
    ["Medical labs", "medicof all.html", "fa-graduation-cap"],
];

// From the home screen, open in place; anywhere else, open in a new tab so nothing is lost.
function open(url) {
    const tab = window.currentTab();
    if (tab && tab.url === HOME_URL) window.loadWebPage(url);
    else window.createNewTab(url);
}

function appItems() {
    return [...PLACES, ...Object.entries(APPS).map(([url, app]) => [app.title, url, app.icon])]
        .map(([label, url, ic]) => ({ label, hint: "App", icon: ic, run: () => open(url) }));
}

function actionItems() {
    const tab = window.currentTab();
    const lab = tab && findLab(tab.url);
    const list = [
        ["New tab", "Alt+T", "fa-plus", () => window.createNewTab()],
        ["Close this tab", "Alt+W", "fa-xmark", () => window.closeTab(null, null)],
        ["Reopen closed tab", "Alt+Shift+T", "fa-rotate-left", () => window.reopenClosedTab()],
        ["Surprise me with a random lab", "", "fa-shuffle", () => open(labs[Math.floor(Math.random() * labs.length)].page)],
        ["Full screen", "", "fa-expand", () => window.toggleFullscreen()],
        ["Settings", "", "fa-gear", () => window.openSettings()],
        ["Dashboard and profile", "", "fa-user-astronaut", () => window.openDashboard()],
    ];
    if (lab) {
        const isFav = store.get("favourites", []).includes(lab.page);
        list.push([isFav ? "Remove this lab from favourites" : "Add this lab to favourites", "", "fa-star", () => window.toggleFavourite()]);
        list.push(["Notes for this lab", "", "fa-note-sticky", () => window.toggleNotes()]);
    }
    if (tab && !tab.url.startsWith("atlashubic://")) list.push(["Copy link to this page", "", "fa-link", () => window.copyLink()]);
    return list.map(([label, hint, ic, run]) => ({ label, hint: hint || "Action", icon: ic, run }));
}

function labItems(query) {
    const found = query.trim() ? searchLabs(query) : store.get("recent", []).map(findLab).filter(Boolean);
    return found.slice(0, 8).map((lab) => ({ label: lab.title, hint: lab.category + " lab", icon: "fa-flask", run: () => open(lab.page) }));
}

function itemsFor(query) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [...labItems(query), ...appItems(), ...actionItems()];
    const matches = (item) => words.every((w) => item.label.toLowerCase().includes(w));
    return [...appItems().filter(matches), ...actionItems().filter(matches), ...labItems(query)];
}

const input = $("palette-input"), list = $("palette-list");
let shown = [], picked = 0;

function render() {
    list.replaceChildren(...shown.map((item, i) => {
        const b = el("button", "flex items-center gap-3 w-full text-left px-4 py-2.5 border-b border-gray-200 " + (i === picked ? "bg-yellow-200" : "hover:bg-yellow-50"));
        b.id = "palette-opt-" + i;
        b.tabIndex = -1;
        b.setAttribute("role", "option");
        b.setAttribute("aria-selected", String(i === picked));
        const ic = icon(item.icon);
        ic.classList.add("w-5", "text-center", "text-gray-700");
        b.append(ic, el("span", "flex-1 font-bold truncate", item.label), el("span", "text-xs text-gray-600 shrink-0", item.hint));
        b.onmousedown = (e) => e.preventDefault(); // keep focus in the box
        b.onclick = () => run(item);
        return b;
    }));
    if (!shown.length) list.append(el("p", "px-4 py-3 font-bold text-gray-700", "Nothing here matches. Press Enter to search labs and Wikipedia for it."));
    input.setAttribute("aria-activedescendant", shown.length ? "palette-opt-" + picked : "");
    if (list.children[picked]) list.children[picked].scrollIntoView({ block: "nearest" });
}

function refresh() {
    shown = itemsFor(input.value);
    picked = 0;
    render();
}

function run(item) {
    window.closePalette();
    item.run();
}

window.openPalette = function () {
    if ($("palette").classList.contains("hidden")) {
        $("palette").classList.replace("hidden", "flex");
        input.value = "";
        refresh();
    }
    input.focus();
};
window.closePalette = function () {
    $("palette").classList.replace("flex", "hidden");
};

input.addEventListener("input", refresh);
input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!shown.length) return;
        picked = (picked + (e.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length;
        render();
    } else if (e.key === "Enter") {
        e.preventDefault();
        const query = input.value.trim();
        if (shown[picked]) run(shown[picked]);
        else if (query) { window.closePalette(); window.searchFor(query); }
    } else if (e.key === "Escape") {
        e.preventDefault();
        window.closePalette();
    }
});
$("palette").addEventListener("click", (e) => { if (e.target === $("palette")) window.closePalette(); });
