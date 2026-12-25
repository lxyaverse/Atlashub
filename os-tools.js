// Calculator, whiteboard and exam planner: built-in apps that work offline and save on this device.
import { store, BOARD_KEY } from "./os-data.js";
import { $, el, icon, toast, download } from "./os-dom.js";

const touch = matchMedia("(pointer: coarse)").matches; // don't pop up the phone keyboard after every button

/* ---- Calculator ---- */
const CONSTANTS = [
    ["g", 9.8, "m/s²", "Acceleration due to gravity (NCERT value)"],
    ["c", 299792458, "m/s", "Speed of light in vacuum"],
    ["G", 6.6743e-11, "N m²/kg²", "Gravitational constant"],
    ["h", 6.62607015e-34, "J s", "Planck constant"],
    ["qe", 1.602176634e-19, "C", "Charge of an electron (size)"],
    ["me", 9.1093837015e-31, "kg", "Mass of an electron"],
    ["mp", 1.67262192369e-27, "kg", "Mass of a proton"],
    ["u", 1.6605390666e-27, "kg", "Atomic mass unit"],
    ["NA", 6.02214076e23, "/mol", "Avogadro number"],
    ["kB", 1.380649e-23, "J/K", "Boltzmann constant"],
    ["R", 8.314462618, "J/(mol K)", "Gas constant"],
    ["k", 8.9875517923e9, "N m²/C²", "Coulomb constant, 1/(4πε₀)"],
    ["eps0", 8.8541878128e-12, "F/m", "Permittivity of free space, ε₀"],
    ["mu0", 1.25663706212e-6, "H/m", "Permeability of free space, μ₀"],
];
const NAMES = { pi: Math.PI, e: Math.E, ...Object.fromEntries(CONSTANTS.map(([name, value]) => [name, value])) };

// Reads an expression like "2sin(30) + sqrt(2*g*10)" and works it out. Throws an Error with a message for the student.
export function calculate(text, degrees, ans) {
    const fail = (message) => { throw new Error(message); };
    const toRad = (x) => (degrees ? (x * Math.PI) / 180 : x);
    const fromRad = (x) => (degrees ? (x * 180) / Math.PI : x);
    const trig = (f, x) => { const r = f(toRad(x)); return Math.abs(r) < 1e-12 ? 0 : r; };
    const FUNCS = {
        sin: (x) => trig(Math.sin, x),
        cos: (x) => trig(Math.cos, x),
        tan: (x) => {
            if (degrees && Math.abs(x % 180) === 90) fail("tan is undefined at 90°");
            return trig(Math.tan, x);
        },
        asin: (x) => fromRad(Math.asin(x)),
        acos: (x) => fromRad(Math.acos(x)),
        atan: (x) => fromRad(Math.atan(x)),
        ln: Math.log, log: Math.log10, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp,
    };
    const factorial = (n) => {
        if (n < 0 || !Number.isInteger(n)) fail("! works on whole numbers only");
        if (n > 170) fail("Too large to show");
        let r = 1;
        for (let k = 2; k <= n; k++) r *= k;
        return r;
    };

    let open = 0;
    for (const ch of text) open += ch === "(" ? 1 : ch === ")" ? -1 : 0;
    const tokens = (text + ")".repeat(Math.max(0, open))) // close any brackets left open
        .replace(/×/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-").replace(/π/g, "pi")
        .match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|\S/g) || [];
    let i = 0;
    const peek = () => tokens[i];
    const next = () => tokens[i++];

    function sum() {
        let value = product();
        while (peek() === "+" || peek() === "-") value = next() === "+" ? value + product() : value - product();
        return value;
    }
    function product() {
        let value = signed();
        for (;;) {
            const t = peek();
            if (t === "*") { next(); value *= signed(); }
            else if (t === "/") {
                next();
                const d = signed();
                if (d === 0) fail("Cannot divide by zero");
                value /= d;
            }
            else if (t !== undefined && (t === "(" || t === "√" || /^[\d.A-Za-z_]/.test(t))) value *= signed(); // 2pi, 3(4+1), 2√3
            else return value;
        }
    }
    function signed() {
        if (peek() === "-") { next(); return -signed(); }
        if (peek() === "+") { next(); return signed(); }
        if (peek() === "√") { next(); return Math.sqrt(signed()); }
        return power();
    }
    function power() {
        const base = postfix();
        if (peek() === "^") { next(); return Math.pow(base, signed()); }
        return base;
    }
    function postfix() {
        let value = primary();
        while (peek() === "!") { next(); value = factorial(value); }
        return value;
    }
    function primary() {
        const t = next();
        if (t === undefined) fail("The expression is not finished");
        if (t === "(") {
            const value = sum();
            if (next() !== ")") fail("A bracket is missing");
            return value;
        }
        if (/^[\d.]/.test(t)) return parseFloat(t);
        if (/^[A-Za-z_]/.test(t)) {
            if (t.toLowerCase() === "ans") return ans;
            if (t in NAMES) return NAMES[t];
            if (t.toLowerCase() === "pi") return Math.PI;
            const fn = FUNCS[t.toLowerCase()];
            if (!fn) fail(`Unknown name "${t}"`);
            if (peek() !== "(") fail(`Put brackets after ${t}, like ${t}(30)`);
            next();
            const value = fn(sum());
            if (next() !== ")") fail("A bracket is missing");
            return value;
        }
        fail(`Unexpected "${t}"`);
    }

    const value = sum();
    if (i < tokens.length) fail(`Unexpected "${tokens[i]}"`);
    if (Number.isNaN(value)) fail("Not a real number");
    if (!Number.isFinite(value)) fail("Too large to show");
    return value;
}

// [digits, power of ten or ""], e.g. 6.62607015e-34 -> ["6.62607015", "-34"]
function splitNumber(x) {
    const abs = Math.abs(x);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-6)) {
        const [digits, exp] = x.toExponential(9).split("e");
        return [String(parseFloat(digits)), String(Number(exp))];
    }
    return [String(parseFloat(x.toPrecision(12))), ""];
}
function numberNode(x) {
    const [digits, exp] = splitNumber(x);
    const span = el("span", "", digits);
    if (exp) span.append(" × 10", el("sup", "", exp));
    return span;
}
const calc = { degrees: store.get("calcDegrees", true), ans: store.get("calcAns", 0), history: store.get("calcHistory", []) };
const calcInput = $("calc-input");

const KEYS = [
    ["sin", "sin("], ["cos", "cos("], ["tan", "tan("], ["(", "("], [")", ")"],
    ["sin⁻¹", "asin("], ["cos⁻¹", "acos("], ["tan⁻¹", "atan("], ["xʸ", "^"], ["√", "sqrt("],
    ["ln", "ln("], ["log", "log("], ["x²", "^2"], ["n!", "!"], ["π", "pi"],
    ["7", "7"], ["8", "8"], ["9", "9"], ["÷", "/"], ["AC", "clear"],
    ["4", "4"], ["5", "5"], ["6", "6"], ["×", "*"], ["⌫", "back"],
    ["1", "1"], ["2", "2"], ["3", "3"], ["−", "-"], ["Ans", "Ans"],
    ["0", "0"], [".", "."], ["EXP", "E"], ["+", "+"], ["=", "equals"],
];
const KEY_NAMES = { "⌫": "Delete", "AC": "Clear all", "EXP": "Times ten to the power", "xʸ": "Power", "x²": "Square", "√": "Square root", "n!": "Factorial" };

function showResult(node, faint) {
    $("calc-result").replaceChildren(node);
    $("calc-result").classList.toggle("text-gray-400", faint);
}

function previewCalc() {
    const text = calcInput.value.trim();
    if (!text) return showResult(el("span"), true);
    try { showResult(numberNode(calculate(text, calc.degrees, calc.ans)), true); }
    catch (e) { showResult(el("span"), true); } // half-typed: say nothing until = is pressed
}

function insertCalc(text) {
    const at = calcInput.selectionStart ?? calcInput.value.length;
    calcInput.setRangeText(text, at, calcInput.selectionEnd ?? at, "end");
    if (!touch) calcInput.focus();
    previewCalc();
}

function equals() {
    const text = calcInput.value.trim();
    if (!text) return;
    try {
        const value = calculate(text, calc.degrees, calc.ans);
        calc.ans = value;
        calc.history = [{ text, value }].concat(calc.history.filter((h) => h.text !== text)).slice(0, 20);
        store.set("calcAns", value);
        store.set("calcHistory", calc.history);
        showResult(numberNode(value), false);
        renderHistory();
    } catch (e) {
        showResult(el("span", "text-red-600 text-xl", e.message), false);
    }
}

function pressKey(action) {
    if (action === "equals") return equals();
    if (action === "clear") { calcInput.value = ""; return previewCalc(); }
    if (action === "back") {
        const start = calcInput.selectionStart ?? calcInput.value.length, end = calcInput.selectionEnd ?? start;
        if (start === end && start > 0) calcInput.setRangeText("", start - 1, start, "end");
        else calcInput.setRangeText("", start, end, "end");
        if (!touch) calcInput.focus();
        return previewCalc();
    }
    insertCalc(action);
}

function renderAngleUnit() {
    [["calc-deg", true], ["calc-rad", false]].forEach(([id, deg]) => {
        const on = calc.degrees === deg;
        $(id).className = "px-3 py-1 font-black " + (on ? "bg-gray-900 text-white" : "bg-white hover:bg-yellow-100");
        $(id).setAttribute("aria-pressed", String(on));
    });
}
$("calc-deg").onclick = () => { calc.degrees = true; store.set("calcDegrees", true); renderAngleUnit(); previewCalc(); };
$("calc-rad").onclick = () => { calc.degrees = false; store.set("calcDegrees", false); renderAngleUnit(); previewCalc(); };

function renderHistory() {
    $("calc-history").replaceChildren(...calc.history.map((h) => {
        const li = el("li");
        const b = el("button", "w-full text-left px-2 py-1 hover:bg-yellow-100 border-b border-gray-200");
        b.title = "Use this again";
        const result = el("span", "block font-black text-right");
        result.append("= ", numberNode(h.value));
        b.append(el("span", "block text-gray-600 break-all", h.text), result);
        b.onclick = () => { calcInput.value = h.text; if (!touch) calcInput.focus(); previewCalc(); };
        li.append(b);
        return li;
    }));
    if (!calc.history.length) $("calc-history").append(el("li", "text-gray-600", "Answers you work out appear here."));
}
$("calc-clear-history").onclick = () => { calc.history = []; store.set("calcHistory", []); renderHistory(); };

calcInput.addEventListener("input", previewCalc);
calcInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === "=") { e.preventDefault(); equals(); }
});

$("calc-keys").replaceChildren(...KEYS.map(([label, action]) => {
    let style = "bg-gray-100 hover:bg-gray-200";
    if (/^[\d.]$/.test(label)) style = "bg-white hover:bg-yellow-50 text-xl";
    else if ("÷×−+".includes(label)) style = "bg-[#fde68a] hover:bg-[#fcd34d] text-xl";
    else if (action === "equals") style = "bg-[#4ade80] hover:bg-green-400 text-xl";
    else if (action === "clear") style = "bg-red-200 hover:bg-red-300";
    const b = el("button", "h-12 border-2 border-gray-900 font-black shadow-[2px_2px_0_0_#111827] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none " + style, label);
    if (KEY_NAMES[label]) b.setAttribute("aria-label", KEY_NAMES[label]);
    b.onmousedown = (e) => e.preventDefault(); // keep the cursor where it is in the box
    b.onclick = () => pressKey(action);
    return b;
}));

$("calc-consts").replaceChildren(...CONSTANTS.map(([name, value, unit, about]) => {
    const b = el("button", "w-full text-left px-2 py-1.5 hover:bg-yellow-100 border-b border-gray-200");
    b.title = "Insert " + name;
    const line = el("span", "flex justify-between gap-2 font-mono");
    const amount = el("span", "text-right");
    amount.append(numberNode(value), " " + unit);
    line.append(el("b", "", name), amount);
    b.append(line, el("span", "block text-xs text-gray-600", about));
    b.onmousedown = (e) => e.preventDefault();
    b.onclick = () => insertCalc(name);
    return b;
}));

window.showCalculator = function () {
    if (!touch) calcInput.focus();
};

renderAngleUnit();
renderHistory();

/* ---- Whiteboard ---- */
const TOOLS = [["Pen", "pen", "fa-pen"], ["Highlighter", "marker", "fa-highlighter"], ["Eraser", "eraser", "fa-eraser"]];
const INKS = [["Black", "#111827"], ["Red", "#dc2626"], ["Blue", "#2563eb"], ["Green", "#16a34a"], ["Orange", "#ea580c"], ["Yellow", "#facc15"]];
const SIZES = [["Thin", 2], ["Medium", 4], ["Thick", 8]];
const PAPER = {
    plain: ["none", "auto"],
    grid: ["linear-gradient(#e5e7eb 1px, transparent 1px), linear-gradient(90deg, #e5e7eb 1px, transparent 1px)", "32px 32px"],
    lines: ["linear-gradient(#cbd5e1 1px, transparent 1px)", "100% 40px"],
};

const board = { strokes: [], cleared: null, tool: "pen", color: INKS[0][1], size: 4, paper: "plain", current: null, frame: 0, dpr: 1, warned: false };
try {
    const kept = JSON.parse(localStorage.getItem(BOARD_KEY));
    if (kept) { board.strokes = kept.strokes || []; board.paper = PAPER[kept.paper] ? kept.paper : "plain"; }
} catch (e) { /* nothing saved, or storage blocked */ }

const canvas = $("board-canvas"), ctx = canvas.getContext("2d");
const snap = document.createElement("canvas"), snapCtx = snap.getContext("2d"); // the board as it was when the stroke began

function strokeWidth(s) {
    return s.tool === "marker" ? s.size * 5 : s.tool === "eraser" ? s.size * 6 : s.size;
}
function drawStroke(c, s) {
    c.save();
    c.globalCompositeOperation = s.tool === "eraser" ? "destination-out" : "source-over";
    c.globalAlpha = s.tool === "marker" ? 0.35 : 1;
    c.strokeStyle = s.color;
    c.lineWidth = strokeWidth(s);
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(s.pts[0], s.pts[1]);
    if (s.pts.length === 2) c.lineTo(s.pts[0] + 0.01, s.pts[1]); // a tap draws a dot
    for (let i = 2; i < s.pts.length; i += 2) c.lineTo(s.pts[i], s.pts[i + 1]);
    c.stroke();
    c.restore();
}
function clearCanvas() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}
function redraw() {
    clearCanvas();
    ctx.setTransform(board.dpr, 0, 0, board.dpr, 0, 0);
    board.strokes.forEach((s) => drawStroke(ctx, s));
}
function paintCurrent() {
    board.frame = 0;
    if (!board.current) return;
    clearCanvas();
    ctx.drawImage(snap, 0, 0);
    ctx.setTransform(board.dpr, 0, 0, board.dpr, 0, 0);
    drawStroke(ctx, board.current);
}
function resizeBoard() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return; // the board is hidden
    board.dpr = window.devicePixelRatio || 1;
    canvas.width = snap.width = Math.round(w * board.dpr);
    canvas.height = snap.height = Math.round(h * board.dpr);
    redraw();
}
new ResizeObserver(resizeBoard).observe(canvas);

function saveBoard() {
    try {
        localStorage.setItem(BOARD_KEY, JSON.stringify({ paper: board.paper, strokes: board.strokes }));
    } catch (e) {
        if (!board.warned) toast("The board is too full to save on this device. Use Save picture to keep it.");
        board.warned = true;
    }
}

function boardPoint(e) {
    const r = canvas.getBoundingClientRect();
    return [Math.round(e.clientX - r.left), Math.round(e.clientY - r.top)];
}
canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    snapCtx.clearRect(0, 0, snap.width, snap.height);
    snapCtx.drawImage(canvas, 0, 0);
    board.current = { tool: board.tool, color: board.color, size: board.size, pts: boardPoint(e) };
    paintCurrent();
});
canvas.addEventListener("pointermove", (e) => {
    if (!board.current) return;
    const pts = board.current.pts;
    for (const ev of (e.getCoalescedEvents && e.getCoalescedEvents()) || [e]) {
        const [x, y] = boardPoint(ev);
        if (x !== pts[pts.length - 2] || y !== pts[pts.length - 1]) pts.push(x, y);
    }
    if (!board.frame) board.frame = requestAnimationFrame(paintCurrent);
});
function endStroke() {
    if (!board.current) return;
    cancelAnimationFrame(board.frame);
    paintCurrent(); // draw the last few points too
    board.strokes.push(board.current);
    board.current = null;
    saveBoard();
}
canvas.addEventListener("pointerup", endStroke);
canvas.addEventListener("pointercancel", endStroke);

function undoBoard() {
    if (board.strokes.length) board.strokes.pop();
    else if (board.cleared) { board.strokes = board.cleared; board.cleared = null; }
    else return;
    redraw();
    saveBoard();
}
function clearBoard() {
    if (!board.strokes.length) return;
    board.cleared = board.strokes;
    board.strokes = [];
    redraw();
    saveBoard();
    toast("Board cleared. Press Undo to bring it back.");
}
function saveBoardPicture() {
    const out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    const o = out.getContext("2d");
    o.fillStyle = "#ffffff";
    o.fillRect(0, 0, out.width, out.height);
    if (board.paper !== "plain") {
        const w = canvas.clientWidth, h = canvas.clientHeight, step = board.paper === "grid" ? 32 : 40;
        o.scale(board.dpr, board.dpr);
        o.strokeStyle = board.paper === "grid" ? "#e5e7eb" : "#cbd5e1";
        o.lineWidth = 1;
        o.beginPath();
        for (let y = 0.5; y < h; y += step) { o.moveTo(0, y); o.lineTo(w, y); }
        if (board.paper === "grid") for (let x = 0.5; x < w; x += step) { o.moveTo(x, 0); o.lineTo(x, h); }
        o.stroke();
        o.setTransform(1, 0, 0, 1, 0, 0);
    }
    o.drawImage(canvas, 0, 0);
    out.toBlob((blob) => download(blob, "AtlasHub_Whiteboard.png"));
}

function choice(label, on, onPick) {
    const b = el("button", "w-9 h-9 sm:w-10 sm:h-10 border-2 border-gray-900 flex items-center justify-center " + (on ? "bg-gray-900 text-white" : "bg-white hover:bg-yellow-100"));
    b.title = label;
    b.setAttribute("aria-label", label);
    b.setAttribute("aria-pressed", String(on));
    b.onclick = () => { onPick(); renderBoardBar(); };
    return b;
}
function renderBoardBar() {
    $("board-tools").replaceChildren(...TOOLS.map(([label, tool, ic]) => {
        const b = choice(label, board.tool === tool, () => { board.tool = tool; });
        b.append(icon(ic));
        return b;
    }));
    $("board-colours").replaceChildren(...INKS.map(([label, color]) => {
        const b = choice(label, board.color === color, () => { board.color = color; if (board.tool === "eraser") board.tool = "pen"; });
        b.style.background = color;
        if (board.color === color) b.classList.add("ring-4", "ring-offset-2", "ring-gray-900");
        return b;
    }));
    $("board-sizes").replaceChildren(...SIZES.map(([label, size]) => {
        const b = choice(label, board.size === size, () => { board.size = size; });
        const dot = el("span", "rounded-full bg-current");
        dot.style.width = dot.style.height = size + 3 + "px";
        b.append(dot);
        return b;
    }));
    $("board-paper").value = board.paper;
    [canvas.style.backgroundImage, canvas.style.backgroundSize] = PAPER[board.paper];
}
$("board-paper").onchange = (e) => { board.paper = e.target.value; renderBoardBar(); saveBoard(); };
$("board-undo").onclick = undoBoard;
$("board-clear").onclick = clearBoard;
$("board-save").onclick = saveBoardPicture;
document.addEventListener("keydown", (e) => {
    const typing = e.target.closest && e.target.closest("input, textarea, select, [contenteditable]");
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ" && !typing && !$("board-screen").classList.contains("hidden")) {
        e.preventDefault();
        undoBoard();
    }
});

window.showWhiteboard = function () {
    requestAnimationFrame(resizeBoard);
};
renderBoardBar();

/* ---- Exam planner ---- */
const plan = () => store.get("planner", { exam: "", date: "", tasks: [] });
const savePlan = (p) => store.set("planner", p);

function examDay(dateText) {
    const [y, m, d] = dateText.split("-").map(Number);
    return new Date(y, m - 1, d);
}
function daysUntil(dateText) {
    if (!dateText) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((examDay(dateText) - today) / 86400000);
}
function countdownText(p) {
    const days = daysUntil(p.date);
    if (days === null) return "";
    const exam = p.exam.trim() || "your exam";
    const text = days > 1 ? `${days} days to ${exam}`
        : days === 1 ? `${exam} is tomorrow`
        : days === 0 ? `${exam} is today. Good luck!`
        : `${exam} was ${-days} ${days === -1 ? "day" : "days"} ago`;
    return text[0].toUpperCase() + text.slice(1);
}

// For the home screen: the countdown and how many tasks are left.
export function plannerSummary() {
    const p = plan();
    return { countdown: countdownText(p), left: p.tasks.filter((t) => !t.done).length };
}

window.renderPlanner = function () {
    const p = plan();
    if (document.activeElement !== $("plan-exam")) $("plan-exam").value = p.exam;
    $("plan-date").value = p.date;
    $("plan-countdown").textContent = countdownText(p) || "Pick your exam date to start the countdown.";
    $("plan-countdown-date").textContent = p.date
        ? examDay(p.date).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        : "";
    const done = p.tasks.filter((t) => t.done).length;
    $("plan-count").textContent = p.tasks.length ? `${done} of ${p.tasks.length} done` : "";
    $("plan-tasks").replaceChildren(...p.tasks.map((task, i) => {
        const li = el("li", "flex items-center gap-3 border-2 border-gray-900 bg-white px-3 py-2");
        const label = el("label", "flex items-center gap-3 flex-1 min-w-0 cursor-pointer");
        const box = el("input", "w-5 h-5 shrink-0");
        box.type = "checkbox";
        box.checked = task.done;
        box.onchange = () => { const q = plan(); q.tasks[i].done = box.checked; savePlan(q); window.renderPlanner(); };
        label.append(box, el("span", "break-words min-w-0 " + (task.done ? "line-through text-gray-500" : "font-bold"), task.text));
        const del = el("button", "w-8 h-8 shrink-0 text-red-600 hover:bg-red-100");
        del.append(icon("fa-trash"));
        del.setAttribute("aria-label", "Delete task: " + task.text);
        del.onclick = () => { const q = plan(); q.tasks.splice(i, 1); savePlan(q); window.renderPlanner(); };
        li.append(label, del);
        return li;
    }));
    if (!p.tasks.length) $("plan-tasks").append(el("li", "font-bold text-gray-700", "No tasks yet. Add the chapters and tests you want to finish."));
    $("plan-clear-done").classList.toggle("hidden", !done);
};

$("plan-exam").addEventListener("input", (e) => { const q = plan(); q.exam = e.target.value; savePlan(q); window.renderPlanner(); });
$("plan-date").addEventListener("change", (e) => { const q = plan(); q.date = e.target.value; savePlan(q); window.renderPlanner(); });
$("plan-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = $("plan-new").value.trim();
    if (!text) return;
    const q = plan();
    q.tasks.push({ text, done: false });
    savePlan(q);
    $("plan-new").value = "";
    window.renderPlanner();
});
$("plan-clear-done").onclick = () => { const q = plan(); q.tasks = q.tasks.filter((t) => !t.done); savePlan(q); window.renderPlanner(); };
