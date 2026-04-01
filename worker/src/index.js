export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/analyze") {
      return await analyzeFeedback(env);
    }

    if (url.pathname === "/api/dashboard") {
      return await getDashboard(env);
    }

    if (url.pathname === "/" || url.pathname === "/dashboard") {
      return new Response(getDashboardHTML(), {
        headers: { "Content-Type": "text/html" }
      });
    }

    return new Response("Not found", { status: 404 });
  }
};

function getDashboardHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Feedback Analyzer</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f6f6f4;color:#1a1a1a}
.header{background:#f6821f;padding:18px 28px;display:flex;justify-content:space-between;align-items:center}
.header h1{color:#fff;font-size:17px;font-weight:600}
.header span{color:rgba(255,255,255,0.8);font-size:12px}
.top-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:20px 28px 0}
.stat{background:#fff;border-radius:10px;padding:16px 18px;border:0.5px solid #e5e5e3}
.stat .lbl{font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px}
.stat .val{font-size:28px;font-weight:600;line-height:1}
.stat .sub{font-size:11px;color:#aaa;margin-top:4px}
.val.blue{color:#1d6fca}.val.green{color:#1d7e4e}.val.red{color:#c0392b}.val.gray{color:#555}
.issues-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;padding:20px 28px 28px}
.issue-card{background:#fff;border-radius:10px;border:0.5px solid #e5e5e3;overflow:hidden}
.card-top{padding:14px 16px 10px;border-bottom:0.5px solid #f0f0ee}
.card-top-row{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px}
.card-title{font-size:14px;font-weight:600;text-transform:capitalize;color:#1a1a1a}
.badges{display:flex;gap:5px;flex-wrap:wrap}
.badge{font-size:10px;padding:2px 8px;border-radius:20px;font-weight:500}
.badge.high{background:#fdf0f0;color:#c0392b}
.badge.medium{background:#fef9ec;color:#b7770d}
.badge.low{background:#eef7f2;color:#1d7e4e}
.badge.negative{background:#fdf0f0;color:#c0392b}
.badge.positive{background:#eef7f2;color:#1d7e4e}
.badge.neutral{background:#f4f4f2;color:#666}
.card-count{font-size:12px;color:#aaa}
.chart-area{padding:10px 16px 4px}
.chart-label{font-size:10px;color:#bbb;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.4px}
.bar-row{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.bar-label{font-size:10px;color:#999;width:28px;text-align:right;flex-shrink:0}
.bar-track{flex:1;height:6px;background:#f0f0ee;border-radius:3px;overflow:hidden}
.bar-fill{height:100%;border-radius:3px}
.bar-val{font-size:10px;color:#aaa;width:16px;flex-shrink:0}
.card-bottom{padding:12px 16px}
.section-lbl{font-size:10px;color:#bbb;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px}
.implicit-ask{font-size:12px;color:#333;line-height:1.5;background:#fef5ee;border-radius:6px;padding:8px 10px;margin-bottom:10px;border-left:2px solid #f6821f}
.analysis{font-size:11px;color:#777;line-height:1.6;border-top:0.5px solid #f0f0ee;padding-top:8px;margin-bottom:8px}
.sources{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}
.source-chip{font-size:10px;padding:2px 6px;background:#f4f4f2;border-radius:4px;color:#666}
.loading{text-align:center;padding:60px;color:#999;grid-column:1/-1}
.empty{text-align:center;padding:60px;color:#999;grid-column:1/-1}
.empty a{color:#f6821f;text-decoration:none;font-weight:500}
</style>
</head>
<body>
<div class="header">
  <h1>Feedback Analyzer</h1>
  <span id="last-updated">Cloudflare Workers AI</span>
</div>
<div class="top-stats">
  <div class="stat"><div class="lbl">Total feedback</div><div class="val blue" id="total">—</div><div class="sub" id="sources-sub">across sources</div></div>
  <div class="stat"><div class="lbl">Positive</div><div class="val green" id="positive-pct">—</div><div class="sub" id="positive-sub">entries</div></div>
  <div class="stat"><div class="lbl">Negative</div><div class="val red" id="negative-pct">—</div><div class="sub" id="negative-sub">entries</div></div>
  <div class="stat"><div class="lbl">Avg sentiment</div><div class="val gray" id="avg-sentiment">—</div><div class="sub">-1.0 to +1.0 scale</div></div>
</div>
<div class="issues-grid" id="issues-grid">
  <div class="loading">Loading feedback analysis...</div>
</div>
<script>
const URGENCY_ORDER = {high:0,medium:1,low:2};
const URGENCY_COLORS = {high:'#c0392b',medium:'#b7770d',low:'#1d7e4e',positive:'#1d7e4e'};
const THEME_COLORS = {high:'#c0392b',medium:'#f6821f',low:'#1d6fca',positive:'#1d7e4e'};

function barColor(urgency, sentiment) {
  if (sentiment === 'positive') return '#1d7e4e';
  if (urgency === 'high') return '#c0392b';
  if (urgency === 'medium') return '#f6821f';
  return '#1d6fca';
}

function buildBars(dailyCounts, urgency, sentiment) {
  const color = barColor(urgency, sentiment);
  const max = Math.max(...Object.values(dailyCounts), 1);
  return Object.entries(dailyCounts).map(([day, count]) => {
    const pct = Math.round((count / max) * 100);
    return \`<div class="bar-row">
      <span class="bar-label">\${day}</span>
      <div class="bar-track"><div class="bar-fill" style="width:\${pct}%;background:\${color}"></div></div>
      <span class="bar-val">\${count}</span>
    </div>\`;
  }).join('');
}

async function load() {
  try {
    const res = await fetch('/api/dashboard');
    const data = await res.json();

    if (!data.themes || Object.keys(data.themes).length === 0) {
      document.getElementById('issues-grid').innerHTML = '<div class="empty">No feedback analyzed yet. <a href="/analyze">Run /analyze first →</a></div>';
      return;
    }

    const total = data.total;
    const posCount = data.positive_count || 0;
    const negCount = data.negative_count || 0;
    const avgSentiment = data.avg_sentiment || 0;

    document.getElementById('total').textContent = total;
    document.getElementById('sources-sub').textContent = 'across ' + (data.source_count || 5) + ' sources';
    document.getElementById('positive-pct').textContent = Math.round((posCount/total)*100) + '%';
    document.getElementById('positive-sub').textContent = posCount + ' of ' + total + ' entries';
    document.getElementById('negative-pct').textContent = Math.round((negCount/total)*100) + '%';
    document.getElementById('negative-sub').textContent = negCount + ' of ' + total + ' entries';
    document.getElementById('avg-sentiment').textContent = avgSentiment.toFixed(2);

    const themes = Object.entries(data.themes)
      .sort((a,b) => (URGENCY_ORDER[a[1].urgency]||2) - (URGENCY_ORDER[b[1].urgency]||2));

    document.getElementById('issues-grid').innerHTML = themes.map(([name, theme]) => {
      const sources = [...new Set(theme.sources)];
      const bars = buildBars(theme.daily_counts || {}, theme.urgency, theme.sentiment);
      return \`<div class="issue-card">
        <div class="card-top">
          <div class="card-top-row">
            <div class="card-title">\${name}</div>
            <div class="badges">
              <span class="badge \${theme.urgency}">\${theme.urgency} urgency</span>
              <span class="badge \${theme.sentiment}">\${theme.sentiment}</span>
            </div>
          </div>
          <div class="card-count">\${theme.count} reports · \${sources.join(', ')}</div>
        </div>
        <div class="chart-area">
          <div class="chart-label">Reports over time</div>
          \${bars}
        </div>
        <div class="card-bottom">
          <div class="section-lbl">Implicit user need</div>
          <div class="implicit-ask">\${theme.implicit_ask || 'Analyzing...'}</div>
          <div class="section-lbl">AI analysis</div>
          <div class="analysis">\${theme.ai_analysis || 'Analyzing...'}</div>
          <div class="sources">\${sources.map(s => \`<span class="source-chip">\${s}</span>\`).join('')}</div>
        </div>
      </div>\`;
    }).join('');
  } catch(e) {
    document.getElementById('issues-grid').innerHTML = '<div class="empty">Error loading data. <a href="/analyze">Try running /analyze first →</a></div>';
  }
}
load();
</script>
</body>
</html>`;
}

function parseCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') { inQuotes = !inQuotes; }
    else if (char === "," && !inQuotes) { result.push(current.trim()); current = ""; }
    else { current += char; }
  }
  result.push(current.trim());
  return result;
}

async function readAllFeedback(env) {
  const files = [
    { key: "github-issues.json", source: "github", format: "json" },
    { key: "twitter.json", source: "twitter", format: "json" },
    { key: "discord.txt", source: "discord", format: "txt" },
    { key: "support-tickets.csv", source: "support", format: "csv" },
    { key: "appstore-reviews.txt", source: "appstore", format: "txt" },
  ];
  const allFeedback = [];
  for (const file of files) {
    const object = await env.FEEDBACK_FILES.get(file.key);
    if (!object) continue;
    const text = await object.text();
    if (file.format === "json") {
      const data = JSON.parse(text);
      for (const item of data) {
        allFeedback.push({ source: file.source, raw_text: item.text || item.body || item.title || "", created_at: item.created_at || new Date().toISOString() });
      }
    } else if (file.format === "csv") {
      const lines = text.trim().split("\n");
      const headers = parseCSVLine(lines[0]);
      const bodyIndex = headers.indexOf("body");
      const dateIndex = headers.indexOf("created_at");
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCSVLine(lines[i]);
        allFeedback.push({ source: file.source, raw_text: cols[bodyIndex] || "", created_at: cols[dateIndex] || new Date().toISOString() });
      }
    } else {
      const entries = text.trim().split("\n\n");
      for (const entry of entries) {
        if (entry.trim()) allFeedback.push({ source: file.source, raw_text: entry.trim(), created_at: new Date().toISOString() });
      }
    }
  }
  return allFeedback;
}

async function analyzeWithAI(env, feedbackText) {
  const prompt = `You are a product manager analyzing customer feedback.
Analyze this feedback and respond ONLY with a JSON object, no explanation:
{
  "theme": "one of: auth, performance, feature-request, design, onboarding, billing, other",
  "sentiment": "one of: positive, negative, neutral",
  "sentiment_score": a number from -1.0 (very negative) to 1.0 (very positive),
  "urgency": "one of: high, medium, low",
  "user_ask": "in one short sentence, what is the user asking for"
}
Feedback: "${feedbackText}"`;

  const response = await env.AI.run("@cf/meta/llama-3-8b-instruct", { prompt, max_tokens: 300 });
  try {
    const text = response.response || "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) return JSON.parse(jsonMatch[0]);
  } catch(e) { console.error("AI parse error:", e); }
  return { theme: "other", sentiment: "neutral", sentiment_score: 0, urgency: "low", user_ask: "unknown" };
}

async function getThemeInsights(env, theme, rawTexts) {
  const combined = rawTexts.slice(0, 8).join("\n---\n");
  const prompt = `You are a senior product manager. Below are multiple customer feedback reports all related to the same theme: "${theme}".

Feedback:
${combined}

Respond ONLY with a JSON object:
{
  "implicit_ask": "One clear sentence describing what users implicitly need the product team to do — not what they literally said, but what change would resolve their frustration",
  "ai_analysis": "2-3 sentences analyzing: when this issue likely started, whether it correlates with a product change or deploy, which user segments are most affected, and the severity of impact"
}`;

  const response = await env.AI.run("@cf/meta/llama-3-8b-instruct", { prompt, max_tokens: 400 });
  try {
    const text = response.response || "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) return JSON.parse(jsonMatch[0]);
  } catch(e) { console.error("Theme insight error:", e); }
  return {
    implicit_ask: "Further analysis needed.",
    ai_analysis: "Unable to generate analysis for this theme."
  };
}

async function analyzeFeedback(env) {
  try {
    const feedbackItems = await readAllFeedback(env);
    const results = [];
    for (const item of feedbackItems) {
      if (!item.raw_text.trim()) continue;
      const analysis = await analyzeWithAI(env, item.raw_text);
      await env.DB.prepare(
        `INSERT INTO feedback (source, raw_text, theme, sentiment, sentiment_score, urgency, user_ask, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(item.source, item.raw_text, analysis.theme, analysis.sentiment, analysis.sentiment_score, analysis.urgency, analysis.user_ask, item.created_at || new Date().toISOString()).run();
      results.push({ ...item, ...analysis });
    }
    return new Response(JSON.stringify({ success: true, analyzed: results.length }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch(err) {
    return new Response(JSON.stringify({ error: err.message, stack: err.stack }), {
      status: 500, headers: { "Content-Type": "application/json" }
    });
  }
}

async function getDashboard(env) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT theme, urgency, sentiment, sentiment_score, user_ask, source, raw_text, created_at
       FROM feedback ORDER BY CASE urgency WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END`
    ).all();

    const total = results.length;
    const posCount = results.filter(r => r.sentiment === 'positive').length;
    const negCount = results.filter(r => r.sentiment === 'negative').length;
    const avgSentiment = total > 0 ? results.reduce((a, r) => a + (r.sentiment_score || 0), 0) / total : 0;
    const sourceCount = new Set(results.map(r => r.source)).size;

    const themes = {};
    for (const row of results) {
      if (!themes[row.theme]) {
        themes[row.theme] = { count: 0, urgency: row.urgency, sentiment: row.sentiment, user_asks: [], sources: [], raw_texts: [], daily_counts: {}, implicit_ask: null, ai_analysis: null };
      }
      themes[row.theme].count++;
      themes[row.theme].user_asks.push(row.user_ask);
      themes[row.theme].sources.push(row.source);
      themes[row.theme].raw_texts.push(row.raw_text);

      const day = row.created_at ? new Date(row.created_at).toLocaleDateString('en-US', { weekday: 'short' }) : 'Unknown';
      themes[row.theme].daily_counts[day] = (themes[row.theme].daily_counts[day] || 0) + 1;
    }

    for (const [themeName, theme] of Object.entries(themes)) {
      const insights = await getThemeInsights(env, themeName, theme.raw_texts);
      theme.implicit_ask = insights.implicit_ask;
      theme.ai_analysis = insights.ai_analysis;
      delete theme.raw_texts;
    }

    return new Response(JSON.stringify({ themes, total, positive_count: posCount, negative_count: negCount, avg_sentiment: avgSentiment, source_count: sourceCount }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch(err) {
    return new Response(JSON.stringify({ error: err.message, stack: err.stack }), {
      status: 500, headers: { "Content-Type": "application/json" }
    });
  }
}