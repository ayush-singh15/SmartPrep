// SmartPrep Code Runner Service
// Judge0 integration with automatic LeetCode-style function harness wrapping,
// C language support, output normalization, and concurrent test execution.

const JUDGE0_URL = process.env.JUDGE0_URL || 'https://ce.judge0.com'
const JUDGE0_API_KEY = process.env.JUDGE0_API_KEY
const JUDGE0_TIMEOUT_MS = 10_000

export const LANGUAGE_IDS: Record<string, number> = {
  JavaScript: 63,
  Python: 71,
  Java: 62,
  'C++': 54,
  C: 50,
}

export interface TestCase {
  id: number
  input: string
  expected: string
}

export interface RunOptions {
  language: string
  code: string
  testCases: TestCase[]
}

interface Judge0Result {
  id: number
  status: {
    id: number
    description: string
  }
  stdout: string | null
  stderr: string | null
  compile_output: string | null
  time: string | null
  memory: number | null
}

export function normalizeJudgeOutput(value: string | null | undefined): string {
  const trimmed = String(value ?? '').trim()
  if (!trimmed) return ''
  try {
    return JSON.stringify(JSON.parse(trimmed))
  } catch {
    return trimmed.replace(/\s+/g, ' ')
  }
}

/**
 * Automatically wraps LeetCode-style bare functions/classes with a stdin/stdout
 * harness when the student hasn't written their own main/print entrypoint.
 */
export function wrapCodeWithDriver(language: string, code: string): string {
  const trimmed = code.trim()

  if (language === 'JavaScript') {
    if (/(console\.log\s*\(|process\.stdout|readFileSync\s*\()/m.test(trimmed)) {
      return trimmed
    }
    const fnMatch =
      trimmed.match(/function\s+([A-Za-z_$][\w$]*)\s*\(/) ||
      trimmed.match(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(/)
    const fnName = fnMatch?.[1]
    if (!fnName) return trimmed

    return `${trimmed}

// --- SmartPrep Auto-Harness ---
;(async () => {
  const fs = require('fs')
  const raw = fs.readFileSync(0, 'utf8').replace(/\\r/g, '').trim()
  const lines = raw ? raw.split('\\n') : []
  const parseLine = (line) => {
    try { return JSON.parse(line) } catch { return line }
  }
  const args = lines.length > 0 ? lines.map(parseLine) : []
  const out = await ${fnName}(...args)
  if (out !== undefined) {
    process.stdout.write(typeof out === 'string' ? out : JSON.stringify(out))
  }
})()
`
  }

  if (language === 'Python') {
    if (/(^\s*print\s*\(|sys\.stdin|\binput\s*\(|if\s+__name__\s*==)/m.test(trimmed)) {
      return trimmed
    }
    const hasSolutionClass = /class\s+Solution\b/.test(trimmed)
    const defMatch = trimmed.match(/def\s+([A-Za-z_]\w*)\s*\(/)
    const fnName = defMatch?.[1]
    if (!fnName) return trimmed

    const invokeExpr = hasSolutionClass ? `Solution().${fnName}(*args)` : `${fnName}(*args)`
    return `from typing import *
import sys, json

${trimmed}

# --- SmartPrep Auto-Harness ---
_raw = sys.stdin.read().replace('\\r', '').strip()
_lines = _raw.split('\\n') if _raw else []
def _parse(line):
    try:
        return json.loads(line)
    except Exception:
        return line
args = [_parse(l) for l in _lines] if _lines else []
_out = ${invokeExpr}
if _out is not None:
    if isinstance(_out, str):
        sys.stdout.write(_out)
    else:
        sys.stdout.write(json.dumps(_out, separators=(',', ':')))
`
  }

  if (language === 'Java') {
    if (/public\s+static\s+void\s+main\s*\(/.test(trimmed)) {
      return /import\s+java\.util\./.test(trimmed) ? trimmed : `import java.util.*;\nimport java.io.*;\n${trimmed}`
    }
    if (/class\s+Solution\b/.test(trimmed)) {
      let callBlock = ''
      if (/\btwoSum\s*\(/.test(trimmed)) {
        callBlock = `
        int[] nums = parseIntArray(lines.get(0));
        int target = Integer.parseInt(lines.get(1).trim());
        int[] ans = new Solution().twoSum(nums, target);
        System.out.print(formatIntArray(ans));`
      } else if (/\bsearch\s*\(/.test(trimmed)) {
        callBlock = `
        int[] nums = parseIntArray(lines.get(0));
        int target = Integer.parseInt(lines.get(1).trim());
        System.out.print(new Solution().search(nums, target));`
      } else if (/\bisValid\s*\(/.test(trimmed)) {
        callBlock = `
        String s = lines.isEmpty() ? "" : unquote(lines.get(0));
        System.out.print(new Solution().isValid(s));`
      } else if (/\bisPalindrome\s*\(/.test(trimmed)) {
        callBlock = `
        String s = lines.isEmpty() ? "" : unquote(lines.get(0));
        System.out.print(new Solution().isPalindrome(s));`
      }

      if (callBlock) {
        return `import java.util.*;
import java.io.*;

${trimmed.replace(/public\s+class\s+Solution/, 'class Solution')}

public class Main {
    private static String unquote(String s) {
        String t = s.trim();
        return (t.length() >= 2 && t.startsWith("\\"") && t.endsWith("\\"")) ? t.substring(1, t.length() - 1) : t;
    }
    private static int[] parseIntArray(String raw) {
        String inner = raw.trim().replaceAll("^\\\\[|\\\\]$", "").trim();
        if (inner.isEmpty()) return new int[0];
        String[] parts = inner.split(",");
        int[] arr = new int[parts.length];
        for (int i = 0; i < parts.length; i++) arr[i] = Integer.parseInt(parts[i].trim());
        return arr;
    }
    private static String formatIntArray(int[] arr) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < arr.length; i++) {
            if (i > 0) sb.append(",");
            sb.append(arr[i]);
        }
        return sb.append("]").toString();
    }
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        List<String> lines = new ArrayList<>();
        String line;
        while ((line = br.readLine()) != null) lines.add(line);${callBlock}
    }
}
`
      }
    }
    return trimmed
  }

  if (language === 'C++') {
    if (/\bint\s+main\s*\(/.test(trimmed)) {
      return /#include/.test(trimmed) ? trimmed : `#include <bits/stdc++.h>\nusing namespace std;\n\n${trimmed}`
    }
    if (/class\s+Solution\b/.test(trimmed)) {
      let callBlock = ''
      if (/\btwoSum\s*\(/.test(trimmed)) {
        callBlock = `
  vector<int> nums = parseArr(lines[0]);
  int target = stoi(lines[1]);
  vector<int> ans = Solution().twoSum(nums, target);
  cout << "[";
  for (size_t i = 0; i < ans.size(); ++i) { if (i) cout << ","; cout << ans[i]; }
  cout << "]";`
      } else if (/\bsearch\s*\(/.test(trimmed)) {
        callBlock = `
  vector<int> nums = parseArr(lines[0]);
  int target = stoi(lines[1]);
  cout << Solution().search(nums, target);`
      } else if (/\bisValid\s*\(/.test(trimmed)) {
        callBlock = `
  string s = lines.empty() ? "" : lines[0];
  cout << (Solution().isValid(s) ? "true" : "false");`
      }

      if (callBlock) {
        return `#include <bits/stdc++.h>
using namespace std;

${trimmed}

static vector<int> parseArr(string raw) {
  vector<int> res;
  for (char &c : raw) if (c == '[' || c == ']' || c == ',') c = ' ';
  stringstream ss(raw);
  int x;
  while (ss >> x) res.push_back(x);
  return res;
}

int main() {
  ios::sync_with_stdio(false);
  cin.tie(nullptr);
  vector<string> lines;
  string line;
  while (getline(cin, line)) {
    if (!line.empty() && line.back() == '\\r') line.pop_back();
    lines.push_back(line);
  }${callBlock}
  return 0;
}
`
      }
    }
    return `#include <bits/stdc++.h>\nusing namespace std;\n\n${trimmed}`
  }

  if (language === 'C') {
    if (/\bint\s+main\s*\(/.test(trimmed)) {
      return /#include/.test(trimmed)
        ? trimmed
        : `#include <stdio.h>\n#include <stdlib.h>\n#include <stdbool.h>\n#include <string.h>\n\n${trimmed}`
    }
    return trimmed
  }

  return trimmed
}

export async function runJudge0({ language, code, testCases }: RunOptions): Promise<any[]> {
  const baseUrl = JUDGE0_URL.replace(/\/$/, '')
  const languageId = LANGUAGE_IDS[language]

  if (!languageId) {
    throw new Error(`Unsupported language: ${language}`)
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }

  if (JUDGE0_API_KEY) {
    headers['X-RapidAPI-Key'] = JUDGE0_API_KEY
  }

  const wrappedSource = wrapCodeWithDriver(language, code)
  const casesToRun = testCases.length > 0 ? testCases : [{ id: 1, input: '', expected: '' }]

  const results = await Promise.all(
    casesToRun.map(async (test) => {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), JUDGE0_TIMEOUT_MS)
      let response: Response
      try {
        response = await fetch(`${baseUrl}/submissions?base64_encoded=false&wait=true`, {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            language_id: languageId,
            source_code: wrappedSource,
            stdin: test.input,
            ...(test.expected ? { expected_output: test.expected } : {}),
          }),
        })
      } finally {
        clearTimeout(timeout)
      }

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Judge0 returned HTTP ${response.status}: ${errorText}`)
      }

      const result: Judge0Result = await response.json()
      const stdout = result.stdout || ''
      const normalizedMatch =
        test.expected !== ''
          ? normalizeJudgeOutput(stdout) === normalizeJudgeOutput(test.expected)
          : result.status.id === 3
      const passed = result.status.id === 3 || (result.status.id === 4 && normalizedMatch)

      return {
        id: test.id,
        status: passed ? 'Accepted' : result.status.description,
        passed,
        stdout,
        stderr: result.stderr || '',
        compileOutput: result.compile_output || '',
        time: result.time ? parseFloat(result.time) : null,
        memory: result.memory,
      }
    })
  )

  return results
}

// ============================================
// TEMPLATE GENERATORS
// ============================================

export const TEMPLATES: Record<string, Record<string, string>> = {
  JavaScript: {
    'Two Sum': `function twoSum(nums, target) {
  const map = new Map()
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i]
    if (map.has(complement)) {
      return [map.get(complement), i]
    }
    map.set(nums[i], i)
  }
  return []
}`,
    'Valid Parentheses': `function isValid(s) {
  const stack = []
  const pairs = { ')': '(', ']': '[', '}': '{' }
  for (const char of s) {
    if (pairs[char]) {
      if (stack.pop() !== pairs[char]) return false
    } else {
      stack.push(char)
    }
  }
  return stack.length === 0
}`,
    'Binary Search': `function search(nums, target) {
  let left = 0, right = nums.length - 1
  while (left <= right) {
    const mid = left + Math.floor((right - left) / 2)
    if (nums[mid] === target) return mid
    if (nums[mid] < target) left = mid + 1
    else right = mid - 1
  }
  return -1
}`,
    'Valid Palindrome': `function isPalindrome(s) {
  const cleaned = s.toLowerCase().replace(/[^a-z0-9]/g, '')
  let left = 0, right = cleaned.length - 1
  while (left < right) {
    if (cleaned[left] !== cleaned[right]) return false
    left++
    right--
  }
  return true
}`,
  },
  Python: {
    'Two Sum': `def two_sum(nums, target):
    num_map = {}
    for i, num in enumerate(nums):
        complement = target - num
        if complement in num_map:
            return [num_map[complement], i]
        num_map[num] = i
    return []`,
    'Valid Parentheses': `def is_valid(s):
    stack = []
    pairs = {')': '(', ']': '[', '}': '{'}
    for char in s:
        if char in pairs:
            if not stack or stack.pop() != pairs[char]:
                return False
        else:
            stack.append(char)
    return len(stack) == 0`,
    'Binary Search': `def search(nums, target):
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = left + (right - left) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1`,
    'Valid Palindrome': `def is_palindrome(s):
    cleaned = ''.join(c.lower() for c in s if c.isalnum())
    return cleaned == cleaned[::-1]`,
  },
  Java: {
    'Two Sum': `class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> map = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int complement = target - nums[i];
            if (map.containsKey(complement)) {
                return new int[]{map.get(complement), i};
            }
            map.put(nums[i], i);
        }
        return new int[]{};
    }
}`,
    'Valid Parentheses': `class Solution {
    public boolean isValid(String s) {
        Stack<Character> stack = new Stack<>();
        Map<Character, Character> pairs = Map.of(')', '(', ']', '[', '}', '{');
        for (char c : s.toCharArray()) {
            if (pairs.containsKey(c)) {
                if (stack.isEmpty() || stack.pop() != pairs.get(c)) return false;
            } else {
                stack.push(c);
            }
        }
        return stack.isEmpty();
    }
}`,
    'Binary Search': `class Solution {
    public int search(int[] nums, int target) {
        int left = 0, right = nums.length - 1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) left = mid + 1;
            else right = mid - 1;
        }
        return -1;
    }
}`,
  },
  'C++': {
    'Two Sum': `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> map;
        for (int i = 0; i < nums.size(); i++) {
            int complement = target - nums[i];
            if (map.count(complement)) {
                return {map[complement], i};
            }
            map[nums[i]] = i;
        }
        return {};
    }
};`,
    'Valid Parentheses': `class Solution {
public:
    bool isValid(string s) {
        stack<char> st;
        unordered_map<char, char> pairs = {{')', '('}, {']', '['}, {'}', '{'}};
        for (char c : s) {
            if (pairs.count(c)) {
                if (st.empty() || st.top() != pairs[c]) return false;
                st.pop();
            } else {
                st.push(c);
            }
        }
        return st.empty();
    }
};`,
    'Binary Search': `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int left = 0, right = nums.size() - 1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) left = mid + 1;
            else right = mid - 1;
        }
        return -1;
    }
};`,
  },
  C: {
    'Binary Search': `#include <stdio.h>

int main(void) {
    // Read array line and target from stdin
    int nums[1024], n = 0, target = 0;
    char ch;
    while (scanf(" %c", &ch) == 1 && ch != ']') {
        if ((ch >= '0' && ch <= '9') || ch == '-') {
            ungetc(ch, stdin);
            scanf("%d", &nums[n++]);
        }
    }
    scanf("%d", &target);
    int left = 0, right = n - 1, ans = -1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (nums[mid] == target) { ans = mid; break; }
        if (nums[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    printf("%d", ans);
    return 0;
}`,
  },
}

export function getTemplate(language: string, title: string): string | null {
  return TEMPLATES[language]?.[title] || null
}
