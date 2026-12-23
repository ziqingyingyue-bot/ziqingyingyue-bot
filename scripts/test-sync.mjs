#!/usr/bin/env node
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mod = await import(`./sync-projects.mjs?test=${Date.now()}`);

const fixtures = [
  {
    name: 'tide-notes', description: '潮汐笔记 — 把每日灵感留在深海的极简笔记本。', html_url: 'https://github.com/ziqingyingyue-bot/tide-notes',
    language: 'TypeScript', topics: ['electron', 'nodejs', 'ai-agent'], license: { spdx_id: 'MIT', name: 'MIT License' }, archived: false, releaseTag: 'v0.1.0',
  },
  {
    name: 'super-long-project-name-for-testing-auto-layout',
    description: 'A deliberately long description that keeps going to verify automatic line wrapping, dynamic font sizing and the way a card grows taller when it contains more than three lines of copy — plus a little extra text for the ellipsis path, and more words after that so the overflow is handled gracefully without spilling outside the rounded rectangle.',
    html_url: 'https://github.com/ziqingyingyue-bot/super-long-project-name-for-testing-auto-layout',
    language: 'JavaScript', topics: ['github-actions', 'web-audio-api', 'audioworklet', 'hls.js', 'mcp', 'openai-api', 'local-first'],
    license: { spdx_id: 'NOASSERTION', name: 'Other' }, archived: false, releaseTag: '',
  },
];

globalThis.fetch = async url => {
  const name = String(url).match(/repos\/ziqingyingyue-bot\/([^/]+)\/releases/)?.[1];
  const tag = fixtures.find(f => f.name === name)?.releaseTag;
  return new Response(JSON.stringify(tag ? [{ tag_name: tag }] : []), { status: 200, headers: { 'content-type': 'application/json' } });
};

// 1. 新專案自動生成：繁化、技術標籤、版本、許可
const first = await mod.buildAutoProject(fixtures[0]);
assert.equal(first.title, '潮汐筆記');
assert.match(first.tagline, /^潮汐筆記 — 把每日靈感留在深海的極簡筆記本。$/);
assert.deepEqual(first.tags, ['TypeScript', 'Electron', 'Node.js', 'AI Agent']);
assert.equal(first.status, 'Release v0.1.0');
assert.equal(first.license.display, 'MIT License');
assert.equal(first.asset, 'assets/auto/project-tide-notes.svg');
assert.match(first.alt, /技術棧：TypeScript、Electron、Node\.js、AI Agent。/);

const firstSvg = mod.buildAutoSvg(first, 3);
assert.match(firstSvg, /width="660" height="1060"/);
assert.match(firstSvg, />PROJECT 03<\/text>/);
assert.match(firstSvg, /專案 03/);
assert.match(firstSvg, />Release v0\.1\.0<\/text>/);
assert.match(firstSvg, />MIT License<\/text>/);
assert.ok(!/<script/i.test(firstSvg), 'SVG 不得含腳本');

// 2. 超長名稱、描述、標籤：省略號、換行、卡片增高、無未跳脫的 &
const second = await mod.buildAutoProject(fixtures[1]);
assert.equal(second.status, '公開原始碼');
assert.equal(second.license.display, '其他許可（詳見倉庫）');
const secondSvg = mod.buildAutoSvg(second, 4);
const height = Number(secondSvg.match(/viewBox="0 0 660 (\d+)"/)[1]);
assert.ok(height > 1060, `長內容卡片應增高，實際 ${height}`);
assert.match(secondSvg, /<desc id="projectDesc">[^<]*—[^<]*<\/desc>/);
assert.ok(secondSvg.includes('Super Long Project Name For Tes…'), '過長標題應顯示省略號');

// 3. 缺資料的倉庫：不臆造版本、語言或許可
const empty = await mod.buildAutoProject({
  name: 'empty-lab', description: null, html_url: 'https://github.com/ziqingyingyue-bot/empty-lab', language: null, topics: [], license: null, archived: true,
});
assert.equal(empty.status, '已封存');
assert.equal(empty.license.display, '未標示許可');
assert.deepEqual(empty.tags, ['尚未標註技術棧']);
assert.equal(empty.tagline, '原始碼與說明位於倉庫。');

// 4. 編號與中文量詞
assert.deepEqual([1, 2, 3, 10, 11, 20, 28].map(mod.chineseCount), ['一', '兩', '三', '十', '十一', '二十', '二十八']);

// 5. README 專案區：三件作品、最後一張置中、屬性跳脫
const manual = [
  { url: 'https://github.com/ziqingyingyue-bot/shuzi-lingban', asset: 'assets/project-shuzi-lingban.svg', alt: 'A & B "quoted"' },
  first, second,
];
const region3 = mod.renderProjectsRegion(manual);
assert.ok(region3.includes('從深海出發的三個作品。'));
assert.equal((region3.match(/<tr>/g) || []).length, 2);
assert.ok(region3.includes('<td width="25%"></td>'));
assert.ok(region3.includes('alt="A &amp; B &quot;quoted&quot;"'));
assert.ok(!region3.includes('{{'));

const region4 = mod.renderProjectsRegion([...manual, empty]);
assert.ok(region4.includes('從深海出發的四個作品。'));
assert.equal((region4.match(/<tr>/g) || []).length, 2);
assert.ok(!region4.includes('<td width="25%"></td>'));

// 6. 文字工具
const shortened = mod.fitEllipsis('abcdefghijklmnopqrstuvwxyz', 100, 20);
assert.ok(shortened.endsWith('…') && shortened.length < 26);
assert.ok(mod.measureText(shortened, 20) <= 100);
assert.ok(mod.wrapText('這是一段需要自動換行的中文描述', 120, 24, 3).length >= 2);

console.log('All sync-projects tests passed.');
