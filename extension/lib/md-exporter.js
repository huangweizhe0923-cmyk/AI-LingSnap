// md-exporter.js — Generate Markdown from session modules
'use strict';

const MDExporter = {
  /**
   * Generate Markdown string from a session
   * @param {Session} session
   * @returns {string}
   */
  generate(session) {
    const lines = [];
    const date = new Date(session.updatedAt).toISOString().split('T')[0];

    // Title
    lines.push(`# ${session.title}`);
    lines.push('');
    lines.push(`${date} | 来源: ${session.sourceUrl || '未知'}`);
    lines.push('');

    // Vocab section
    const vocabModules = session.modules.filter(m => m.type === 'vocab');
    if (vocabModules.length > 0) {
      lines.push('## 词汇');
      lines.push('');
      for (const m of vocabModules) {
        lines.push(`### ${m.text}`);
        lines.push(`- **翻译**: ${m.translation}`);
        if (m.reading) lines.push(`- **读音**: ${m.reading}`);
        if (m.pos) lines.push(`- **词性**: ${m.pos}`);
        lines.push(`- **来源**: ${m.sourceUrl}`);
        lines.push('');
      }
    }

    // Sentence section
    const sentenceModules = session.modules.filter(m => m.type === 'sentence');
    if (sentenceModules.length > 0) {
      lines.push('## 句子分析');
      lines.push('');
      for (const m of sentenceModules) {
        lines.push(`### ${m.text}`);
        lines.push(`- **翻译**: ${m.translation}`);
        if (m.tokens.length > 0) {
          lines.push('- **词汇分解**:');
          for (const t of m.tokens) {
            lines.push(`  - ${t.text} (${t.pos}${t.reading ? ', ' + t.reading : ''})`);
          }
        }
        if (m.grammarPoints.length > 0) {
          lines.push('- **语法点**:');
          for (const gp of m.grammarPoints) {
            lines.push(`  - ${gp.pattern}${gp.level ? ' (' + gp.level + ')' : ''}: ${gp.explanation}`);
          }
        }
        lines.push(`- **来源**: ${m.sourceUrl}`);
        lines.push('');
      }
    }

    // User note
    if (session.note) {
      lines.push('## 备注');
      lines.push('');
      lines.push(session.note);
      lines.push('');
    }

    return lines.join('\n');
  },

  /**
   * Download as .md file
   * @param {Session} session
   * @returns {Promise<void>}
   */
  async download(session) {
    const markdown = this.generate(session);
    const filename = `${session.title.replace(/[\\/:*?"<>|]/g, '_')}.md`;

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    return chrome.downloads.download({
      url,
      filename,
      saveAs: true
    });
  },

  /**
   * Open in Obsidian via URI protocol
   * @param {Session} session
   * @param {string} vaultName - Obsidian vault name
   */
  openInObsidian(session, vaultName) {
    const markdown = this.generate(session);
    const filename = encodeURIComponent(session.title);
    const content = encodeURIComponent(markdown);
    const uri = `obsidian://new?vault=${encodeURIComponent(vaultName)}&name=${filename}&content=${content}`;
    window.open(uri, '_blank');
  }
};
