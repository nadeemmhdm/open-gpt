import React, { useMemo, useState } from 'react';
import 'katex/dist/katex.min.css';
import 'highlight.js/styles/github-dark-dimmed.css';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeKatex from 'rehype-katex';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import python from 'highlight.js/lib/languages/python';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import json from 'highlight.js/lib/languages/json';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';
import java from 'highlight.js/lib/languages/java';
import cpp from 'highlight.js/lib/languages/cpp';
import go from 'highlight.js/lib/languages/go';
import rust from 'highlight.js/lib/languages/rust';
import markdown from 'highlight.js/lib/languages/markdown';
import yaml from 'highlight.js/lib/languages/yaml';
import DOMPurify from 'dompurify';
import { sanitizeUrl } from '../services/sanitizer';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('jsx', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('ts', typescript);
hljs.registerLanguage('tsx', typescript);
hljs.registerLanguage('python', python);
hljs.registerLanguage('py', python);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('json', json);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('shell', bash);
hljs.registerLanguage('java', java);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('c', cpp);
hljs.registerLanguage('go', go);
hljs.registerLanguage('rust', rust);
hljs.registerLanguage('rs', rust);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('md', markdown);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('yml', yaml);

// Extended safe schema: allows underline <u>, <br>, and safe markdown/math classes,
// strips scripts, event handlers, iframes, styles, and external <img> tracking pixels.
const SANITIZE_SCHEMA = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []).filter((t) => t !== 'img'), 'u', 'sub', 'sup', 'mark', 'br'],
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https'],
  },
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-./, /^math-./]],
    span: [['className', /^katex/, /^math/]],
    div: [['className', /^katex/, /^math/]],
    a: ['href', 'title', 'target', 'rel'],
  },
};

interface CodeBlockProps {
  language: string;
  code: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const highlightedHtml = useMemo(() => {
    const safeCfg = { ALLOWED_TAGS: ['span'], ALLOWED_ATTR: ['class'] };
    try {
      if (language && hljs.getLanguage(language)) {
        return DOMPurify.sanitize(hljs.highlight(code, { language }).value, safeCfg);
      }
      return DOMPurify.sanitize(hljs.highlightAuto(code).value, safeCfg);
    } catch {
      return DOMPurify.sanitize(code.replace(/</g, '&lt;').replace(/>/g, '&gt;'), safeCfg);
    }
  }, [language, code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked fallback
    }
  };

  return (
    <div className="my-3.5 rounded-xl overflow-hidden border border-white/10 bg-[#1c2128] text-[#adbac7] shadow-[var(--shadow-sm)]">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#22272e] border-b border-white/8 text-xs">
        <span className="font-mono uppercase tracking-wider text-[11px] text-[#9aa5b1]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium text-[#d1d7e0] hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Copy code block"
        >
          <i className={`bx ${copied ? 'bx-check text-emerald-400' : 'bx-copy'} text-sm`} aria-hidden="true" />
          {copied ? 'Copied' : 'Copy code'}
        </button>
      </div>
      <div className="overflow-x-auto custom-scroll p-3.5 text-[13px] leading-relaxed font-mono">
        <pre className="m-0 bg-transparent p-0">
          <code
            className={`hljs ${language ? `language-${language}` : ''}`}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        </pre>
      </div>
    </div>
  );
};

interface MarkdownRendererProps {
  content: string;
  streaming?: boolean;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  streaming = false,
}) => {
  return (
    <div className={`og-prose ${streaming ? 'streaming-cursor' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          rehypeRaw,
          [rehypeSanitize, SANITIZE_SCHEMA],
          [rehypeKatex, { strict: false, throwOnError: false }],
        ]}
        components={{
          a: ({ href, children }) => {
            const safe = sanitizeUrl(href);
            if (!safe) return <span>{children}</span>;
            return (
              <a href={safe} target="_blank" rel="noopener noreferrer nofollow">
                {children}
                <i className="bx bx-link-external text-[0.8em] ml-0.5 opacity-75" aria-hidden="true" />
              </a>
            );
          },
          table: ({ children }) => (
            <div className="table-scroll custom-scroll">
              <table>{children}</table>
            </div>
          ),
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '');
            const rawText = String(children ?? '').replace(/\n$/, '');
            const isBlock = Boolean(match) || rawText.includes('\n');
            if (isBlock) {
              return <CodeBlock language={match?.[1] ?? ''} code={rawText} />;
            }
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
