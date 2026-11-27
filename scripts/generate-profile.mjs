// Linear Bento Profile Generator for euanguo

import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "euanguo";
const TOKEN = process.env.GITHUB_TOKEN || "";
const OUT_DIR = path.resolve(process.cwd(), "dist");

if (!TOKEN) {
  console.error("Missing GITHUB_TOKEN environment variable.");
  process.exit(1);
}

const PROFILE = {
  displayName: "Euan Guo",
  handle: "@euanguo",
  status: "BUILDING AI AGENT INFRASTRUCTURE",
  tagline: "Crafting AI-native developer tools, isolated agent browsers & calm interfaces.",
  location: "XI'AN · UTC+8",
  heroTags: ["AI Agent Infra", "Isolated Browsers", "Agentic IDEs"],
  focusChips: [
    "TypeScript",
    "Chromium",
    "CDP",
    "Node.js",
    "LLM Proxy",
    "React / UI",
  ],
};

const THEMES = {
  dark: {
    bg: "#0b0f17",
    card: "#101622",
    cardSoft: "#141c2b",
    border: "#222c3c",
    borderAccent: "#2b425c",
    grid: "rgba(148, 163, 184, 0.065)",
    text: "#eef3f9",
    muted: "#94a3b8",
    subtle: "#7b899e",
    accent: "#38bdf8",
    accent2: "#818cf8",
    accentSoft: "rgba(56, 189, 248, 0.14)",
    accentGlow: "rgba(56, 189, 248, 0.30)",
    pillBg: "#131b29",
    trackBg: "#192233",
    heat: ["#151d2c", "#11324d", "#0c527a", "#0982b8", "#38bdf8"],
    langPalette: ["#38bdf8", "#818cf8", "#34d399", "#94a3b8"],
    cadenceIdle: "#818cf8",
    cadenceIdleOpacity: "0.40",
    scanOpacity: "0.14",
  },
  light: {
    bg: "#fcfdfe",
    card: "#ffffff",
    cardSoft: "#f4f7fb",
    border: "#dce3ec",
    borderAccent: "#b8d6ea",
    grid: "rgba(15, 23, 42, 0.045)",
    text: "#0f172a",
    muted: "#475569",
    subtle: "#64748b",
    accent: "#0284c7",
    accent2: "#4f46e5",
    accentSoft: "rgba(2, 132, 199, 0.10)",
    accentGlow: "rgba(2, 132, 199, 0.22)",
    pillBg: "#f1f5f9",
    trackBg: "#e9eff6",
    heat: ["#edf2f7", "#bae6fd", "#7dd3fc", "#38bdf8", "#0284c7"],
    langPalette: ["#0284c7", "#4f46e5", "#059669", "#64748b"],
    cadenceIdle: "#64748b",
    cadenceIdleOpacity: "0.26",
    scanOpacity: "0.12",
  },
};

const QUERY = `
query($login: String!) {
  user(login: $login) {
    name
    login
    location
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            weekday
            contributionCount
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: {field: PUSHED_AT, direction: DESC}) {
      totalCount
      nodes {
        name
        stargazerCount
        isArchived
        languages(first: 8, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString("en-US");
}

async function fetchGitHubData() {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "euanguo-profile-generator",
    },
    body: JSON.stringify({ query: QUERY, variables: { login: USERNAME } }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${body.slice(0, 300)}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`User ${USERNAME} not found.`);
  }

  const cal = user.contributionsCollection.contributionCalendar;
  const weeks = cal.weeks || [];
  const allDays = weeks.flatMap((w) => w.contributionDays || []);

  let activeDays = 0;
  let longestStreak = 0;
  let run = 0;
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];

  for (const d of allDays) {
    weekdayTotals[d.weekday] += d.contributionCount;
    if (d.contributionCount > 0) {
      activeDays += 1;
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 0;
    }
  }

  let currentStreak = 0;
  for (let i = allDays.length - 1; i >= 0; i -= 1) {
    const c = allDays[i].contributionCount;
    if (c > 0) {
      currentStreak += 1;
    } else if (currentStreak === 0 && i === allDays.length - 1) {
      continue;
    } else {
      break;
    }
  }

  const weeklySeries = weeks.map((w) => ({
    start: w.contributionDays?.[0]?.date || "",
    total: (w.contributionDays || []).reduce((acc, d) => acc + d.contributionCount, 0),
  }));

  const recentWeeks = weeklySeries.slice(-24);
  const peakWeek = recentWeeks.reduce(
    (best, item, idx) => (item.total > best.total ? { total: item.total, idx } : best),
    { total: 0, idx: 0 }
  );

  // Aggregate public non-fork languages
  const langMap = new Map();
  let totalStars = 0;
  for (const repo of user.repositories?.nodes || []) {
    totalStars += repo.stargazerCount || 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      langMap.set(name, (langMap.get(name) || 0) + edge.size);
    }
  }

  const sortedLangs = Array.from(langMap.entries())
    .sort((a, b) => b[1] - a[1]);
  const totalBytes = sortedLangs.reduce((acc, [, v]) => acc + v, 0) || 1;
  const top3 = sortedLangs.slice(0, 3).map(([name, bytes]) => ({
    name,
    pct: Math.max(0.1, (bytes / totalBytes) * 100),
  }));
  const restBytes = sortedLangs.slice(3).reduce((acc, [, v]) => acc + v, 0);
  const languages = [...top3];
  if (restBytes > 0) {
    languages.push({
      name: sortedLangs.length === 4 ? sortedLangs[3][0] : "Others",
      pct: Math.max(0.1, (restBytes / totalBytes) * 100),
    });
  }

  // Normalize to 100.0
  const pctSum = languages.reduce((acc, l) => acc + l.pct, 0) || 100;
  for (const l of languages) {
    l.pct = Number(((l.pct / pctSum) * 100).toFixed(1));
  }

  const lastDate = allDays[allDays.length - 1]?.date || new Date().toISOString().slice(0, 10);

  return {
    totalContributions: cal.totalContributions || 0,
    activeDays,
    longestStreak,
    currentStreak,
    totalStars,
    publicRepos: user.repositories?.totalCount || 0,
    recentWeeks,
    peakWeek,
    heatmapWeeks: weeks.slice(-31),
    weekdayTotals, // Sun=0 .. Sat=6
    lastDate,
    languages,
  };
}

function buildSmoothPath(points) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function estimateTextWidth(text, fontSize, isMono = false, letterSpacing = 0) {
  const factor = isMono ? 0.63 : 0.56;
  const spacing = Math.max(0, text.length - 1) * letterSpacing;
  return Math.ceil(text.length * fontSize * factor + spacing);
}

function renderHeroSvg(mode) {
  const t = THEMES[mode];
  const W = 840;
  const H = 212;
  const padX = 24;

  // Build bottom-left tag pills
  let tagX = padX;
  const tagNodes = PROFILE.heroTags
    .map((label) => {
      const w = estimateTextWidth(label, 11, true) + 22;
      const node = `
        <rect x="${tagX}" y="156" width="${w}" height="24" rx="6" fill="${t.pillBg}" stroke="${t.border}" stroke-width="1"/>
        <text x="${tagX + w / 2}" y="172" text-anchor="middle" fill="${t.text}" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="11" opacity="0.88">${esc(label)}</text>
      `;
      tagX += w + 8;
      return node;
    })
    .join("");

  const statusLetterSpacing = 0.7;
  const statusWidth = estimateTextWidth(PROFILE.status, 10.5, true, statusLetterSpacing) + 40;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" role="img" aria-labelledby="hero-title hero-desc">
  <title id="hero-title">${esc(PROFILE.displayName)} — GitHub Profile</title>
  <desc id="hero-desc">${esc(PROFILE.tagline)}</desc>
  <defs>
    <clipPath id="hero-clip">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="15.5"/>
    </clipPath>
    <pattern id="hero-grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${t.grid}" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow-main" cx="16%" cy="8%" r="62%">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="${mode === "dark" ? "0.22" : "0.14"}"/>
      <stop offset="55%" stop-color="${t.accent2}" stop-opacity="${mode === "dark" ? "0.07" : "0.04"}"/>
      <stop offset="100%" stop-color="${t.bg}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-orb" cx="84%" cy="50%" r="28%">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="${mode === "dark" ? "0.18" : "0.12"}"/>
      <stop offset="100%" stop-color="${t.bg}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="top-beam" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0"/>
      <stop offset="28%" stop-color="${t.accent}" stop-opacity="0.75"/>
      <stop offset="52%" stop-color="${t.accent2}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="prism-stroke" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="${t.accent2}" stop-opacity="0.65"/>
    </linearGradient>
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .pulse-ring {
      transform-box: fill-box;
      transform-origin: center;
      animation: pulse 2.8s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    .orbit-spin {
      transform-origin: 716px 96px;
      animation: spinSlow 28s linear infinite;
    }
    .prism-float {
      animation: floatY 5.2s ease-in-out infinite;
    }
    @keyframes pulse {
      0% { transform: scale(1); opacity: 0.75; }
      70% { transform: scale(2.4); opacity: 0; }
      100% { transform: scale(2.4); opacity: 0; }
    }
    @keyframes spinSlow {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes floatY {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-4px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .pulse-ring, .orbit-spin, .prism-float { animation: none; }
    }
  </style>

  <g clip-path="url(#hero-clip)">
    <rect width="${W}" height="${H}" fill="${t.bg}"/>
    <rect width="${W}" height="${H}" fill="url(#hero-grid)"/>
    <rect width="${W}" height="${H}" fill="url(#glow-main)"/>
    <rect width="${W}" height="${H}" fill="url(#glow-orb)"/>
    <rect x="0" y="0" width="${W}" height="1.5" fill="url(#top-beam)"/>

    <!-- Status Capsule -->
    <rect x="${padX}" y="28" width="${statusWidth}" height="24" rx="12" fill="${t.pillBg}" stroke="${t.borderAccent}" stroke-width="1"/>
    <circle class="pulse-ring" cx="${padX + 14}" cy="40" r="3.5" fill="${t.accent}"/>
    <circle cx="${padX + 14}" cy="40" r="3.2" fill="${t.accent}"/>
    <text x="${padX + 26}" y="43.5" fill="${t.accent}" class="mono" font-size="10.5" letter-spacing="${statusLetterSpacing}">${esc(PROFILE.status)}</text>

    <!-- Identity & Positioning -->
    <text x="${padX}" y="102" fill="${t.text}" class="sans" font-size="36" font-weight="700" letter-spacing="-0.8">${esc(PROFILE.displayName)}</text>
    <text x="196" y="100" fill="${t.subtle}" class="mono" font-size="14">${esc(PROFILE.handle)}</text>
    <text x="${padX}" y="132" fill="${t.muted}" class="sans" font-size="14.5">${esc(PROFILE.tagline)}</text>

    <!-- Focus Tags -->
    ${tagNodes}

    <!-- Right Precision Geometric Emblem -->
    <g class="orbit-spin">
      <circle cx="716" cy="96" r="64" stroke="${t.border}" stroke-width="1" stroke-dasharray="3 5"/>
      <circle cx="716" cy="32" r="3" fill="${t.accent}"/>
      <circle cx="780" cy="96" r="2.2" fill="${t.accent2}" opacity="0.8"/>
    </g>
    <circle cx="716" cy="96" r="48" stroke="${t.border}" stroke-width="1" opacity="0.7"/>
    <g class="prism-float">
      <polygon points="716,54 752,75 752,117 716,138 680,117 680,75" fill="${t.accentSoft}" stroke="url(#prism-stroke)" stroke-width="1.5"/>
      <polygon points="716,71 737,83 737,109 716,121 695,109 695,83" fill="none" stroke="${t.accent}" stroke-width="1" stroke-opacity="0.7"/>
      <line x1="716" y1="54" x2="716" y2="138" stroke="${t.accent}" stroke-width="1" stroke-opacity="0.35"/>
      <line x1="680" y1="75" x2="752" y2="117" stroke="${t.accent}" stroke-width="1" stroke-opacity="0.35"/>
      <line x1="752" y1="75" x2="680" y2="117" stroke="${t.accent}" stroke-width="1" stroke-opacity="0.35"/>
      <circle cx="716" cy="96" r="4.5" fill="${t.accent}"/>
    </g>

    <!-- Bottom-Right Coordinates centered under emblem -->
    <text x="716" y="180" text-anchor="middle" fill="${t.subtle}" class="mono" font-size="10" letter-spacing="1.2">${esc(PROFILE.location)}</text>
  </g>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="15.5" stroke="${t.border}" stroke-width="1"/>
</svg>
`;
}

function renderBentoSvg(mode, data) {
  const t = THEMES[mode];
  const W = 840;
  const H = 248;
  const leftW = 496;
  const gap = 14;
  const rightX = leftW + gap;
  const rightW = W - rightX;

  // Build 24-week smooth curve
  const chartX = 24;
  const chartY = 128;
  const chartW = 448;
  const chartH = 88;
  const maxVal = Math.max(10, ...data.recentWeeks.map((w) => w.total));

  const points = data.recentWeeks.map((w, idx) => {
    const x = chartX + (idx / Math.max(1, data.recentWeeks.length - 1)) * chartW;
    const norm = w.total / maxVal;
    const y = chartY + chartH - norm * (chartH - 14) - 6;
    return { x, y, total: w.total };
  });

  const linePath = buildSmoothPath(points);
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)},${(chartY + chartH).toFixed(1)} L ${points[0].x.toFixed(1)},${(chartY + chartH).toFixed(1)} Z`
      : "";

  const peakPt = points[data.peakWeek.idx] || points[points.length - 1] || { x: chartX, y: chartY, total: 0 };
  const peakLabel = `Peak ${fmtNum(peakPt.total)}/wk`;
  const peakAnchor = peakPt.x > chartX + chartW - 95 ? "end" : "start";
  const peakTextX = peakAnchor === "end" ? peakPt.x - 10 : peakPt.x + 10;

  const streakBadge = data.currentStreak > 0 ? `${data.currentStreak}D STREAK` : `${data.longestStreak}D BEST`;
  const streakBadgeW = estimateTextWidth(streakBadge, 10, true) + 18;

  // Right card: segmented language bar + 2x2 list aligned to unified 24px margin (right edge x=816)
  const segX = rightX + 24;
  const segW = rightW - 48;
  let curSegX = segX;
  const segRects = data.languages
    .map((lang, i) => {
      const w = i === data.languages.length - 1
        ? Math.max(2, segX + segW - curSegX)
        : Math.max(4, (lang.pct / 100) * segW);
      const fill = t.langPalette[i % t.langPalette.length];
      const rect = `<rect x="${curSegX.toFixed(1)}" y="56" width="${w.toFixed(1)}" height="8" fill="${fill}"/>`;
      curSegX += w + 1.5;
      return rect;
    })
    .join("");

  const colGap = 22;
  const colW = (segW - colGap) / 2;
  const langRows = data.languages
    .map((lang, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = segX + col * (colW + colGap);
      const y = 84 + row * 24;
      const fill = t.langPalette[i % t.langPalette.length];
      return `
        <circle cx="${(x + 4).toFixed(1)}" cy="${(y - 3.5).toFixed(1)}" r="3.5" fill="${fill}"/>
        <text x="${(x + 13).toFixed(1)}" y="${y}" fill="${t.text}" class="sans" font-size="11.5" font-weight="500">${esc(lang.name)}</text>
        <text x="${(x + colW).toFixed(1)}" y="${y}" text-anchor="end" fill="${t.muted}" class="mono" font-size="11">${lang.pct.toFixed(1)}%</text>
      `;
    })
    .join("");

  // Tooling chips: exact 3x2 grid aligned to right card inner width (282px)
  const chipCols = 3;
  const chipGapX = 6;
  const chipGapY = 8;
  const chipW = (segW - chipGapX * (chipCols - 1)) / chipCols;
  const chipH = 26;
  const chipStartY = 172;
  const chipNodes = PROFILE.focusChips
    .map((label, idx) => {
      const col = idx % chipCols;
      const row = Math.floor(idx / chipCols);
      const x = segX + col * (chipW + chipGapX);
      const y = chipStartY + row * (chipH + chipGapY);
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${chipW.toFixed(1)}" height="${chipH}" rx="6" fill="${t.pillBg}" stroke="${t.border}" stroke-width="1"/>
        <text x="${(x + chipW / 2).toFixed(1)}" y="${(y + 16.5).toFixed(1)}" text-anchor="middle" fill="${t.text}" class="mono" font-size="9.8" opacity="0.88">${esc(label)}</text>
      `;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" role="img" aria-labelledby="bento-title bento-desc">
  <title id="bento-title">GitHub Telemetry and Core Stack</title>
  <desc id="bento-desc">${fmtNum(data.totalContributions)} contributions in the last 12 months, ${data.activeDays} active days, ${data.longestStreak} day longest streak.</desc>
  <defs>
    <linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="${mode === "dark" ? "0.30" : "0.22"}"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="line-grad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${t.accent2}"/>
      <stop offset="55%" stop-color="${t.accent}"/>
      <stop offset="100%" stop-color="${t.accent}"/>
    </linearGradient>
    <clipPath id="seg-clip">
      <rect x="${segX}" y="56" width="${segW}" height="8" rx="4"/>
    </clipPath>
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .flow-dash {
      stroke-dasharray: 6 7;
      animation: flowDash 3.6s linear infinite;
    }
    @keyframes flowDash {
      to { stroke-dashoffset: -52; }
    }
    @media (prefers-reduced-motion: reduce) {
      .flow-dash { animation: none; }
    }
  </style>

  <!-- Left Card: Telemetry -->
  <rect x="0.5" y="0.5" width="${leftW - 1}" height="${H - 1}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="1"/>
  <text x="24" y="30" fill="${t.subtle}" class="mono" font-size="10.5" letter-spacing="1.2">TELEMETRY · 12 MONTHS</text>

  <rect x="${leftW - 24 - streakBadgeW}" y="15" width="${streakBadgeW}" height="21" rx="10.5" fill="${t.accentSoft}" stroke="${t.borderAccent}" stroke-width="1"/>
  <text x="${leftW - 24 - streakBadgeW / 2}" y="29" text-anchor="middle" fill="${t.accent}" class="mono" font-size="10" font-weight="600">${esc(streakBadge)}</text>

  <!-- 3 KPIs -->
  <text x="24" y="76" fill="${t.text}" class="sans" font-size="26" font-weight="700" letter-spacing="-0.6">${esc(fmtNum(data.totalContributions))}</text>
  <text x="24" y="95" fill="${t.muted}" class="sans" font-size="11.5">Contributions</text>

  <text x="184" y="76" fill="${t.text}" class="sans" font-size="26" font-weight="700" letter-spacing="-0.6">${esc(data.activeDays)}d</text>
  <text x="184" y="95" fill="${t.muted}" class="sans" font-size="11.5">Active Days</text>

  <text x="334" y="76" fill="${t.text}" class="sans" font-size="26" font-weight="700" letter-spacing="-0.6">${esc(data.longestStreak)}d</text>
  <text x="334" y="95" fill="${t.muted}" class="sans" font-size="11.5">Longest Streak</text>

  <!-- Chart Grid Baselines -->
  <line x1="${chartX}" y1="${chartY + 12}" x2="${chartX + chartW}" y2="${chartY + 12}" stroke="${t.border}" stroke-dasharray="2 4" opacity="0.7"/>
  <line x1="${chartX}" y1="${chartY + 50}" x2="${chartX + chartW}" y2="${chartY + 50}" stroke="${t.border}" stroke-dasharray="2 4" opacity="0.7"/>
  <line x1="${chartX}" y1="${chartY + chartH}" x2="${chartX + chartW}" y2="${chartY + chartH}" stroke="${t.border}"/>

  <!-- Smooth Weekly Curve -->
  <path d="${areaPath}" fill="url(#area-grad)"/>
  <path d="${linePath}" stroke="url(#line-grad)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="flow-dash" d="${linePath}" stroke="${t.text}" stroke-opacity="${mode === "dark" ? "0.42" : "0.28"}" stroke-width="1.2"/>

  <!-- Peak Highlight -->
  <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="7" fill="${t.accentSoft}"/>
  <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="3.4" fill="${t.accent}" stroke="${t.card}" stroke-width="1.5"/>
  <text x="${peakTextX.toFixed(1)}" y="${Math.max(122, peakPt.y - 4).toFixed(1)}" text-anchor="${peakAnchor}" fill="${t.accent}" class="mono" font-size="10" font-weight="600">${esc(peakLabel)}</text>

  <text x="24" y="233" fill="${t.subtle}" class="mono" font-size="9.5">24-WEEK COMMIT VELOCITY</text>
  <text x="472" y="233" text-anchor="end" fill="${t.subtle}" class="mono" font-size="9.5">SYNCED ${esc(data.lastDate)}</text>

  <!-- Right Card: Core Stack -->
  <rect x="${rightX + 0.5}" y="0.5" width="${rightW - 1}" height="${H - 1}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="1"/>
  <text x="${segX}" y="30" fill="${t.subtle}" class="mono" font-size="10.5" letter-spacing="1.2">CORE LANGUAGES</text>
  <text x="${rightX + rightW - 24}" y="30" text-anchor="end" fill="${t.subtle}" class="mono" font-size="10">${esc(data.publicRepos)} REPOS</text>

  <rect x="${segX}" y="56" width="${segW}" height="8" rx="4" fill="${t.trackBg}"/>
  <g clip-path="url(#seg-clip)">
    ${segRects}
  </g>

  ${langRows}

  <line x1="${segX}" y1="136" x2="${rightX + rightW - 24}" y2="136" stroke="${t.border}"/>
  <text x="${segX}" y="155" fill="${t.subtle}" class="mono" font-size="10" letter-spacing="1.2">CORE TOOLING</text>
  ${chipNodes}
</svg>
`;
}

function renderRhythmSvg(mode, data) {
  const t = THEMES[mode];
  const W = 840;
  const H = 160;

  // 31-week matrix on left
  const cell = 11.4;
  const cellGap = 3.6;
  const step = cell + cellGap;
  const originX = 24;
  const originY = 40;
  const weekCount = data.heatmapWeeks.length;
  const matrixW = weekCount * step - cellGap;
  const matrixH = 7 * step - cellGap;

  const allCounts = data.heatmapWeeks
    .flatMap((w) => (w.contributionDays || []).map((d) => d.contributionCount))
    .filter((n) => n > 0);
  const p90 = allCounts.length
    ? allCounts.slice().sort((a, b) => a - b)[Math.floor(allCounts.length * 0.9)] || 1
    : 1;

  function heatLevel(count) {
    if (count <= 0) return 0;
    const ratio = count / Math.max(4, p90);
    if (ratio < 0.25) return 1;
    if (ratio < 0.55) return 2;
    if (ratio < 0.9) return 3;
    return 4;
  }

  const cells = [];
  data.heatmapWeeks.forEach((week, wi) => {
    (week.contributionDays || []).forEach((day) => {
      const x = originX + wi * step;
      const y = originY + day.weekday * step;
      const lvl = heatLevel(day.contributionCount);
      cells.push(
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="2.6" fill="${t.heat[lvl]}"/>`
      );
    });
  });

  // Right side: Mon-Sun cadence bars aligned to right margin x=816
  const wdOrder = [
    { label: "M", idx: 1 },
    { label: "T", idx: 2 },
    { label: "W", idx: 3 },
    { label: "T", idx: 4 },
    { label: "F", idx: 5 },
    { label: "S", idx: 6 },
    { label: "S", idx: 0 },
  ];
  const wdMax = Math.max(1, ...data.weekdayTotals);
  const wdNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const peakWdIdx = data.weekdayTotals.indexOf(wdMax);

  const barBaseX = 544;
  const barBottomY = 122;
  const barMaxH = 66;
  const barW = 28;
  const barGap = 12.66;

  const bars = wdOrder
    .map((item, i) => {
      const val = data.weekdayTotals[item.idx];
      const h = Math.max(8, Math.round((val / wdMax) * barMaxH));
      const x = barBaseX + i * (barW + barGap);
      const y = barBottomY - h;
      const isPeak = item.idx === peakWdIdx;
      const fill = isPeak ? t.accent : t.cadenceIdle;
      const opacity = isPeak ? "1" : t.cadenceIdleOpacity;
      return `
        <rect x="${x.toFixed(1)}" y="${y}" width="${barW}" height="${h}" rx="4.5" fill="${fill}" opacity="${opacity}"/>
        <text x="${(x + barW / 2).toFixed(1)}" y="${barBottomY + 17}" text-anchor="middle" fill="${isPeak ? t.accent : t.subtle}" class="mono" font-size="10.5" font-weight="${isPeak ? "700" : "400"}">${item.label}</text>
      `;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" role="img" aria-labelledby="rhythm-title rhythm-desc">
  <title id="rhythm-title">Contribution Matrix and Weekly Cadence</title>
  <desc id="rhythm-desc">Recent ${weekCount}-week contribution heatmap and Mon-Sun activity cadence. Most active day: ${wdNames[peakWdIdx]}.</desc>
  <defs>
    <clipPath id="matrix-clip">
      <rect x="${originX}" y="${originY}" width="${matrixW.toFixed(1)}" height="${matrixH.toFixed(1)}" rx="4"/>
    </clipPath>
    <linearGradient id="scan-beam" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${t.accent}" stop-opacity="${t.scanOpacity}"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .scan-bar {
      animation: sweep 5.8s ease-in-out infinite;
    }
    @keyframes sweep {
      0% { transform: translateX(-90px); opacity: 0; }
      15% { opacity: 1; }
      85% { opacity: 1; }
      100% { transform: translateX(${Math.round(matrixW + 40)}px); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .scan-bar { animation: none; opacity: 0; }
    }
  </style>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="1"/>

  <!-- Left: Contribution Matrix -->
  <text x="${originX}" y="27" fill="${t.subtle}" class="mono" font-size="10.5" letter-spacing="1.2">CONTRIBUTION MATRIX · LAST ${weekCount} WEEKS</text>
  <g clip-path="url(#matrix-clip)">
    ${cells.join("")}
    <rect class="scan-bar" x="${originX}" y="${originY}" width="76" height="${matrixH.toFixed(1)}" fill="url(#scan-beam)"/>
  </g>

  <!-- Vertical Divider -->
  <line x1="516" y1="22" x2="516" y2="${H - 22}" stroke="${t.border}"/>

  <!-- Right: Weekly Cadence -->
  <text x="${barBaseX}" y="27" fill="${t.subtle}" class="mono" font-size="10.5" letter-spacing="1.2">WEEKLY CADENCE</text>
  <text x="816" y="27" text-anchor="end" fill="${t.accent}" class="mono" font-size="10">PEAK · ${esc(wdNames[peakWdIdx].toUpperCase())}</text>

  <line x1="${barBaseX}" y1="${barBottomY}" x2="816" y2="${barBottomY}" stroke="${t.border}"/>
  ${bars}
</svg>
`;
}

async function main() {
  const data = await fetchGitHubData();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const files = [
    ["hero-dark.svg", renderHeroSvg("dark")],
    ["hero-light.svg", renderHeroSvg("light")],
    ["bento-dark.svg", renderBentoSvg("dark", data)],
    ["bento-light.svg", renderBentoSvg("light", data)],
    ["rhythm-dark.svg", renderRhythmSvg("dark", data)],
    ["rhythm-light.svg", renderRhythmSvg("light", data)],
  ];

  for (const [name, svg] of files) {
    fs.writeFileSync(path.join(OUT_DIR, name), svg, "utf8");
  }

  console.log(
    `Generated ${files.length} SVGs for @${USERNAME}: ${data.totalContributions} contributions, ${data.activeDays} active days, ${data.currentStreak}d current / ${data.longestStreak}d best streak.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
