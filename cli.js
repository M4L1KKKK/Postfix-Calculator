//  CLI Runner

class SymbolTable {
  constructor() {
    this._table = new Array(26).fill(null);
  }
  _index(key) {
    if (!/^[A-Z]$/.test(key)) throw new Error("Invalid variable name: " + key);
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

class PostfixInterpreter {
  constructor() {
    this.stack = [];
    this.symbolTable = new SymbolTable();
    this.MAX_STACK = 5;

    this.trigMode = "DEG";
    this.rounding = "2";

    this.stackOperators = ["DUP", "SWAP", "CLEAR"];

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

      "ASIN": a => {
        if (a < -1 || a > 1) throw new Error("ASIN domain error");
        return this.fromRad(Math.asin(a));
      },
      "ACOS": a => {
        if (a < -1 || a > 1) throw new Error("ACOS domain error");
        return this.fromRad(Math.acos(a));
      },
      "ATAN": a => this.fromRad(Math.atan(a)),
    };
  }

  setTrigMode(m) {
    if (m !== "DEG" && m !== "RAD") throw new Error("Trig mode must be DEG or RAD");
    this.trigMode = m;
  }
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

  isNumber(t) { return t !== "" && !isNaN(parseFloat(t)); }
  isVar(t) { return /^[A-Z]$/.test(t); }

  resolve(v) {
    if (this.isVar(v)) {
      const val = this.symbolTable.search(v);
      if (val === null || val === undefined) throw new Error(`Variable ${v} not assigned`);
      return val;
    }
    return v;
  }

  evaluateLine(line) {
    this.stack = [];
    const trimmed = String(line).trim();
    if (!trimmed) return { stack: [], message: "No expression entered.", error: false };

    const tokens = trimmed.split(/\s+/);

    try {
      for (const t of tokens) {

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
          if (!this.isVar(key)) throw new Error("Left side of '=' must be A–Z");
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
          const a = this.resolve(this.stack.pop());
          const r = this.round(this.unaryOperators[t](a));
          this.checkLimit();
          this.stack.push(r);
        }

        else if (t in this.binaryOperators) {
          const b = this.resolve(this.stack.pop());
          const a = this.resolve(this.stack.pop());
          const r = this.round(this.binaryOperators[t](a, b));
          this.checkLimit();
          this.stack.push(r);
        }

        else {
          throw new Error("Unknown token: " + t);
        }
      }

      return {
        stack: [...this.stack],
        message: this.stack.length ? `Top of stack: ${this.stack[this.stack.length - 1]}` : "Done",
        error: false
      };

    } catch (e) {
      return { stack: [...this.stack], message: e.message, error: true };
    }
  }
}


// CLI UI

const readline = require("readline");

const interpreter = new PostfixInterpreter();

function printHelp() {
  console.log(`
Postfix++ CLI (stack limit = 5)
Commands:
  :help              show this help
  :mode DEG|RAD      set trig mode
  :round full|0..6   set rounding
  :vars              list assigned variables
  :ops               list available operators
  :exit              quit

Examples:
  3 4 5 + *
  A 2 =
  A 27 = A CBRT
  90 SIN
  5 DUP *
  5 3 > 
`);
}

function printOps() {
  const unary = Object.keys(interpreter.unaryOperators).sort().join(" ");
  const binary = Object.keys(interpreter.binaryOperators).sort().join(" ");
  const stackOps = interpreter.stackOperators.join(" ");
  console.log("Constants: PIE");
  console.log("Unary:    " + unary);
  console.log("Binary:   " + binary);
  console.log("Stack:    " + stackOps);
}

function printVars() {
  const entries = interpreter.symbolTable.entries();
  if (!entries.length) {
    console.log("No variables assigned.");
    return;
  }
  for (const e of entries) console.log(`${e.key} = ${e.value}`);
}

printHelp();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "postfix++> "
});

rl.prompt();

rl.on("line", (line) => {
  const s = line.trim();

  try {
    if (!s) { rl.prompt(); return; }

    if (s === ":help") { printHelp(); rl.prompt(); return; }
    if (s === ":ops") { printOps(); rl.prompt(); return; }
    if (s === ":vars") { printVars(); rl.prompt(); return; }
    if (s === ":exit") { rl.close(); return; }

    if (s.startsWith(":mode")) {
      const parts = s.split(/\s+/);
      interpreter.setTrigMode((parts[1] || "").toUpperCase());
      console.log("Trig mode =", interpreter.trigMode);
      rl.prompt();
      return;
    }

    if (s.startsWith(":round")) {
      const parts = s.split(/\s+/);
      interpreter.setRounding(parts[1] || "2");
      console.log("Rounding =", interpreter.rounding);
      rl.prompt();
      return;
    }

    const result = interpreter.evaluateLine(s);

    console.log(result.error ? "ERROR:" : "OK:", result.message);
    console.log("STACK:", result.stack);

  } catch (e) {
    console.log("ERROR:", e.message);
  }

  rl.prompt();
}).on("close", () => {
  console.log("\nBye 👋");
  process.exit(0);
});
