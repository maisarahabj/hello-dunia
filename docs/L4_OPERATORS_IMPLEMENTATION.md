# Level 4 Operators

The three active activities are separate database records: `L4P101` → `L4P102` →
`L4P103`. The shared activity page owns navigation, prerequisite checks, lesson
content, hints, assistance, and progress persistence. Completion leaves the learner
in the current sandbox.

| Activity | Figma frame inspected | Functionality |
| --- | --- | --- |
| L4P101 Arithmetic | `1:35570` | Explicit Evaluate, keypad and typed expression, int/float/double selection, television output, safe parser and objective evidence |
| L4P102 Comparison | `1:35905` | Configured operands, six automatic operator evaluations, Boolean platform, distinct operator evidence |
| L4P103 Logical | `1:36193` | AND/OR/NOT, accessible switches and Phaser lever input, torch result, NOT hides B and its connection while preserving B's state |

The frames were inspected using Figma MCP `get_design_context` with screenshots.
The implementation reuses local originals in
`client/public/assets/worlds/world-1/level-4/phase-1`; it does not reference temporary
Figma URLs or alter artwork. Phaser uses nearest-neighbour scaling and preserves
image aspect ratios. React controls provide equivalent keyboard interactions.
The shared page places the three activity tabs; the workspace body follows the
Figma position `(115,177)` and size `693×742` on the desktop design stage, with a
flow layout below 760 CSS pixels.

## Code and evidence

- `OperatorsWorkspace.jsx` accepts `activity`, `onEvidence`, `initialEvidence`,
  `objectives`, and `completed`. It emits only explicit learner interactions.
- `OperatorsScene.js` owns image preloading, visual state, lever input, and scene
  cleanup. It emits no completion evidence on initial rendering.
- `shared/operatorsContract.mjs` recomputes the permitted inputs on the server.
  Its `evaluateOperatorEvidence` result is `{complete,objectives,validEvidence}`.
  Browser-supplied scores/results are never used as proof.

Raw events are `{type:'arithmetic',expression,dataType}`,
`{type:'comparison',operator}`, and `{type:'logical',operator,a,b}`. NOT needs only
`a`. The helper validates each event against the selected activity configuration
and applies the database's `required_missions`.

Arithmetic supports parentheses, precedence, unary signs, and multiplication /
division symbol aliases. Int operations use signed 32-bit overflow, truncating
division, and Java remainder, including `MIN_VALUE / -1`. Float rounds each
operation to binary32. Floating-point zero division shows Infinity/NaN without
objective credit. Invalid expressions do not enter saved evidence.

Arithmetic objectives require parsed binary operators, an unparenthesized mixed
precedence example, grouping that changes the parsed evaluation order, remainder,
and the same fractional division expression evaluated with int and a floating
type. Repeated identical evidence does not increase credit. Meaningfully different
grouping evidence is retained even when the numerical tree is otherwise equal.
Comparison records six distinct operators. Logical records four AND, four OR, and
two NOT combinations; changing B while NOT is active cannot create extra credit.

## Verification

- `node --test client/tests/operators.test.js`: six tests passed.
- Scoped ESLint on the new JSX, scene, and tests: passed.
- `npm --prefix client run build`: passed, with the existing large-bundle advisory
  for Monaco and Phaser.
- A separate local OpenJDK 21 source program compiled and executed 19 arithmetic
  expressions; integer results, float/double bit patterns, and displayed values
  matched all 19 parser results. Included overflow, negative integer division and
  remainder, binary32 rounding, subnormals, Infinity, and NaN.
- Isolated Chrome/CDP browser checks with authenticated content/progress fixtures:
  passed invalid int division without credit; int/floating division output;
  changing a type remains stale until Evaluate; no initial completion evidence;
  repeated comparison keeps one distinct evaluation; six comparisons complete
  without navigation; NOT hides B and uses only A; B's prior state is restored
  when returning to AND. No browser runtime exceptions were observed.
- Screenshots were visually checked against the Figma contexts. Television text
  and comparison platform placement were adjusted after that inspection. Mobile
  Chrome viewport `390×844` had no horizontal document overflow. Browser fixtures
  do not establish authenticated live database persistence; the root integration
  checks cover that boundary separately.

No database rows, schema, or RLS settings were modified by the Operators subtask.
The supplied `t4.xlsx` is the master data export; a separate supplementary
Operators workbook was not found among the named attachments. Operator behaviour
uses the live database configuration plus the user's explicit requirements.
