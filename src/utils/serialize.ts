import Quill from 'quill';
import type { Blot } from 'parchment';

const { ParentBlot, TextBlot } = Quill.import('parchment') as typeof import('parchment');

const VOID_TAGS = new Set(['col', 'br', 'img', 'hr']);

function hasHtml(blot: Blot): blot is Blot & { html(index: number, length: number): string } {
  return typeof (blot as Blot & { html?: unknown }).html === 'function';
}

/**
 * Serializes a blot from the blot tree. A blot that defines html() serializes itself (the table blots
 * do so through serializeElement), so embeds inside cells keep their canonical form.
 */
function serializeBlot(blot: Blot, inCell = false): string {
  if (hasHtml(blot)) return blot.html(0, blot.length());
  if (blot instanceof TextBlot) return escapeText(blot.value());
  if (blot instanceof ParentBlot) return serializeElement(blot, inCell);
  return blot.domNode instanceof Element ? blot.domNode.outerHTML : '';
}

/**
 * Writes the blot's own element and its children, with editor-only classes and (inside cells)
 * data attributes removed.
 */
function serializeElement(blot: InstanceType<typeof ParentBlot>, inCell = false): string {
  const el = blot.domNode as Element;
  const tag = el.tagName.toLowerCase();
  const open = openTag(el, tag, inCell);
  if (VOID_TAGS.has(tag)) return open;
  let inner = '';
  blot.children.forEach(child => (inner += serializeBlot(child, inCell)));
  return `${open}${inner}</${tag}>`;
}

function openTag(el: Element, tag: string, inCell: boolean): string {
  const align = Array.from(el.classList)
    .find(c => c.startsWith('ql-align-'))
    ?.slice('ql-align-'.length);
  let attrs = '';
  let hasStyle = false;
  for (const { name, value } of Array.from(el.attributes)) {
    if (name === 'class') {
      const kept = Array.from(el.classList).filter(
        c => !c.startsWith('ql-') && !c.startsWith('table-list')
      );
      if (kept.length) attrs += ` class="${escapeAttr(kept.join(' '))}"`;
    } else if (inCell && name.startsWith('data-') && name !== 'data-list') {
      continue;
    } else if (name === 'style' && align) {
      hasStyle = true;
      const base = value.replace(/text-align:\s*[^;]+;?/g, '').trim();
      const style = base ? `${base}; text-align: ${align}` : `text-align: ${align}`;
      attrs += ` style="${escapeAttr(style)}"`;
    } else {
      attrs += ` ${name}="${escapeAttr(value)}"`;
    }
  }
  if (align && !hasStyle) attrs += ` style="text-align: ${align}"`;
  return `<${tag}${attrs}>`;
}

function escapeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/ /g, '&nbsp;');
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/ /g, '&nbsp;');
}

export { serializeElement };
