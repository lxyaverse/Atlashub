// Small page helpers shared by the home page modules.
export const $ = (id) => document.getElementById(id);

export function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function icon(name) {
    const i = el("i", (name === "fa-google" ? "fab " : "fas ") + name);
    i.setAttribute("aria-hidden", "true");
    return i;
}

let toastTimer = 0;
export function toast(text) {
    const box = $("toast");
    box.textContent = text;
    box.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.add("hidden"), 3000);
}

export function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
