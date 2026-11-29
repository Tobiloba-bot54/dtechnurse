import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { FigureView } from './FigureView';

export type FigureAlign = 'left' | 'center' | 'right' | 'full';

export interface FigureOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    figure: {
      insertFigure: (attrs: { src: string; alt?: string; caption?: string }) => ReturnType;
    };
  }
}

/**
 * A <figure><img/><figcaption/></figure> block node. Width (resize),
 * alignment and reordering (native HTML5 drag, via `draggable: true`
 * below) are handled directly on the node itself in the editor, instead
 * of the old approach of marking a paragraph and inserting adjacent raw
 * HTML — so moving or resizing an image is just dragging/clicking it,
 * not a separate "Move up/down" step.
 *
 * Serializes to plain <figure>/<figcaption>/<img> markup with
 * width/alignment expressed as inline `style` (width %, text-align) —
 * both already allowed by the server-side sanitizer in the articles API
 * routes (see "style" in allowedAttributes / allowedStyles there).
 */
export const Figure = Node.create<FigureOptions>({
  name: 'figure',
  group: 'block',
  content: 'inline*',
  atom: false,
  isolating: true,
  draggable: true,

  addOptions() {
    return { HTMLAttributes: {} };
  },

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: '' },
      width: { default: 60 }, // percent
      align: { default: 'center' as FigureAlign },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure',
        getAttrs: (element) => {
          if (typeof element === 'string') return {};
          const img = (element as HTMLElement).querySelector('img');
          const style = img?.getAttribute('style') ?? '';
          const widthMatch = /width:\s*(\d+)%/.exec(style);
          const alignMatch = /text-align:\s*(left|center|right)/.exec(
            (element as HTMLElement).getAttribute('style') ?? ''
          );
          return {
            src: img?.getAttribute('src') ?? null,
            alt: img?.getAttribute('alt') ?? '',
            width: widthMatch ? Number(widthMatch[1]) : 60,
            align: (element as HTMLElement).classList.contains('figure-full')
              ? 'full'
              : (alignMatch?.[1] ?? 'center'),
          };
        },
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { src, alt, width, align } = node.attrs;
    const figureStyle = align === 'full' ? '' : `text-align: ${align === 'left' ? 'left' : align === 'right' ? 'right' : 'center'}`;
    const imgWidth = align === 'full' ? 100 : width;

    return [
      'figure',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: align === 'full' ? 'figure-full' : undefined,
        style: figureStyle || undefined,
      }),
      [
        'img',
        {
          src,
          alt: alt || '',
          style: `width: ${imgWidth}%; max-width: 100%`,
          loading: 'lazy',
        },
      ],
      ['figcaption', 0],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(FigureView);
  },

  addCommands() {
    return {
      insertFigure:
        ({ src, alt = '', caption = '' }) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: { src, alt, width: 60, align: 'center' },
            content: caption ? [{ type: 'text', text: caption }] : [],
          }),
    };
  },
});
