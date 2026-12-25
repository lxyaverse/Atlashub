// Lab list, search, and what this browser remembers (recent labs, favourites, settings).
const KEY = "atlashub_os";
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
        try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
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

function dayKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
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
