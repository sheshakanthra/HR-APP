import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

// Tailwind's reset strips list, table and link styling, so it is restored here.
const heading: Components["h2"] = ({ children }) => (
  <h3 className="mb-1.5 mt-5 font-semibold text-fg first:mt-0">{children}</h3>
);

const components: Components = {
  p: ({ children }) => <p className="my-3 first:mt-0 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-fg">{children}</strong>,
  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-1.5 pl-5 marker:text-muted">{children}</ul>
  ),
  ol: ({ children, start }) => (
    <ol start={start} className="my-3 list-decimal space-y-1.5 pl-5 marker:text-muted">
      {children}
    </ol>
  ),
  h1: heading,
  h2: heading,
  h3: heading,
  h4: heading,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-2 border-border-strong pl-4">{children}</blockquote>
  ),
  code: ({ children }) => <code className="rounded bg-surface-3 px-1.5 py-0.5">{children}</code>,
  hr: () => <hr className="my-5 border-border" />,
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-left">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-border-strong py-2 pr-5 font-semibold text-fg">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-b border-border py-2 pr-5 align-top tabular-nums">{children}</td>
  ),
};

export default function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} disallowedElements={["img"]}>
      {children}
    </ReactMarkdown>
  );
}
