
// Symbol Table (A–Z)

class SymbolTable {
    constructor() {
        this._table = new Array(26).fill(null);
    }

    _index(key) {
        if (!/^[A-Z]$/.test(key)) {
            throw new Error("Invalid variable name: " + key);
        }
        return key.charCodeAt(0) - 65;
    }

    insert(key, value) { this._table[this._index(key)] = value; }
    search(key) { return this._table[this._index(key)]; }
    delete(key) { this._table[this._index(key)] = null; }

    entries() {
        const out = [];
        for (let i = 0; i < 26; i++) {
            const v = this._table[i];
            if (v !== null && v !== undefined) {
                out.push({ key: String.fromCharCode(65 + i), value: v });
            }
        }
        return out;
    }
}

// Postfix++ Interpreter

class PostfixInterpreter {
    constructor() {
        this.stack = [];
        this.symbolTable = new SymbolTable();
        this.MAX_STACK = 5;

        this.trigMode = "DEG";
        this.rounding = "2";

        // Stack operators
        this.stackOperators = ["DUP", "SWAP", "CLEAR"];

        // Binary operators
        this.binaryOperators = {
            "+": (a, b) => a + b,
            "-": (a, b) => a - b,
            "*": (a, b) => a * b,
            "/": (a, b) => a / b,
            "%": (a, b) => a % b,
            "^": (a, b) => Math.pow(a, b),

            ">": (a, b) => (a > b ? 1 : 0),
            "<": (a, b) => (a < b ? 1 : 0),
            "==": (a, b) => (a === b ? 1 : 0),
            "!=": (a, b) => (a !== b ? 1 : 0),
        };

        // Unary operators
        this.unaryOperators = {
            "NEG": a => -a,
            "ABS": a => Math.abs(a),
            "EXP": a => Math.exp(a),
            "CBRT": a => (Math.cbrt ? Math.cbrt(a) : Math.pow(a, 1 / 3)),

            "LOG": a => {
                if (a <= 0) throw new Error("LOG domain error");
                return Math.log10 ? Math.log10(a) : Math.log(a) / Math.LN10;
            },

            "LN": a => {
                if (a <= 0) throw new Error("LN domain error");
                return Math.log(a);
            },

            "SQRT": a => {
                if (a < 0) throw new Error("SQRT domain error");
                return Math.sqrt(a);
            },

            "SIN": a => Math.sin(this.toRad(a)),
            "COS": a => Math.cos(this.toRad(a)),
            "TAN": a => Math.tan(this.toRad(a)),

            "ASIN": a => this.fromRad(Math.asin(a)),
            "ACOS": a => this.fromRad(Math.acos(a)),
            "ATAN": a => this.fromRad(Math.atan(a)),
        };
    }

    setTrigMode(m) { this.trigMode = m; }
    setRounding(r) { this.rounding = r; }

    toRad(x) { return this.trigMode === "RAD" ? x : x * Math.PI / 180; }
    fromRad(x) { return this.trigMode === "RAD" ? x : x * 180 / Math.PI; }

    round(v) {
        if (this.rounding === "full") return v;
        const d = parseInt(this.rounding, 10);
        if (isNaN(d)) return v;
        const f = Math.pow(10, d);
        return Math.round(v * f) / f;
    }

    checkLimit() {
        if (this.stack.length >= this.MAX_STACK) {
            throw new Error("Stack overflow (max 5)");
        }
    }

    isNumber(t) { return !isNaN(parseFloat(t)); }
    isVar(t) { return /^[A-Z]$/.test(t); }

    resolve(v) {
        if (this.isVar(v)) {
            const val = this.symbolTable.search(v);
            if (val === null || val === undefined) {
                throw new Error(`Variable ${v} not assigned`);
            }
            return val;
        }
        return v;
    }

    evaluateLine(line) {
        this.stack = [];
        const tokens = line.trim().split(/\s+/);

        try {
            for (let t of tokens) {

                if (t === "PIE") {
                    this.checkLimit();
                    this.stack.push(this.round(Math.PI));
                }

                else if (this.isNumber(t)) {
                    this.checkLimit();
                    this.stack.push(parseFloat(t));
                }

                else if (this.isVar(t)) {
                    this.checkLimit();
                    this.stack.push(t);
                }

                else if (t === "=") {
                    const val = this.resolve(this.stack.pop());
                    const key = this.stack.pop();
                    if (!this.isVar(key)) throw new Error("Invalid assignment");
                    this.symbolTable.insert(key, this.round(val));
                }

                else if (t === "DUP") {
                    if (!this.stack.length) throw new Error("DUP needs value");
                    this.checkLimit();
                    this.stack.push(this.stack[this.stack.length - 1]);
                }

                else if (t === "SWAP") {
                    if (this.stack.length < 2) throw new Error("SWAP needs 2 values");
                    const a = this.stack.pop();
                    const b = this.stack.pop();
                    this.stack.push(a, b);
                }

                else if (t === "CLEAR") {
                    this.stack = [];
                }

                else if (t in this.unaryOperators) {
                    let a = this.resolve(this.stack.pop());
                    let r = this.round(this.unaryOperators[t](a));
                    this.checkLimit();
                    this.stack.push(r);
                }

                else if (t in this.binaryOperators) {
                    let b = this.resolve(this.stack.pop());
                    let a = this.resolve(this.stack.pop());
                    let r = this.round(this.binaryOperators[t](a, b));
                    this.checkLimit();
                    this.stack.push(r);
                }

                else {
                    throw new Error("Unknown token: " + t);
                }
            }

            return {
                stack: [...this.stack],
                message: this.stack.length
                    ? `Top of stack: ${this.stack[this.stack.length - 1]}`
                    : "Done",
                error: false
            };

        } catch (e) {
            return { stack: [...this.stack], message: e.message, error: true };
        }
    }

    getOperatorHelpModel() {
        return {
            constants: ["PIE"],
            unary: Object.keys(this.unaryOperators).sort(),
            binary: Object.keys(this.binaryOperators).sort(),
            stack: [...this.stackOperators].sort(),
            notes: {
                trigMode: this.trigMode,
                rounding: this.rounding
            }
        };
    }
}

// UI Wiring

const interpreter = new PostfixInterpreter();

const inputEl = document.getElementById("exprInput");
const runBtn = document.getElementById("runBtn");
const outputEl = document.getElementById("output");
const stackViewEl = document.getElementById("stackView");
const symbolTableBodyEl = document.querySelector("#symbolTable tbody");

const modeDegBtn = document.getElementById("modeDegBtn");
const modeRadBtn = document.getElementById("modeRadBtn");
const roundingSelect = document.getElementById("roundingSelect");

const toggleHelpBtn = document.getElementById("toggleHelpBtn");
const helpPanel = document.getElementById("helpPanel");
const helpContent = document.getElementById("helpContent");

function renderStack(stack) {
    stackViewEl.innerHTML = "";
    for (let i = interpreter.MAX_STACK - 1; i >= 0; i--) {
        const li = document.createElement("li");
        li.textContent = stack[i] !== undefined ? stack[i] : "—";
        stackViewEl.appendChild(li);
    }
}

function renderSymbolTable(st) {
    symbolTableBodyEl.innerHTML = "";
    const e = st.entries();
    if (!e.length) {
        symbolTableBodyEl.innerHTML = "<tr><td colspan='2'>No variables</td></tr>";
        return;
    }
    for (const { key, value } of e) {
        symbolTableBodyEl.innerHTML += `<tr><td>${key}</td><td>${value}</td></tr>`;
    }
}

function renderHelpPanel() {
    const m = interpreter.getOperatorHelpModel();
    helpContent.innerHTML = `
        <div class="group-title">Constants</div>
        <div>${m.constants.map(x => `<code>${x}</code>`).join(" ")}</div>

        <div class="group-title">Unary</div>
        <div>${m.unary.map(x => `<code>${x}</code>`).join(" ")}</div>

        <div class="group-title">Binary</div>
        <div>${m.binary.map(x => `<code>${x}</code>`).join(" ")}</div>

        <div class="group-title">Stack</div>
        <div>${m.stack.map(x => `<code>${x}</code>`).join(" ")}</div>
    `;
}

function run() {
    const r = interpreter.evaluateLine(inputEl.value);
    outputEl.textContent = r.message;
    outputEl.className = "output-log " + (r.error ? "error" : "success");
    renderStack(r.stack);
    renderSymbolTable(interpreter.symbolTable);
}

toggleHelpBtn.addEventListener("click", () => {
    helpPanel.classList.toggle("hidden");
    toggleHelpBtn.textContent =
        helpPanel.classList.contains("hidden") ? "Show operators" : "Hide operators";
    renderHelpPanel();
});

runBtn.addEventListener("click", run);
inputEl.addEventListener("keydown", e => e.key === "Enter" && run());

// INIT
renderStack([]);
renderSymbolTable(interpreter.symbolTable);
renderHelpPanel();
