export type TokenKind = 'NUMBER' | '+' | '-' | '*' | '/' | '(' | ')';

export interface LexToken {
  index: number;
  kind: TokenKind;
  lexeme: string;
  yylval: number | null;
  start: number;
  end: number;
}

export interface AstNode {
  id: string;
  label: string;
  rule: string;
  value: number;
  children: AstNode[];
}

export interface ReductionStep {
  step: number;
  rule: string;
  semanticAction: string;
  result: number;
}

export type ErrorPhase = 'lex' | 'yacc' | 'semantic';

export interface EvaluationSuccess {
  ok: true;
  input: string;
  tokens: LexToken[];
  result: number;
  ast: AstNode;
  steps: ReductionStep[];
}

export interface EvaluationError {
  ok: false;
  input: string;
  phase: ErrorPhase;
  message: string;
  detail: string;
  tokens: LexToken[];
  errorIndex?: number;
}

export type EvaluationResult = EvaluationSuccess | EvaluationError;

export function runLex(input: string): {
  tokens: LexToken[];
  error?: { message: string; detail: string; index: number };
} {
  const tokens: LexToken[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Skip whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i++;
      continue;
    }

    // Newline marks end of expression in calc.l
    if (ch === '\n') {
      break;
    }

    // [0-9]+ -> NUMBER
    if (ch >= '0' && ch <= '9') {
      const start = i;
      while (i < input.length && input[i] >= '0' && input[i] <= '9') {
        i++;
      }
      const lexeme = input.slice(start, i);
      tokens.push({
        index: tokens.length,
        kind: 'NUMBER',
        lexeme,
        yylval: Number.parseInt(lexeme, 10),
        start,
        end: i,
      });
      continue;
    }

    // [-+*/()] -> operators & parentheses
    if (
      ch === '+' ||
      ch === '-' ||
      ch === '*' ||
      ch === '/' ||
      ch === '(' ||
      ch === ')'
    ) {
      tokens.push({
        index: tokens.length,
        kind: ch,
        lexeme: ch,
        yylval: null,
        start: i,
        end: i + 1,
      });
      i++;
      continue;
    }

    // Invalid character reported by Lex
    return {
      tokens,
      error: {
        message: `Invalid character: '${ch}'`,
        detail: `Lexical analyzer (yylex) rejected unrecognized character '${ch}' at column ${i + 1}.`,
        index: i,
      },
    };
  }

  return { tokens };
}

class DivisionByZeroError extends Error {
  constructor() {
    super('Error: division by zero');
  }
}

class SyntaxParseError extends Error {
  tokenIndex?: number;
  constructor(detail: string, tokenIndex?: number) {
    super(detail);
    this.tokenIndex = tokenIndex;
  }
}

export function evaluateExpression(rawInput: string): EvaluationResult {
  const input = rawInput.trimEnd();
  if (input.trim().length === 0) {
    return {
      ok: false,
      input: rawInput,
      phase: 'yacc',
      message: 'Empty expression',
      detail: 'Enter an arithmetic expression such as 3+4*2 to run Lex and Yacc.',
      tokens: [],
    };
  }

  const lexed = runLex(input);
  if (lexed.error) {
    return {
      ok: false,
      input: rawInput,
      phase: 'lex',
      message: lexed.error.message,
      detail: lexed.error.detail,
      tokens: lexed.tokens,
      errorIndex: lexed.error.index,
    };
  }

  const tokens = lexed.tokens;
  if (tokens.length === 0) {
    return {
      ok: false,
      input: rawInput,
      phase: 'yacc',
      message: 'Empty expression',
      detail: 'Enter an arithmetic expression such as 3+4*2 to run Lex and Yacc.',
      tokens,
    };
  }

  let cursor = 0;
  let nodeCounter = 0;
  const steps: ReductionStep[] = [];

  const nextId = () => `n${++nodeCounter}`;
  const peek = (): LexToken | undefined => tokens[cursor];
  const consume = (): LexToken => tokens[cursor++];

  // Precedence levels matching calc.y:
  // %left '+' '-'   -> prec 1
  // %left '*' '/'   -> prec 2
  // %right UMINUS   -> prec 3
  function parseExpr(minPrec: number): AstNode {
    let left = parsePrefix();

    while (true) {
      const op = peek();
      if (!op || (op.kind !== '+' && op.kind !== '-' && op.kind !== '*' && op.kind !== '/')) {
        break;
      }

      const prec = op.kind === '+' || op.kind === '-' ? 1 : 2;
      if (prec < minPrec) {
        break;
      }

      consume();
      const right = parseExpr(prec + 1); // left-associative

      let value: number;
      if (op.kind === '+') {
        value = left.value + right.value;
      } else if (op.kind === '-') {
        value = left.value - right.value;
      } else if (op.kind === '*') {
        value = left.value * right.value;
      } else {
        if (right.value === 0) {
          throw new DivisionByZeroError();
        }
        value = Math.trunc(left.value / right.value);
      }

      const rule = `expr : expr '${op.kind}' expr`;
      const semanticAction = `$$ = ${left.value} ${op.kind} ${right.value} -> ${value}`;
      steps.push({
        step: steps.length + 1,
        rule,
        semanticAction,
        result: value,
      });

      left = {
        id: nextId(),
        label: op.kind,
        rule,
        value,
        children: [left, right],
      };
    }

    return left;
  }

  function parsePrefix(): AstNode {
    const tok = peek();
    if (!tok) {
      throw new SyntaxParseError('Unexpected end of expression while expecting a number or expression.');
    }

    if (tok.kind === '-') {
      consume();
      const operand = parseExpr(3); // %right UMINUS
      const value = operand.value === 0 ? 0 : -operand.value;
      const rule = "expr : '-' expr %prec UMINUS";
      steps.push({
        step: steps.length + 1,
        rule,
        semanticAction: `$$ = -(${operand.value}) -> ${value}`,
        result: value,
      });
      return {
        id: nextId(),
        label: '- (unary)',
        rule,
        value,
        children: [operand],
      };
    }

    if (tok.kind === '(') {
      consume();
      const inner = parseExpr(1);
      const closing = peek();
      if (!closing || closing.kind !== ')') {
        throw new SyntaxParseError(
          "Missing closing parenthesis ')'.",
          closing ? closing.start : input.length,
        );
      }
      consume();
      const rule = "expr : '(' expr ')'";
      steps.push({
        step: steps.length + 1,
        rule,
        semanticAction: `$$ = $2 -> ${inner.value}`,
        result: inner.value,
      });
      return {
        id: nextId(),
        label: '( )',
        rule,
        value: inner.value,
        children: [inner],
      };
    }

    if (tok.kind === 'NUMBER') {
      consume();
      const val = tok.yylval ?? 0;
      const rule = 'expr : NUMBER';
      steps.push({
        step: steps.length + 1,
        rule,
        semanticAction: `$$ = $1 (yylval = ${val})`,
        result: val,
      });
      return {
        id: nextId(),
        label: String(val),
        rule,
        value: val,
        children: [],
      };
    }

    throw new SyntaxParseError(
      `Unexpected token '${tok.lexeme}' at column ${tok.start + 1}.`,
      tok.start,
    );
  }

  try {
    const ast = parseExpr(1);
    if (cursor < tokens.length) {
      const extra = tokens[cursor];
      throw new SyntaxParseError(
        `Unexpected token '${extra.lexeme}' at column ${extra.start + 1}.`,
        extra.start,
      );
    }

    return {
      ok: true,
      input: rawInput,
      tokens,
      result: ast.value,
      ast,
      steps,
    };
  } catch (err) {
    if (err instanceof DivisionByZeroError) {
      return {
        ok: false,
        input: rawInput,
        phase: 'semantic',
        message: 'Error: division by zero',
        detail: 'Detected inside semantic action for expr / expr when $3 == 0.',
        tokens,
      };
    }

    if (err instanceof SyntaxParseError) {
      return {
        ok: false,
        input: rawInput,
        phase: 'yacc',
        message: 'syntax error',
        detail: err.message,
        tokens,
        errorIndex: err.tokenIndex,
      };
    }

    return {
      ok: false,
      input: rawInput,
      phase: 'yacc',
      message: 'syntax error',
      detail: 'Parser could not derive a valid grammar tree.',
      tokens,
    };
  }
}
