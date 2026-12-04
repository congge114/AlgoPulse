import { parse } from 'acorn';
import type { AnyNode, Expression } from 'acorn';
import type { NumericRule } from '../core/tracer/NumericRule';
import { StepLimitExceededError } from '../core/tracer/TracerContext';

const shadowed = [
  'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'indexedDB',
  'self', 'globalThis', 'postMessage',
];
const mathNames = new Set(['abs', 'ceil', 'exp', 'floor', 'hypot', 'log', 'max', 'min', 'pow', 'round', 'sign', 'sqrt', 'tanh', 'trunc']);
const reserved = new Set([...shadowed, 'undefined', 'Math', 'emitStep', '__markLine']);

export class SandboxSyntaxError extends Error {
  constructor(message: string, readonly line?: number) { super(message); }
}

function sourceLine(node: AnyNode): number {
  return node.loc?.start.line ?? 1;
}

function invalid(node: AnyNode, reason: string): never {
  throw new SandboxSyntaxError(reason, sourceLine(node));
}

// Generate code from a numeric JavaScript subset. No source fragments, object
// references, computed properties, or arbitrary calls enter the wrapper.
export function compileRule(source: string, names: readonly string[], maxSteps: number): NumericRule {
  if (source.length > 16_000) throw new SandboxSyntaxError('Code is limited to 16,000 characters');
  if (names.some((name) => !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name) || reserved.has(name))) {
    throw new SandboxSyntaxError('Invalid rule parameter');
  }

  let program: ReturnType<typeof parse>;
  try {
    program = parse(source, { ecmaVersion: 2022, sourceType: 'module', allowReturnOutsideFunction: true, locations: true });
  } catch (failure: unknown) {
    const error = failure as { message?: string; loc?: { line?: number } };
    throw new SandboxSyntaxError(error.message ?? 'Invalid code', error.loc?.line);
  }

  function local(node: AnyNode, scope: ReadonlySet<string>): string {
    if (node.type !== 'Identifier' || !scope.has(node.name)) return invalid(node, 'Use a declared numeric variable');
    return node.name;
  }

  function expr(node: Expression, scope: ReadonlySet<string>): string {
    switch (node.type) {
      case 'Literal':
        if (typeof node.value === 'boolean' || (typeof node.value === 'number' && Number.isFinite(node.value))) {
          return String(node.value);
        }
        return invalid(node, 'Use a finite numeric or boolean literal');
      case 'Identifier':
        return node.name === 'undefined' || shadowed.includes(node.name) ? node.name : local(node, scope);
      case 'BinaryExpression':
        if (node.left.type !== 'PrivateIdentifier' &&
          ['+', '-', '*', '/', '%', '**', '<', '<=', '>', '>=', '===', '!=='].includes(node.operator)) {
          return `(${expr(node.left, scope)} ${node.operator} ${expr(node.right, scope)})`;
        }
        return invalid(node, 'This operator is unavailable');
      case 'LogicalExpression':
        return `(${expr(node.left, scope)} ${node.operator} ${expr(node.right, scope)})`;
      case 'UnaryExpression':
        if (['+', '-', '!'].includes(node.operator)) return `(${node.operator} ${expr(node.argument, scope)})`;
        return invalid(node, 'This unary operator is unavailable');
      case 'ConditionalExpression':
        return `(${expr(node.test, scope)} ? ${expr(node.consequent, scope)} : ${expr(node.alternate, scope)})`;
      case 'AssignmentExpression':
        if (['=', '+=', '-=', '*=', '/='].includes(node.operator)) {
          return `(${local(node.left, scope)} ${node.operator} ${expr(node.right, scope)})`;
        }
        return invalid(node, 'This assignment is unavailable');
      case 'UpdateExpression': {
        const name = local(node.argument, scope);
        return node.prefix ? `(${node.operator}${name})` : `(${name}${node.operator})`;
      }
      case 'CallExpression': {
        const callee = node.callee;
        let fn: string;
        if (callee.type === 'Identifier' && callee.name === 'emitStep' && node.arguments.length <= 1) {
          fn = 'emitStep';
        } else if (callee.type === 'MemberExpression' && !callee.computed && !callee.optional &&
          callee.object.type === 'Identifier' && callee.object.name === 'Math' &&
          callee.property.type === 'Identifier' && mathNames.has(callee.property.name)) {
          fn = `Math.${callee.property.name}`;
        } else {
          return invalid(node, 'Only emitStep and supported Math functions may be called');
        }
        const args = node.arguments.map((arg) =>
          arg.type === 'SpreadElement' ? invalid(arg, 'Spread arguments are unavailable') : expr(arg, scope));
        return `${fn}(${args.join(', ')})`;
      }
      default:
        return invalid(node, `${node.type} is unavailable in a numeric rule`);
    }
  }

  function statement(node: AnyNode, scope: Set<string>): string {
    const markCall = `__markLine(${sourceLine(node)})`;
    const mark = `${markCall};`;
    const branch = (child: AnyNode) => `{${statement(child, new Set(scope))}}`;
    switch (node.type) {
      case 'BlockStatement': {
        const locals = new Set(scope);
        return `{${node.body.map((child) => statement(child, locals)).join('\n')}}`;
      }
      case 'VariableDeclaration':
        if (node.kind === 'var') return invalid(node, 'Declare variables with let or const');
        return mark + node.declarations.map(({ id, init }) => {
          if (id.type !== 'Identifier' || reserved.has(id.name)) return invalid(id, 'Use a local variable name');
          const value = init ? expr(init, scope) : 'undefined';
          scope.add(id.name);
          return `${node.kind} ${id.name} = ${value};`;
        }).join('\n');
      case 'ExpressionStatement':
        return `${mark}${expr(node.expression, scope)};`;
      case 'ReturnStatement':
        return `${mark}return ${node.argument ? expr(node.argument, scope) : 'undefined'};`;
      case 'IfStatement':
        return `${mark}if (${expr(node.test, scope)}) ${branch(node.consequent)} ${node.alternate ? `else ${branch(node.alternate)}` : ''}`;
      case 'WhileStatement':
        return `while ((${markCall}, ${expr(node.test, scope)})) ${branch(node.body)}`;
      case 'BreakStatement':
      case 'ContinueStatement':
        if (node.label) return invalid(node, 'Labels are unavailable');
        return `${mark}${node.type === 'BreakStatement' ? 'break' : 'continue'};`;
      case 'EmptyStatement':
        return ';';
      default:
        return invalid(node, `${node.type} is unavailable in a numeric rule`);
    }
  }

  const scope = new Set(names);
  const body = program.body.map((node) => statement(node, scope)).join('\n');
  let execute: (...args: unknown[]) => unknown;
  try {
    execute = new Function(...names, 'emitStep', '__markLine', ...shadowed,
      `"use strict";\n${body}`) as (...args: unknown[]) => unknown;
  } catch (failure: unknown) {
    throw new SandboxSyntaxError(failure instanceof Error ? failure.message : 'Invalid rule');
  }
  let line = 0;
  let count = 0;
  const emitStep = (value = 0): number => {
    if (count >= maxSteps) throw new StepLimitExceededError(maxSteps);
    count++;
    if (!Number.isFinite(value)) throw new RangeError('emitStep expects a finite number');
    return value;
  };
  return {
    get line() { return line; },
    evaluate(...inputs) {
      line = 0;
      const result = execute(...names.map((_, index) => inputs[index]), emitStep,
        (next: number) => { line = next; }, ...shadowed.map(() => undefined));
      if (typeof result !== 'number' || !Number.isFinite(result)) {
        throw new RangeError('The rule must return a finite number');
      }
      return result;
    },
  };
}
