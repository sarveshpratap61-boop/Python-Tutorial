import { ChallengeTestCase } from '../engine/pythonInterpreter';

export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Applied';

export interface Lesson {
  id: string;
  moduleId: string;
  order: number;
  title: string;
  durationMin: number;
  xp: number;
  difficulty: DifficultyLevel;
  summary: string;
  concepts: {
    heading: string;
    body: string;
    codeExample?: string;
  }[];
  challenge: {
    title: string;
    prompt: string;
    starterCode: string;
    hint: string;
    solutionCode: string;
    tests: ChallengeTestCase[];
  };
}

export interface CurriculumModule {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  difficulty: DifficultyLevel;
  lessons: Lesson[];
}

export const CURRICULUM: CurriculumModule[] = [
  {
    id: 'foundations',
    number: '01',
    title: 'Python Foundations',
    subtitle: 'Variables, arithmetic operations, and formatted string output.',
    difficulty: 'Beginner',
    lessons: [
      {
        id: 'variables-print',
        moduleId: 'foundations',
        order: 1,
        title: 'Variables & Print Output',
        durationMin: 4,
        xp: 50,
        difficulty: 'Beginner',
        summary: 'Store values in named variables and display structured output with print().',
        concepts: [
          {
            heading: 'Binding Values to Names',
            body: 'Python creates variables the moment you assign a value with =. Variable names are case-sensitive and use snake_case by convention.',
            codeExample: 'app_name = "PySprint"\nversion = 3\nprint(app_name, version)',
          },
          {
            heading: 'Printing Multiple Items',
            body: 'Pass comma-separated values to print() and Python automatically inserts a single space between them.',
            codeExample: 'city = "Bengaluru"\ntemp_c = 24\nprint("Weather in", city, "is", temp_c)',
          },
        ],
        challenge: {
          title: 'Launch Greeting',
          prompt:
            'Create a variable named language set to "Python" and a variable named year set to 1991. Print them together on one line so the output is: Python 1991',
          starterCode: '# Create your variables below\nlanguage = \nyear = \n\nprint(language, year)\n',
          hint: 'Assign "Python" (with quotes) to language and 1991 (as an integer without quotes) to year.',
          solutionCode: 'language = "Python"\nyear = 1991\nprint(language, year)\n',
          tests: [
            {
              id: 't1',
              label: 'Exact output',
              description: 'Prints "Python 1991" on one line',
              expectedOutput: 'Python 1991',
            },
            {
              id: 't2',
              label: 'Variable binding',
              description: 'Defines language as str and year as int',
              testCode: 'assert isinstance(language, str) and language == "Python"\nassert isinstance(year, int) and year == 1991\nprint("VARS_OK")',
              expectedOutput: 'Python 1991\nVARS_OK',
            },
          ],
        },
      },
      {
        id: 'numbers-arithmetic',
        moduleId: 'foundations',
        order: 2,
        title: 'Numbers & Floor Division',
        durationMin: 5,
        xp: 60,
        difficulty: 'Beginner',
        summary: 'Use /, //, %, and ** for clean numeric calculations without rounding bugs.',
        concepts: [
          {
            heading: 'Division vs Floor Division',
            body: 'Single slash / always returns a floating-point number (7 / 2 == 3.5). Double slash // drops the remainder (7 // 2 == 3), and % returns the remainder (7 % 2 == 1).',
            codeExample: 'total_minutes = 135\nhours = total_minutes // 60\nminutes = total_minutes % 60\nprint(hours, minutes)',
          },
          {
            heading: 'Exponents with **',
            body: 'Raise any number to a power using **. For example, 2 ** 10 computes 1024.',
            codeExample: 'kb = 2 ** 10\nprint("Bytes in 1 KB:", kb)',
          },
        ],
        challenge: {
          title: 'Battery Time Splitter',
          prompt:
            'Given total_seconds = 375, compute minutes (whole minutes using //) and seconds (remaining seconds using %). Print them on separate lines.',
          starterCode: 'total_seconds = 375\n# Compute minutes and remaining seconds\nminutes = 0\nseconds = 0\n\nprint(minutes)\nprint(seconds)\n',
          hint: 'There are 60 seconds in a minute. Use total_seconds // 60 and total_seconds % 60.',
          solutionCode: 'total_seconds = 375\nminutes = total_seconds // 60\nseconds = total_seconds % 60\nprint(minutes)\nprint(seconds)\n',
          tests: [
            {
              id: 't1',
              label: 'Minutes & seconds output',
              description: 'Prints 6 then 15 on separate lines',
              expectedOutput: '6\n15',
            },
          ],
        },
      },
      {
        id: 'strings-fstrings',
        moduleId: 'foundations',
        order: 3,
        title: 'Strings & f-Strings',
        durationMin: 5,
        xp: 70,
        difficulty: 'Beginner',
        summary: 'Transform text with string methods and embed expressions cleanly using f-strings.',
        concepts: [
          {
            heading: 'String Methods',
            body: 'Strings are immutable sequences with built-in methods like .strip(), .upper(), .lower(), and .replace().',
            codeExample: 'raw = "  android dev  "\nclean = raw.strip().title()\nprint(clean)',
          },
          {
            heading: 'Formatted String Literals (f-strings)',
            body: 'Prefix a string with f to evaluate expressions inside { }. Add :.2f to format decimals to two places.',
            codeExample: 'score = 18\ntotal = 20\npct = (score / total) * 100\nprint(f"Accuracy: {pct:.1f}%")',
          },
        ],
        challenge: {
          title: 'Clean User Badge',
          prompt:
            'Normalize raw_name = "  aDa lOvelAce  " by trimming whitespace and converting to title case. Print: Welcome, Ada Lovelace!',
          starterCode: 'raw_name = "  aDa lOvelAce  "\n# Trim spaces and title-case the name\nname = raw_name\n\nprint(f"Welcome, {name}!")\n',
          hint: 'Chain .strip().title() on raw_name.',
          solutionCode: 'raw_name = "  aDa lOvelAce  "\nname = raw_name.strip().title()\nprint(f"Welcome, {name}!")\n',
          tests: [
            {
              id: 't1',
              label: 'Formatted greeting',
              description: 'Prints "Welcome, Ada Lovelace!"',
              expectedOutput: 'Welcome, Ada Lovelace!',
            },
          ],
        },
      },
    ],
  },
  {
    id: 'decisions',
    number: '02',
    title: 'Decisions & Logic',
    subtitle: 'Conditional branching, comparisons, and boolean guards.',
    difficulty: 'Beginner',
    lessons: [
      {
        id: 'booleans-comparisons',
        moduleId: 'decisions',
        order: 1,
        title: 'Booleans & Chained Comparisons',
        durationMin: 4,
        xp: 60,
        difficulty: 'Beginner',
        summary: 'Evaluate truth values and write concise Pythonic range checks.',
        concepts: [
          {
            heading: 'Comparison Operators',
            body: 'Use ==, !=, <, <=, >, >= to compare values. Python also lets you chain comparisons naturally like 10 <= x <= 20.',
            codeExample: 'battery = 82\nis_healthy = 20 <= battery <= 90\nprint("Optimal charge:", is_healthy)',
          },
        ],
        challenge: {
          title: 'Freezing Point Check',
          prompt:
            'Write a function is_safe_temp(temp) that returns True if temp is strictly between 0 and 45 (0 < temp < 45), otherwise False.',
          starterCode: 'def is_safe_temp(temp):\n    # Return True when 0 < temp < 45\n    pass\n',
          hint: 'Use return 0 < temp < 45 inside the function.',
          solutionCode: 'def is_safe_temp(temp):\n    return 0 < temp < 45\n',
          tests: [
            {
              id: 't1',
              label: 'Nominal temperature (25)',
              description: 'is_safe_temp(25) returns True',
              testCode: 'print(is_safe_temp(25))',
              expectedOutput: 'True',
            },
            {
              id: 't2',
              label: 'Boundary checks (0 and 45)',
              description: '0 and 45 are strictly excluded',
              testCode: 'print(is_safe_temp(0), is_safe_temp(45), is_safe_temp(-5))',
              expectedOutput: 'False False False',
            },
          ],
        },
      },
      {
        id: 'if-elif-else',
        moduleId: 'decisions',
        order: 2,
        title: 'If, Elif & Else Branching',
        durationMin: 6,
        xp: 75,
        difficulty: 'Beginner',
        summary: 'Route execution down mutually exclusive paths using indentation.',
        concepts: [
          {
            heading: 'Indentation Defines Scope',
            body: 'Python uses 4 spaces of indentation instead of curly braces. Only the first matching branch in an if/elif/else chain executes.',
            codeExample: 'latency_ms = 42\nif latency_ms < 50:\n    print("Fast")\nelif latency_ms < 150:\n    print("Moderate")\nelse:\n    print("Slow")',
          },
        ],
        challenge: {
          title: 'Ticket Tier Classifier',
          prompt:
            'Write a function ticket_price(age) that returns 0 if age < 5, 10 if age <= 17, 12 if age >= 65, and 18 for everyone else.',
          starterCode: 'def ticket_price(age):\n    # Implement the age brackets\n    return 0\n',
          hint: 'Check age < 5 first, then elif age <= 17, elif age >= 65, and else return 18.',
          solutionCode: 'def ticket_price(age):\n    if age < 5:\n        return 0\n    elif age <= 17:\n        return 10\n    elif age >= 65:\n        return 12\n    else:\n        return 18\n',
          tests: [
            {
              id: 't1',
              label: 'Child & Youth',
              description: 'Ages 3 and 14',
              testCode: 'print(ticket_price(3), ticket_price(14))',
              expectedOutput: '0 10',
            },
            {
              id: 't2',
              label: 'Adult & Senior',
              description: 'Ages 30 and 70',
              testCode: 'print(ticket_price(30), ticket_price(70))',
              expectedOutput: '18 12',
            },
          ],
        },
      },
      {
        id: 'logical-guards',
        moduleId: 'decisions',
        order: 3,
        title: 'Logical Operators & Guard Clauses',
        durationMin: 6,
        xp: 80,
        difficulty: 'Beginner',
        summary: 'Combine conditions with and, or, and not for clean early returns.',
        concepts: [
          {
            heading: 'Short-Circuit Logic',
            body: 'With and, Python stops if the left side is False. With or, Python stops if the left side is True. Use this to guard against invalid inputs.',
            codeExample: 'items = []\nif not items:\n    print("Cart is empty")',
          },
        ],
        challenge: {
          title: 'Access Gate',
          prompt:
            'Write a function can_unlock(is_verified, has_key, is_locked) that returns True only if is_locked is False AND (is_verified is True OR has_key is True).',
          starterCode: 'def can_unlock(is_verified, has_key, is_locked):\n    # Return boolean result\n    return False\n',
          hint: 'Combine with: return (not is_locked) and (is_verified or has_key)',
          solutionCode: 'def can_unlock(is_verified, has_key, is_locked):\n    return (not is_locked) and (is_verified or has_key)\n',
          tests: [
            {
              id: 't1',
              label: 'Unlocked with key or verification',
              description: 'Grants access when not locked',
              testCode: 'print(can_unlock(True, False, False), can_unlock(False, True, False))',
              expectedOutput: 'True True',
            },
            {
              id: 't2',
              label: 'Locked or missing credentials',
              description: 'Denies access properly',
              testCode: 'print(can_unlock(True, True, True), can_unlock(False, False, False))',
              expectedOutput: 'False False',
            },
          ],
        },
      },
    ],
  },
  {
    id: 'loops',
    number: '03',
    title: 'Loops & Iteration',
    subtitle: 'Automate repetition with for loops, range(), and while guards.',
    difficulty: 'Beginner',
    lessons: [
      {
        id: 'for-range',
        moduleId: 'loops',
        order: 1,
        title: 'For Loops & range()',
        durationMin: 5,
        xp: 75,
        difficulty: 'Beginner',
        summary: 'Iterate over sequences and numeric ranges cleanly without manual index counters.',
        concepts: [
          {
            heading: 'The range(start, stop, step) Sequence',
            body: 'range(5) produces 0, 1, 2, 3, 4 (stop is exclusive). Pass three arguments to control start and step size.',
            codeExample: 'total = 0\nfor n in range(1, 6):\n    total += n\nprint("Sum 1..5 =", total)',
          },
        ],
        challenge: {
          title: 'Even Sum Accumulator',
          prompt:
            'Write a function sum_evens(n) that returns the sum of all even integers from 2 up to and including n.',
          starterCode: 'def sum_evens(n):\n    total = 0\n    # Loop through even numbers up to n\n    return total\n',
          hint: 'Use range(2, n + 1, 2) and add each value to total.',
          solutionCode: 'def sum_evens(n):\n    total = 0\n    for x in range(2, n + 1, 2):\n        total += x\n    return total\n',
          tests: [
            {
              id: 't1',
              label: 'sum_evens(10)',
              description: '2 + 4 + 6 + 8 + 10 = 30',
              testCode: 'print(sum_evens(10))',
              expectedOutput: '30',
            },
            {
              id: 't2',
              label: 'Odd bound and small bound',
              description: 'sum_evens(7) == 12 and sum_evens(1) == 0',
              testCode: 'print(sum_evens(7), sum_evens(1))',
              expectedOutput: '12 0',
            },
          ],
        },
      },
      {
        id: 'while-break',
        moduleId: 'loops',
        order: 2,
        title: 'While Loops & break / continue',
        durationMin: 6,
        xp: 85,
        difficulty: 'Beginner',
        summary: 'Repeat until a condition changes and exit early with break.',
        concepts: [
          {
            heading: 'Condition-Driven Loops',
            body: 'Use while when the number of iterations depends on state changing inside the loop body. Use break to exit immediately and continue to skip to the next iteration.',
            codeExample: 'n = 16\nsteps = 0\nwhile n > 1:\n    n = n // 2\n    steps += 1\nprint("Halvings:", steps)',
          },
        ],
        challenge: {
          title: 'Digit Counter',
          prompt:
            'Write a function count_digits(n) using a while loop that returns how many digits a positive integer n has (for example, 4096 has 4 digits; 0 has 1 digit).',
          starterCode: 'def count_digits(n):\n    if n == 0:\n        return 1\n    count = 0\n    # Divide n by 10 using //= until n becomes 0\n    return count\n',
          hint: 'While n > 0, increment count by 1 and set n //= 10.',
          solutionCode: 'def count_digits(n):\n    if n == 0:\n        return 1\n    count = 0\n    while n > 0:\n        count += 1\n        n //= 10\n    return count\n',
          tests: [
            {
              id: 't1',
              label: 'Multi-digit numbers',
              description: 'count_digits(4096) == 4, count_digits(9) == 1',
              testCode: 'print(count_digits(4096), count_digits(9))',
              expectedOutput: '4 1',
            },
            {
              id: 't2',
              label: 'Zero edge case',
              description: 'count_digits(0) == 1',
              testCode: 'print(count_digits(0))',
              expectedOutput: '1',
            },
          ],
        },
      },
      {
        id: 'nested-loops',
        moduleId: 'loops',
        order: 3,
        title: 'Nested Loops & Enumerate',
        durationMin: 6,
        xp: 90,
        difficulty: 'Intermediate',
        summary: 'Pair enumerate() with nested loops to inspect indices and multi-dimensional grids.',
        concepts: [
          {
            heading: 'Index + Value with enumerate()',
            body: 'Instead of range(len(items)), use for idx, val in enumerate(items): to receive both the position and item cleanly.',
            codeExample: 'tasks = ["Parse", "Run", "Test"]\nfor i, task in enumerate(tasks, 1):\n    print(f"{i}. {task}")',
          },
        ],
        challenge: {
          title: 'Grid Positive Sum',
          prompt:
            'Write a function sum_positives(grid) that accepts a 2D list of integers (like [[1, -2], [3, 4]]) and returns the sum of only the positive (> 0) numbers.',
          starterCode: 'def sum_positives(grid):\n    total = 0\n    # Loop through each row and each value\n    return total\n',
          hint: 'Use for row in grid: and nested for val in row: if val > 0: total += val.',
          solutionCode: 'def sum_positives(grid):\n    total = 0\n    for row in grid:\n        for val in row:\n            if val > 0:\n                total += val\n    return total\n',
          tests: [
            {
              id: 't1',
              label: 'Mixed 2D matrix',
              description: 'Ignores negative values and zero',
              testCode: 'print(sum_positives([[1, -2, 0], [3, -5, 4]]))',
              expectedOutput: '8',
            },
            {
              id: 't2',
              label: 'All negatives',
              description: 'Returns 0 when no positive values exist',
              testCode: 'print(sum_positives([[-1, -4], [-2]]))',
              expectedOutput: '0',
            },
          ],
        },
      },
    ],
  },
  {
    id: 'collections',
    number: '04',
    title: 'Collections & Data',
    subtitle: 'Master lists, slicing, dictionaries, and comprehensions.',
    difficulty: 'Intermediate',
    lessons: [
      {
        id: 'lists-slicing',
        moduleId: 'collections',
        order: 1,
        title: 'Lists & Slice Notation',
        durationMin: 6,
        xp: 85,
        difficulty: 'Intermediate',
        summary: 'Extract sublists, reverse sequences, and mutate lists in place.',
        concepts: [
          {
            heading: 'Negative Indexing & Slicing',
            body: 'items[-1] accesses the last element. items[start:stop:step] creates a new slice; items[::-1] reverses a list or string cleanly.',
            codeExample: 'nums = [10, 20, 30, 40, 50]\nprint(nums[1:4])\nprint(nums[::-1])',
          },
        ],
        challenge: {
          title: 'Top Three Scores',
          prompt:
            'Write a function top_three(scores) that returns a new list containing the 3 highest scores in descending order without mutating the original list.',
          starterCode: 'def top_three(scores):\n    # Sort descending and slice first 3\n    return []\n',
          hint: 'Use sorted(scores, reverse=True)[:3].',
          solutionCode: 'def top_three(scores):\n    return sorted(scores, reverse=True)[:3]\n',
          tests: [
            {
              id: 't1',
              label: 'Standard score list',
              description: 'Returns top 3 descending',
              testCode: 'orig = [45, 92, 78, 100, 64]\nprint(top_three(orig))\nprint(orig)',
              expectedOutput: '[100, 92, 78]\n[45, 92, 78, 100, 64]',
            },
          ],
        },
      },
      {
        id: 'dicts-lookup',
        moduleId: 'collections',
        order: 2,
        title: 'Dictionaries & Safe Lookup',
        durationMin: 7,
        xp: 95,
        difficulty: 'Intermediate',
        summary: 'Store key-value pairs for O(1) lookups and safe frequency counting.',
        concepts: [
          {
            heading: 'Using .get() to Avoid KeyError',
            body: 'counts.get(key, 0) returns the stored value if key exists, or 0 otherwise—ideal for tallies and histograms.',
            codeExample: 'votes = ["py", "js", "py", "py"]\ntally = {}\nfor v in votes:\n    tally[v] = tally.get(v, 0) + 1\nprint(tally)',
          },
        ],
        challenge: {
          title: 'Word Length Index',
          prompt:
            'Write a function word_lengths(words) that takes a list of strings and returns a dictionary mapping each word to its character length.',
          starterCode: 'def word_lengths(words):\n    result = {}\n    # Map each word to len(word)\n    return result\n',
          hint: 'Loop for w in words: and set result[w] = len(w).',
          solutionCode: 'def word_lengths(words):\n    result = {}\n    for w in words:\n        result[w] = len(w)\n    return result\n',
          tests: [
            {
              id: 't1',
              label: 'Maps words to lengths',
              description: 'Checks returned dict entries',
              testCode: 'd = word_lengths(["code", "android", "py"])\nprint(d["code"], d["android"], d["py"])',
              expectedOutput: '4 7 2',
            },
          ],
        },
      },
      {
        id: 'list-comprehensions',
        moduleId: 'collections',
        order: 3,
        title: 'List Comprehensions',
        durationMin: 6,
        xp: 100,
        difficulty: 'Intermediate',
        summary: 'Transform and filter collections in a single readable expression.',
        concepts: [
          {
            heading: 'Transform + Filter Syntax',
            body: '[expr for item in iterable if condition] builds a new list concisely and often replaces multi-line append loops.',
            codeExample: 'nums = [1, 2, 3, 4, 5, 6]\nsquares = [x * x for x in nums if x % 2 == 0]\nprint(squares)',
          },
        ],
        challenge: {
          title: 'Long Tag Filter',
          prompt:
            'Write a function normalize_tags(tags) using a list comprehension that lowercases every tag with length >= 4 and excludes shorter tags.',
          starterCode: 'def normalize_tags(tags):\n    # Return lowercased tags of length >= 4\n    return []\n',
          hint: 'Try [t.lower() for t in tags if len(t) >= 4].',
          solutionCode: 'def normalize_tags(tags):\n    return [t.lower() for t in tags if len(t) >= 4]\n',
          tests: [
            {
              id: 't1',
              label: 'Filters and lowercases',
              description: 'Excludes tags shorter than 4 chars',
              testCode: 'print(normalize_tags(["AI", "Python", "App", "Mobile", "JS"]))',
              expectedOutput: "['python', 'mobile']",
            },
          ],
        },
      },
    ],
  },
  {
    id: 'functions',
    number: '05',
    title: 'Functions & Scope',
    subtitle: 'Modular design, default parameters, recursion, and lambdas.',
    difficulty: 'Intermediate',
    lessons: [
      {
        id: 'functions-return',
        moduleId: 'functions',
        order: 1,
        title: 'Functions & Tuple Returns',
        durationMin: 6,
        xp: 90,
        difficulty: 'Intermediate',
        summary: 'Encapsulate reusable logic and unpack multiple return values.',
        concepts: [
          {
            heading: 'Returning Multiple Values',
            body: 'Separate returned values with commas to return a tuple, then unpack them into distinct variables at the call site.',
            codeExample: 'def min_max(nums):\n    return min(nums), max(nums)\n\nlo, hi = min_max([4, 9, 2, 7])\nprint(lo, hi)',
          },
        ],
        challenge: {
          title: 'Stats Pair',
          prompt:
            'Write a function stats(nums) that returns a tuple (total, average) where total is the sum of nums and average is rounded to 2 decimal places.',
          starterCode: 'def stats(nums):\n    # Return (total, average)\n    return (0, 0)\n',
          hint: 'Compute total = sum(nums) and avg = round(total / len(nums), 2), then return total, avg.',
          solutionCode: 'def stats(nums):\n    total = sum(nums)\n    avg = round(total / len(nums), 2)\n    return total, avg\n',
          tests: [
            {
              id: 't1',
              label: 'Unpacks total and average',
              description: 'stats([10, 20, 25]) -> (55, 18.33)',
              testCode: 't, a = stats([10, 20, 25])\nprint(t, a)',
              expectedOutput: '55 18.33',
            },
          ],
        },
      },
      {
        id: 'default-args',
        moduleId: 'functions',
        order: 2,
        title: 'Default Parameters & *args',
        durationMin: 6,
        xp: 95,
        difficulty: 'Intermediate',
        summary: 'Write flexible APIs with optional keyword defaults and variadic arguments.',
        concepts: [
          {
            heading: 'Default Argument Values',
            body: 'Assign a default in the signature (def greet(name, prefix="Hello"):) so callers can omit optional settings.',
            codeExample: 'def format_price(amount, currency="USD"):\n    return f"{currency} {amount:.2f}"\n\nprint(format_price(19.5))\nprint(format_price(19.5, "EUR"))',
          },
        ],
        challenge: {
          title: 'Power Calculator',
          prompt:
            'Write a function power_all(exponent=2, *nums) that returns a list of each number in nums raised to exponent.',
          starterCode: 'def power_all(exponent=2, *nums):\n    # Raise each number in nums to exponent\n    return []\n',
          hint: 'Use a list comprehension: return [n ** exponent for n in nums].',
          solutionCode: 'def power_all(exponent=2, *nums):\n    return [n ** exponent for n in nums]\n',
          tests: [
            {
              id: 't1',
              label: 'Variadic powers',
              description: 'power_all(3, 2, 3, 4) -> [8, 27, 64]',
              testCode: 'print(power_all(3, 2, 3, 4))',
              expectedOutput: '[8, 27, 64]',
            },
            {
              id: 't2',
              label: 'Single item',
              description: 'power_all(2, 5) -> [25]',
              testCode: 'print(power_all(2, 5))',
              expectedOutput: '[25]',
            },
          ],
        },
      },
      {
        id: 'recursion-lambdas',
        moduleId: 'functions',
        order: 3,
        title: 'Recursion & Lambda Sorting',
        durationMin: 7,
        xp: 110,
        difficulty: 'Applied',
        summary: 'Solve self-similar problems recursively and sort custom records with lambdas.',
        concepts: [
          {
            heading: 'Base Case + Recursive Step',
            body: 'Every recursive function needs a base case that stops recursion and a smaller step that moves toward that base case.',
            codeExample: 'def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\n\nprint(factorial(5))',
          },
        ],
        challenge: {
          title: 'Fibonacci Sequence',
          prompt:
            'Write a function fib(n) that returns the nth Fibonacci number where fib(0) == 0, fib(1) == 1, and fib(n) == fib(n-1) + fib(n-2).',
          starterCode: 'def fib(n):\n    # Handle base cases 0 and 1, then recurse\n    return 0\n',
          hint: 'If n <= 1: return n. Otherwise return fib(n - 1) + fib(n - 2).',
          solutionCode: 'def fib(n):\n    if n <= 1:\n        return n\n    return fib(n - 1) + fib(n - 2)\n',
          tests: [
            {
              id: 't1',
              label: 'Base cases & fib(7)',
              description: 'fib(0)=0, fib(1)=1, fib(7)=13',
              testCode: 'print(fib(0), fib(1), fib(7))',
              expectedOutput: '0 1 13',
            },
          ],
        },
      },
    ],
  },
  {
    id: 'algorithms-oop',
    number: '06',
    title: 'Algorithms & OOP',
    subtitle: 'Problem solving, classes, methods, and a capstone challenge.',
    difficulty: 'Applied',
    lessons: [
      {
        id: 'frequency-patterns',
        moduleId: 'algorithms-oop',
        order: 1,
        title: 'Anagram & Frequency Patterns',
        durationMin: 7,
        xp: 110,
        difficulty: 'Applied',
        summary: 'Compare character frequencies efficiently to solve classic interview problems.',
        concepts: [
          {
            heading: 'Frequency Maps',
            body: 'Counting characters in a dictionary lets you check anagrams or find unique tokens in linear time.',
            codeExample: 'def char_counts(s):\n    counts = {}\n    for ch in s:\n        counts[ch] = counts.get(ch, 0) + 1\n    return counts\n\nprint(char_counts("apple"))',
          },
        ],
        challenge: {
          title: 'Valid Anagram',
          prompt:
            'Write a function is_anagram(a, b) that returns True if strings a and b are anagrams (ignoring case and spaces), and False otherwise.',
          starterCode: 'def is_anagram(a, b):\n    # Normalize spaces & case, then compare\n    return False\n',
          hint: 'Remove spaces with .replace(" ", ""), call .lower(), and compare sorted(clean_a) == sorted(clean_b).',
          solutionCode: 'def is_anagram(a, b):\n    ca = a.replace(" ", "").lower()\n    cb = b.replace(" ", "").lower()\n    return sorted(ca) == sorted(cb)\n',
          tests: [
            {
              id: 't1',
              label: 'Valid anagrams',
              description: '"Listen" and "Silent", "Astronomer" and "Moon starer"',
              testCode: 'print(is_anagram("Listen", "Silent"), is_anagram("Astronomer", "Moon starer"))',
              expectedOutput: 'True True',
            },
            {
              id: 't2',
              label: 'Non-anagrams',
              description: 'Rejects mismatched words',
              testCode: 'print(is_anagram("Python", "Java"))',
              expectedOutput: 'False',
            },
          ],
        },
      },
      {
        id: 'classes-methods',
        moduleId: 'algorithms-oop',
        order: 2,
        title: 'Classes, __init__ & Methods',
        durationMin: 8,
        xp: 120,
        difficulty: 'Applied',
        summary: 'Model stateful entities with Python classes, constructors, and instance methods.',
        concepts: [
          {
            heading: 'Defining a Class',
            body: 'The __init__ method initializes attributes on self when a new instance is created. Instance methods always take self as their first parameter.',
            codeExample: 'class Streak:\n    def __init__(self, days=0):\n        self.days = days\n\n    def bump(self):\n        self.days += 1\n\ns = Streak(3)\ns.bump()\nprint(s.days)',
          },
        ],
        challenge: {
          title: 'Offline Wallet Class',
          prompt:
            'Create a class Wallet initialized with balance=0. Add deposit(amount) to add funds and spend(amount) which deducts amount and returns True if balance >= amount, else returns False without changing balance.',
          starterCode: 'class Wallet:\n    def __init__(self, balance=0):\n        self.balance = balance\n\n    def deposit(self, amount):\n        pass\n\n    def spend(self, amount):\n        return False\n',
          hint: 'In deposit, do self.balance += amount. In spend, check if self.balance >= amount, subtract and return True, else return False.',
          solutionCode: 'class Wallet:\n    def __init__(self, balance=0):\n        self.balance = balance\n\n    def deposit(self, amount):\n        self.balance += amount\n\n    def spend(self, amount):\n        if self.balance >= amount:\n            self.balance -= amount\n            return True\n        return False\n',
          tests: [
            {
              id: 't1',
              label: 'Deposit & valid spend',
              description: 'Updates balance properly',
              testCode: 'w = Wallet(50)\nw.deposit(25)\nok = w.spend(40)\nprint(ok, w.balance)',
              expectedOutput: 'True 35',
            },
            {
              id: 't2',
              label: 'Overdraft protection',
              description: 'Rejects spend exceeding balance',
              testCode: 'w = Wallet(20)\nok = w.spend(50)\nprint(ok, w.balance)',
              expectedOutput: 'False 20',
            },
          ],
        },
      },
      {
        id: 'capstone-rle',
        moduleId: 'algorithms-oop',
        order: 3,
        title: 'Capstone: Run-Length Encoder',
        durationMin: 9,
        xp: 150,
        difficulty: 'Applied',
        summary: 'Combine loops, indexing, and string building to compress text sequences.',
        concepts: [
          {
            heading: 'Run-Length Compression',
            body: 'Run-length encoding compresses consecutive repeated characters into <char><count>, such as "aaabbc" becoming "a3b2c1".',
            codeExample: 'text = "aaab"\n# Scan consecutive identical chars and track count',
          },
        ],
        challenge: {
          title: 'Compress Text Runs',
          prompt:
            'Write a function compress(text) that returns the run-length encoded string (e.g. "aaabbc" -> "a3b2c1"). If text is empty, return "".',
          starterCode: 'def compress(text):\n    if not text:\n        return ""\n    # Count consecutive characters\n    return ""\n',
          hint: 'Track current_char = text[0] and count = 1. Loop from index 1 to len(text)-1; if text[i] == current_char increment count, else append f"{current_char}{count}" and reset.',
          solutionCode: 'def compress(text):\n    if not text:\n        return ""\n    parts = []\n    curr = text[0]\n    count = 1\n    for ch in text[1:]:\n        if ch == curr:\n            count += 1\n        else:\n            parts.append(f"{curr}{count}")\n            curr = ch\n            count = 1\n    parts.append(f"{curr}{count}")\n    return "".join(parts)\n',
          tests: [
            {
              id: 't1',
              label: 'Standard compression',
              description: 'compress("aaabbc") == "a3b2c1"',
              testCode: 'print(compress("aaabbc"))',
              expectedOutput: 'a3b2c1',
            },
            {
              id: 't2',
              label: 'Empty & single char',
              description: 'compress("") == "" and compress("x") == "x1"',
              testCode: 'print(repr(compress("")), compress("x"))',
              expectedOutput: "'' x1",
            },
          ],
        },
      },
    ],
  },
];

export const ALL_LESSONS: Lesson[] = CURRICULUM.flatMap((m) => m.lessons);
export const TOTAL_XP = ALL_LESSONS.reduce((acc, l) => acc + l.xp, 0);
