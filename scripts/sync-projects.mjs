#!/usr/bin/env node
/**
 * 同步 GitHub 公開專案到 Profile README。
 *
 * - scripts/projects.config.json 的 pinned 專案保留人工精修的卡片，順序固定。
 * - 其餘新公開的專案依建立時間排序，自動生成深海底色卡片，編號接續。
 * - 只更新 README 的 PROJECTS 標記區塊與 assets/auto/；不碰其餘手寫內容。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as OpenCC from 'opencc-js';

// 將 GitHub 倉庫描述、標題候選與中文主題轉為臺灣繁體用語；
// 已為繁體或英文的內容不會被改動，技術術語保留原詞。
const toTaiwan = OpenCC.Converter({ from: 'cn', to: 'twp' });
const tw = value => toTaiwan(String(value));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'projects.config.json');
const README_PATH = path.join(ROOT, 'README.md');
const AUTO_DIR = path.join(ROOT, 'assets', 'auto');

const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
const OWNER = config.owner;
const PROFILE_REPO = `${OWNER}/${OWNER}`;
const RAW_BASE = `https://raw.githubusercontent.com/${PROFILE_REPO}/main/`;
const API_BASE = 'https://api.github.com';
const TOKEN = process.env.GITHUB_TOKEN || '';

const TC = "'Noto Sans TC','PingFang TC','Microsoft JhengHei','Heiti TC',sans-serif";
const MONO = "'JetBrains Mono','Cascadia Mono','SFMono-Regular','Consolas',monospace";
const C = {
  bg1: '#0B1628', bg2: '#101E36', card1: '#0F1F38', card2: '#0C192D',
  accent: '#4F8CFF', accent2: '#3B82F6', sky: '#60A5FA', cyan: '#7DD3FC',
  text: '#EAF3FF', text2: '#D7E6FB', soft: '#C9D8F0', muted: '#8FB3DE', dim: '#6F93BE',
  tagFill: '#13294A', tagStroke: '#2A4F82', tagText: '#D8E8FF', infoFill: '#0A172B', line: '#1E3A5F'
};

const escXML = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ───────────────────────────── GitHub API ─────────────────────────────
async function github(pathname, { allow404 = false } = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': `profile-project-sync/${OWNER}`,
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(`${API_BASE}${pathname}`, { headers });
  if (allow404 && res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API ${res.status} ${pathname}: ${text.slice(0, 260)}`);
  }
  return res.json();
}

async function listPublicRepos(owner) {
  const all = [];
  for (let page = 1; page <= 20; page += 1) {
    const batch = await github(`/users/${owner}/repos?per_page=100&type=owner&sort=created&direction=asc&page=${page}`);
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

// ───────────────────────────── 文字量測與換行 ─────────────────────────────
function charWidthEm(ch) {
  const cp = ch.codePointAt(0);
  if (cp >= 0x1100 && (
    (cp <= 0x115f) || cp === 0x2329 || cp === 0x232a ||
    (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f) ||
    (cp >= 0xff00 && cp <= 0xff60) || (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f300 && cp <= 0x1faff)
  )) return 1;
  if (ch === ' ') return 0.3;
  if (ch >= 'A' && ch <= 'Z') return 0.68;
  if (ch >= 'a' && ch <= 'z') return 0.55;
  if (ch >= '0' && ch <= '9') return 0.58;
  if (`ilI.,:;'|!`.includes(ch)) return 0.29;
  if (`mwMW@`.includes(ch)) return 0.86;
  if (`-_/\\()+[]{}<>`.includes(ch)) return 0.43;
  return 0.6;
}

function measureText(text, fontSize, weight = 'normal') {
  let em = 0;
  for (const ch of String(text)) em += charWidthEm(ch);
  return em * fontSize * (weight === 'bold' ? 1.035 : 1);
}

function fitEllipsis(text, maxWidth, fontSize, weight = 'normal') {
  let value = String(text);
  if (measureText(value, fontSize, weight) <= maxWidth) return value;
  const chars = [...value];
  while (chars.length > 0 && measureText(chars.join('') + '…', fontSize, weight) > maxWidth) chars.pop();
  return chars.join('').trimEnd() + '…';
}

function fitFontSize(text, maxWidth, maxSize, minSize, weight = 'normal') {
  for (let fs = maxSize; fs >= minSize; fs -= 1) {
    if (measureText(text, fs, weight) <= maxWidth) return fs;
  }
  return minSize;
}

function fitMono(text, maxWidth, maxSize, minSize = 13) {
  for (let fs = maxSize; fs >= minSize; fs -= 0.5) {
    if (String(text).length * fs * 0.61 <= maxWidth) return fs;
  }
  return minSize;
}

const CJK_SINGLE = /[\u3000-\u303F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFF60]/u;

function wrapText(raw, maxWidth, fontSize, maxLines = 3) {
  const text = String(raw).replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const tokens = text.match(/[\u3000-\u303F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFF60]|[^\s\u3000-\u303F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFF60]+|\s+/g) || [];
  const lines = [];
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) lines.push(current.trim());
    current = '';
  };

  for (const token of tokens) {
    if (/^\s+$/.test(token)) {
      if (current && !current.endsWith(' ')) current += ' ';
      continue;
    }
    const candidate = current + token;
    if (measureText(candidate.trimEnd(), fontSize) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current.trim()) {
      pushCurrent();
      if (CJK_SINGLE.test(token) && measureText(token, fontSize) <= maxWidth) {
        current = token;
        continue;
      }
    }
    let rest = token;
    while (measureText(rest, fontSize) > maxWidth) {
      let cut = rest.length - 1;
      while (cut > 1 && measureText(rest.slice(0, cut), fontSize) > maxWidth) cut -= 1;
      if (cut < 1) cut = 1;
      lines.push(rest.slice(0, cut).trimEnd());
      rest = rest.slice(cut);
      if (lines.length >= maxLines + 1) break;
    }
    if (rest) current = rest;
  }
  pushCurrent();

  if (lines.length > maxLines) {
    const visible = lines.slice(0, maxLines);
    visible[maxLines - 1] = fitEllipsis(visible[maxLines - 1] + '…', maxWidth, fontSize);
    return visible;
  }
  return lines;
}

// ───────────────────────────── 專案資料 ─────────────────────────────
const TOPIC_LABELS = new Map(Object.entries({
  javascript: 'JavaScript', typescript: 'TypeScript', nodejs: 'Node.js', 'node-js': 'Node.js', node: 'Node.js',
  electron: 'Electron', python: 'Python', rust: 'Rust', golang: 'Go', go: 'Go', java: 'Java', kotlin: 'Kotlin',
  swift: 'Swift', csharp: 'C#', 'c-sharp': 'C#', cpp: 'C++', 'c-plus-plus': 'C++', php: 'PHP', ruby: 'Ruby',
  react: 'React', reactjs: 'React', nextjs: 'Next.js', 'next-js': 'Next.js', vue: 'Vue.js', vuejs: 'Vue.js',
  svelte: 'Svelte', astro: 'Astro', tailwindcss: 'Tailwind CSS', 'tailwind-css': 'Tailwind CSS',
  vite: 'Vite', vitejs: 'Vite', html: 'HTML5', html5: 'HTML5', css: 'CSS', css3: 'CSS', sass: 'Sass',
  'web-audio': 'Web Audio API', 'web-audio-api': 'Web Audio API', audioworklet: 'AudioWorklet', 'hls-js': 'hls.js',
  'hls.js': 'hls.js', websocket: 'WebSocket', 'websocket-api': 'WebSocket', graphql: 'GraphQL',
  'rest-api': 'REST API', restapi: 'REST API', sqlite: 'SQLite', postgresql: 'PostgreSQL', mysql: 'MySQL', redis: 'Redis',
  docker: 'Docker', 'github-actions': 'GitHub Actions', powershell: 'PowerShell', wpf: 'WPF', dotnet: '.NET',
  ai: 'AI', 'ai-agent': 'AI Agent', 'ai-agents': 'AI Agents', agent: 'Agent', agents: 'Agents', llm: 'LLM',
  'large-language-model': 'LLM', openai: 'OpenAI API', 'openai-api': 'OpenAI API', 'openai-compatible': 'OpenAI-compatible API',
  deepseek: 'DeepSeek', 'deepseek-harness': 'DeepSeek Harness', mcp: 'MCP', 'model-context-protocol': 'Model Context Protocol',
  'zod': 'zod', 'js-yaml': 'js-yaml', yaml: 'YAML', esbuild: 'esbuild', onebot: 'OneBot', onebot11: 'OneBot v11',
  'onebot-v11': 'OneBot v11', snowluma: 'SnowLuma', desktop: 'Desktop', cli: 'CLI', automation: 'Automation',
  mmd: 'MMD', pmx: 'PMX', vmd: 'VMD', webgl: 'WebGL', '3d': '3D', threejs: 'three.js',
  haut: 'HAUT', autologin: 'Auto Login', tkinter: 'Tkinter', 'campus-network': 'Campus Network',
  'wechat-miniprogram': 'WeChat Mini Program', 'wechat-pay': 'WeChat Pay', dsh: 'DSH', cordis: 'Cordis',
  'ai-tutor': 'AI Tutor', 'closed-source': 'Closed Source', showcase: 'Showcase',
  'open-source': 'Open Source', noncommercial: 'Noncommercial',
}));

const LANGUAGE_LABELS = new Map(Object.entries({
  HTML: 'HTML5', CSS: 'CSS', SCSS: 'SCSS', Shell: 'Shell', Batchfile: 'Batch', Vue: 'Vue.js', Svelte: 'Svelte',
  'Jupyter Notebook': 'Jupyter', 'C++': 'C++', 'C#': 'C#', 'Objective-C': 'Objective-C', PowerShell: 'PowerShell',
}));

function prettyTopic(topic, fallbackLang = '') {
  const key = topic.toLowerCase();
  if (TOPIC_LABELS.has(key)) return TOPIC_LABELS.get(key);
  if (fallbackLang && key === fallbackLang.toLowerCase() && LANGUAGE_LABELS.has(fallbackLang)) return LANGUAGE_LABELS.get(fallbackLang);
  if (CJK_SINGLE.test(topic)) return tw(topic);
  return topic.split(/[-_]+/).filter(Boolean).map(word => {
    if (word.length <= 3 && word === word.toUpperCase()) return word;
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join(' ');
}

function cleanDescription(value) {
  const plain = String(value || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return plain ? tw(plain) : '';
}

function humanizeRepoName(name) {
  if (!/[-_]+/.test(name)) return name;
  return name.split(/[-_]+/).filter(Boolean).map(word => {
    if (/^[A-Z0-9.]+$/.test(word) && word.length <= 5) return word;
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join(' ');
}

function deriveTitle(repo) {
  const desc = cleanDescription(repo.description);
  if (desc) {
    const m = desc.match(/^(.{2,30}?)(?:\s*[—–]\s*|\s+-\s+|[：:]\s*)/);
    if (m) {
      const candidate = m[1].trim().replace(/[：:]\s*$/, '');
      if (candidate.length <= 26 && !/[。.!?！？,，;；]$/.test(candidate)) return candidate;
    }
  }
  return humanizeRepoName(repo.name);
}

function deriveTags(repo) {
  const tags = [];
  const seen = new Set();
  const add = value => {
    const label = String(value || '').trim();
    if (!label) return;
    const key = label.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    tags.push(label);
  };
  if (repo.language) add(LANGUAGE_LABELS.get(repo.language) || repo.language);
  for (const topic of Array.isArray(repo.topics) ? repo.topics : []) add(prettyTopic(topic, repo.language || ''));
  if (tags.length === 0) return ['尚未標註技術棧'];
  return tags.slice(0, 8);
}

function licenseInfo(repo) {
  if (!repo.license) return { display: '未標示許可', alt: '未標示許可', missing: true };
  const spdx = repo.license.spdx_id || '';
  const name = repo.license.name || '';
  if (!spdx || spdx === 'NOASSERTION' || spdx === 'OTHER' || name === 'Other') {
    return { display: '其他許可（詳見倉庫）', alt: '其他許可（詳見倉庫）', missing: false };
  }
  const pretty = {
    'MIT': 'MIT License', 'Apache-2.0': 'Apache License 2.0', 'GPL-3.0': 'GNU GPL v3.0',
    'GPL-2.0': 'GNU GPL v2.0', 'AGPL-3.0': 'GNU AGPL v3.0', 'LGPL-3.0': 'GNU LGPL v3.0',
    'MPL-2.0': 'Mozilla Public License 2.0', 'BSD-3-Clause': 'BSD 3-Clause License',
    'BSD-2-Clause': 'BSD 2-Clause License', 'UNLICENSE': 'The Unlicense', 'CC0-1.0': 'CC0 1.0',
  };
  const label = pretty[spdx] || name || spdx;
  return { display: label, alt: label, missing: false };
}

function normalizeDescription(repo) {
  const raw = cleanDescription(repo.description);
  if (raw) return raw;
  if (repo.language) return `${LANGUAGE_LABELS.get(repo.language) || repo.language} 專案，原始碼與說明位於倉庫。`;
  return '原始碼與說明位於倉庫。';
}

async function buildAutoProject(repo) {
  const releases = await github(`/repos/${OWNER}/${repo.name}/releases?per_page=1`);
  const release = Array.isArray(releases) && releases.length > 0 ? releases[0] : null;
  const tag = release && release.tag_name ? String(release.tag_name).trim() : '';
  const archived = Boolean(repo.archived);
  let status;
  if (archived && tag) status = `已封存 · ${tag}`;
  else if (archived) status = '已封存';
  else if (tag) status = `Release ${tag}`;
  else status = '公開原始碼';
  const statusOverride = config.statusOverrides && config.statusOverrides[repo.name];
  if (typeof statusOverride === 'string' && statusOverride.trim()) status = statusOverride.trim();

  const title = deriveTitle(repo);
  const tagline = normalizeDescription(repo);
  const tags = deriveTags(repo);
  const license = licenseInfo(repo);
  const licenseOverride = config.licenseOverrides && config.licenseOverrides[repo.name];
  if (typeof licenseOverride === 'string' && licenseOverride.trim()) {
    license.display = licenseOverride.trim();
    license.alt = licenseOverride.trim();
    license.missing = false;
  }
  const url = repo.html_url || `https://github.com/${OWNER}/${repo.name}`;
  const safeName = repo.name.replace(/[^A-Za-z0-9._-]/g, '-');
  const asset = `assets/auto/project-${safeName}.svg`;
  const taglineAlt = /[。.!?！？]$/.test(tagline) ? tagline : `${tagline}。`;
  const alt = `${title}｜${repo.name}。${taglineAlt}技術棧：${tags.join('、')}。狀態：${status}。許可：${license.alt}。`;
  return { kind: 'auto', repo: repo.name, title, tagline, tags, status, license, url, asset, alt };
}

// ───────────────────────────── 自動卡片 SVG ─────────────────────────────
function tagRect(x, y, w, label, h = 44, fs = 22) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${C.tagFill}" stroke="${C.tagStroke}" stroke-width="1.1"/><text x="${x + w / 2}" y="${y + (h + fs * 0.73) / 2 + 0.5}" text-anchor="middle" font-family="${TC}" font-size="${fs}" font-weight="500" fill="${C.tagText}" letter-spacing=".15">${escXML(label)}</text>`;
}

function buildAutoSvg(project, index) {
  const pad = String(index).padStart(2, '0');
  const W = 660;
  const left = 44, right = 616, contentW = right - left;
  const TITLE_BASE = 340;
  const titleFont = fitFontSize(project.title, contentW, 56, 32, 'bold');
  const titleText = fitEllipsis(project.title, contentW, titleFont, 'bold');
  const titleWidth = measureText(titleText, titleFont, 'bold');

  const SLUG_BASE = 380;
  const slugFont = fitMono(project.repo, contentW, 26, 15);
  const slugText = fitEllipsis(project.repo, contentW, slugFont);

  const quoteFont = 32;
  const quoteLines = wrapText(project.tagline, 505, quoteFont, 3);
  if (quoteLines.length === 0) quoteLines.push('原始碼與說明位於倉庫。');
  const quoteFirst = 448;
  const quoteGap = 46;
  const lastQuote = quoteFirst + (quoteLines.length - 1) * quoteGap;
  const barHeight = quoteGap * quoteLines.length;

  const dividerY = lastQuote + 47;
  const labelY = dividerY + 47;
  let tagTop = labelY + 17;
  const tagRows = [[]];
  let cursorX = left;
  for (const labelRaw of project.tags) {
    let label = labelRaw;
    let fontSize = 22;
    let width = Math.min(350, Math.max(64, Math.ceil(measureText(label, fontSize) + 38)));
    if (width > 350) {
      label = fitEllipsis(label, 350 - 38, fontSize);
      width = 350;
    }
    if (cursorX + width > right && tagRows[tagRows.length - 1].length > 0) {
      tagRows.push([]);
      cursorX = left;
    }
    if (cursorX + width > right) width = Math.max(44, right - cursorX);
    tagRows[tagRows.length - 1].push({ x: cursorX, width, label, fontSize });
    cursorX += width + 10;
  }
  const tagMarkup = [];
  tagRows.forEach((row, rowIndex) => {
    for (const item of row) tagMarkup.push(tagRect(item.x, tagTop + rowIndex * 56, item.width, item.label, 44, item.fontSize));
  });
  const tagsBottom = tagTop + (tagRows.length - 1) * 56 + 44;

  // 將狀態盒與倉庫連結錨定在卡片下方；內容較多時卡片自動長高。
  const height = Math.max(1060, tagsBottom + 36 + 244);
  const statusY = height - 244;
  const linkBase = height - 89;

  const statusFont = fitFontSize(project.status, 500, 23, 15, 'normal');
  const statusText = fitEllipsis(project.status, 500, statusFont);
  const licenseFont = fitFontSize(project.license.display, 506, 22, 15, 'normal');
  const licenseText = fitEllipsis(project.license.display, 506, licenseFont);
  const linkText = `github.com/${OWNER}/${project.repo}`;
  const linkFont = fitMono(linkText, right - 76, 18.5, 12.5);
  const linkDisplay = fitEllipsis(linkText, right - 76, linkFont);

  const firstAlnum = [...project.repo].find(ch => /[A-Za-z0-9\u3400-\u9FFF]/u.test(ch));
  const initial = (firstAlnum || '◆').toUpperCase();
  const initialFont = initial.codePointAt(0) > 0x2E7F ? 58 : 62;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" aria-labelledby="projectTitle projectDesc">
<title id="projectTitle">${escXML(`${project.title}｜專案 ${pad}`)}</title>
<desc id="projectDesc">${escXML(project.alt)}</desc>
<defs>
  <linearGradient id="cardBg" x1="0" y1="0" x2="660" y2="${height}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.card1}"/><stop offset="1" stop-color="${C.card2}"/></linearGradient>
  <radialGradient id="topGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2563EB" stop-opacity=".38"/><stop offset="1" stop-color="#2563EB" stop-opacity="0"/></radialGradient>
  <radialGradient id="emblemGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#60A5FA" stop-opacity=".34"/><stop offset="1" stop-color="#60A5FA" stop-opacity="0"/></radialGradient>
  <linearGradient id="headGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#BFDBFE"/></linearGradient>
  <linearGradient id="emblemGrad" x1="443" y1="101" x2="557" y2="215" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#60A5FA"/><stop offset=".5" stop-color="#3B82F6"/><stop offset="1" stop-color="#2563EB"/></linearGradient>
  <radialGradient id="emblemShine" cx=".3" cy=".18" r=".9"><stop offset="0" stop-color="#DBEAFE" stop-opacity=".3"/><stop offset=".6" stop-color="#DBEAFE" stop-opacity="0"/></radialGradient>
  <linearGradient id="quoteBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#60A5FA"/><stop offset="1" stop-color="#2563EB"/></linearGradient>
  <linearGradient id="rule" x1="44" y1="0" x2="616" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4F8CFF" stop-opacity=".55"/><stop offset=".56" stop-color="#2A4F82" stop-opacity=".34"/><stop offset="1" stop-color="#1E3A5F" stop-opacity="0"/></linearGradient>
  <clipPath id="cardClip"><rect x="2" y="2" width="656" height="${height - 4}" rx="28"/></clipPath>
</defs>
<rect x="2" y="2" width="656" height="${height - 4}" rx="28" fill="url(#cardBg)"/>
<rect x="2.75" y="2.75" width="654.5" height="${height - 5.5}" rx="27.25" fill="none" stroke="#2B517F" stroke-opacity=".42" stroke-width="1.5"/>
<g clip-path="url(#cardClip)">
  <circle cx="520" cy="148" r="255" fill="url(#topGlow)"/>

  <!-- 自動卡片印記：以倉庫首字構成的深海徽章，不是產品截圖 -->
  <g>
    <circle cx="500" cy="158" r="118" fill="none" stroke="#4F8CFF" stroke-opacity=".16" stroke-width="1.5"/>
    <circle cx="500" cy="158" r="150" fill="none" stroke="#4F8CFF" stroke-opacity=".095" stroke-width="1.5"/>
    <circle cx="500" cy="158" r="188" fill="none" stroke="#4F8CFF" stroke-opacity=".055" stroke-width="1.5"/>
    <circle cx="500" cy="158" r="112" fill="url(#emblemGlow)"/>
    <rect x="443" y="101" width="114" height="114" rx="32" fill="url(#emblemGrad)"/>
    <rect x="443" y="101" width="114" height="114" rx="32" fill="url(#emblemShine)"/>
    <text x="500" y="${158 + initialFont * 0.352}" text-anchor="middle" font-family="${TC},${MONO}" font-size="${initialFont}" font-weight="800" fill="#F4F9FF">${escXML(initial)}</text>
    <circle cx="381" cy="138" r="3" fill="#60A5FA" opacity=".48"/><circle cx="364" cy="201" r="2" fill="#7DD3FC" opacity=".36"/><circle cx="584" cy="235" r="2.6" fill="#60A5FA" opacity=".38"/><circle cx="606" cy="118" r="1.8" fill="#7DD3FC" opacity=".42"/><circle cx="559" cy="52" r="1.7" fill="#7DD3FC" opacity=".42"/>
  </g>

  <text x="44" y="73" font-family="${MONO}" font-size="20" font-weight="600" letter-spacing="3" fill="#60A5FA">PROJECT ${pad}</text>
  <text x="44" y="${TITLE_BASE}" font-family="${TC}" font-size="${titleFont}" font-weight="800" letter-spacing=".8" fill="url(#headGrad)">${escXML(titleText)}</text>
  <text x="46" y="${SLUG_BASE}" font-family="${MONO}" font-size="${slugFont}" font-weight="500" letter-spacing=".4" fill="#60A5FA">${escXML(slugText)}</text>
  <rect x="44" y="${quoteFirst - 35}" width="4.5" height="${barHeight}" rx="2.25" fill="url(#quoteBar)"/>
${quoteLines.map((line, i) => `  <text x="67" y="${quoteFirst + i * quoteGap}" font-family="${TC}" font-size="${quoteFont}" font-weight="600" letter-spacing=".4" fill="#EAF3FF">${escXML(line)}</text>`).join('\n')}
  <line x1="44" y1="${dividerY}" x2="616" y2="${dividerY}" stroke="url(#rule)" stroke-width="1.3"/>

  <text x="44" y="${labelY}" font-family="${TC}" font-size="21" font-weight="600" letter-spacing="2.4" fill="#7FA8D9">技術棧</text>
${tagMarkup.map(line => `  ${line}`).join('\n')}

  <rect x="44" y="${statusY}" width="572" height="102" rx="19" fill="${C.infoFill}" stroke="${C.line}" stroke-width="1.2" stroke-opacity=".92"/>
  <circle cx="68" cy="${statusY + 35}" r="5" fill="#60A5FA"/>
  <text x="84" y="${statusY + 43}" font-family="${TC}" font-size="${statusFont}" font-weight="500" fill="${project.status === '公開原始碼' ? '#93C5FD' : '#BFDBFE'}">${escXML(statusText)}</text>
  <text x="66" y="${statusY + 78}" font-family="${TC}" font-size="${licenseFont}" font-weight="500" fill="${project.license.missing ? '#9DB6D8' : '#C9D8F0'}">${escXML(licenseText)}</text>

  <text x="44" y="${linkBase + 1}" font-family="${MONO}" font-size="22" fill="#4F8CFF">→</text>
  <text x="76" y="${linkBase}" font-family="${MONO}" font-size="${linkFont}" font-weight="500" letter-spacing=".02" fill="#93C5FD">${escXML(linkDisplay)}</text>
</g>
</svg>`;
}

// ───────────────────────────── README 專案區塊 ─────────────────────────────
function chineseCount(n) {
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (n === 2) return '兩';
  if (n >= 0 && n < 10) return digits[n];
  if (n === 10) return '十';
  if (n > 10 && n < 20) return `十${digits[n % 10]}`;
  if (n >= 20 && n < 100) return `${digits[Math.floor(n / 10)]}十${n % 10 === 0 ? '' : digits[n % 10]}`;
  return String(n);
}

function renderProjectsRegion(projects) {
  const lines = [];
  lines.push('<!-- PROJECTS:START -->');
  lines.push('<a id="projects"></a>');
  lines.push('<h2 align="center">專案</h2>');
  lines.push(`<p align="center">從深海出發的${chineseCount(projects.length)}個作品。</p>`);
  lines.push('');
  if (projects.length > 0) {
    lines.push('<table align="center" width="100%">');
    for (let i = 0; i < projects.length; i += 2) {
      const pair = projects.slice(i, i + 2);
      lines.push('<tr>');
      if (pair.length === 1) lines.push('<td width="25%"></td>');
      for (const p of pair) {
        lines.push('<td width="50%" align="center" valign="top">');
        lines.push(`  <a href="${escAttr(p.url)}">`);
        lines.push(`    <img src="${RAW_BASE}${escAttr(p.asset)}" width="100%" alt="${escAttr(p.alt)}">`);
        lines.push('  </a>');
        lines.push('</td>');
      }
      if (pair.length === 1) lines.push('<td width="25%"></td>');
      lines.push('</tr>');
    }
    lines.push('</table>');
  }
  lines.push('<!-- PROJECTS:END -->');
  return lines.join('\n');
}

function updateReadme(projects) {
  const startMarker = '<!-- PROJECTS:START -->';
  const endMarker = '<!-- PROJECTS:END -->';
  const current = fs.readFileSync(README_PATH, 'utf8').replace(/\r\n/g, '\n');
  const start = current.indexOf(startMarker);
  const end = current.indexOf(endMarker);
  if (start < 0 || end < 0 || end < start) {
    throw new Error('README.md 缺少 PROJECTS:START / PROJECTS:END 標記，請先確認專案區塊。');
  }
  const region = renderProjectsRegion(projects);
  const next = `${current.slice(0, start)}${region}${current.slice(end + endMarker.length)}`;
  if (next !== current) fs.writeFileSync(README_PATH, next, 'utf8');
  return next !== current;
}

function renumberManualAsset(relativeAsset, index) {
  const assetPath = path.join(ROOT, relativeAsset);
  const pad = String(index).padStart(2, '0');
  const before = fs.readFileSync(assetPath, 'utf8');
  const after = before
    .replace(/PROJECT \d{2,}/g, `PROJECT ${pad}`)
    .replace(/專案 \d{2,}/g, `專案 ${pad}`);
  if (after !== before) fs.writeFileSync(assetPath, after, 'utf8');
}

// ───────────────────────────── 主流程 ─────────────────────────────
async function main() {
  console.log(`Fetching public repositories for ${OWNER}…`);
  const repos = await listPublicRepos(OWNER);
  const repoMap = new Map(repos.map(repo => [repo.name, repo]));
  const excluded = new Set([OWNER, ...(config.exclude || [])]);

  const ordered = [];
  const used = new Set();

  for (const pinned of config.pinned || []) {
    const repo = repoMap.get(pinned.repo);
    if (!repo || used.has(repo.name)) continue;
    ordered.push({
      kind: 'manual', repo: repo.name, asset: pinned.asset, title: pinned.title, alt: pinned.alt,
      url: repo.html_url || `https://github.com/${OWNER}/${repo.name}`,
    });
    used.add(repo.name);
  }

  const autoRepos = repos
    .filter(repo => !used.has(repo.name) && !excluded.has(repo.name) && (config.includeForks || !repo.fork))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.name.localeCompare(b.name));

  for (const repo of autoRepos) {
    const project = await buildAutoProject(repo);
    ordered.push(project);
    used.add(repo.name);
  }

  const projects = ordered.map((project, i) => {
    const index = i + 1;
    if (project.kind === 'manual') renumberManualAsset(project.asset, index);
    return { ...project, index };
  });

  fs.rmSync(AUTO_DIR, { recursive: true, force: true });
  fs.mkdirSync(AUTO_DIR, { recursive: true });
  for (const project of projects) {
    if (project.kind !== 'auto') continue;
    const svg = buildAutoSvg(project, project.index);
    fs.writeFileSync(path.join(ROOT, project.asset), svg, 'utf8');
  }

  const changed = updateReadme(projects);
  console.log(`Projects (${projects.length}):`);
  for (const project of projects) {
    const label = project.kind === 'manual' ? 'pinned' : 'auto';
    console.log(`  ${String(project.index).padStart(2, '0')} [${label}] ${project.repo} → ${project.asset}`);
  }
  console.log(changed ? 'README project region updated.' : 'README project region already up to date.');
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (invokedDirectly) {
  main().catch(error => {
    console.error(error && error.stack ? error.stack : error);
    process.exit(1);
  });
}

export {
  buildAutoProject, buildAutoSvg, renderProjectsRegion, updateReadme,
  wrapText, measureText, fitEllipsis, chineseCount, deriveTitle, deriveTags, licenseInfo,
};
