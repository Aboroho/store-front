/**
 * JSON-LD data block.
 *
 * These are non-executable `<script type="application/ld+json">` blocks: search
 * engines read them from the HTML source and browsers do not execute them, so they do
 * not require a CSP script nonce. Values are JSON-encoded and `<` is escaped to keep
 * the block from being closed early.
 */
export function JsonLdScript({ data }: { data: Record<string, unknown> | Array<Record<string, unknown>> }) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
