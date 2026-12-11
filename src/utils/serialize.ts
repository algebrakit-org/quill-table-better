import Quill from 'quill';

const { ParentBlot, TextBlot } = Quill.import('parchment') as any;

const VOID_TAGS = new Set(['col', 'br', 'img', 'hr']);

/**
 * Serializes a table subtree from the blot tree. Elements owned by the table module are written here,
 * with editor-only classes and (inside cells) data attributes removed. Any other blot that defines
 * html() serializes itself, so embeds inside cells keep their canonical form.
 */
function serializeBlot(blot: any, inCell = false): string {
  const name: string = blot.statics.blotName;
  if (name === 'table-temporary') return '';
  if (!name.startsWith('table-') && typeof blot.html === 'function') return blot.html(0, blot.length());
  if (blot instanceof TextBlot) return escapeText(blot.value());
  if (blot instanceof ParentBlot) {
    const cell = inCell || name === 'table-cell' || name === 'table-th';
    const tag = blot.domNode.tagName.toLowerCase();
    const open = openTag(blot.domNode, tag, cell);
    if (VOID_TAGS.has(tag)) return open;
    let inner = '';
    blot.children.forEach((child: any) => (inner += serializeBlot(child, cell)));
    return `${open}${inner}</${tag}>`;
  }
  return blot.domNode.outerHTML;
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

export { serializeBlot };
