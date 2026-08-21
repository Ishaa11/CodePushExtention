// Fetches problem data via LeetCode GraphQL API and GFG DOM scraping
(function () {
  // ── LeetCode: use GraphQL API for reliable data ───────────────────────────

  async function fetchLeetCodeData(titleSlug) {
    const query = {
      query: `
        query getQuestion($titleSlug: String!) {
          question(titleSlug: $titleSlug) {
            title
            difficulty
            content
          }
        }
      `,
      variables: { titleSlug },
    };

    const res = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(query),
    });
    const json = await res.json();
    return json?.data?.question || null;
  }

  function htmlToMarkdown(html) {
    if (!html) return "";
    return html
      .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, inner) => {
        const text = inner
          .replace(/<[^>]+>/g, "")
          .replace(/&nbsp;/g, " ")
          .trim();
        return `\`\`\`\n${text}\n\`\`\``;
      })
      .replace(/<strong>(.*?)<\/strong>/gi, "**$1**")
      .replace(/<em>(.*?)<\/em>/gi, "_$1_")
      .replace(/<code>(.*?)<\/code>/gi, "`$1`")
      .replace(/<li>(.*?)<\/li>/gi, "- $1")
      .replace(/<ul[^>]*>|<\/ul>/gi, "")
      .replace(/<ol[^>]*>|<\/ol>/gi, "")
      .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, "$1\n\n")
      .replace(/<sup>(.*?)<\/sup>/gi, "^$1")
      .replace(/<[^>]+>/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .replace(/&nbsp;/g, " ")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function parseHTMLContent(html) {
    if (!html) return { description: "", examples: [], constraints: [] };

    // Split on Example headers
    const exampleSplit = html.split(
      /<p><strong[^>]*>Example\s*\d+:<\/strong><\/p>/i,
    );
    const constraintSplit = html.split(
      /<p><strong[^>]*>Constraints:<\/strong><\/p>/i,
    );

    const description = htmlToMarkdown(exampleSplit[0]);

    // Parse examples from <pre> blocks
    const examples = [];
    const preMatches = [...html.matchAll(/<pre>([\s\S]*?)<\/pre>/gi)];
    preMatches.forEach((match) => {
      const text = match[1]
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .trim();
      const ex = {};
      const inp = text.match(/Input\s*:(.*?)(?=Output\s*:|$)/is);
      const out = text.match(/Output\s*:(.*?)(?=Explanation\s*:|$)/is);
      const exp = text.match(/Explanation\s*:([\s\S]*?)$/is);
      if (inp) ex.input = inp[1].trim().replace(/\n/g, " ");
      if (out) ex.output = out[1].trim().replace(/\n/g, " ");
      if (exp) ex.explanation = exp[1].trim().replace(/\n/g, " ");
      if (ex.input || ex.output) examples.push(ex);
    });

    // Parse constraints from <li> items after Constraints header
    const constraints = [];
    if (constraintSplit.length > 1) {
      const conHTML = constraintSplit[1];
      const liMatches = [...conHTML.matchAll(/<li>([\s\S]*?)<\/li>/gi)];
      liMatches.forEach((m) => {
        const text = m[1]
          .replace(/<[^>]+>/g, "")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&amp;/g, "&")
          .replace(/&nbsp;/g, " ")
          .replace(/&#39;/g, "'")
          .trim();
        if (text) constraints.push(text);
      });
    }

    return { description, examples, constraints };
  }

  // ── GFG DOM scraper ───────────────────────────────────────────────────────

  function scrapeGFG() {
    const titleEl = document.querySelector(
      "h1.problems-banner-content, h1.problem-title, .problem-tab h1, h1",
    );
    const title = titleEl ? titleEl.innerText.trim() : "";

    const diffEl = document.querySelector(
      '.difficulty-level, .problemDifficulty, [class*="difficulty"]',
    );
    const difficulty = diffEl
      ? diffEl.innerText.replace(/difficulty/i, "").trim()
      : "";

    const descEl = document.querySelector(
      ".problem-statement, .problems-banner-content, ._1l-06, .content-wrapper",
    );
    let description = "",
      examples = [],
      constraints = [];

    if (descEl) {
      const full = descEl.innerText.trim();
      const exIdx = full.search(/Example\s*1\s*:/i);
      const conIdx = full.search(/Constraints\s*:/i);
      description =
        exIdx > 0 ? full.slice(0, exIdx).trim() : full.slice(0, 500).trim();

      // Parse examples
      const blocks = full.split(/Example\s*\d+\s*:/i).slice(1);
      blocks.forEach((block) => {
        const ex = {};
        const inp = block.match(/Input\s*:([\s\S]*?)(?=Output\s*:|$)/i);
        const out = block.match(
          /Output\s*:([\s\S]*?)(?=Explanation\s*:|Example\s*\d|Constraints|$)/i,
        );
        const exp = block.match(
          /Explanation\s*:([\s\S]*?)(?=Example\s*\d|Constraints|$)/i,
        );
        if (inp) ex.input = inp[1].trim().replace(/\n+/g, " ");
        if (out) ex.output = out[1].trim().replace(/\n+/g, " ");
        if (exp) ex.explanation = exp[1].trim().replace(/\n+/g, " ");
        if (ex.input || ex.output) examples.push(ex);
      });

      if (conIdx > 0) {
        const conText = full.slice(conIdx).replace(/Constraints\s*:/i, "");
        constraints = conText
          .split("\n")
          .map((l) => l.replace(/^[\s\-•*]+/, "").trim())
          .filter(Boolean)
          .slice(0, 10);
      }
    }

    return {
      title,
      difficulty,
      description,
      examples,
      constraints,
      platform: "GeeksForGeeks",
      url: location.href,
    };
  }

  // ── Performance scraper ───────────────────────────────────────────────────

  function scrapePerformance() {
    const url = location.href;
    let time = "",
      space = "";

    if (url.includes("leetcode.com")) {
      const bodyText = document.body.innerText;
      const runtimeMatch =
        bodyText.match(/(\d+)\s*ms[\s\S]{0,50}?Beats\s*([\d.]+\s*%)/i) ||
        bodyText.match(/Beats\s*([\d.]+\s*%)[\s\S]{0,50}?(\d+)\s*ms/i);
      const memoryMatch =
        bodyText.match(/([\d.]+)\s*MB[\s\S]{0,50}?Beats\s*([\d.]+\s*%)/i) ||
        bodyText.match(/Beats\s*([\d.]+\s*%)[\s\S]{0,50}?([\d.]+)\s*MB/i);
      if (runtimeMatch) time = `${runtimeMatch[1]} ms (${runtimeMatch[2]})`;
      if (memoryMatch) space = `${memoryMatch[1]} MB (${memoryMatch[2]})`;
    } else if (url.includes("geeksforgeeks.org")) {
      const bodyText = document.body.innerText;
      const tMatch = bodyText.match(/Time[^:]*:\s*([\d.]+\s*(?:ms|s))/i);
      const sMatch = bodyText.match(
        /(?:Space|Memory)[^:]*:\s*([\d.]+\s*(?:MB|KB))/i,
      );
      if (tMatch) time = tMatch[1];
      if (sMatch) space = sMatch[1];
    }

    return { time, space };
  }

  // Watch DOM for submission result appearing
  let cachedPerf = { time: "", space: "" };
  const observer = new MutationObserver(() => {
    const perf = scrapePerformance();
    if (perf.time || perf.space) cachedPerf = perf;
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // ── Message handler ───────────────────────────────────────────────────────

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === "GET_PROBLEM_INFO") {
      const url = location.href;

      if (url.includes("leetcode.com")) {
        // Extract slug from URL: /problems/two-sum/ → "two-sum"
        const slugMatch = url.match(/\/problems\/([^/]+)/);
        const slug = slugMatch ? slugMatch[1] : "";

        // Get title/difficulty from DOM (fast), fetch full content from API
        const titleEl = document.querySelector(
          '.text-title-large a, [data-cy="question-title"], h1',
        );
        const diffEl = document.querySelector('[class*="text-difficulty"]');
        const domTitle = titleEl ? titleEl.innerText.trim() : slug;
        const domDiff = diffEl ? diffEl.innerText.trim() : "";

        fetchLeetCodeData(slug)
          .then((q) => {
            if (!q) {
              sendResponse({
                title: domTitle,
                difficulty: domDiff,
                description: "",
                examples: [],
                constraints: [],
                platform: "LeetCode",
                url,
                ...cachedPerf,
              });
              return;
            }
            const { description, examples, constraints } = parseHTMLContent(
              q.content,
            );
            sendResponse({
              title: q.title || domTitle,
              difficulty: q.difficulty || domDiff,
              description,
              examples,
              constraints,
              platform: "LeetCode",
              url,
              time: cachedPerf.time,
              space: cachedPerf.space,
            });
          })
          .catch(() => {
            sendResponse({
              title: domTitle,
              difficulty: domDiff,
              description: "",
              examples: [],
              constraints: [],
              platform: "LeetCode",
              url,
              ...cachedPerf,
            });
          });

        return true; // async response
      } else {
        sendResponse(scrapeGFG());
      }
    }

    if (msg.type === "GET_PERFORMANCE") {
      const fresh = scrapePerformance();
      sendResponse(fresh.time || fresh.space ? fresh : cachedPerf);
    }
  });
})();
