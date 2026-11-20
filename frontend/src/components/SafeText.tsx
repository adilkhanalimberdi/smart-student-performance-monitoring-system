import type React from 'react';

/** **bold** spans inside one line, as text nodes and <strong>, never as HTML. */
function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>
      : <span key={index}>{part}</span>
  );
}

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;

/**
 * Model answers as plain text with a tiny markdown subset: paragraphs, bullet and numbered lists, bold (S2: no
 * dangerouslySetInnerHTML, so nothing the model writes can become markup).
 */
export function SafeText({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/).map(block => block.trim()).filter(Boolean);
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block, index) => {
        const lines = block.split('\n').map(line => line.trimEnd()).filter(Boolean);
        if (lines.every(line => BULLET.test(line))) {
          return <ul key={index} className="m-0 pl-5 list-disc">{lines.map((line, i) => <li key={i}>{inline(line.replace(BULLET, ''))}</li>)}</ul>;
        }
        if (lines.every(line => NUMBER.test(line))) {
          return <ol key={index} className="m-0 pl-5 list-decimal">{lines.map((line, i) => <li key={i}>{inline(line.replace(NUMBER, ''))}</li>)}</ol>;
        }
        return (
          <p key={index} className="m-0">
            {lines.map((line, i) => <span key={i}>{i > 0 && <br />}{inline(line)}</span>)}
          </p>
        );
      })}
    </div>
  );
}
