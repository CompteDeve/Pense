"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { plainMath } from "@/lib/plain-math";

export function Markdown({ children }: { children: string }) {
  return (
    <div className="pensa-md" dir="auto">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {plainMath(children)}
      </ReactMarkdown>
    </div>
  );
}
