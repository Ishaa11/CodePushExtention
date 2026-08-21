# DSA Pusher 🚀

A Chrome extension that automatically pushes your LeetCode and GeeksForGeeks solutions to GitHub — with problem descriptions, examples, constraints, and performance stats included.

---

## What it does

When you solve a problem on LeetCode or GFG, DSA Pusher:

- Auto-fills the problem name, URL, difficulty, and description from the active tab
- Captures runtime and memory performance from your submission result
- Pushes your solution file to a structured folder in your GitHub repo
- Creates a `README.md` per problem with the full problem statement, examples, and constraints
- Updates the README's solution table every time you add a new approach

---

## Repo structure it creates

```
your-dsa-repo/
├── two-sum/
│   ├── README.md          ← problem statement + examples + constraints
│   ├── brute.py
│   └── optimal.py
├── longest-substring/
│   ├── README.md
│   └── sliding_window.cpp
```

---

## Installation

> Not on the Chrome Web Store yet. Load it manually in 3 steps.

1. Clone or download this repo
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer mode** (toggle in the top right)
4. Click **Load unpacked** and select the `dsa-pusher` folder

---

## Setup

1. [Generate a GitHub Personal Access Token](https://github.com/settings/tokens/new) with `repo` scope
2. Click the extension icon in Chrome
3. Hit ⚙️ Settings and fill in:
   - **GitHub Token** — your PAT (`ghp_...`)
   - **Repo** — `your-username/your-dsa-repo`
   - **Branch** — `main` (or whatever branch you use)
4. Save — you're good to go

---

## Usage

1. Open a LeetCode or GFG problem in your browser
2. Click the **DSA Pusher** extension icon
3. The form auto-fills with problem data
4. Paste your solution code, pick a language, give it a file name (e.g. `optimal`, `brute`, `two_pointer`)
5. Hit **🚀 Push to GitHub**

That's it. Your solution lands in your repo with a commit message like:

```
feat(two-sum): add optimal solution | Time: 3 ms (98.2%), Space: 17.2 MB (85.1%)
```

---

## Supported platforms

| Platform      | Problem data        | Performance stats   |
| ------------- | ------------------- | ------------------- |
| LeetCode      | ✅ via GraphQL API  | ✅ runtime + memory |
| GeeksForGeeks | ✅ via DOM scraping | ✅ time + space     |

---

## Supported languages

Python, C++, Java, JavaScript

---

## Tech stack

- Manifest V3 Chrome Extension
- GitHub Contents API (no backend needed)
- LeetCode GraphQL API
- Vanilla JS

---

## Contributing

PRs are welcome. If you want to add support for more platforms (Codeforces, HackerRank, etc.) or languages, open an issue first so we can align on the approach.

---

## License

MIT
