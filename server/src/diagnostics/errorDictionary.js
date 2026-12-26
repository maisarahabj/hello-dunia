// Central, ordered dictionary: specific patterns come before general ones.
// Text explains the problem and where to look. It never states corrected code.
// `message` = "What it means", `hint` = "Try this". Either may use the match.
const entry = (code, pattern, title, message, hint, options = {}) => ({ code, pattern, title, message, hint, ...options })
const syntax = { syntax: true }
const article = type => `${/^[aeiou]/i.test(type) ? 'an' : 'a'} ${type}`

export const COMPILATION_ERRORS = [
  entry('SMART_QUOTE', /^illegal character: '\\u(?:2018|2019|201c|201d)'/, 'Unsupported quotation mark', 'This quotation mark is a typing style that Java does not recognise.', 'Retype the quotation marks using your keyboard.', syntax),
  entry('ILLEGAL_CHARACTER', /^illegal character/, 'Unsupported character', 'Java does not recognise one of the characters here.', 'Look for a symbol that does not belong in this code.', syntax),
  entry('UNCLOSED_STRING', /^unclosed string literal/, 'Incomplete text value', 'Java cannot tell where this text value ends.', 'Check how your text begins and ends.', syntax),
  entry('UNCLOSED_TEXT_BLOCK', /^(?:unclosed text block|illegal text block)/, 'Incomplete text value', 'Java cannot read this block of text.', 'Check how your text begins and ends.', syntax),
  entry('EMPTY_CHARACTER', /^empty character literal/, 'Empty character value', 'A char value has to contain one character.', 'Review what is written between the quotation marks.', syntax),
  entry('UNCLOSED_CHARACTER', /^unclosed character literal/, 'Incomplete character value', 'A char value holds one character, and Java cannot read this one.', 'Review how the character is written, and whether it is really a single character.', syntax),
  entry('UNCLOSED_COMMENT', /^unclosed comment/, 'Incomplete comment', 'Java cannot tell where this comment ends.', 'Check how your comment begins and ends.', syntax),
  entry('ILLEGAL_ESCAPE', /^illegal escape character/, 'Invalid text symbol', 'A backslash has a special meaning inside text, and Java does not recognise this one.', 'Review the backslashes inside your text.', syntax),
  entry('INVALID_NUMBER', /^(?:integer number too large|malformed floating-point literal|hexadecimal numbers|illegal underscore|floating-point number too (?:large|small))/, 'Invalid number', 'Java cannot use this number the way it is written.', 'Check the size and the format of the number.', syntax),
  entry('END_OF_FILE', /^reached end of file while parsing/, 'Incomplete code structure', 'Java reached the end of your code while something was still open.', 'Check whether all statements and code blocks are complete.', syntax),
  entry('MISSING_SEMICOLON', /^(?:'\{' or )?';' expected/, 'Incomplete statement', 'Java needs a semicolon to mark the end of this statement.', 'Check how your statement ends, then run the code again.', syntax),
  entry('MISSING_PARENTHESIS', /^'(?:\)|\()'(?: or .+)? expected|^'(?:,|\)|\[)'(?:, .+| or .+)? expected/, 'Incomplete expression', 'Java expected the brackets in this expression to be complete.', 'Check whether your parentheses are balanced.', syntax),
  entry('MISSING_ARRAY_BRACKET', /^'[[\]]' expected/, 'Incomplete array brackets', 'Java expected the square brackets here to be complete.', 'Check how your square brackets are opened and closed.', syntax),
  entry('MISSING_BRACE', /^'[{}]' expected/, 'Incomplete code block', 'Java expected a curly bracket around this block of code.', 'Check how your code blocks are opened and closed.', syntax),
  entry('CASE_SEPARATOR', /^:? ?(?:: or ->|':' or '->'|':') expected|^: or -> expected/, 'Incomplete case', 'Java cannot tell where this case label ends.', 'Compare the way each of your case labels is written.', syntax),
  entry('CASE_STRUCTURE', /^(?:case, default, or '\}' expected|orphaned (?:case|default))/, 'Misplaced case', 'This code does not sit inside a case where Java expects one.', 'Review the structure of your switch and its cases.', syntax),
  entry('ELSE_WITHOUT_IF', /^(?:'else' without 'if'|illegal start of type.*else)/, 'Else without an if', 'Java cannot connect this else to an if statement.', 'Check how the if block above it is opened and closed.', syntax),
  entry('TRY_STRUCTURE', /^'(?:catch|finally|try)' without/, 'Incomplete try block', 'The parts of this try statement do not fit together.', 'Check how each block is opened and closed.', syntax),
  entry('ILLEGAL_START_EXPRESSION', /^illegal start of expression/, 'Invalid expression', 'Java expected a value or a calculation here.', 'Review the structure of this statement and the one before it.', syntax),
  entry('ILLEGAL_START_TYPE', /^illegal start of (?:type|statement)/, 'Misplaced code', 'Java did not expect this kind of code here.', 'Check how the code blocks around it are opened and closed.', syntax),
  entry('NOT_A_STATEMENT', /^not a statement/, 'Invalid statement', 'This line does not tell Java to do anything.', 'Check whether this instruction forms a complete Java statement.', syntax),
  entry('MISSING_IDENTIFIER', /^<identifier> expected/, 'Missing name', 'Java expected a name here.', 'Review what comes after the type, and whether this code is inside a method.', syntax),
  entry('METHOD_DECLARATION', /^invalid method declaration/, 'Incomplete method', 'Java needs to know what this method gives back.', 'Review the first line of the method.', syntax),
  entry('OUTSIDE_CLASS', /^(?:class, interface|unnamed classes|implicitly declared classes)/, 'Code outside a class', 'Java found code outside your class.', 'Check whether one of your code blocks closes too early.', syntax),
  entry('VARIABLE_DECLARATION', /^variable declaration not allowed here/, 'Misplaced variable', 'A variable cannot be declared in this position.', 'Check whether this code belongs inside a block.', syntax),
  entry('MISSING_PART', /expected$/, 'Incomplete code', 'Something Java needs is missing around here.', 'Review the structure of this statement.', syntax),

  entry('UNKNOWN_NAME', /^cannot find symbol/, 'Unrecognised name', (match, details) => {
    const symbol = details.match(/symbol:\s+(variable|method|class)\s+([\w$]+)/)
    return symbol ? `Java does not recognise the ${symbol[1] === 'class' ? 'type' : symbol[1]} name ${symbol[2]}.` : 'Java does not recognise a name used here.'
  }, 'Check whether the name has been declared and spelled correctly, including capital letters.'),
  entry('UNKNOWN_PACKAGE', /^package (.+) does not exist/, 'Unrecognised name', 'Java does not recognise the first part of this instruction.', 'Check the spelling and the capital letters.'),
  entry('LOSSY_CONVERSION', /^incompatible types: possible lossy conversion from (\w+) to (\w+)/, 'Data type mismatch', match => `This value is ${article(match[1])}, but it is being stored as ${article(match[2])}. Java stops you because part of the value could be lost.`, 'Compare the data type of the variable with the type of the value.'),
  entry('MISSING_RETURN_VALUE', /^incompatible types: (?:missing return value|unexpected return value)/, 'Return value mismatch', 'What this method returns does not match how it was declared.', 'Compare the return statement with the first line of the method.'),
  entry('TYPE_CONVERSION', /^incompatible types: ([\w$.[\]<>]+) cannot be converted to ([\w$.[\]<>]+)/, 'Data type mismatch', match => `Java found ${article(match[1])} where it needs ${article(match[2])}.`, 'Check whether the value matches the required data type.'),
  entry('INCOMPATIBLE_TYPES', /^(?:incompatible types|incomparable types)/, 'Data type mismatch', 'The value here does not match the data type Java needs.', 'Check whether the value matches the required data type.'),
  entry('BAD_OPERANDS', /^bad operand types? for/, 'Invalid operation', 'This operator does not work with these types of values.', 'Check whether these values support the selected operator.'),
  entry('DUPLICATE_VARIABLE', /^variable ([\w$]+) is already defined/, 'Duplicate variable', match => `The name ${match[1]} is already in use.`, 'Check whether this variable has already been declared.'),
  entry('DUPLICATE_NAME', /^(?:method|constructor) .+ is already defined|^duplicate class/, 'Duplicate name', 'This name has already been declared.', 'Look for another declaration with the same name.'),
  entry('DUPLICATE_CASE', /^duplicate (?:case|default) label/, 'Duplicate case', 'Two cases in this switch are the same.', 'Compare the labels of your cases.'),
  entry('CONSTANT_REQUIRED', /^constant (?:expression|label)/, 'Invalid case value', 'A case label must be a fixed value.', 'Review the value used in this case.'),
  entry('UNINITIALISED_VARIABLE', /^variable ([\w$]+) might not have been initialized/, 'Uninitialised variable', match => `Java cannot be sure that ${match[1]} has a value at this point.`, 'Check whether the variable has a value before it is used.'),
  entry('FINAL_VARIABLE', /^(?:cannot assign a value to final variable|variable [\w$]+ might already have been assigned)/, 'Value cannot change', 'This variable was declared so that its value cannot change.', 'Review how the variable was declared and where it is changed.'),
  entry('MISSING_RETURN', /^missing return statement/, 'Incomplete method', 'This method can finish without giving back a value.', 'Review what the method is expected to return.'),
  entry('ARGUMENT_MISMATCH', /cannot be applied to given types|^no suitable (?:method|constructor)/, 'Method argument mismatch', 'The values supplied here do not match what is expected.', 'Check how many values you supply, and their types and order.'),
  entry('UNREACHABLE', /^unreachable statement/, 'Unreachable code', 'Java can never reach this line.', 'Review the execution flow before this statement.'),
  entry('OUTSIDE_LOOP', /^(?:break|continue) outside/, 'Misplaced instruction', 'This instruction only works inside a loop or a switch.', 'Check how the blocks around it are opened and closed.'),
  entry('NOT_AN_ARRAY', /^array required, but/, 'Not an array', 'Square brackets are used on something that is not an array.', 'Review how this variable was declared.'),
  entry('ARRAY_DIMENSION', /^array dimension missing/, 'Incomplete array', 'Java does not know how large this array is.', 'Review how the array is created.'),
  entry('NOT_AN_OBJECT', /cannot be dereferenced$/, 'Invalid use of a value', 'This type of value has no methods or fields to use with a dot.', 'Review the type of the value before the dot.'),
  entry('STATIC_CONTEXT', /cannot be referenced from a static context/, 'Object needed', 'This belongs to an object, but it is used without one.', 'Review which object this method or variable belongs to.'),
  entry('PRIVATE_ACCESS', /has private access in/, 'Private member', 'This part of the class cannot be used directly from here.', 'Review how the class lets other code use it.'),
  entry('ABSTRACT', /is abstract; cannot be instantiated|is not abstract and does not override/, 'Incomplete class', 'This class is missing something it is required to have.', 'Review what the class promises to provide.'),
  entry('UNREPORTED_EXCEPTION', /^unreported exception/, 'Unhandled problem', 'This instruction can fail, and Java wants you to plan for that.', 'Review how your program responds if this instruction fails.'),
  entry('CLASS_FILE_NAME', /^class ([\w$]+) is public, should be declared in/, 'Class name mismatch', 'The name of the public class does not match the file.', 'Compare the class name with the one you were given.'),
  entry('COMPILATION_UNKNOWN', /^/, 'Code could not be compiled', 'Java could not compile this code.', located => located ? 'Review the highlighted line and try again.' : 'Review your most recent changes and try again.'),
]

const LIMIT = { category: 'limit' }
export const RUNTIME_ERRORS = [
  entry('ARRAY_INDEX', /^ArrayIndexOutOfBoundsException/, 'Invalid array position', 'Your program used a position that does not exist in the array.', 'Check the position you are accessing in the array.'),
  entry('TEXT_INDEX', /^StringIndexOutOfBoundsException/, 'Invalid text position', 'Your program used a position that does not exist in the text.', 'Check the position you are accessing in the text.'),
  entry('INDEX', /^IndexOutOfBoundsException/, 'Invalid position', 'Your program used a position that does not exist.', 'Check the position you are accessing.'),
  entry('DIVISION_BY_ZERO', /^ArithmeticException: (?:\/ by zero|BigInteger divide by zero)/, 'Invalid arithmetic operation', 'Java cannot divide a whole number by zero.', 'Review the values used in your calculation.'),
  entry('ARITHMETIC', /^ArithmeticException/, 'Invalid arithmetic operation', 'Java could not finish this calculation.', 'Review the values used in your calculation.'),
  entry('NULL_REFERENCE', /^NullPointerException/, 'Missing object reference', 'Your program used an object that does not exist yet.', 'Check whether the object exists before using it.'),
  entry('NUMBER_FORMAT', /^NumberFormatException/, 'Invalid number format', 'Your program tried to read a number from text that is not a number.', 'Check whether the value represents a valid number.'),
  entry('NEGATIVE_ARRAY_SIZE', /^NegativeArraySizeException/, 'Invalid array size', 'An array cannot have a negative size.', 'Review the value used to determine the array size.'),
  entry('CLASS_CAST', /^ClassCastException/, 'Object type mismatch', 'An object was treated as a type that it is not.', 'Review the type of the object being converted.'),
  entry('ARRAY_STORE', /^ArrayStoreException/, 'Data type mismatch', 'The value does not match the type of the array.', 'Compare the value with the type of the array.'),
  entry('INPUT', /^(?:InputMismatchException|NoSuchElementException)/, 'Missing or unexpected input', 'Your program asked for a value that was not available.', 'Review what your program tries to read.'),
  entry('STACK_OVERFLOW', /^StackOverflowError/, 'Execution stack limit reached', 'Methods kept calling each other until Java ran out of room.', 'Review repeated method calls and their stopping conditions.'),
  entry('OUT_OF_MEMORY', /^OutOfMemoryError/, 'Memory limit reached', 'Your program used more memory than it is allowed.', 'Review how much memory your program uses.', LIMIT),
  entry('NO_MAIN', /^(?:no main|main method)/i, 'No starting point', 'Java could not find where your program starts.', 'Compare the first lines of your code with the ones you were given.'),
  entry('RUNTIME_UNKNOWN', /^/, 'Program stopped early', 'Your program started, but stopped before it finished.', located => located ? 'Review the highlighted line and the values it uses.' : 'Review the values your program uses.'),
]

export const LIMIT_ERRORS = {
  time: { code: 'TIME_LIMIT', title: 'Execution took too long', message: 'Your program was still running when its time ran out.', hint: 'Check whether your program has a valid stopping condition.' },
  memory: { code: 'MEMORY_LIMIT', title: 'Memory limit reached', message: 'Your program used more memory than it is allowed.', hint: 'Review how much memory your program uses.' },
  output: { code: 'OUTPUT_LIMIT', title: 'Too much output', message: 'Your program printed more than can be shown.', hint: 'Check how many times your program prints.' },
}

export function lookUp(dictionary, text, details = '', located = false) {
  const found = dictionary.find(item => item.pattern.test(text))
  const match = text.match(found.pattern)
  const read = value => typeof value === 'function' ? value === found.hint ? value(located) : value(match, details) : value
  return { errorCode: found.code, title: found.title, message: read(found.message), hint: read(found.hint), syntax: found.syntax === true, category: found.category }
}
