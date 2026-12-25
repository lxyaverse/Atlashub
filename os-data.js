// Lab list, search, and what this browser remembers (recent labs, favourites, notes, settings).
const KEY = "atlashub_os";
// The whiteboard can grow large, so it has its own entry instead of being rewritten with every other change.
export const BOARD_KEY = KEY + "_board";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* storage blocked: nothing is remembered */ }

export const store = {
    get: (name, fallback) => (saved[name] === undefined ? fallback : saved[name]),
    set(name, value) {
        saved[name] = value;
        try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch (e) { return false; }
    },
    clear() {
        saved = {};
        try { localStorage.removeItem(KEY); localStorage.removeItem(BOARD_KEY); } catch (e) { /* storage blocked */ }
    }
};

export const labs = (window.ATLAS_LABS || []).map(([page, title, category, keywords]) => ({ page, title, category, keywords }));
const byPage = new Map(labs.map((lab) => [lab.page, lab]));

export function findLab(url) {
    return byPage.get(String(url).split("?")[0]);
}

export function searchLabs(query) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return labs
        .map((lab) => {
            const title = lab.title.toLowerCase();
            const rest = lab.category.toLowerCase() + " " + lab.keywords;
            let score = 0;
            for (const word of words) {
                if (title.startsWith(word)) score += 4;
                else if (title.includes(word)) score += 3;
                else if (rest.includes(word)) score += 1;
                else return null;
            }
            return { lab, score };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .map((r) => r.lab);
}

export function dayKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

// Minutes of finished focus sessions, by day, for the last 60 days.
export function logFocus(minutes) {
    const focus = store.get("focus", {});
    const today = dayKey(new Date());
    focus[today] = (focus[today] || 0) + minutes;
    store.set("focus", Object.fromEntries(Object.entries(focus).slice(-60)));
}

export function focusMinutes(days) {
    const focus = store.get("focus", {});
    const day = new Date();
    let total = 0;
    for (let i = 0; i < days; i++) {
        total += focus[dayKey(day)] || 0;
        day.setDate(day.getDate() - 1);
    }
    return total;
}

export function recordOpen(url) {
    const days = store.get("days", []);
    const today = dayKey(new Date());
    if (!days.includes(today)) store.set("days", days.concat(today).slice(-400));
    const lab = findLab(url);
    if (!lab) return;
    store.set("recent", [lab.page].concat(store.get("recent", []).filter((p) => p !== lab.page)).slice(0, 8));
    const opened = store.get("opened", {});
    opened[lab.category] = (opened[lab.category] || 0) + 1;
    store.set("opened", opened);
}

export function streak() {
    const days = new Set(store.get("days", []));
    const day = new Date();
    let count = 0;
    while (days.has(dayKey(day))) {
        count++;
        day.setDate(day.getDate() - 1);
    }
    return count;
}
