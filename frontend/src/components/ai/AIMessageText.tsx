import React from 'react';

/** **bold**, *italic*, `code` and [text](link) inside one line. Links show their text only. */
const inline = (text: string): React.ReactNode[] =>
  text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|(?<![*\w])\*[^*\s][^*]*\*(?![*\w]))/g)
    .map((part, i) => {
      if (/^(\*\*|__)[\s\S]+\1$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (/^`[^`]+`$/.test(part)) return <span key={i} className="font-medium">{part.slice(1, -1)}</span>;
      if (/^\*[^*]+\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
      return part;
    });

const cells = (row: string) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

/**
 * Shows an AI answer as formatted text. The model replies in Markdown, and printing that as is
 * put raw symbols (**, ###, |---|) on screen that look like code to the user.
 */
const AIMessageText: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n').filter((l) => !/^\s*```/.test(l));
  const out: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;

    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = [];
      for (; i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]); i++) {
        if (!/^[\s|:-]+$/.test(lines[i])) rows.push(cells(lines[i]));
      }
      i--;
      out.push(
        <div key={i} className="overflow-x-auto">
          <table className="text-xs">
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className="border-b border-theme">
                  {r.map((c, ci) => <td key={ci} className={`py-1 pr-3 align-top ${ri === 0 ? 'font-semibold' : ''}`}>{inline(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) continue; // horizontal rule
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
    const item = line.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)$/);
    if (heading) {
      out.push(<p key={i} className="font-semibold">{inline(heading[1].replace(/\*\*/g, ''))}</p>);
    } else if (item) {
      out.push(
        <div key={i} className="flex gap-2" style={{ paddingLeft: Math.min(item[1].length, 6) * 4 }}>
          <span className="flex-shrink-0">{/\d/.test(item[2]) ? item[2] : '•'}</span>
          <span className="min-w-0">{inline(item[3])}</span>
        </div>
      );
    } else {
      out.push(<p key={i}>{inline(line)}</p>);
    }
  }

  return <div className="text-sm leading-relaxed space-y-1.5 break-words">{out}</div>;
};

export default AIMessageText;
