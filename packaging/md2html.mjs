// 把部署说明从 Markdown 转成一个可以直接用浏览器打开的网页。
// 只支持部署说明里用到的写法：标题、段落、表格、代码块、有序和无序列表、行内代码、加粗、链接。
// 用法：node md2html.mjs 输入.md > 输出.html

import fs from 'node:fs';

const lines = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n').split('\n');

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function inline(text) {
  const codes = [];
  let out = text.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(code);
    return `\u0000${codes.length - 1}\u0000`;
  });
  out = escape(out)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  return out.replace(/\u0000(\d+)\u0000/g, (_, index) => `<code>${escape(codes[Number(index)])}</code>`);
}

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());

const html = [];
let title = '部署说明';
let i = 0;
while (i < lines.length) {
  const line = lines[i];

  if (!line.trim()) {
    i++;
  } else if (line.startsWith('```')) {
    const body = [];
    i++;
    while (i < lines.length && !lines[i].startsWith('```')) body.push(lines[i++]);
    i++;
    html.push(`<pre><code>${escape(body.join('\n'))}</code></pre>`);
  } else if (/^#{1,3} /.test(line)) {
    const level = line.match(/^#+/)[0].length;
    const text = line.slice(level + 1).trim();
    if (level === 1) title = text;
    html.push(`<h${level}>${inline(text)}</h${level}>`);
    i++;
  } else if (line.trim().startsWith('|') && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
    const head = cells(line);
    i += 2;
    const rows = [];
    while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(cells(lines[i++]));
    html.push(
      `<table><thead><tr>${head.map((cell) => `<th>${inline(cell)}</th>`).join('')}</tr></thead><tbody>${rows
        .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`,
    );
  } else if (/^(- |\d+\. )/.test(line)) {
    const ordered = /^\d+\. /.test(line);
    const items = [];
    while (i < lines.length && /^(- |\d+\. )/.test(lines[i])) items.push(lines[i++].replace(/^(- |\d+\. )/, ''));
    const tag = ordered ? 'ol' : 'ul';
    html.push(`<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</${tag}>`);
  } else {
    const body = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3} |```|- |\d+\. |\|)/.test(lines[i])) body.push(lines[i++].trim());
    html.push(`<p>${inline(body.join(''))}</p>`);
  }
}

process.stdout.write(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>
  body { margin: 0; background: #f6f4ef; color: #1b1915; font: 16px/1.8 "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
  main { max-width: 860px; margin: 0 auto; padding: 48px 28px 96px; background: #fff; min-height: 100vh; box-sizing: border-box; }
  h1 { font-size: 30px; margin: 0 0 24px; }
  h2 { font-size: 22px; margin: 48px 0 16px; padding-bottom: 8px; border-bottom: 1px solid #e8e3d9; }
  h3 { font-size: 17px; margin: 30px 0 10px; }
  p, ul, ol { margin: 12px 0; }
  li { margin: 4px 0; }
  code { font: 14px/1.6 Consolas, "Cascadia Mono", Menlo, monospace; background: #f3f0ea; padding: 2px 6px; border-radius: 4px; }
  pre { background: #24211c; color: #f3f0ea; padding: 16px 18px; border-radius: 10px; overflow-x: auto; }
  pre code { background: none; padding: 0; color: inherit; }
  table { border-collapse: collapse; width: 100%; margin: 16px 0; font-size: 15px; }
  th, td { border: 1px solid #e0dacd; padding: 8px 12px; text-align: left; vertical-align: top; }
  th { background: #f6f4ef; white-space: nowrap; }
  a { color: #b5392b; }
  @media print { body { background: #fff; } main { padding: 0; } pre { background: #f3f0ea; color: #1b1915; border: 1px solid #ddd; } }
</style>
</head>
<body>
<main>
${html.join('\n')}
</main>
</body>
</html>
`);
