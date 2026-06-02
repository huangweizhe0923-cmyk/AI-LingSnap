// exporter.js — Multi-format exporter: Word (.doc), PDF, Markdown (.md), TXT
'use strict';

const Exporter = {
  /**
   * Generate Markdown from session
   * @param {Session} session
   * @returns {string}
   */
  generateMarkdown(session) {
    const lines = [];
    const date = new Date(session.updatedAt).toISOString().split('T')[0];

    lines.push(`# ${session.title}`);
    lines.push('');
    lines.push(`> ${date} | 来源: ${session.sourceUrl || '未知'}`);
    lines.push('');

    // Vocab
    const vocabModules = session.modules.filter(m => m.type === 'vocab');
    if (vocabModules.length > 0) {
      lines.push('---');
      lines.push('');
      lines.push('## 📝 词汇');
      lines.push('');
      for (const m of vocabModules) {
        lines.push(`### ${m.text}`);
        lines.push('');
        lines.push(`| 属性 | 内容 |`);
        lines.push(`|------|------|`);
        lines.push(`| 翻译 | ${m.translation} |`);
        if (m.reading) lines.push(`| 读音 | ${m.reading} |`);
        if (m.pos) lines.push(`| 词性 | ${m.pos} |`);
        if (m.sourceUrl) lines.push(`| 来源 | ${m.sourceUrl} |`);
        lines.push('');
      }
    }

    // Sentence
    const sentenceModules = session.modules.filter(m => m.type === 'sentence');
    if (sentenceModules.length > 0) {
      lines.push('---');
      lines.push('');
      lines.push('## 📖 句子分析');
      lines.push('');
      for (const m of sentenceModules) {
        lines.push(`### ${m.text}`);
        lines.push('');
        lines.push(`> 翻译: ${m.translation}`);
        lines.push('');
        if (m.tokens && m.tokens.length > 0) {
          lines.push('**词汇分解:**');
          lines.push('');
          lines.push('| 原形 | 词性 | 读音 |');
          lines.push('|------|------|------|');
          for (const t of m.tokens) {
            lines.push(`| ${t.text} | ${t.pos || ''} | ${t.reading || ''} |`);
          }
          lines.push('');
        }
        if (m.grammarPoints && m.grammarPoints.length > 0) {
          lines.push('**语法点:**');
          lines.push('');
          for (const gp of m.grammarPoints) {
            lines.push(`- **${gp.pattern}**${gp.level ? ' (' + gp.level + ')' : ''} — ${gp.explanation}`);
            if (gp.comparison) lines.push(`  - 对比: ${gp.comparison}`);
            if (gp.example) lines.push(`  - 例句: ${gp.example}`);
          }
          lines.push('');
        }
      }
    }

    // Note
    if (session.note) {
      lines.push('---');
      lines.push('');
      lines.push('## 📌 备注');
      lines.push('');
      lines.push(session.note);
      lines.push('');
    }

    lines.push('---');
    lines.push(`*由 AI LingSnap 导出 · ${date}*`);
    return lines.join('\n');
  },

  /**
   * Generate plain text from session
   * @param {Session} session
   * @returns {string}
   */
  generateTxt(session) {
    const lines = [];
    const date = new Date(session.updatedAt).toISOString().split('T')[0];
    const sep = '='.repeat(60);
    const sub = '-'.repeat(60);

    lines.push(sep);
    lines.push(`  ${session.title}`);
    lines.push(sep);
    lines.push(`日期: ${date} | 来源: ${session.sourceUrl || '未知'}`);
    lines.push('');

    // Vocab
    const vocabModules = session.modules.filter(m => m.type === 'vocab');
    if (vocabModules.length > 0) {
      lines.push(sub);
      lines.push(`  📝 词汇 (${vocabModules.length}个)`);
      lines.push(sub);
      lines.push('');
      for (let i = 0; i < vocabModules.length; i++) {
        const m = vocabModules[i];
        lines.push(`【${i + 1}】${m.text}`);
        lines.push(`  翻译: ${m.translation}`);
        if (m.reading) lines.push(`  读音: ${m.reading}`);
        if (m.pos) lines.push(`  词性: ${m.pos}`);
        if (m.sourceUrl) lines.push(`  来源: ${m.sourceUrl}`);
        lines.push('');
      }
    }

    // Sentence
    const sentenceModules = session.modules.filter(m => m.type === 'sentence');
    if (sentenceModules.length > 0) {
      lines.push(sub);
      lines.push(`  📖 句子分析 (${sentenceModules.length}个)`);
      lines.push(sub);
      lines.push('');
      for (let i = 0; i < sentenceModules.length; i++) {
        const m = sentenceModules[i];
        lines.push(`【${i + 1}】${m.text}`);
        lines.push(`  翻译: ${m.translation}`);
        if (m.tokens && m.tokens.length > 0) {
          lines.push('  词汇分解:');
          for (const t of m.tokens) {
            const parts = [t.text, t.pos, t.reading].filter(Boolean);
            lines.push(`    · ${parts.join(' | ')}`);
          }
        }
        if (m.grammarPoints && m.grammarPoints.length > 0) {
          lines.push('  语法点:');
          for (const gp of m.grammarPoints) {
            lines.push(`    · ${gp.pattern}${gp.level ? ' [' + gp.level + ']' : ''}`);
            lines.push(`      ${gp.explanation}`);
            if (gp.example) lines.push(`      例句: ${gp.example}`);
          }
        }
        lines.push('');
      }
    }

    // Note
    if (session.note) {
      lines.push(sub);
      lines.push('  📌 备注');
      lines.push(sub);
      lines.push('');
      lines.push(session.note);
      lines.push('');
    }

    lines.push(sep);
    lines.push(`由 AI LingSnap 导出 · ${date}`);
    return lines.join('\n');
  },

  /**
   * Generate styled HTML (used for Word .doc and PDF)
   * @param {Session} session
   * @param {boolean} forPdf - add auto-print script for PDF
   * @returns {string}
   */
  generateHtml(session, forPdf) {
    const date = new Date(session.updatedAt).toISOString().split('T')[0];
    const langMap = { ja: '🇯🇵 日语', ko: '🇰🇷 韩语', en: '🇬🇧 英语' };
    const langLabel = langMap[session.lang] || '📄 未知';

    const vocabModules = session.modules.filter(m => m.type === 'vocab');
    const sentenceModules = session.modules.filter(m => m.type === 'sentence');

    // Escape HTML entities
    const esc = (s) => {
      if (!s) return '';
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };

    // Vocab cards
    let vocabHtml = '';
    if (vocabModules.length > 0) {
      vocabHtml = `
        <div class="section">
          <h2 class="section-title">📝 词汇 (${vocabModules.length}个)</h2>
          ${vocabModules.map(m => `
            <div class="card vocab">
              <div class="card-head">
                <span class="card-type vocab-type">词汇</span>
                <span class="card-text">${esc(m.text)}</span>
              </div>
              <table class="info-table">
                <tr><td class="label">翻译</td><td>${esc(m.translation)}</td></tr>
                ${m.reading ? `<tr><td class="label">读音</td><td>${esc(m.reading)}</td></tr>` : ''}
                ${m.pos ? `<tr><td class="label">词性</td><td>${esc(m.pos)}</td></tr>` : ''}
              </table>
            </div>
          `).join('')}
        </div>`;
    }

    // Sentence cards
    let sentenceHtml = '';
    if (sentenceModules.length > 0) {
      sentenceHtml = `
        <div class="section">
          <h2 class="section-title">📖 句子分析 (${sentenceModules.length}个)</h2>
          ${sentenceModules.map(m => `
            <div class="card sentence">
              <div class="card-head">
                <span class="card-type sentence-type">句子</span>
                <span class="card-text">${esc(m.text)}</span>
              </div>
              <div class="translation">${esc(m.translation)}</div>
              ${m.tokens && m.tokens.length > 0 ? `
                <table class="token-table">
                  <thead><tr><th>原形</th><th>词性</th><th>读音</th></tr></thead>
                  <tbody>
                    ${m.tokens.map(t => `
                      <tr><td>${esc(t.text)}</td><td>${esc(t.pos||'')}</td><td>${esc(t.reading||'')}</td></tr>
                    `).join('')}
                  </tbody>
                </table>
              ` : ''}
              ${m.grammarPoints && m.grammarPoints.length > 0 ? `
                <div class="grammar-list">
                  ${m.grammarPoints.map(gp => `
                    <div class="grammar-item">
                      <div class="grammar-head">
                        <strong>${esc(gp.pattern)}</strong>
                        ${gp.level ? `<span class="grammar-level">${esc(gp.level)}</span>` : ''}
                      </div>
                      <div class="grammar-detail">${esc(gp.explanation||'')}</div>
                      ${gp.comparison ? `<div class="grammar-compare">🔄 对比: ${esc(gp.comparison)}</div>` : ''}
                      ${gp.example ? `<div class="grammar-example">📎 例句: ${esc(gp.example)}</div>` : ''}
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>`;
    }

    // Notes section
    let noteHtml = '';
    if (session.note) {
      noteHtml = `
        <div class="section">
          <h2 class="section-title">📌 备注</h2>
          <div class="note-content">${esc(session.note)}</div>
        </div>`;
    }

    const printScript = forPdf ? `<script>window.onload=function(){setTimeout(function(){window.print();},500);};</script>` : '';

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(session.title)} - AI LingSnap</title>
<style>
  :root {
    --green: #2e7d32; --green-bg: #e8f5e9; --green-light: #c8e6c9;
    --blue: #1565c0; --blue-bg: #e3f2fd; --blue-light: #bbdefb;
    --gold: #f57f17; --gold-bg: #fff8e1;
    --gray: #666; --gray-light: #f5f5f5;
    --border: #e0e0e0;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans SC', 'Noto Sans JP', 'Noto Sans KR', sans-serif;
    font-size: 14px; line-height: 1.8; color: #333;
    max-width: 800px; margin: 0 auto; padding: 40px 32px;
    background: #fff;
  }

  /* Header */
  .header { text-align: center; padding-bottom: 24px; border-bottom: 2px solid #333; margin-bottom: 28px; }
  .header h1 { font-size: 24px; margin-bottom: 8px; }
  .header .meta { font-size: 12px; color: var(--gray); }

  /* Section */
  .section { margin-bottom: 28px; }
  .section-title {
    font-size: 16px; font-weight: 700; padding-bottom: 8px;
    border-bottom: 1px solid var(--border); margin-bottom: 14px;
  }

  /* Cards */
  .card {
    border-radius: 8px; padding: 14px 16px; margin-bottom: 10px;
    border-left: 4px solid;
  }
  .card.vocab { border-left-color: var(--green); background: var(--green-bg); }
  .card.sentence { border-left-color: var(--blue); background: var(--blue-bg); }
  .card-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
  .card-type {
    font-size: 10px; padding: 2px 8px; border-radius: 3px;
    font-weight: 600; white-space: nowrap;
  }
  .vocab-type { background: var(--green); color: #fff; }
  .sentence-type { background: var(--blue); color: #fff; }
  .card-text { font-size: 16px; font-weight: 600; }
  .translation { font-size: 14px; color: var(--green); margin-bottom: 8px; }
  .info-table { width: 100%; font-size: 13px; }
  .info-table td { padding: 3px 8px; }
  .info-table .label { color: var(--gray); width: 60px; white-space: nowrap; }

  /* Token table */
  .token-table {
    width: 100%; border-collapse: collapse; margin: 8px 0;
    font-size: 12px;
  }
  .token-table th {
    background: var(--blue); color: #fff; padding: 6px 10px;
    text-align: left; font-weight: 500; font-size: 11px;
  }
  .token-table td { padding: 5px 10px; border-bottom: 1px solid var(--blue-light); }
  .token-table tr:last-child td { border-bottom: none; }

  /* Grammar */
  .grammar-list { margin-top: 8px; }
  .grammar-item {
    background: #fff; border-radius: 6px; padding: 10px 14px;
    margin-bottom: 6px; border: 1px solid var(--border);
  }
  .grammar-head { margin-bottom: 4px; }
  .grammar-level {
    font-size: 10px; background: var(--gold); color: #fff;
    padding: 1px 6px; border-radius: 3px; margin-left: 6px;
  }
  .grammar-detail { font-size: 12px; color: #555; }
  .grammar-compare { font-size: 11px; color: var(--gray); margin-top: 4px; }
  .grammar-example { font-size: 12px; color: var(--green); margin-top: 4px; }

  /* Note */
  .note-content {
    background: var(--gray-light); border-radius: 8px;
    padding: 14px 16px; font-size: 13px; white-space: pre-wrap;
  }

  /* Footer */
  .footer { text-align: center; margin-top: 32px; padding-top: 16px; border-top: 1px solid var(--border); }
  .footer p { font-size: 11px; color: var(--gray); }

  /* Print styles */
  @media print {
    body { padding: 20px 0; font-size: 12px; }
    .card { break-inside: avoid; }
    .grammar-item { break-inside: avoid; }
    @page { margin: 1.5cm; }
  }
</style>
</head>
<body>

  <div class="header">
    <h1>${esc(session.title)}</h1>
    <div class="meta">${date} · ${langLabel} · 来源: ${esc(session.sourceUrl||'未知')}</div>
  </div>

  ${vocabHtml}
  ${sentenceHtml}
  ${noteHtml}

  <div class="footer">
    <p>由 AI LingSnap 导出 · ${date}</p>
  </div>

  ${printScript}
</body>
</html>`;
  },

  /**
   * Convert string content to a base64 data URL (works in Service Worker)
   * @param {string} content
   * @param {string} mimeType
   * @returns {string} data URL
   */
  _toDataUrl(content, mimeType) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(content);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);
    return `data:${mimeType};charset=utf-8;base64,${base64}`;
  },

  /**
   * Download session in specified format
   * @param {Session} session
   * @param {'md'|'txt'|'doc'|'pdf'} format
   * @returns {Promise<{ok: boolean, error?: string}>}
   */
  async download(session, format) {
    const safeName = session.title.replace(/[\\/:*?"<>|]/g, '_');

    switch (format) {
      case 'md': {
        const content = this.generateMarkdown(session);
        const url = this._toDataUrl(content, 'text/markdown');
        await chrome.downloads.download({
          url,
          filename: `${safeName}.md`,
          saveAs: true
        });
        return { ok: true };
      }

      case 'txt': {
        const content = this.generateTxt(session);
        const url = this._toDataUrl(content, 'text/plain');
        await chrome.downloads.download({
          url,
          filename: `${safeName}.txt`,
          saveAs: true
        });
        return { ok: true };
      }

      case 'doc': {
        // Word opens HTML files saved as .doc natively
        const html = this.generateHtml(session, false);
        const url = this._toDataUrl(html, 'application/msword');
        await chrome.downloads.download({
          url,
          filename: `${safeName}.doc`,
          saveAs: true
        });
        return { ok: true };
      }

      case 'pdf': {
        // Generate HTML with auto-print → user saves as PDF via browser print dialog
        const html = this.generateHtml(session, true);
        const url = this._toDataUrl(html, 'text/html');
        // Open in new tab — auto-print triggers on load
        await chrome.tabs.create({ url });
        return { ok: true };
      }

      default:
        return { error: `Unsupported format: ${format}` };
    }
  }
};
