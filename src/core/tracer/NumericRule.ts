// Rule inputs and results cross the editor boundary as numbers only.
export interface NumericRule {
  evaluate(...inputs: number[]): number;
  readonly line: number;
}
