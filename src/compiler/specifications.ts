export interface SampleCase {
  input: string;
  expected: string;
  note: string;
}

export const SAMPLE_CASES: SampleCase[] = [
  {input: '3+4*2', expected: '11', note: 'Operator precedence (* before +)'},
  {input: '(2+3)*4', expected: '20', note: 'Parentheses override precedence'},
  {input: '-5+2', expected: '-3', note: 'Unary minus (%right UMINUS)'},
  {input: '10/0', expected: 'Error: division by zero', note: 'Semantic division check'},
  {input: '3+*2', expected: 'syntax error', note: 'Grammar rejection via yyerror()'},
];

export const CALC_L_SOURCE = `%{
#include "y.tab.h"
#include <stdio.h>
#include <stdlib.h>
%}

%%
[0-9]+      { yylval = atoi(yytext); return NUMBER; }
[ \\t]+      { /* ignore whitespace */ }
\\n          { return '\\n'; }
[-+*/()]    { return yytext[0]; }
.           { printf("Invalid character: %s\\n", yytext); }
%%

int yywrap(void) {
    return 1;
}`;

export const CALC_Y_SOURCE = `%{
#include <stdio.h>
#include <stdlib.h>

int yylex(void);
void yyerror(const char *s);
%}

%token NUMBER

%left '+' '-'
%left '*' '/'
%right UMINUS

%%
input:
      /* empty */
    | input line
    ;

line:
      '\\n'
    | expr '\\n'  { printf("%d\\n", $1); }
    | error '\\n' { yyerrok; }
    ;

expr:
      expr '+' expr           { $$ = $1 + $3; }
    | expr '-' expr           { $$ = $1 - $3; }
    | expr '*' expr           { $$ = $1 * $3; }
    | expr '/' expr           {
                                if ($3 == 0) {
                                    yyerror("Error: division by zero");
                                    YYERROR;
                                } else {
                                    $$ = $1 / $3;
                                }
                              }
    | '-' expr %prec UMINUS   { $$ = -$2; }
    | '(' expr ')'            { $$ = $2; }
    | NUMBER                  { $$ = $1; }
    ;
%%

void yyerror(const char *s) {
    fprintf(stderr, "%s\\n", s);
}

int main(void) {
    return yyparse();
}`;

export const COMPILE_COMMANDS = `lex calc.l
yacc -d calc.y
gcc lex.yy.c y.tab.c -o calc
./calc`;
