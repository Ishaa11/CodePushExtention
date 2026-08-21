const $ = (id) => document.getElementById(id);

// ── View switching ────────────────────────────────────────────────────────────

function showView(id) {
  $("settings-view").style.display = "none";
  $("main-view").style.display = "none";
  $(id).style.display = "block";
}

function showStatus(msg, type = "loading") {
  const el = $("status");
  el.textContent = msg;
  el.className = `status ${type}`;
  el.style.display = "block";
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function buildReadme({ title, url, description, examples, constraints }) {
  let md = `# [${title}](${url})\n\n---\n\n`;
  if (description) md += `## Problem Statement\n\n${description}\n\n`;

  if (examples && examples.length) {
    examples.forEach((ex, i) => {
      md += `**Example ${i + 1}:**\n\n\`\`\`\n`;
      if (ex.input) md += `Input: ${ex.input}\n`;
      if (ex.output) md += `Output: ${ex.output}\n`;
      if (ex.explanation) md += `Explanation: ${ex.explanation}\n`;
      md += `\`\`\`\n\n`;
    });
  }

  if (constraints && constraints.length) {
    md += `**Constraints:**\n\n`;
    constraints.forEach((c) => {
      md += `- \`${c}\`\n`;
    });
    md += `\n`;
  }

  md += `---\n\n## Solutions\n\n| File | Approach |\n|------|----------|\n`;
  return md;
}

// ── Get active tab ────────────────────────────────────────────────────────────

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab || null;
}

// Ask content script for data, returns a promise
function askContentScript(tabId, type) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, { type }, (res) => {
      if (chrome.runtime.lastError || !res) resolve(null);
      else resolve(res);
    });
  });
}

// ── GitHub API ────────────────────────────────────────────────────────────────

async function githubRequest(token, method, path, body) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Authorization: `token ${token}`,
      "Content-Type": "application/json",
      Accept: "application/vnd.github.v3+json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `GitHub error ${res.status}`);
  return data;
}

async function getFileSha(token, repo, branch, filePath) {
  try {
    const data = await githubRequest(
      token,
      "GET",
      `/repos/${repo}/contents/${filePath}?ref=${branch}`,
    );
    return data.sha;
  } catch {
    return null;
  }
}

async function pushFile(token, repo, branch, filePath, content, commitMsg) {
  const sha = await getFileSha(token, repo, branch, filePath);
  const body = {
    message: commitMsg,
    content: btoa(unescape(encodeURIComponent(content))),
    branch,
  };
  if (sha) body.sha = sha;
  return githubRequest(
    token,
    "PUT",
    `/repos/${repo}/contents/${filePath}`,
    body,
  );
}

async function updateReadmeTable(token, repo, branch, folder, solName, lang) {
  const readmePath = `${folder}/README.md`;
  const sha = await getFileSha(token, repo, branch, readmePath);
  if (!sha) return;
  const existing = await githubRequest(
    token,
    "GET",
    `/repos/${repo}/contents/${readmePath}?ref=${branch}`,
  );
  const current = decodeURIComponent(
    escape(atob(existing.content.replace(/\n/g, ""))),
  );
  const row = `| \`${solName}.${lang}\` | ${solName} |\n`;
  const updated = current.endsWith("\n") ? current + row : current + "\n" + row;
  await pushFile(
    token,
    repo,
    branch,
    readmePath,
    updated,
    `docs: add ${solName} to ${folder} README`,
  );
}

// ── Main Push Logic ───────────────────────────────────────────────────────────

async function pushSolution() {
  const { token, repo, branch } = await chrome.storage.sync.get([
    "token",
    "repo",
    "branch",
  ]);
  if (!token || !repo) {
    showStatus("⚠️ Set your GitHub token and repo in Settings first.", "error");
    return;
  }

  const probName = slugify($("prob-name").value.trim());
  const probUrl = $("prob-url").value.trim();
  const solName = $("sol-name").value.trim().replace(/\s+/g, "_") || "solution";
  const lang = $("language").value;
  const code = $("sol-code").value.trim();

  if (!probName) {
    showStatus("⚠️ Problem name is required.", "error");
    return;
  }
  if (!code) {
    showStatus("⚠️ Solution code is required.", "error");
    return;
  }

  const activeBranch = branch || "main";
  showStatus("Fetching problem data...");

  // Fetch fresh data from content script right now
  const tab = await getActiveTab();
  let info = null,
    perf = null;
  if (tab?.id) {
    [info, perf] = await Promise.all([
      askContentScript(tab.id, "GET_PROBLEM_INFO"),
      askContentScript(tab.id, "GET_PERFORMANCE"),
    ]);
  }

  const perfNote =
    perf?.time || perf?.space
      ? ` | Time: ${perf.time || "N/A"}, Space: ${perf.space || "N/A"}`
      : "";
  const commitMsg = `feat(${probName}): add ${solName} solution${perfNote}`;

  showStatus("Pushing to GitHub...");

  try {
    const existingSha = await getFileSha(
      token,
      repo,
      activeBranch,
      `${probName}/README.md`,
    );
    if (!existingSha) {
      const readmeContent = buildReadme({
        title: info?.title || $("prob-name").value.trim(),
        url: probUrl,
        description: info?.description || $("prob-desc").value.trim(),
        examples: info?.examples || [],
        constraints: info?.constraints || [],
      });
      await pushFile(
        token,
        repo,
        activeBranch,
        `${probName}/README.md`,
        readmeContent,
        `feat: add ${probName} problem`,
      );
    }

    await pushFile(
      token,
      repo,
      activeBranch,
      `${probName}/${solName}.${lang}`,
      code,
      commitMsg,
    );
    await updateReadmeTable(token, repo, activeBranch, probName, solName, lang);

    showStatus(
      `✅ Pushed ${solName}.${lang} to ${repo}/${probName}`,
      "success",
    );
    clearFormState();
  } catch (err) {
    showStatus(`❌ ${err.message}`, "error");
  }
}

// ── Settings ──────────────────────────────────────────────────────────────────

$("settings-btn").addEventListener("click", async () => {
  const { token, repo, branch } = await chrome.storage.sync.get([
    "token",
    "repo",
    "branch",
  ]);
  $("gh-token").value = token || "";
  $("gh-repo").value = repo || "Ishaa11/DSA-Solutions";
  $("gh-branch").value = branch || "main";
  showView("settings-view");
});

$("save-settings").addEventListener("click", async () => {
  await chrome.storage.sync.set({
    token: $("gh-token").value.trim(),
    repo: $("gh-repo").value.trim(),
    branch: $("gh-branch").value.trim() || "main",
  });
  showView("main-view");
  showStatus("✅ Settings saved!", "success");
  autofill();
});

$("back-btn").addEventListener("click", () => showView("main-view"));
$("push-btn").addEventListener("click", pushSolution);

// ── Auto-fill from active tab ─────────────────────────────────────────────────

async function autofillFresh() {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) return;

    $("prob-url").value = tab.url || "";
    if (tab.url.includes("leetcode.com")) $("platform").value = "LeetCode";
    else if (tab.url.includes("geeksforgeeks.org"))
      $("platform").value = "GeeksForGeeks";

    const info = await askContentScript(tab.id, "GET_PROBLEM_INFO");
    if (!info) return;

    if (info.title) $("prob-name").value = slugify(info.title);
    if (info.description) $("prob-desc").value = info.description;
    if (info.platform) $("platform").value = info.platform;
    if (info.difficulty) {
      const d = info.difficulty.toLowerCase();
      if (d.includes("easy")) $("difficulty").value = "Easy";
      if (d.includes("medium")) $("difficulty").value = "Medium";
      if (d.includes("hard")) $("difficulty").value = "Hard";
    }
  } catch (_) {}
}

async function autofill() {
  await restoreFormState();
  await autofillFresh();
}

// ── Persist form state ────────────────────────────────────────────────────────

const FORM_FIELDS = [
  "prob-name",
  "prob-url",
  "prob-desc",
  "sol-name",
  "sol-code",
  "difficulty",
  "platform",
  "language",
];

function saveFormState() {
  const state = {};
  FORM_FIELDS.forEach((id) => {
    state[id] = $(id).value;
  });
  chrome.storage.local.set({ formState: state });
}

async function restoreFormState() {
  const { formState } = await chrome.storage.local.get("formState");
  if (!formState) return;
  FORM_FIELDS.forEach((id) => {
    if (formState[id]) $(id).value = formState[id];
  });
}

FORM_FIELDS.forEach((id) => {
  $(id).addEventListener("input", saveFormState);
  $(id).addEventListener("change", saveFormState);
});

function clearFormState() {
  // Await the remove so autofill doesn't restore stale data
  chrome.storage.local.remove("formState", async () => {
    ["prob-name", "prob-url", "prob-desc", "sol-name", "sol-code"].forEach(
      (id) => ($(id).value = ""),
    );
    $("difficulty").value = "Medium";
    $("platform").value = "LeetCode";
    $("language").value = "py";
    await autofillFresh(); // skip restoreFormState — storage is already cleared
  });
}

// ── Init ──────────────────────────────────────────────────────────────────────

(async () => {
  const { token } = await chrome.storage.sync.get("token");
  if (!token) showView("settings-view");
  else {
    showView("main-view");
    autofill();
  }
})();
