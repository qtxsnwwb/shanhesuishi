// 由简体 README.md 生成繁体 README_ZH_HANT.md：改了简体版后运行 node scripts/readme/zh-hant.mjs 重新生成。
// 只做字形转换（不换地区用词）；代码块、行内代码不转（网站链接用的是简体）；徽章图片里的文字一并转换。
import { readFileSync, writeFileSync } from 'node:fs';
import * as OpenCC from 'opencc-js';

const convert = OpenCC.Converter({ from: 'cn', to: 'tw' });
const source = readFileSync('README.md', 'utf8');
// 先把不该转换的片段换成占位符：代码块、行内代码。
const kept = [];
const keep = (text) => `\u0000${kept.push(text) - 1}\u0000`;
let text = source.replace(/```[\s\S]*?```/g, keep).replace(/`[^`\n]+`/g, keep);
// 徽章：网址里的文字是编码过的，解开、转换、再编码。
text = text.replace(/https:\/\/img\.shields\.io\/badge\/([^"]+)/g, (_, path) => `https://img.shields.io/badge/${path.split('-').map((part) => encodeURIComponent(convert(decodeURIComponent(part)))).join('-')}`);
text = convert(text);
// 语言切换行：繁体版里「繁體中文」加粗、指向简体版。
text = text.replace(/<p align="center"><b>簡體中文<\/b> · <a href="README_ZH_HANT.md">繁體中文<\/a> · <a href="README_EN.md">English<\/a> · <a href="README_JA.md">日本語<\/a> · <a href="README_KO.md">한국어<\/a><\/p>/, '<p align="center"><a href="README.md">简体中文</a> · <b>繁體中文</b> · <a href="README_EN.md">English</a> · <a href="README_JA.md">日本語</a> · <a href="README_KO.md">한국어</a></p>');
text = text.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)]);
writeFileSync('README_ZH_HANT.md', text);
console.log('已生成 README_ZH_HANT.md');
