export interface PythonError {
  type: string;
  message: string;
  line?: number;
  hint?: string;
}

export interface PythonRunResult {
  stdout: string;
  lines: string[];
  error: PythonError | null;
  globals: Record<string, unknown>;
  executionTimeMs: number;
}

export interface ChallengeTestCase {
  id: string;
  label: string;
  description: string;
  /** Optional Python snippet appended after user code that prints or asserts */
  testCode?: string;
  /** Expected trimmed stdout lines or exact stdout */
  expectedOutput?: string;
  /** Optional inputs fed to input() */
  inputs?: string[];
  /** Custom validator over result */
  assertExpression?: string;
}

export interface ChallengeTestResult {
  id: string;
  label: string;
  description: string;
  passed: boolean;
  expected: string;
  actual: string;
  errorMessage?: string;
}

class PyRuntimeError extends Error {
  pyType: string;
  line?: number;
  hint?: string;
  constructor(pyType: string, message: string, line?: number, hint?: string) {
    super(message);
    this.pyType = pyType;
    this.line = line;
    this.hint = hint;
  }
}

class BreakSignal {}
class ContinueSignal {}
class ReturnSignal {
  value: PyVal;
  constructor(value: PyVal) {
    this.value = value;
  }
}

interface PyTuple {
  __type: 'tuple';
  items: PyVal[];
}

interface PySet {
  __type: 'set';
  items: PyVal[];
}

interface PyDict {
  __type: 'dict';
  entries: [PyVal, PyVal][];
}

interface PyRange {
  __type: 'range';
  start: number;
  stop: number;
  step: number;
}

interface PyFunction {
  __type: 'function';
  name: string;
  params: { name: string; defaultVal?: Expr; isVarArgs?: boolean }[];
  body: Stmt[];
  closure: Env;
  isBuiltin?: false;
}

interface PyBuiltin {
  __type: 'builtin';
  name: string;
  fn: (args: PyVal[], kwargs: Record<string, PyVal>, line: number) => PyVal;
}

interface PyClass {
  __type: 'class';
  name: string;
  base: PyClass | null;
  methods: Record<string, PyFunction>;
  attrs: Record<string, PyVal>;
}

interface PyInstance {
  __type: 'instance';
  cls: PyClass;
  attrs: Record<string, PyVal>;
}

interface PyBoundMethod {
  __type: 'bound_method';
  self: PyVal;
  fn: PyFunction | PyBuiltin;
}

interface PyModule {
  __type: 'module';
  name: string;
  attrs: Record<string, PyVal>;
}

type PyVal =
  | null
  | boolean
  | number
  | string
  | PyVal[]
  | PyTuple
  | PySet
  | PyDict
  | PyRange
  | PyFunction
  | PyBuiltin
  | PyClass
  | PyInstance
  | PyBoundMethod
  | PyModule;

type TokType =
  | 'NUMBER'
  | 'STRING'
  | 'FSTRING'
  | 'IDENT'
  | 'KEYWORD'
  | 'OP'
  | 'NEWLINE'
  | 'INDENT'
  | 'DEDENT'
  | 'EOF';

interface Token {
  type: TokType;
  value: string;
  line: number;
}

const KEYWORDS = new Set([
  'False',
  'None',
  'True',
  'and',
  'as',
  'assert',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
]);

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const lines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const indentStack: number[] = [0];
  let bracketDepth = 0;

  let lineIdx = 0;
  while (lineIdx < lines.length) {
    const rawLine = lines[lineIdx];
    const lineNum = lineIdx + 1;

    // Count leading spaces (tabs = 4 spaces)
    let pos = 0;
    let indent = 0;
    while (pos < rawLine.length && (rawLine[pos] === ' ' || rawLine[pos] === '\t')) {
      indent += rawLine[pos] === '\t' ? 4 : 1;
      pos++;
    }

    // Blank or comment-only line
    if (pos >= rawLine.length || rawLine[pos] === '#') {
      lineIdx++;
      continue;
    }

    if (bracketDepth === 0) {
      const topIndent = indentStack[indentStack.length - 1];
      if (indent > topIndent) {
        indentStack.push(indent);
        tokens.push({ type: 'INDENT', value: '', line: lineNum });
      } else if (indent < topIndent) {
        while (indentStack.length > 1 && indentStack[indentStack.length - 1] > indent) {
          indentStack.pop();
          tokens.push({ type: 'DEDENT', value: '', line: lineNum });
        }
        if (indentStack[indentStack.length - 1] !== indent) {
          throw new PyRuntimeError(
            'IndentationError',
            'unindent does not match any outer indentation level',
            lineNum,
            'Align blocks consistently using 4 spaces per indentation level.'
          );
        }
      }
    }

    // Scan characters on this line (handling multiline strings too)
    while (pos < rawLine.length) {
      const ch = rawLine[pos];
      if (ch === ' ' || ch === '\t') {
        pos++;
        continue;
      }
      if (ch === '#') {
        break;
      }

      // Check f-string or regular string
      const isFString =
        (ch === 'f' || ch === 'F') &&
        pos + 1 < rawLine.length &&
        (rawLine[pos + 1] === '"' || rawLine[pos + 1] === "'");

      if (isFString || ch === '"' || ch === "'") {
        let fPrefix = false;
        if (isFString) {
          fPrefix = true;
          pos++;
        }
        const quote = rawLine[pos];
        const isTriple =
          rawLine.slice(pos, pos + 3) === quote.repeat(3);
        pos += isTriple ? 3 : 1;

        let strVal = '';
        let closed = false;
        while (!closed) {
          while (pos < rawLine.length) {
            const c = rawLine[pos];
            if (isTriple) {
              if (rawLine.slice(pos, pos + 3) === quote.repeat(3)) {
                pos += 3;
                closed = true;
                break;
              }
              if (c === '\\' && pos + 1 < rawLine.length) {
                strVal += decodeEscape(rawLine[pos + 1]);
                pos += 2;
                continue;
              }
              strVal += c;
              pos++;
            } else {
              if (c === quote) {
                pos++;
                closed = true;
                break;
              }
              if (c === '\\' && pos + 1 < rawLine.length) {
                strVal += decodeEscape(rawLine[pos + 1]);
                pos += 2;
                continue;
              }
              strVal += c;
              pos++;
            }
          }
          if (!closed) {
            if (isTriple && lineIdx + 1 < lines.length) {
              strVal += '\n';
              lineIdx++;
              // Switch rawLine reference
              pos = 0;
              // Rebind via helper isn't needed if we break and adjust; let's handle carefully:
              break;
            } else {
              throw new PyRuntimeError(
                'SyntaxError',
                'unterminated string literal',
                lineNum,
                'Check for a missing closing quote (" or \').'
              );
            }
          }
        }
        // Handle multi-line triple string cleanly if it continued across lines
        if (!closed && isTriple) {
          while (!closed && lineIdx < lines.length) {
            const cur = lines[lineIdx];
            while (pos < cur.length) {
              if (cur.slice(pos, pos + 3) === quote.repeat(3)) {
                pos += 3;
                closed = true;
                break;
              }
              strVal += cur[pos];
              pos++;
            }
            if (!closed) {
              strVal += '\n';
              lineIdx++;
              pos = 0;
            }
          }
          if (!closed) {
            throw new PyRuntimeError('SyntaxError', 'EOF while scanning triple-quoted string literal', lineNum);
          }
          // Continue scanning rest of lines[lineIdx] after closing triple quote
          tokens.push({ type: fPrefix ? 'FSTRING' : 'STRING', value: strVal, line: lineNum });
          const remaining = lines[lineIdx].slice(pos).trim();
          if (remaining && !remaining.startsWith('#')) {
            // Re-insert remaining part onto lines
            lines[lineIdx] = lines[lineIdx].slice(pos);
            pos = 0;
            continue;
          }
          break;
        }

        tokens.push({ type: fPrefix ? 'FSTRING' : 'STRING', value: strVal, line: lineNum });
        continue;
      }

      // Numbers
      if (/[0-9]/.test(ch) || (ch === '.' && pos + 1 < rawLine.length && /[0-9]/.test(rawLine[pos + 1]))) {
        let numStr = '';
        let hasDot = false;
        while (pos < rawLine.length && (/[0-9_]/.test(rawLine[pos]) || (rawLine[pos] === '.' && !hasDot))) {
          if (rawLine[pos] === '.') {
            if (pos + 1 < rawLine.length && rawLine[pos + 1] === '.') break;
            hasDot = true;
          }
          if (rawLine[pos] !== '_') numStr += rawLine[pos];
          pos++;
        }
        tokens.push({ type: 'NUMBER', value: numStr, line: lineNum });
        continue;
      }

      // Identifiers & Keywords
      if (/[A-Za-z_]/.test(ch)) {
        let ident = '';
        while (pos < rawLine.length && /[A-Za-z0-9_]/.test(rawLine[pos])) {
          ident += rawLine[pos];
          pos++;
        }
        tokens.push({
          type: KEYWORDS.has(ident) ? 'KEYWORD' : 'IDENT',
          value: ident,
          line: lineNum,
        });
        continue;
      }

      // 3-char operators
      const three = rawLine.slice(pos, pos + 3);
      if (three === '//=' || three === '**=' || three === '>>=' || three === '<<=') {
        tokens.push({ type: 'OP', value: three, line: lineNum });
        pos += 3;
        continue;
      }

      // 2-char operators
      const two = rawLine.slice(pos, pos + 2);
      if (
        two === '==' ||
        two === '!=' ||
        two === '<=' ||
        two === '>=' ||
        two === '//' ||
        two === '**' ||
        two === '+=' ||
        two === '-=' ||
        two === '*=' ||
        two === '/=' ||
        two === '%=' ||
        two === '->' ||
        two === '<<' ||
        two === '>>'
      ) {
        tokens.push({ type: 'OP', value: two, line: lineNum });
        pos += 2;
        continue;
      }

      // Single-char operators & delimiters
      if ('+-*/%()[]{}:.,=<>!&|^~@'.includes(ch)) {
        if (ch === '(' || ch === '[' || ch === '{') bracketDepth++;
        if (ch === ')' || ch === ']' || ch === '}') bracketDepth = Math.max(0, bracketDepth - 1);
        tokens.push({ type: 'OP', value: ch, line: lineNum });
        pos++;
        continue;
      }

      throw new PyRuntimeError('SyntaxError', `invalid character '${ch}'`, lineNum);
    }

    if (bracketDepth === 0) {
      tokens.push({ type: 'NEWLINE', value: '', line: lineNum });
    }
    lineIdx++;
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ type: 'DEDENT', value: '', line: lines.length });
  }
  tokens.push({ type: 'EOF', value: '', line: lines.length });
  return tokens;
}

function decodeEscape(c: string): string {
  switch (c) {
    case 'n':
      return '\n';
    case 't':
      return '\t';
    case 'r':
      return '\r';
    case '\\':
      return '\\';
    case "'":
      return "'";
    case '"':
      return '"';
    case '0':
      return '\0';
    default:
      return '\\' + c;
  }
}

// AST Definitions
type Expr =
  | { kind: 'lit'; val: PyVal; line: number }
  | { kind: 'fstring'; raw: string; line: number }
  | { kind: 'ident'; name: string; line: number }
  | { kind: 'list'; items: Expr[]; line: number }
  | { kind: 'tuple'; items: Expr[]; line: number }
  | { kind: 'dict'; entries: [Expr, Expr][]; line: number }
  | { kind: 'set'; items: Expr[]; line: number }
  | { kind: 'listcomp'; elt: Expr; target: AssignTarget; iter: Expr; cond?: Expr; line: number }
  | { kind: 'unary'; op: string; expr: Expr; line: number }
  | { kind: 'binary'; op: string; left: Expr; right: Expr; line: number }
  | { kind: 'compare'; left: Expr; ops: string[]; comparators: Expr[]; line: number }
  | { kind: 'ternary'; body: Expr; test: Expr; orelse: Expr; line: number }
  | { kind: 'lambda'; params: string[]; body: Expr; line: number }
  | { kind: 'call'; fn: Expr; args: { expr: Expr; star?: boolean }[]; kwargs: { name: string; expr: Expr }[]; line: number }
  | { kind: 'attr'; obj: Expr; name: string; line: number }
  | { kind: 'subscript'; obj: Expr; index: Expr; line: number }
  | { kind: 'slice'; obj: Expr; start?: Expr; stop?: Expr; step?: Expr; line: number };

type AssignTarget =
  | { kind: 'ident'; name: string; line: number }
  | { kind: 'attr'; obj: Expr; name: string; line: number }
  | { kind: 'subscript'; obj: Expr; index: Expr; line: number }
  | { kind: 'tuple'; items: AssignTarget[]; line: number };

type Stmt =
  | { kind: 'expr'; expr: Expr; line: number }
  | { kind: 'assign'; targets: AssignTarget[]; value: Expr; line: number }
  | { kind: 'augassign'; target: AssignTarget; op: string; value: Expr; line: number }
  | { kind: 'pass'; line: number }
  | { kind: 'break'; line: number }
  | { kind: 'continue'; line: number }
  | { kind: 'return'; value?: Expr; line: number }
  | { kind: 'del'; target: AssignTarget; line: number }
  | { kind: 'assert'; test: Expr; msg?: Expr; line: number }
  | { kind: 'global'; names: string[]; line: number }
  | { kind: 'import'; modules: { name: string; alias?: string }[]; line: number }
  | { kind: 'from_import'; module: string; names: { name: string; alias?: string }[]; line: number }
  | { kind: 'if'; branches: { test: Expr; body: Stmt[] }[]; orelse: Stmt[]; line: number }
  | { kind: 'while'; test: Expr; body: Stmt[]; orelse: Stmt[]; line: number }
  | { kind: 'for'; target: AssignTarget; iter: Expr; body: Stmt[]; orelse: Stmt[]; line: number }
  | { kind: 'def'; name: string; params: { name: string; defaultVal?: Expr; isVarArgs?: boolean }[]; body: Stmt[]; line: number }
  | { kind: 'class'; name: string; base?: Expr; body: Stmt[]; line: number }
  | { kind: 'try'; body: Stmt[]; handlers: { excType?: string; name?: string; body: Stmt[] }[]; finallyBody: Stmt[]; line: number }
  | { kind: 'raise'; exc?: Expr; line: number };

class Parser {
  tokens: Token[];
  pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  advance(): Token {
    const t = this.peek();
    if (t.type !== 'EOF') this.pos++;
    return t;
  }

  match(type: TokType, value?: string): boolean {
    const t = this.peek();
    if (t.type !== type) return false;
    if (value !== undefined && t.value !== value) return false;
    return true;
  }

  consume(type: TokType, value?: string, msg?: string): Token {
    const t = this.peek();
    if (!this.match(type, value)) {
      throw new PyRuntimeError(
        'SyntaxError',
        msg || `expected ${value || type}, got '${t.value || t.type}'`,
        t.line
      );
    }
    return this.advance();
  }

  skipNewlines() {
    while (this.match('NEWLINE')) this.advance();
  }

  parseProgram(): Stmt[] {
    const stmts: Stmt[] = [];
    this.skipNewlines();
    while (!this.match('EOF')) {
      stmts.push(this.parseStmt());
      this.skipNewlines();
    }
    return stmts;
  }

  parseBlock(): Stmt[] {
    this.consume('OP', ':', "expected ':' before block");
    this.consume('NEWLINE', undefined, 'expected newline after :');
    this.consume('INDENT', undefined, 'expected an indented block');
    const stmts: Stmt[] = [];
    while (!this.match('DEDENT') && !this.match('EOF')) {
      this.skipNewlines();
      if (this.match('DEDENT') || this.match('EOF')) break;
      stmts.push(this.parseStmt());
      this.skipNewlines();
    }
    if (this.match('DEDENT')) this.advance();
    return stmts;
  }

  parseStmt(): Stmt {
    const t = this.peek();
    if (t.type === 'KEYWORD') {
      switch (t.value) {
        case 'if':
          return this.parseIf();
        case 'while':
          return this.parseWhile();
        case 'for':
          return this.parseFor();
        case 'def':
          return this.parseDef();
        case 'class':
          return this.parseClass();
        case 'try':
          return this.parseTry();
        case 'return':
          return this.parseReturn();
        case 'pass':
          this.advance();
          this.endSimpleStmt();
          return { kind: 'pass', line: t.line };
        case 'break':
          this.advance();
          this.endSimpleStmt();
          return { kind: 'break', line: t.line };
        case 'continue':
          this.advance();
          this.endSimpleStmt();
          return { kind: 'continue', line: t.line };
        case 'del': {
          this.advance();
          const target = this.exprToTarget(this.parseExpr());
          this.endSimpleStmt();
          return { kind: 'del', target, line: t.line };
        }
        case 'assert': {
          this.advance();
          const test = this.parseExpr();
          let msg: Expr | undefined;
          if (this.match('OP', ',')) {
            this.advance();
            msg = this.parseExpr();
          }
          this.endSimpleStmt();
          return { kind: 'assert', test, msg, line: t.line };
        }
        case 'global': {
          this.advance();
          const names: string[] = [this.consume('IDENT').value];
          while (this.match('OP', ',')) {
            this.advance();
            names.push(this.consume('IDENT').value);
          }
          this.endSimpleStmt();
          return { kind: 'global', names, line: t.line };
        }
        case 'import':
          return this.parseImport();
        case 'from':
          return this.parseFromImport();
        case 'raise': {
          this.advance();
          let exc: Expr | undefined;
          if (!this.match('NEWLINE') && !this.match('EOF')) {
            exc = this.parseExpr();
          }
          this.endSimpleStmt();
          return { kind: 'raise', exc, line: t.line };
        }
      }
    }

    // Expression, Assignment, or Augmented Assignment
    const expr = this.parseTupleOrExpr();
    if (this.match('OP', '=')) {
      const targets: AssignTarget[] = [this.exprToTarget(expr)];
      while (this.match('OP', '=')) {
        this.advance();
        const rhs = this.parseTupleOrExpr();
        if (this.match('OP', '=')) {
          targets.push(this.exprToTarget(rhs));
        } else {
          this.endSimpleStmt();
          return { kind: 'assign', targets, value: rhs, line: t.line };
        }
      }
    }

    const augOps = ['+=', '-=', '*=', '/=', '//=', '%=', '**='];
    const cur = this.peek();
    if (cur.type === 'OP' && augOps.includes(cur.value)) {
      const op = this.advance().value;
      const val = this.parseTupleOrExpr();
      this.endSimpleStmt();
      return { kind: 'augassign', target: this.exprToTarget(expr), op, value: val, line: t.line };
    }

    this.endSimpleStmt();
    return { kind: 'expr', expr, line: t.line };
  }

  endSimpleStmt() {
    if (this.match('NEWLINE')) this.advance();
    else if (this.match('OP', ';')) this.advance();
    else if (!this.match('EOF') && !this.match('DEDENT')) {
      const t = this.peek();
      throw new PyRuntimeError('SyntaxError', `unexpected token '${t.value}'`, t.line);
    }
  }

  parseIf(): Stmt {
    const line = this.consume('KEYWORD', 'if').line;
    const branches: { test: Expr; body: Stmt[] }[] = [];
    const test = this.parseExpr();
    const body = this.parseBlock();
    branches.push({ test, body });

    while (this.match('KEYWORD', 'elif')) {
      this.advance();
      const eTest = this.parseExpr();
      const eBody = this.parseBlock();
      branches.push({ test: eTest, body: eBody });
    }

    let orelse: Stmt[] = [];
    if (this.match('KEYWORD', 'else')) {
      this.advance();
      orelse = this.parseBlock();
    }
    return { kind: 'if', branches, orelse, line };
  }

  parseWhile(): Stmt {
    const line = this.consume('KEYWORD', 'while').line;
    const test = this.parseExpr();
    const body = this.parseBlock();
    let orelse: Stmt[] = [];
    if (this.match('KEYWORD', 'else')) {
      this.advance();
      orelse = this.parseBlock();
    }
    return { kind: 'while', test, body, orelse, line };
  }

  parseFor(): Stmt {
    const line = this.consume('KEYWORD', 'for').line;
    // Parse target list up to 'in'
    const targets: Expr[] = [this.parsePrimaryOrAttr()];
    while (this.match('OP', ',')) {
      this.advance();
      if (this.match('KEYWORD', 'in')) break;
      targets.push(this.parsePrimaryOrAttr());
    }
    const targetExpr: Expr =
      targets.length === 1 ? targets[0] : { kind: 'tuple', items: targets, line };
    this.consume('KEYWORD', 'in', "expected 'in' in for loop");
    const iter = this.parseTupleOrExpr();
    const body = this.parseBlock();
    let orelse: Stmt[] = [];
    if (this.match('KEYWORD', 'else')) {
      this.advance();
      orelse = this.parseBlock();
    }
    return { kind: 'for', target: this.exprToTarget(targetExpr), iter, body, orelse, line };
  }

  parseDef(): Stmt {
    const line = this.consume('KEYWORD', 'def').line;
    const name = this.consume('IDENT', undefined, 'expected function name').value;
    this.consume('OP', '(');
    const params: { name: string; defaultVal?: Expr; isVarArgs?: boolean }[] = [];
    while (!this.match('OP', ')')) {
      let isVarArgs = false;
      if (this.match('OP', '*')) {
        this.advance();
        isVarArgs = true;
      }
      const pName = this.consume('IDENT', undefined, 'expected parameter name').value;
      let defaultVal: Expr | undefined;
      if (this.match('OP', '=')) {
        this.advance();
        defaultVal = this.parseExpr();
      }
      params.push({ name: pName, defaultVal, isVarArgs });
      if (this.match('OP', ',')) this.advance();
      else break;
    }
    this.consume('OP', ')');
    // Optional return type annotation -> Type
    if (this.match('OP', '->')) {
      this.advance();
      this.parseExpr();
    }
    const body = this.parseBlock();
    return { kind: 'def', name, params, body, line };
  }

  parseClass(): Stmt {
    const line = this.consume('KEYWORD', 'class').line;
    const name = this.consume('IDENT').value;
    let base: Expr | undefined;
    if (this.match('OP', '(')) {
      this.advance();
      if (!this.match('OP', ')')) {
        base = this.parseExpr();
      }
      this.consume('OP', ')');
    }
    const body = this.parseBlock();
    return { kind: 'class', name, base, body, line };
  }

  parseTry(): Stmt {
    const line = this.consume('KEYWORD', 'try').line;
    const body = this.parseBlock();
    const handlers: { excType?: string; name?: string; body: Stmt[] }[] = [];
    while (this.match('KEYWORD', 'except')) {
      this.advance();
      let excType: string | undefined;
      let name: string | undefined;
      if (!this.match('OP', ':')) {
        excType = this.consume('IDENT').value;
        if (this.match('KEYWORD', 'as')) {
          this.advance();
          name = this.consume('IDENT').value;
        }
      }
      const hBody = this.parseBlock();
      handlers.push({ excType, name, body: hBody });
    }
    let finallyBody: Stmt[] = [];
    if (this.match('KEYWORD', 'finally')) {
      this.advance();
      finallyBody = this.parseBlock();
    }
    return { kind: 'try', body, handlers, finallyBody, line };
  }

  parseReturn(): Stmt {
    const line = this.consume('KEYWORD', 'return').line;
    if (this.match('NEWLINE') || this.match('EOF') || this.match('DEDENT')) {
      this.endSimpleStmt();
      return { kind: 'return', line };
    }
    const value = this.parseTupleOrExpr();
    this.endSimpleStmt();
    return { kind: 'return', value, line };
  }

  parseImport(): Stmt {
    const line = this.consume('KEYWORD', 'import').line;
    const modules: { name: string; alias?: string }[] = [];
    do {
      if (this.match('OP', ',')) this.advance();
      const name = this.consume('IDENT').value;
      let alias: string | undefined;
      if (this.match('KEYWORD', 'as')) {
        this.advance();
        alias = this.consume('IDENT').value;
      }
      modules.push({ name, alias });
    } while (this.match('OP', ','));
    this.endSimpleStmt();
    return { kind: 'import', modules, line };
  }

  parseFromImport(): Stmt {
    const line = this.consume('KEYWORD', 'from').line;
    const module = this.consume('IDENT').value;
    this.consume('KEYWORD', 'import');
    const names: { name: string; alias?: string }[] = [];
    do {
      if (this.match('OP', ',')) this.advance();
      const name = this.consume('IDENT').value;
      let alias: string | undefined;
      if (this.match('KEYWORD', 'as')) {
        this.advance();
        alias = this.consume('IDENT').value;
      }
      names.push({ name, alias });
    } while (this.match('OP', ','));
    this.endSimpleStmt();
    return { kind: 'from_import', module, names, line };
  }

  exprToTarget(expr: Expr): AssignTarget {
    if (expr.kind === 'ident') return { kind: 'ident', name: expr.name, line: expr.line };
    if (expr.kind === 'attr') return { kind: 'attr', obj: expr.obj, name: expr.name, line: expr.line };
    if (expr.kind === 'subscript') return { kind: 'subscript', obj: expr.obj, index: expr.index, line: expr.line };
    if (expr.kind === 'tuple' || expr.kind === 'list') {
      return { kind: 'tuple', items: expr.items.map((i) => this.exprToTarget(i)), line: expr.line };
    }
    throw new PyRuntimeError('SyntaxError', 'cannot assign to expression', expr.line);
  }

  parseTupleOrExpr(): Expr {
    const first = this.parseExpr();
    if (!this.match('OP', ',')) return first;
    const items: Expr[] = [first];
    while (this.match('OP', ',')) {
      this.advance();
      if (
        this.match('NEWLINE') ||
        this.match('EOF') ||
        this.match('OP', '=') ||
        this.match('OP', ')') ||
        this.match('OP', ']') ||
        this.match('OP', ':')
      ) {
        break;
      }
      items.push(this.parseExpr());
    }
    return { kind: 'tuple', items, line: first.line };
  }

  parseExpr(): Expr {
    if (this.match('KEYWORD', 'lambda')) {
      const line = this.advance().line;
      const params: string[] = [];
      if (!this.match('OP', ':')) {
        params.push(this.consume('IDENT').value);
        while (this.match('OP', ',')) {
          this.advance();
          params.push(this.consume('IDENT').value);
        }
      }
      this.consume('OP', ':');
      const body = this.parseExpr();
      return { kind: 'lambda', params, body, line };
    }
    const body = this.parseOr();
    if (this.match('KEYWORD', 'if')) {
      const line = this.advance().line;
      const test = this.parseOr();
      this.consume('KEYWORD', 'else', "expected 'else' in conditional expression");
      const orelse = this.parseExpr();
      return { kind: 'ternary', body, test, orelse, line };
    }
    return body;
  }

  parseOr(): Expr {
    let left = this.parseAnd();
    while (this.match('KEYWORD', 'or')) {
      const t = this.advance();
      const right = this.parseAnd();
      left = { kind: 'binary', op: 'or', left, right, line: t.line };
    }
    return left;
  }

  parseAnd(): Expr {
    let left = this.parseNot();
    while (this.match('KEYWORD', 'and')) {
      const t = this.advance();
      const right = this.parseNot();
      left = { kind: 'binary', op: 'and', left, right, line: t.line };
    }
    return left;
  }

  parseNot(): Expr {
    if (this.match('KEYWORD', 'not')) {
      const t = this.advance();
      return { kind: 'unary', op: 'not', expr: this.parseNot(), line: t.line };
    }
    return this.parseCompare();
  }

  parseCompare(): Expr {
    const left = this.parseBitOr();
    const ops: string[] = [];
    const comparators: Expr[] = [];
    while (true) {
      const t = this.peek();
      if (t.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) {
        ops.push(this.advance().value);
        comparators.push(this.parseBitOr());
      } else if (t.type === 'KEYWORD' && t.value === 'in') {
        this.advance();
        ops.push('in');
        comparators.push(this.parseBitOr());
      } else if (t.type === 'KEYWORD' && t.value === 'not' && this.peek(1).type === 'KEYWORD' && this.peek(1).value === 'in') {
        this.advance();
        this.advance();
        ops.push('not in');
        comparators.push(this.parseBitOr());
      } else if (t.type === 'KEYWORD' && t.value === 'is') {
        this.advance();
        if (this.match('KEYWORD', 'not')) {
          this.advance();
          ops.push('is not');
        } else {
          ops.push('is');
        }
        comparators.push(this.parseBitOr());
      } else {
        break;
      }
    }
    if (ops.length === 0) return left;
    return { kind: 'compare', left, ops, comparators, line: left.line };
  }

  parseBitOr(): Expr {
    let left = this.parseBitXor();
    while (this.match('OP', '|')) {
      const t = this.advance();
      left = { kind: 'binary', op: '|', left, right: this.parseBitXor(), line: t.line };
    }
    return left;
  }

  parseBitXor(): Expr {
    let left = this.parseBitAnd();
    while (this.match('OP', '^')) {
      const t = this.advance();
      left = { kind: 'binary', op: '^', left, right: this.parseBitAnd(), line: t.line };
    }
    return left;
  }

  parseBitAnd(): Expr {
    let left = this.parseShift();
    while (this.match('OP', '&')) {
      const t = this.advance();
      left = { kind: 'binary', op: '&', left, right: this.parseShift(), line: t.line };
    }
    return left;
  }

  parseShift(): Expr {
    let left = this.parseAdd();
    while (this.match('OP', '<<') || this.match('OP', '>>')) {
      const t = this.advance();
      left = { kind: 'binary', op: t.value, left, right: this.parseAdd(), line: t.line };
    }
    return left;
  }

  parseAdd(): Expr {
    let left = this.parseMul();
    while (this.match('OP', '+') || this.match('OP', '-')) {
      const t = this.advance();
      left = { kind: 'binary', op: t.value, left, right: this.parseMul(), line: t.line };
    }
    return left;
  }

  parseMul(): Expr {
    let left = this.parseUnary();
    while (
      this.match('OP', '*') ||
      this.match('OP', '/') ||
      this.match('OP', '//') ||
      this.match('OP', '%')
    ) {
      const t = this.advance();
      left = { kind: 'binary', op: t.value, left, right: this.parseUnary(), line: t.line };
    }
    return left;
  }

  parseUnary(): Expr {
    if (this.match('OP', '-') || this.match('OP', '+') || this.match('OP', '~')) {
      const t = this.advance();
      return { kind: 'unary', op: t.value, expr: this.parseUnary(), line: t.line };
    }
    return this.parsePower();
  }

  parsePower(): Expr {
    const left = this.parsePrimaryOrAttr();
    if (this.match('OP', '**')) {
      const t = this.advance();
      return { kind: 'binary', op: '**', left, right: this.parseUnary(), line: t.line };
    }
    return left;
  }

  parsePrimaryOrAttr(): Expr {
    let expr = this.parseAtom();
    while (true) {
      if (this.match('OP', '.')) {
        const line = this.advance().line;
        const name = this.consume('IDENT', undefined, 'expected attribute name').value;
        expr = { kind: 'attr', obj: expr, name, line };
      } else if (this.match('OP', '(')) {
        const line = this.advance().line;
        const args: { expr: Expr; star?: boolean }[] = [];
        const kwargs: { name: string; expr: Expr }[] = [];
        while (!this.match('OP', ')')) {
          if (this.match('OP', '*')) {
            this.advance();
            args.push({ expr: this.parseExpr(), star: true });
          } else if (this.peek().type === 'IDENT' && this.peek(1).type === 'OP' && this.peek(1).value === '=') {
            const name = this.advance().value;
            this.advance();
            kwargs.push({ name, expr: this.parseExpr() });
          } else {
            args.push({ expr: this.parseExpr() });
          }
          if (this.match('OP', ',')) this.advance();
          else break;
        }
        this.consume('OP', ')');
        expr = { kind: 'call', fn: expr, args, kwargs, line };
      } else if (this.match('OP', '[')) {
        const line = this.advance().line;
        if (this.match('OP', ':')) {
          // slice [:stop[:step]]
          this.advance();
          const stop = !this.match('OP', ':') && !this.match('OP', ']') ? this.parseExpr() : undefined;
          let step: Expr | undefined;
          if (this.match('OP', ':')) {
            this.advance();
            if (!this.match('OP', ']')) step = this.parseExpr();
          }
          this.consume('OP', ']');
          expr = { kind: 'slice', obj: expr, stop, step, line };
        } else {
          const first = this.parseExpr();
          if (this.match('OP', ':')) {
            this.advance();
            const stop = !this.match('OP', ':') && !this.match('OP', ']') ? this.parseExpr() : undefined;
            let step: Expr | undefined;
            if (this.match('OP', ':')) {
              this.advance();
              if (!this.match('OP', ']')) step = this.parseExpr();
            }
            this.consume('OP', ']');
            expr = { kind: 'slice', obj: expr, start: first, stop, step, line };
          } else {
            this.consume('OP', ']');
            expr = { kind: 'subscript', obj: expr, index: first, line };
          }
        }
      } else {
        break;
      }
    }
    return expr;
  }

  parseAtom(): Expr {
    const t = this.peek();
    if (t.type === 'NUMBER') {
      this.advance();
      const val = t.value.includes('.') ? parseFloat(t.value) : parseInt(t.value, 10);
      return { kind: 'lit', val, line: t.line };
    }
    if (t.type === 'STRING') {
      this.advance();
      // Concatenate adjacent string literals like Python does
      let combined = t.value;
      while (this.match('STRING')) {
        combined += this.advance().value;
      }
      return { kind: 'lit', val: combined, line: t.line };
    }
    if (t.type === 'FSTRING') {
      this.advance();
      return { kind: 'fstring', raw: t.value, line: t.line };
    }
    if (t.type === 'KEYWORD') {
      if (t.value === 'True') {
        this.advance();
        return { kind: 'lit', val: true, line: t.line };
      }
      if (t.value === 'False') {
        this.advance();
        return { kind: 'lit', val: false, line: t.line };
      }
      if (t.value === 'None') {
        this.advance();
        return { kind: 'lit', val: null, line: t.line };
      }
    }
    if (t.type === 'IDENT') {
      this.advance();
      return { kind: 'ident', name: t.value, line: t.line };
    }
    if (t.type === 'OP' && t.value === '(') {
      const line = this.advance().line;
      if (this.match('OP', ')')) {
        this.advance();
        return { kind: 'tuple', items: [], line };
      }
      const first = this.parseExpr();
      if (this.match('OP', ',')) {
        const items: Expr[] = [first];
        while (this.match('OP', ',')) {
          this.advance();
          if (this.match('OP', ')')) break;
          items.push(this.parseExpr());
        }
        this.consume('OP', ')');
        return { kind: 'tuple', items, line };
      }
      this.consume('OP', ')');
      return first;
    }
    if (t.type === 'OP' && t.value === '[') {
      const line = this.advance().line;
      if (this.match('OP', ']')) {
        this.advance();
        return { kind: 'list', items: [], line };
      }
      const first = this.parseExpr();
      // Check list comprehension: [expr for target in iter (if cond)?]
      if (this.match('KEYWORD', 'for')) {
        this.advance();
        const tParts: Expr[] = [this.parsePrimaryOrAttr()];
        while (this.match('OP', ',')) {
          this.advance();
          tParts.push(this.parsePrimaryOrAttr());
        }
        const targetExpr: Expr = tParts.length === 1 ? tParts[0] : { kind: 'tuple', items: tParts, line };
        this.consume('KEYWORD', 'in');
        const iter = this.parseOr();
        let cond: Expr | undefined;
        if (this.match('KEYWORD', 'if')) {
          this.advance();
          cond = this.parseExpr();
        }
        this.consume('OP', ']');
        return { kind: 'listcomp', elt: first, target: this.exprToTarget(targetExpr), iter, cond, line };
      }
      const items: Expr[] = [first];
      while (this.match('OP', ',')) {
        this.advance();
        if (this.match('OP', ']')) break;
        items.push(this.parseExpr());
      }
      this.consume('OP', ']');
      return { kind: 'list', items, line };
    }
    if (t.type === 'OP' && t.value === '{') {
      const line = this.advance().line;
      if (this.match('OP', '}')) {
        this.advance();
        return { kind: 'dict', entries: [], line };
      }
      const first = this.parseExpr();
      if (this.match('OP', ':')) {
        this.advance();
        const firstVal = this.parseExpr();
        const entries: [Expr, Expr][] = [[first, firstVal]];
        while (this.match('OP', ',')) {
          this.advance();
          if (this.match('OP', '}')) break;
          const k = this.parseExpr();
          this.consume('OP', ':');
          const v = this.parseExpr();
          entries.push([k, v]);
        }
        this.consume('OP', '}');
        return { kind: 'dict', entries, line };
      } else {
        const items: Expr[] = [first];
        while (this.match('OP', ',')) {
          this.advance();
          if (this.match('OP', '}')) break;
          items.push(this.parseExpr());
        }
        this.consume('OP', '}');
        return { kind: 'set', items, line };
      }
    }

    throw new PyRuntimeError('SyntaxError', `invalid syntax near '${t.value || t.type}'`, t.line);
  }
}

class Env {
  vars: Record<string, PyVal> = {};
  globalsSet = new Set<string>();
  parent: Env | null;
  constructor(parent: Env | null = null) {
    this.parent = parent;
  }

  get(name: string, line: number): PyVal {
    if (Object.prototype.hasOwnProperty.call(this.vars, name)) {
      return this.vars[name];
    }
    if (this.parent) return this.parent.get(name, line);
    throw new PyRuntimeError(
      'NameError',
      `name '${name}' is not defined`,
      line,
      `Check spelling or declare '${name}' before using it.`
    );
  }

  set(name: string, val: PyVal, rootEnv: Env) {
    if (this.globalsSet.has(name)) {
      rootEnv.vars[name] = val;
      return;
    }
    this.vars[name] = val;
  }

  del(name: string, line: number) {
    if (Object.prototype.hasOwnProperty.call(this.vars, name)) {
      delete this.vars[name];
      return;
    }
    throw new PyRuntimeError('NameError', `name '${name}' is not defined`, line);
  }
}

function isTuple(v: PyVal): v is PyTuple {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'tuple';
}
function isSet(v: PyVal): v is PySet {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'set';
}
function isDict(v: PyVal): v is PyDict {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'dict';
}
function isRange(v: PyVal): v is PyRange {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'range';
}
function isFunction(v: PyVal): v is PyFunction {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'function';
}
function isBuiltin(v: PyVal): v is PyBuiltin {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'builtin';
}
function isClass(v: PyVal): v is PyClass {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'class';
}
function isInstance(v: PyVal): v is PyInstance {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'instance';
}
function isBoundMethod(v: PyVal): v is PyBoundMethod {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'bound_method';
}
function isModule(v: PyVal): v is PyModule {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__type' in v && v.__type === 'module';
}

function isTruthy(v: PyVal): boolean {
  if (v === null || v === false) return false;
  if (v === true) return true;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (isTuple(v) || isSet(v)) return v.items.length > 0;
  if (isDict(v)) return v.entries.length > 0;
  if (isRange(v)) return rangeToArray(v).length > 0;
  return true;
}

function pyEqual(a: PyVal, b: PyVal): boolean {
  if (a === b) return true;
  if (typeof a === 'boolean' && typeof b === 'number') return (a ? 1 : 0) === b;
  if (typeof a === 'number' && typeof b === 'boolean') return a === (b ? 1 : 0);
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => pyEqual(x, b[i]));
  }
  if (isTuple(a) && isTuple(b)) {
    return a.items.length === b.items.length && a.items.every((x, i) => pyEqual(x, b.items[i]));
  }
  if (isDict(a) && isDict(b)) {
    if (a.entries.length !== b.entries.length) return false;
    return a.entries.every(([k, v]) => {
      const match = b.entries.find(([bk]) => pyEqual(k, bk));
      return match !== undefined && pyEqual(v, match[1]);
    });
  }
  if (isSet(a) && isSet(b)) {
    if (a.items.length !== b.items.length) return false;
    return a.items.every((x) => b.items.some((y) => pyEqual(x, y)));
  }
  return false;
}

function rangeToArray(r: PyRange): number[] {
  const out: number[] = [];
  if (r.step > 0) {
    for (let i = r.start; i < r.stop; i += r.step) {
      out.push(i);
      if (out.length > 50000) break;
    }
  } else if (r.step < 0) {
    for (let i = r.start; i > r.stop; i += r.step) {
      out.push(i);
      if (out.length > 50000) break;
    }
  }
  return out;
}

function toIterable(v: PyVal, line: number): PyVal[] {
  if (Array.isArray(v)) return v;
  if (isTuple(v) || isSet(v)) return v.items;
  if (typeof v === 'string') return Array.from(v);
  if (isRange(v)) return rangeToArray(v);
  if (isDict(v)) return v.entries.map(([k]) => k);
  throw new PyRuntimeError('TypeError', `'${pyTypeName(v)}' object is not iterable`, line);
}

function pyTypeName(v: PyVal): string {
  if (v === null) return 'NoneType';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'number') return Number.isInteger(v) ? 'int' : 'float';
  if (typeof v === 'string') return 'str';
  if (Array.isArray(v)) return 'list';
  if (isTuple(v)) return 'tuple';
  if (isSet(v)) return 'set';
  if (isDict(v)) return 'dict';
  if (isRange(v)) return 'range';
  if (isFunction(v) || isBuiltin(v) || isBoundMethod(v)) return 'function';
  if (isClass(v)) return 'type';
  if (isInstance(v)) return v.cls.name;
  if (isModule(v)) return 'module';
  return 'object';
}

export function pyRepr(v: PyVal): string {
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return Object.is(v, -0) ? '0' : String(v);
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (Array.isArray(v)) return `[${v.map(pyRepr).join(', ')}]`;
  if (isTuple(v)) {
    if (v.items.length === 1) return `(${pyRepr(v.items[0])},)`;
    return `(${v.items.map(pyRepr).join(', ')})`;
  }
  if (isSet(v)) {
    if (v.items.length === 0) return 'set()';
    return `{${v.items.map(pyRepr).join(', ')}}`;
  }
  if (isDict(v)) {
    return `{${v.entries.map(([k, val]) => `${pyRepr(k)}: ${pyRepr(val)}`).join(', ')}}`;
  }
  if (isRange(v)) return `range(${v.start}, ${v.stop}${v.step !== 1 ? ', ' + v.step : ''})`;
  if (isFunction(v)) return `<function ${v.name}>`;
  if (isBuiltin(v)) return `<built-in function ${v.name}>`;
  if (isClass(v)) return `<class '${v.name}'>`;
  if (isInstance(v)) return `<${v.cls.name} object>`;
  return String(v);
}

export function pyStr(v: PyVal): string {
  if (typeof v === 'string') return v;
  return pyRepr(v);
}

class Interpreter {
  outputLines: string[] = [];
  currentLineBuffer = '';
  steps = 0;
  maxSteps: number;
  inputs: string[];
  inputIdx = 0;
  callDepth = 0;
  rootEnv: Env;

  constructor(options?: { inputs?: string[]; maxSteps?: number }) {
    this.maxSteps = options?.maxSteps ?? 60000;
    this.inputs = options?.inputs ?? [];
    this.rootEnv = this.createGlobalEnv();
  }

  tick(line: number) {
    this.steps++;
    if (this.steps > this.maxSteps) {
      throw new PyRuntimeError(
        'TimeoutError',
        'execution exceeded step limit (possible infinite loop)',
        line,
        'Check your loop condition or break statement to make sure the loop terminates.'
      );
    }
  }

  writeOut(text: string) {
    const combined = this.currentLineBuffer + text;
    const parts = combined.split('\n');
    for (let i = 0; i < parts.length - 1; i++) {
      this.outputLines.push(parts[i]);
    }
    this.currentLineBuffer = parts[parts.length - 1];
  }

  flushOut(): string[] {
    if (this.currentLineBuffer.length > 0) {
      this.outputLines.push(this.currentLineBuffer);
      this.currentLineBuffer = '';
    }
    return this.outputLines;
  }

  createGlobalEnv(): Env {
    const env = new Env();
    const b = (name: string, fn: PyBuiltin['fn']): PyBuiltin => ({ __type: 'builtin', name, fn });

    env.vars['print'] = b('print', (args, kwargs) => {
      const sep = kwargs['sep'] !== undefined ? pyStr(kwargs['sep']) : ' ';
      const end = kwargs['end'] !== undefined ? pyStr(kwargs['end']) : '\n';
      this.writeOut(args.map(pyStr).join(sep) + end);
      return null;
    });

    env.vars['input'] = b('input', (args) => {
      if (args.length > 0) this.writeOut(pyStr(args[0]));
      if (this.inputIdx < this.inputs.length) {
        return this.inputs[this.inputIdx++];
      }
      return '';
    });

    env.vars['len'] = b('len', (args, _, line) => {
      const v = args[0];
      if (typeof v === 'string' || Array.isArray(v)) return v.length;
      if (isTuple(v) || isSet(v)) return v.items.length;
      if (isDict(v)) return v.entries.length;
      if (isRange(v)) return rangeToArray(v).length;
      throw new PyRuntimeError('TypeError', `object of type '${pyTypeName(v)}' has no len()`, line);
    });

    env.vars['range'] = b('range', (args, _, line) => {
      if (args.length === 1) return { __type: 'range', start: 0, stop: Number(args[0]), step: 1 };
      if (args.length === 2) return { __type: 'range', start: Number(args[0]), stop: Number(args[1]), step: 1 };
      if (args.length === 3) {
        const step = Number(args[2]);
        if (step === 0) throw new PyRuntimeError('ValueError', 'range() arg 3 must not be zero', line);
        return { __type: 'range', start: Number(args[0]), stop: Number(args[1]), step };
      }
      throw new PyRuntimeError('TypeError', `range expected 1 to 3 arguments, got ${args.length}`, line);
    });

    env.vars['int'] = b('int', (args, _, line) => {
      if (args.length === 0) return 0;
      const v = args[0];
      if (typeof v === 'number') return Math.trunc(v);
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (typeof v === 'string') {
        const parsed = parseInt(v.trim(), args[1] !== undefined ? Number(args[1]) : 10);
        if (Number.isNaN(parsed)) throw new PyRuntimeError('ValueError', `invalid literal for int(): '${v}'`, line);
        return parsed;
      }
      throw new PyRuntimeError('TypeError', `int() argument must be a string or a number`, line);
    });

    env.vars['float'] = b('float', (args, _, line) => {
      if (args.length === 0) return 0.0;
      const v = args[0];
      if (typeof v === 'number') return v;
      if (typeof v === 'boolean') return v ? 1.0 : 0.0;
      if (typeof v === 'string') {
        const parsed = Number(v.trim());
        if (Number.isNaN(parsed)) throw new PyRuntimeError('ValueError', `could not convert string to float: '${v}'`, line);
        return parsed;
      }
      throw new PyRuntimeError('TypeError', `float() argument must be a string or a number`, line);
    });

    env.vars['str'] = b('str', (args) => (args.length === 0 ? '' : pyStr(args[0])));
    env.vars['bool'] = b('bool', (args) => (args.length === 0 ? false : isTruthy(args[0])));
    env.vars['list'] = b('list', (args, _, line) => (args.length === 0 ? [] : [...toIterable(args[0], line)]));
    env.vars['tuple'] = b('tuple', (args, _, line) => ({
      __type: 'tuple',
      items: args.length === 0 ? [] : [...toIterable(args[0], line)],
    }));
    env.vars['set'] = b('set', (args, _, line) => {
      const items: PyVal[] = [];
      if (args.length > 0) {
        for (const it of toIterable(args[0], line)) {
          if (!items.some((x) => pyEqual(x, it))) items.push(it);
        }
      }
      return { __type: 'set', items };
    });
    env.vars['dict'] = b('dict', (args) => {
      if (args.length === 0) return { __type: 'dict', entries: [] };
      if (isDict(args[0])) return { __type: 'dict', entries: [...args[0].entries] };
      return { __type: 'dict', entries: [] };
    });

    env.vars['type'] = b('type', (args) => pyTypeName(args[0] ?? null));
    env.vars['abs'] = b('abs', (args) => Math.abs(Number(args[0])));
    env.vars['round'] = b('round', (args) => {
      const n = Number(args[0]);
      const d = args[1] !== undefined ? Number(args[1]) : 0;
      const factor = Math.pow(10, d);
      return Math.round(n * factor) / factor;
    });
    env.vars['pow'] = b('pow', (args) => Math.pow(Number(args[0]), Number(args[1])));
    env.vars['divmod'] = b('divmod', (args) => {
      const a = Number(args[0]);
      const bVal = Number(args[1]);
      return { __type: 'tuple', items: [Math.floor(a / bVal), a % bVal] };
    });
    env.vars['min'] = b('min', (args, _, line) => {
      const items = args.length === 1 ? toIterable(args[0], line) : args;
      if (items.length === 0) throw new PyRuntimeError('ValueError', 'min() arg is an empty sequence', line);
      return items.reduce((acc, cur) => (this.compare('<', cur, acc, line) ? cur : acc));
    });
    env.vars['max'] = b('max', (args, _, line) => {
      const items = args.length === 1 ? toIterable(args[0], line) : args;
      if (items.length === 0) throw new PyRuntimeError('ValueError', 'max() arg is an empty sequence', line);
      return items.reduce((acc, cur) => (this.compare('>', cur, acc, line) ? cur : acc));
    });
    env.vars['sum'] = b('sum', (args, _, line) => {
      const items = toIterable(args[0], line);
      let total = args[1] !== undefined ? Number(args[1]) : 0;
      for (const item of items) total += Number(item);
      return total;
    });
    env.vars['sorted'] = b('sorted', (args, kwargs, line) => {
      const items = [...toIterable(args[0], line)];
      const keyFn = kwargs['key'];
      const reverse = kwargs['reverse'] ? isTruthy(kwargs['reverse']) : false;
      items.sort((a, bVal) => {
        const ka = keyFn ? this.callVal(keyFn, [a], {}, line) : a;
        const kb = keyFn ? this.callVal(keyFn, [bVal], {}, line) : bVal;
        if (this.compare('<', ka, kb, line)) return reverse ? 1 : -1;
        if (this.compare('>', ka, kb, line)) return reverse ? -1 : 1;
        return 0;
      });
      return items;
    });
    env.vars['reversed'] = b('reversed', (args, _, line) => [...toIterable(args[0], line)].reverse());
    env.vars['enumerate'] = b('enumerate', (args, _, line) => {
      const items = toIterable(args[0], line);
      const start = args[1] !== undefined ? Number(args[1]) : 0;
      return items.map((item, idx): PyTuple => ({ __type: 'tuple', items: [start + idx, item] }));
    });
    env.vars['zip'] = b('zip', (args, _, line) => {
      if (args.length === 0) return [];
      const iters = args.map((a) => toIterable(a, line));
      const minLen = Math.min(...iters.map((a) => a.length));
      const res: PyTuple[] = [];
      for (let i = 0; i < minLen; i++) {
        res.push({ __type: 'tuple', items: iters.map((arr) => arr[i]) });
      }
      return res;
    });
    env.vars['map'] = b('map', (args, _, line) => {
      const fn = args[0];
      const items = toIterable(args[1], line);
      return items.map((it) => this.callVal(fn, [it], {}, line));
    });
    env.vars['filter'] = b('filter', (args, _, line) => {
      const fn = args[0];
      const items = toIterable(args[1], line);
      return items.filter((it) => (fn === null ? isTruthy(it) : isTruthy(this.callVal(fn, [it], {}, line))));
    });
    env.vars['any'] = b('any', (args, _, line) => toIterable(args[0], line).some(isTruthy));
    env.vars['all'] = b('all', (args, _, line) => toIterable(args[0], line).every(isTruthy));
    env.vars['chr'] = b('chr', (args) => String.fromCharCode(Number(args[0])));
    env.vars['ord'] = b('ord', (args) => String(args[0]).charCodeAt(0));
    env.vars['repr'] = b('repr', (args) => pyRepr(args[0] ?? null));
    env.vars['isinstance'] = b('isinstance', (args) => {
      const val = args[0];
      const cls = args[1];
      if (isClass(cls) && isInstance(val)) {
        let cur: PyClass | null = val.cls;
        while (cur) {
          if (cur === cls) return true;
          cur = cur.base;
        }
        return false;
      }
      if (isBuiltin(cls)) {
        return pyTypeName(val) === cls.name;
      }
      return false;
    });

    return env;
  }

  getModule(name: string, line: number): PyModule {
    const b = (fnName: string, fn: PyBuiltin['fn']): PyBuiltin => ({ __type: 'builtin', name: fnName, fn });
    if (name === 'math') {
      return {
        __type: 'module',
        name: 'math',
        attrs: {
          pi: Math.PI,
          e: Math.E,
          sqrt: b('sqrt', (args) => Math.sqrt(Number(args[0]))),
          floor: b('floor', (args) => Math.floor(Number(args[0]))),
          ceil: b('ceil', (args) => Math.ceil(Number(args[0]))),
          pow: b('pow', (args) => Math.pow(Number(args[0]), Number(args[1]))),
          sin: b('sin', (args) => Math.sin(Number(args[0]))),
          cos: b('cos', (args) => Math.cos(Number(args[0]))),
          log: b('log', (args) => (args.length > 1 ? Math.log(Number(args[0])) / Math.log(Number(args[1])) : Math.log(Number(args[0])))),
          factorial: b('factorial', (args) => {
            let n = Math.trunc(Number(args[0]));
            let r = 1;
            for (let i = 2; i <= n; i++) r *= i;
            return r;
          }),
          gcd: b('gcd', (args) => {
            let x = Math.abs(Math.trunc(Number(args[0])));
            let y = Math.abs(Math.trunc(Number(args[1])));
            while (y) {
              const t = y;
              y = x % y;
              x = t;
            }
            return x;
          }),
        },
      };
    }
    throw new PyRuntimeError('ModuleNotFoundError', `No module named '${name}'`, line);
  }

  execBlock(stmts: Stmt[], env: Env) {
    for (const s of stmts) {
      this.execStmt(s, env);
    }
  }

  execStmt(s: Stmt, env: Env) {
    this.tick(s.line);
    switch (s.kind) {
      case 'pass':
        return;
      case 'break':
        throw new BreakSignal();
      case 'continue':
        throw new ContinueSignal();
      case 'return':
        throw new ReturnSignal(s.value ? this.evalExpr(s.value, env) : null);
      case 'expr':
        this.evalExpr(s.expr, env);
        return;
      case 'global':
        for (const n of s.names) env.globalsSet.add(n);
        return;
      case 'import':
        for (const m of s.modules) {
          const mod = this.getModule(m.name, s.line);
          env.set(m.alias || m.name, mod, this.rootEnv);
        }
        return;
      case 'from_import': {
        const mod = this.getModule(s.module, s.line);
        for (const item of s.names) {
          if (!(item.name in mod.attrs)) {
            throw new PyRuntimeError('ImportError', `cannot import name '${item.name}' from '${s.module}'`, s.line);
          }
          env.set(item.alias || item.name, mod.attrs[item.name], this.rootEnv);
        }
        return;
      }
      case 'assign': {
        const val = this.evalExpr(s.value, env);
        for (const t of s.targets) {
          this.assignTarget(t, val, env);
        }
        return;
      }
      case 'augassign': {
        const current = this.readTarget(s.target, env);
        const rhs = this.evalExpr(s.value, env);
        const op = s.op.slice(0, -1);
        const next = this.binaryOp(op, current, rhs, s.line);
        this.assignTarget(s.target, next, env);
        return;
      }
      case 'del': {
        if (s.target.kind === 'ident') {
          env.del(s.target.name, s.line);
        } else if (s.target.kind === 'subscript') {
          const obj = this.evalExpr(s.target.obj, env);
          const idx = this.evalExpr(s.target.index, env);
          if (Array.isArray(obj)) {
            const i = this.normIndex(Number(idx), obj.length, s.line);
            obj.splice(i, 1);
          } else if (isDict(obj)) {
            const pos = obj.entries.findIndex(([k]) => pyEqual(k, idx));
            if (pos === -1) throw new PyRuntimeError('KeyError', pyRepr(idx), s.line);
            obj.entries.splice(pos, 1);
          }
        }
        return;
      }
      case 'assert': {
        const ok = isTruthy(this.evalExpr(s.test, env));
        if (!ok) {
          const msg = s.msg ? pyStr(this.evalExpr(s.msg, env)) : 'assertion failed';
          throw new PyRuntimeError('AssertionError', msg, s.line);
        }
        return;
      }
      case 'if': {
        for (const b of s.branches) {
          if (isTruthy(this.evalExpr(b.test, env))) {
            this.execBlock(b.body, env);
            return;
          }
        }
        this.execBlock(s.orelse, env);
        return;
      }
      case 'while': {
        let broke = false;
        while (isTruthy(this.evalExpr(s.test, env))) {
          this.tick(s.line);
          try {
            this.execBlock(s.body, env);
          } catch (sig) {
            if (sig instanceof BreakSignal) {
              broke = true;
              break;
            }
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        if (!broke) this.execBlock(s.orelse, env);
        return;
      }
      case 'for': {
        const items = toIterable(this.evalExpr(s.iter, env), s.line);
        let broke = false;
        for (const item of items) {
          this.tick(s.line);
          this.assignTarget(s.target, item, env);
          try {
            this.execBlock(s.body, env);
          } catch (sig) {
            if (sig instanceof BreakSignal) {
              broke = true;
              break;
            }
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        if (!broke) this.execBlock(s.orelse, env);
        return;
      }
      case 'def': {
        const fn: PyFunction = {
          __type: 'function',
          name: s.name,
          params: s.params,
          body: s.body,
          closure: env,
        };
        env.set(s.name, fn, this.rootEnv);
        return;
      }
      case 'class': {
        let base: PyClass | null = null;
        if (s.base) {
          const bVal = this.evalExpr(s.base, env);
          if (!isClass(bVal)) throw new PyRuntimeError('TypeError', 'base must be a class', s.line);
          base = bVal;
        }
        const clsEnv = new Env(env);
        this.execBlock(s.body, clsEnv);
        const methods: Record<string, PyFunction> = {};
        const attrs: Record<string, PyVal> = {};
        for (const [k, v] of Object.entries(clsEnv.vars)) {
          if (isFunction(v)) methods[k] = v;
          else attrs[k] = v;
        }
        const cls: PyClass = { __type: 'class', name: s.name, base, methods, attrs };
        env.set(s.name, cls, this.rootEnv);
        return;
      }
      case 'raise': {
        if (s.exc) {
          const val = this.evalExpr(s.exc, env);
          if (isInstance(val)) {
            throw new PyRuntimeError(val.cls.name, pyStr(val.attrs['message'] ?? ''), s.line);
          }
          throw new PyRuntimeError('Exception', pyStr(val), s.line);
        }
        throw new PyRuntimeError('RuntimeError', 'No active exception to reraise', s.line);
      }
      case 'try': {
        try {
          this.execBlock(s.body, env);
        } catch (err) {
          if (err instanceof BreakSignal || err instanceof ContinueSignal || err instanceof ReturnSignal) {
            this.execBlock(s.finallyBody, env);
            throw err;
          }
          if (err instanceof PyRuntimeError) {
            let handled = false;
            for (const h of s.handlers) {
              if (!h.excType || h.excType === 'Exception' || h.excType === err.pyType) {
                if (h.name) env.set(h.name, err.message, this.rootEnv);
                this.execBlock(h.body, env);
                handled = true;
                break;
              }
            }
            if (!handled) {
              this.execBlock(s.finallyBody, env);
              throw err;
            }
          } else {
            throw err;
          }
        }
        this.execBlock(s.finallyBody, env);
        return;
      }
    }
  }

  readTarget(target: AssignTarget, env: Env): PyVal {
    if (target.kind === 'ident') return env.get(target.name, target.line);
    if (target.kind === 'attr') {
      return this.getAttr(this.evalExpr(target.obj, env), target.name, target.line);
    }
    if (target.kind === 'subscript') {
      const obj = this.evalExpr(target.obj, env);
      const idx = this.evalExpr(target.index, env);
      return this.getSubscript(obj, idx, target.line);
    }
    throw new PyRuntimeError('SyntaxError', 'invalid target', target.line);
  }

  assignTarget(target: AssignTarget, val: PyVal, env: Env) {
    if (target.kind === 'ident') {
      env.set(target.name, val, this.rootEnv);
      return;
    }
    if (target.kind === 'attr') {
      const obj = this.evalExpr(target.obj, env);
      if (isInstance(obj)) {
        obj.attrs[target.name] = val;
        return;
      }
      if (isClass(obj)) {
        obj.attrs[target.name] = val;
        return;
      }
      throw new PyRuntimeError('AttributeError', `'${pyTypeName(obj)}' object has no attribute '${target.name}'`, target.line);
    }
    if (target.kind === 'subscript') {
      const obj = this.evalExpr(target.obj, env);
      const idx = this.evalExpr(target.index, env);
      if (Array.isArray(obj)) {
        const i = this.normIndex(Number(idx), obj.length, target.line);
        obj[i] = val;
        return;
      }
      if (isDict(obj)) {
        const existing = obj.entries.find(([k]) => pyEqual(k, idx));
        if (existing) existing[1] = val;
        else obj.entries.push([idx, val]);
        return;
      }
      throw new PyRuntimeError('TypeError', `'${pyTypeName(obj)}' object does not support item assignment`, target.line);
    }
    if (target.kind === 'tuple') {
      const items = toIterable(val, target.line);
      if (items.length !== target.items.length) {
        throw new PyRuntimeError(
          'ValueError',
          `not enough or too many values to unpack (expected ${target.items.length}, got ${items.length})`,
          target.line
        );
      }
      for (let i = 0; i < target.items.length; i++) {
        this.assignTarget(target.items[i], items[i], env);
      }
    }
  }

  evalExpr(e: Expr, env: Env): PyVal {
    this.tick(e.line);
    switch (e.kind) {
      case 'lit':
        return e.val;
      case 'ident':
        return env.get(e.name, e.line);
      case 'list':
        return e.items.map((it) => this.evalExpr(it, env));
      case 'tuple':
        return { __type: 'tuple', items: e.items.map((it) => this.evalExpr(it, env)) };
      case 'set': {
        const items: PyVal[] = [];
        for (const it of e.items) {
          const v = this.evalExpr(it, env);
          if (!items.some((x) => pyEqual(x, v))) items.push(v);
        }
        return { __type: 'set', items };
      }
      case 'dict': {
        const entries: [PyVal, PyVal][] = [];
        for (const [kExpr, vExpr] of e.entries) {
          const k = this.evalExpr(kExpr, env);
          const v = this.evalExpr(vExpr, env);
          const existing = entries.find(([ek]) => pyEqual(ek, k));
          if (existing) existing[1] = v;
          else entries.push([k, v]);
        }
        return { __type: 'dict', entries };
      }
      case 'listcomp': {
        const compEnv = new Env(env);
        const iter = toIterable(this.evalExpr(e.iter, env), e.line);
        const out: PyVal[] = [];
        for (const item of iter) {
          this.tick(e.line);
          this.assignTarget(e.target, item, compEnv);
          if (!e.cond || isTruthy(this.evalExpr(e.cond, compEnv))) {
            out.push(this.evalExpr(e.elt, compEnv));
          }
        }
        return out;
      }
      case 'fstring':
        return this.evalFString(e.raw, env, e.line);
      case 'unary': {
        const v = this.evalExpr(e.expr, env);
        if (e.op === 'not') return !isTruthy(v);
        if (e.op === '-') return -Number(v);
        if (e.op === '+') return +Number(v);
        if (e.op === '~') return ~Number(v);
        return v;
      }
      case 'binary': {
        if (e.op === 'and') {
          const l = this.evalExpr(e.left, env);
          return isTruthy(l) ? this.evalExpr(e.right, env) : l;
        }
        if (e.op === 'or') {
          const l = this.evalExpr(e.left, env);
          return isTruthy(l) ? l : this.evalExpr(e.right, env);
        }
        const l = this.evalExpr(e.left, env);
        const r = this.evalExpr(e.right, env);
        return this.binaryOp(e.op, l, r, e.line);
      }
      case 'compare': {
        let cur = this.evalExpr(e.left, env);
        for (let i = 0; i < e.ops.length; i++) {
          const next = this.evalExpr(e.comparators[i], env);
          if (!this.compare(e.ops[i], cur, next, e.line)) return false;
          cur = next;
        }
        return true;
      }
      case 'ternary':
        return isTruthy(this.evalExpr(e.test, env))
          ? this.evalExpr(e.body, env)
          : this.evalExpr(e.orelse, env);
      case 'lambda':
        return {
          __type: 'function',
          name: '<lambda>',
          params: e.params.map((name) => ({ name })),
          body: [{ kind: 'return', value: e.body, line: e.line }],
          closure: env,
        };
      case 'attr':
        return this.getAttr(this.evalExpr(e.obj, env), e.name, e.line);
      case 'subscript':
        return this.getSubscript(this.evalExpr(e.obj, env), this.evalExpr(e.index, env), e.line);
      case 'slice':
        return this.evalSlice(
          this.evalExpr(e.obj, env),
          e.start ? this.evalExpr(e.start, env) : null,
          e.stop ? this.evalExpr(e.stop, env) : null,
          e.step ? this.evalExpr(e.step, env) : null,
          e.line
        );
      case 'call': {
        const fnVal = this.evalExpr(e.fn, env);
        const posArgs: PyVal[] = [];
        for (const a of e.args) {
          const v = this.evalExpr(a.expr, env);
          if (a.star) posArgs.push(...toIterable(v, e.line));
          else posArgs.push(v);
        }
        const kwArgs: Record<string, PyVal> = {};
        for (const kw of e.kwargs) {
          kwArgs[kw.name] = this.evalExpr(kw.expr, env);
        }
        return this.callVal(fnVal, posArgs, kwArgs, e.line);
      }
    }
  }

  evalFString(raw: string, env: Env, line: number): string {
    let result = '';
    let i = 0;
    while (i < raw.length) {
      if (raw[i] === '{') {
        if (raw[i + 1] === '{') {
          result += '{';
          i += 2;
          continue;
        }
        let depth = 1;
        let j = i + 1;
        while (j < raw.length && depth > 0) {
          if (raw[j] === '{') depth++;
          else if (raw[j] === '}') depth--;
          j++;
        }
        if (depth !== 0) throw new PyRuntimeError('SyntaxError', 'f-string: unmatched {', line);
        const inside = raw.slice(i + 1, j - 1);
        // Check for format spec e.g. x:.2f
        let exprStr = inside;
        let fmtSpec = '';
        const colonIdx = inside.lastIndexOf(':');
        if (colonIdx > 0 && !inside.slice(colonIdx).includes(']') && !inside.slice(colonIdx).includes("'")) {
          exprStr = inside.slice(0, colonIdx);
          fmtSpec = inside.slice(colonIdx + 1).trim();
        }
        const tokens = tokenize(exprStr);
        const parser = new Parser(tokens);
        const exprAst = parser.parseExpr();
        const val = this.evalExpr(exprAst, env);
        result += this.formatVal(val, fmtSpec);
        i = j;
      } else if (raw[i] === '}' && raw[i + 1] === '}') {
        result += '}';
        i += 2;
      } else {
        result += raw[i];
        i++;
      }
    }
    return result;
  }

  formatVal(val: PyVal, spec: string): string {
    if (!spec) return pyStr(val);
    const fixedMatch = spec.match(/^\.(\d+)f$/);
    if (fixedMatch && typeof val === 'number') {
      return val.toFixed(parseInt(fixedMatch[1], 10));
    }
    const padMatch = spec.match(/^0?(\d+)d$/);
    if (padMatch && typeof val === 'number') {
      const width = parseInt(padMatch[1], 10);
      return Math.trunc(val).toString().padStart(width, spec.startsWith('0') ? '0' : ' ');
    }
    return pyStr(val);
  }

  binaryOp(op: string, l: PyVal, r: PyVal, line: number): PyVal {
    if (op === '+') {
      if (typeof l === 'number' && typeof r === 'number') return l + r;
      if (typeof l === 'string' && typeof r === 'string') return l + r;
      if (Array.isArray(l) && Array.isArray(r)) return [...l, ...r];
      if (isTuple(l) && isTuple(r)) return { __type: 'tuple', items: [...l.items, ...r.items] };
      throw new PyRuntimeError('TypeError', `unsupported operand type(s) for +: '${pyTypeName(l)}' and '${pyTypeName(r)}'`, line);
    }
    if (op === '-') {
      if (typeof l === 'number' && typeof r === 'number') return l - r;
      if (isSet(l) && isSet(r)) {
        return { __type: 'set', items: l.items.filter((x) => !r.items.some((y) => pyEqual(x, y))) };
      }
    }
    if (op === '*') {
      if (typeof l === 'number' && typeof r === 'number') return l * r;
      if (typeof l === 'string' && typeof r === 'number') return l.repeat(Math.max(0, Math.trunc(r)));
      if (typeof l === 'number' && typeof r === 'string') return r.repeat(Math.max(0, Math.trunc(l)));
      if (Array.isArray(l) && typeof r === 'number') {
        const out: PyVal[] = [];
        for (let i = 0; i < Math.trunc(r); i++) out.push(...l);
        return out;
      }
    }
    if (op === '/') {
      if (Number(r) === 0) throw new PyRuntimeError('ZeroDivisionError', 'division by zero', line);
      return Number(l) / Number(r);
    }
    if (op === '//') {
      if (Number(r) === 0) throw new PyRuntimeError('ZeroDivisionError', 'integer division or modulo by zero', line);
      return Math.floor(Number(l) / Number(r));
    }
    if (op === '%') {
      if (typeof l === 'number' && typeof r === 'number') {
        if (r === 0) throw new PyRuntimeError('ZeroDivisionError', 'integer modulo by zero', line);
        return ((l % r) + r) % r;
      }
    }
    if (op === '**') {
      return Math.pow(Number(l), Number(r));
    }
    if (op === '|') return Number(l) | Number(r);
    if (op === '&') return Number(l) & Number(r);
    if (op === '^') return Number(l) ^ Number(r);
    if (op === '<<') return Number(l) << Number(r);
    if (op === '>>') return Number(l) >> Number(r);
    throw new PyRuntimeError('TypeError', `unsupported operand type(s) for ${op}: '${pyTypeName(l)}' and '${pyTypeName(r)}'`, line);
  }

  compare(op: string, a: PyVal, b: PyVal, line: number): boolean {
    switch (op) {
      case '==':
        return pyEqual(a, b);
      case '!=':
        return !pyEqual(a, b);
      case 'is':
        return a === b;
      case 'is not':
        return a !== b;
      case 'in':
        return this.checkIn(a, b, line);
      case 'not in':
        return !this.checkIn(a, b, line);
      case '<':
        return this.lt(a, b, line);
      case '<=':
        return this.lt(a, b, line) || pyEqual(a, b);
      case '>':
        return this.lt(b, a, line);
      case '>=':
        return this.lt(b, a, line) || pyEqual(a, b);
    }
    return false;
  }

  checkIn(item: PyVal, container: PyVal, line: number): boolean {
    if (typeof container === 'string' && typeof item === 'string') return container.includes(item);
    if (Array.isArray(container)) return container.some((x) => pyEqual(x, item));
    if (isTuple(container) || isSet(container)) return container.items.some((x) => pyEqual(x, item));
    if (isDict(container)) return container.entries.some(([k]) => pyEqual(k, item));
    if (isRange(container)) return rangeToArray(container).includes(Number(item));
    throw new PyRuntimeError('TypeError', `argument of type '${pyTypeName(container)}' is not iterable`, line);
  }

  lt(a: PyVal, b: PyVal, line: number): boolean {
    if ((typeof a === 'number' || typeof a === 'boolean') && (typeof b === 'number' || typeof b === 'boolean')) {
      return Number(a) < Number(b);
    }
    if (typeof a === 'string' && typeof b === 'string') return a < b;
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        if (!pyEqual(a[i], b[i])) return this.lt(a[i], b[i], line);
      }
      return a.length < b.length;
    }
    if (isTuple(a) && isTuple(b)) {
      for (let i = 0; i < Math.min(a.items.length, b.items.length); i++) {
        if (!pyEqual(a.items[i], b.items[i])) return this.lt(a.items[i], b.items[i], line);
      }
      return a.items.length < b.items.length;
    }
    throw new PyRuntimeError('TypeError', `'<' not supported between instances of '${pyTypeName(a)}' and '${pyTypeName(b)}'`, line);
  }

  normIndex(idx: number, len: number, line: number): number {
    const n = idx < 0 ? len + idx : idx;
    if (n < 0 || n >= len) {
      throw new PyRuntimeError('IndexError', 'sequence index out of range', line);
    }
    return n;
  }

  getSubscript(obj: PyVal, idx: PyVal, line: number): PyVal {
    if (typeof obj === 'string') {
      const i = this.normIndex(Number(idx), obj.length, line);
      return obj[i];
    }
    if (Array.isArray(obj)) {
      const i = this.normIndex(Number(idx), obj.length, line);
      return obj[i];
    }
    if (isTuple(obj)) {
      const i = this.normIndex(Number(idx), obj.items.length, line);
      return obj.items[i];
    }
    if (isDict(obj)) {
      const entry = obj.entries.find(([k]) => pyEqual(k, idx));
      if (!entry) throw new PyRuntimeError('KeyError', pyRepr(idx), line);
      return entry[1];
    }
    throw new PyRuntimeError('TypeError', `'${pyTypeName(obj)}' object is not subscriptable`, line);
  }

  evalSlice(obj: PyVal, startVal: PyVal, stopVal: PyVal, stepVal: PyVal, line: number): PyVal {
    const seq = typeof obj === 'string' ? Array.from(obj) : Array.isArray(obj) ? obj : isTuple(obj) ? obj.items : null;
    if (!seq) throw new PyRuntimeError('TypeError', `'${pyTypeName(obj)}' object is not subscriptable`, line);
    const len = seq.length;
    const step = stepVal === null ? 1 : Number(stepVal);
    if (step === 0) throw new PyRuntimeError('ValueError', 'slice step cannot be zero', line);

    let start = startVal === null ? (step > 0 ? 0 : len - 1) : Number(startVal);
    let stop = stopVal === null ? (step > 0 ? len : -len - 1) : Number(stopVal);
    if (start < 0) start += len;
    if (stop < 0) stop += len;

    if (step > 0) {
      start = Math.max(0, Math.min(len, start));
      stop = Math.max(0, Math.min(len, stop));
    } else {
      start = Math.max(-1, Math.min(len - 1, start));
      stop = Math.max(-1, Math.min(len - 1, stop));
    }

    const res: PyVal[] = [];
    if (step > 0) {
      for (let i = start; i < stop; i += step) res.push(seq[i]);
    } else {
      for (let i = start; i > stop; i += step) res.push(seq[i]);
    }

    if (typeof obj === 'string') return res.join('');
    if (isTuple(obj)) return { __type: 'tuple', items: res };
    return res;
  }

  getAttr(obj: PyVal, name: string, line: number): PyVal {
    if (isModule(obj)) {
      if (name in obj.attrs) return obj.attrs[name];
      throw new PyRuntimeError('AttributeError', `module '${obj.name}' has no attribute '${name}'`, line);
    }
    if (isInstance(obj)) {
      if (name in obj.attrs) return obj.attrs[name];
      let cur: PyClass | null = obj.cls;
      while (cur) {
        if (name in cur.methods) {
          return { __type: 'bound_method', self: obj, fn: cur.methods[name] };
        }
        if (name in cur.attrs) return cur.attrs[name];
        cur = cur.base;
      }
      throw new PyRuntimeError('AttributeError', `'${obj.cls.name}' object has no attribute '${name}'`, line);
    }
    if (isClass(obj)) {
      let cur: PyClass | null = obj;
      while (cur) {
        if (name in cur.methods) return cur.methods[name];
        if (name in cur.attrs) return cur.attrs[name];
        cur = cur.base;
      }
      throw new PyRuntimeError('AttributeError', `type object '${obj.name}' has no attribute '${name}'`, line);
    }

    const b = (fn: PyBuiltin['fn']): PyBuiltin => ({ __type: 'builtin', name, fn });

    if (typeof obj === 'string') {
      const s = obj;
      switch (name) {
        case 'upper': return b(() => s.toUpperCase());
        case 'lower': return b(() => s.toLowerCase());
        case 'title': return b(() => s.replace(/[A-Za-z]+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()));
        case 'capitalize': return b(() => (s.length ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s));
        case 'strip': return b((args) => (args.length ? s.replace(new RegExp(`^[${args[0]}]+|[${args[0]}]+$`, 'g'), '') : s.trim()));
        case 'lstrip': return b(() => s.trimStart());
        case 'rstrip': return b(() => s.trimEnd());
        case 'split': return b((args) => (args.length === 0 ? (s.trim() ? s.trim().split(/\s+/) : []) : s.split(String(args[0]))));
        case 'join': return b((args, _, l) => toIterable(args[0], l).map(pyStr).join(s));
        case 'replace': return b((args) => s.split(String(args[0])).join(String(args[1])));
        case 'find': return b((args) => s.indexOf(String(args[0])));
        case 'count': return b((args) => {
          const sub = String(args[0]);
          if (!sub) return s.length + 1;
          return s.split(sub).length - 1;
        });
        case 'startswith': return b((args) => s.startsWith(String(args[0])));
        case 'endswith': return b((args) => s.endsWith(String(args[0])));
        case 'isdigit': return b(() => /^\d+$/.test(s));
        case 'isalpha': return b(() => /^[A-Za-z]+$/.test(s));
        case 'isalnum': return b(() => /^[A-Za-z0-9]+$/.test(s));
      }
    }

    if (Array.isArray(obj)) {
      const arr = obj;
      switch (name) {
        case 'append': return b((args) => { arr.push(args[0]); return null; });
        case 'extend': return b((args, _, l) => { arr.push(...toIterable(args[0], l)); return null; });
        case 'insert': return b((args) => { arr.splice(Number(args[0]), 0, args[1]); return null; });
        case 'pop': return b((args, _, l) => {
          if (arr.length === 0) throw new PyRuntimeError('IndexError', 'pop from empty list', l);
          if (args.length === 0) return arr.pop()!;
          const idx = this.normIndex(Number(args[0]), arr.length, l);
          return arr.splice(idx, 1)[0];
        });
        case 'remove': return b((args, _, l) => {
          const idx = arr.findIndex((x) => pyEqual(x, args[0]));
          if (idx === -1) throw new PyRuntimeError('ValueError', 'list.remove(x): x not in list', l);
          arr.splice(idx, 1);
          return null;
        });
        case 'index': return b((args, _, l) => {
          const idx = arr.findIndex((x) => pyEqual(x, args[0]));
          if (idx === -1) throw new PyRuntimeError('ValueError', `${pyRepr(args[0])} is not in list`, l);
          return idx;
        });
        case 'count': return b((args) => arr.filter((x) => pyEqual(x, args[0])).length);
        case 'sort': return b((_, kwargs, l) => {
          const reverse = kwargs['reverse'] ? isTruthy(kwargs['reverse']) : false;
          arr.sort((x, y) => (this.compare('<', x, y, l) ? (reverse ? 1 : -1) : this.compare('>', x, y, l) ? (reverse ? -1 : 1) : 0));
          return null;
        });
        case 'reverse': return b(() => { arr.reverse(); return null; });
        case 'clear': return b(() => { arr.length = 0; return null; });
        case 'copy': return b(() => [...arr]);
      }
    }

    if (isDict(obj)) {
      const d = obj;
      switch (name) {
        case 'get': return b((args) => {
          const found = d.entries.find(([k]) => pyEqual(k, args[0]));
          return found ? found[1] : args[1] !== undefined ? args[1] : null;
        });
        case 'keys': return b(() => d.entries.map(([k]) => k));
        case 'values': return b(() => d.entries.map(([, v]) => v));
        case 'items': return b(() => d.entries.map(([k, v]): PyTuple => ({ __type: 'tuple', items: [k, v] })));
        case 'pop': return b((args, _, l) => {
          const idx = d.entries.findIndex(([k]) => pyEqual(k, args[0]));
          if (idx === -1) {
            if (args.length > 1) return args[1];
            throw new PyRuntimeError('KeyError', pyRepr(args[0]), l);
          }
          return d.entries.splice(idx, 1)[0][1];
        });
        case 'update': return b((args) => {
          if (isDict(args[0])) {
            for (const [k, v] of args[0].entries) {
              const ex = d.entries.find(([ek]) => pyEqual(ek, k));
              if (ex) ex[1] = v;
              else d.entries.push([k, v]);
            }
          }
          return null;
        });
        case 'clear': return b(() => { d.entries.length = 0; return null; });
      }
    }

    if (isSet(obj)) {
      const s = obj;
      switch (name) {
        case 'add': return b((args) => {
          if (!s.items.some((x) => pyEqual(x, args[0]))) s.items.push(args[0]);
          return null;
        });
        case 'remove': return b((args, _, l) => {
          const i = s.items.findIndex((x) => pyEqual(x, args[0]));
          if (i === -1) throw new PyRuntimeError('KeyError', pyRepr(args[0]), l);
          s.items.splice(i, 1);
          return null;
        });
        case 'discard': return b((args) => {
          const i = s.items.findIndex((x) => pyEqual(x, args[0]));
          if (i !== -1) s.items.splice(i, 1);
          return null;
        });
        case 'union': return b((args) => {
          const out = [...s.items];
          if (isSet(args[0])) {
            for (const x of args[0].items) if (!out.some((y) => pyEqual(x, y))) out.push(x);
          }
          return { __type: 'set', items: out };
        });
        case 'intersection': return b((args) => {
          if (!isSet(args[0])) return { __type: 'set', items: [] };
          return { __type: 'set', items: s.items.filter((x) => args[0] && isSet(args[0]) && args[0].items.some((y) => pyEqual(x, y))) };
        });
      }
    }

    throw new PyRuntimeError('AttributeError', `'${pyTypeName(obj)}' object has no attribute '${name}'`, line);
  }

  callVal(fnVal: PyVal, posArgs: PyVal[], kwArgs: Record<string, PyVal>, line: number): PyVal {
    if (isBuiltin(fnVal)) {
      return fnVal.fn(posArgs, kwArgs, line);
    }
    if (isBoundMethod(fnVal)) {
      return this.callVal(fnVal.fn, [fnVal.self, ...posArgs], kwArgs, line);
    }
    if (isClass(fnVal)) {
      const inst: PyInstance = { __type: 'instance', cls: fnVal, attrs: {} };
      let cur: PyClass | null = fnVal;
      let initFn: PyFunction | undefined;
      while (cur) {
        if ('__init__' in cur.methods) {
          initFn = cur.methods['__init__'];
          break;
        }
        cur = cur.base;
      }
      if (initFn) {
        this.callVal(initFn, [inst, ...posArgs], kwArgs, line);
      }
      return inst;
    }
    if (isFunction(fnVal)) {
      this.callDepth++;
      if (this.callDepth > 250) {
        this.callDepth--;
        throw new PyRuntimeError('RecursionError', 'maximum recursion depth exceeded', line);
      }
      try {
        const fnEnv = new Env(fnVal.closure);
        let argIdx = 0;
        for (const p of fnVal.params) {
          if (p.isVarArgs) {
            fnEnv.vars[p.name] = { __type: 'tuple', items: posArgs.slice(argIdx) };
            argIdx = posArgs.length;
          } else if (argIdx < posArgs.length) {
            fnEnv.vars[p.name] = posArgs[argIdx++];
          } else if (p.name in kwArgs) {
            fnEnv.vars[p.name] = kwArgs[p.name];
          } else if (p.defaultVal) {
            fnEnv.vars[p.name] = this.evalExpr(p.defaultVal, fnVal.closure);
          } else {
            throw new PyRuntimeError(
              'TypeError',
              `${fnVal.name}() missing required positional argument: '${p.name}'`,
              line
            );
          }
        }
        try {
          this.execBlock(fnVal.body, fnEnv);
        } catch (sig) {
          if (sig instanceof ReturnSignal) {
            return sig.value;
          }
          throw sig;
        }
        return null;
      } finally {
        this.callDepth--;
      }
    }
    throw new PyRuntimeError('TypeError', `'${pyTypeName(fnVal)}' object is not callable`, line);
  }
}

export function runPython(
  code: string,
  options?: { inputs?: string[]; maxSteps?: number }
): PythonRunResult {
  const start = performance.now();
  const interp = new Interpreter(options);

  try {
    const tokens = tokenize(code);
    const parser = new Parser(tokens);
    const ast = parser.parseProgram();
    interp.execBlock(ast, interp.rootEnv);
    const lines = interp.flushOut();
    return {
      stdout: lines.join('\n'),
      lines,
      error: null,
      globals: interp.rootEnv.vars,
      executionTimeMs: Math.round((performance.now() - start) * 100) / 100,
    };
  } catch (err) {
    const lines = interp.flushOut();
    if (err instanceof BreakSignal) {
      return {
        stdout: lines.join('\n'),
        lines,
        error: { type: 'SyntaxError', message: "'break' outside loop" },
        globals: interp.rootEnv.vars,
        executionTimeMs: Math.round((performance.now() - start) * 100) / 100,
      };
    }
    if (err instanceof ContinueSignal) {
      return {
        stdout: lines.join('\n'),
        lines,
        error: { type: 'SyntaxError', message: "'continue' not properly in loop" },
        globals: interp.rootEnv.vars,
        executionTimeMs: Math.round((performance.now() - start) * 100) / 100,
      };
    }
    if (err instanceof ReturnSignal) {
      return {
        stdout: lines.join('\n'),
        lines,
        error: { type: 'SyntaxError', message: "'return' outside function" },
        globals: interp.rootEnv.vars,
        executionTimeMs: Math.round((performance.now() - start) * 100) / 100,
      };
    }
    if (err instanceof PyRuntimeError) {
      return {
        stdout: lines.join('\n'),
        lines,
        error: {
          type: err.pyType,
          message: err.message,
          line: err.line,
          hint: err.hint,
        },
        globals: interp.rootEnv.vars,
        executionTimeMs: Math.round((performance.now() - start) * 100) / 100,
      };
    }
    return {
      stdout: lines.join('\n'),
      lines,
      error: {
        type: 'RuntimeError',
        message: err instanceof Error ? err.message : String(err),
      },
      globals: interp.rootEnv.vars,
      executionTimeMs: Math.round((performance.now() - start) * 100) / 100,
    };
  }
}

export function runChallengeTests(
  userCode: string,
  tests: ChallengeTestCase[]
): { passedAll: boolean; results: ChallengeTestResult[]; baseRun: PythonRunResult } {
  const baseRun = runPython(userCode, { inputs: tests[0]?.inputs });

  const results: ChallengeTestResult[] = tests.map((tc) => {
    const combinedCode = tc.testCode ? `${userCode}\n\n${tc.testCode}` : userCode;
    const res = runPython(combinedCode, { inputs: tc.inputs });

    if (res.error) {
      return {
        id: tc.id,
        label: tc.label,
        description: tc.description,
        passed: false,
        expected: tc.expectedOutput ?? 'No errors',
        actual: `${res.error.type}: ${res.error.message}`,
        errorMessage: res.error.line
          ? `Line ${res.error.line}: ${res.error.type}: ${res.error.message}`
          : `${res.error.type}: ${res.error.message}`,
      };
    }

    const actual = res.stdout.trim();
    if (tc.expectedOutput !== undefined) {
      const expected = tc.expectedOutput.trim();
      const passed = actual === expected;
      return {
        id: tc.id,
        label: tc.label,
        description: tc.description,
        passed,
        expected,
        actual: actual || '(no output)',
      };
    }

    return {
      id: tc.id,
      label: tc.label,
      description: tc.description,
      passed: true,
      expected: 'Passes without error',
      actual: actual || 'OK',
    };
  });

  return {
    passedAll: results.length > 0 && results.every((r) => r.passed),
    results,
    baseRun,
  };
}
