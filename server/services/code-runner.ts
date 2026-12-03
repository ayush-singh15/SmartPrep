// SmartPrep Code Runner Service
// Judge0 integration for code execution

const JUDGE0_URL = process.env.JUDGE0_URL || 'https://ce.judge0.com'
const JUDGE0_API_KEY = process.env.JUDGE0_API_KEY
const JUDGE0_TIMEOUT_MS = 15_000

const LANGUAGE_IDS: Record<string, number> = {
  JavaScript: 63,
  Python: 71,
  Java: 62,
  'C++': 54,
}

interface TestCase {
  id: number
  input: string
  expected: string
}

interface RunOptions {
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

  const results = []

  for (const test of testCases) {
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
          source_code: code,
          stdin: test.input,
          expected_output: test.expected,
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

    results.push({
      id: test.id,
      status: result.status.description,
      passed: result.status.id === 3, // 3 = Accepted
      stdout: result.stdout || '',
      stderr: result.stderr || '',
      compileOutput: result.compile_output || '',
      time: result.time ? parseFloat(result.time) : null,
      memory: result.memory,
    })
  }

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
}`,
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
}

export function getTemplate(language: string, title: string): string | null {
  return TEMPLATES[language]?.[title] || null
}
