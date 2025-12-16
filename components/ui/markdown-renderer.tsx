'use client';

import { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface MarkdownRendererProps {
  content: string;
}

const MarkdownRenderer = memo(({ content }: MarkdownRendererProps) => {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
        code({ node, inline, className, children, ...props }: any) {
          const match = /language-(\w+)/.exec(className || '');
          const isInline = inline || !match;

          if (isInline) {
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          }

          const codeString = String(children).replace(/\n$/, '');
          return (
            <div className="relative group my-4 rounded-lg overflow-hidden border border-zinc-800">
               <CodeBlockHeader code={codeString} language={match[1]} />
              <SyntaxHighlighter
                style={vscDarkPlus}
                language={match[1]}
                PreTag="div"
                className="!m-0 !p-4 !bg-zinc-950"
                showLineNumbers={true}
                {...props}
              >
                {codeString}
              </SyntaxHighlighter>
            </div>
          );
        },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});

MarkdownRenderer.displayName = 'MarkdownRenderer';

function CodeBlockHeader({ code, language }: { code: string; language: string }) {
  const [isCopied, setIsCopied] = useState(false);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 text-zinc-400 text-xs border-b border-zinc-800">
      <span className="font-mono">{language}</span>
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 hover:bg-zinc-800 hover:text-zinc-100"
        onClick={copyToClipboard}
        title="Copy code"
      >
        {isCopied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
      </Button>
    </div>
  );
}

export { MarkdownRenderer };
