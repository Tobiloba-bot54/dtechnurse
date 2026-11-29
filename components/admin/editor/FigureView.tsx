'use client';

import { useCallback, useRef, useState } from 'react';
import { NodeViewWrapper, NodeViewContent, type NodeViewProps } from '@tiptap/react';
import { AlignLeft, AlignCenter, AlignRight, Maximize2, GripVertical, Trash2 } from 'lucide-react';

const ALIGN_OPTIONS = [
  { value: 'left', icon: AlignLeft, title: 'Align left' },
  { value: 'center', icon: AlignCenter, title: 'Align center' },
  { value: 'right', icon: AlignRight, title: 'Align right' },
  { value: 'full', icon: Maximize2, title: 'Full width' },
] as const;

export function FigureView({ node, updateAttributes, selected, deleteNode }: NodeViewProps) {
  const { src, alt, width, align } = node.attrs;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [resizing, setResizing] = useState(false);

  const startResize = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setResizing(true);
      const startX = e.clientX;
      const startWidth = width;
      const parentWidth = wrapperRef.current?.parentElement?.getBoundingClientRect().width ?? 600;

      function onMove(moveEvent: MouseEvent) {
        const deltaPx = moveEvent.clientX - startX;
        const deltaPercent = (deltaPx / parentWidth) * 100;
        const next = Math.min(100, Math.max(15, Math.round(startWidth + deltaPercent)));
        updateAttributes({ width: next });
      }
      function onUp() {
        setResizing(false);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [width, updateAttributes]
  );

  const justify = align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';
  const effectiveWidth = align === 'full' ? 100 : width;

  return (
    <NodeViewWrapper className="tiptap-figure-wrapper" ref={wrapperRef}>
      <div style={{ display: 'flex', justifyContent: align === 'full' ? undefined : justify }}>
        <div
          className={`tiptap-figure ${selected ? 'is-selected' : ''}`}
          style={{ width: `${effectiveWidth}%` }}
        >
          {/* Drag handle — the node itself is draggable (Figure.ts:
              draggable: true), this is just a visible, grabbable affordance
              for repositioning the image within the article. */}
          <div
            contentEditable={false}
            draggable
            className="tiptap-figure-drag-handle"
            title="Drag to reposition"
          >
            <GripVertical size={13} />
          </div>

          {/* Alignment + remove toolbar — shown on hover/select */}
          <div contentEditable={false} className="tiptap-figure-toolbar">
            {ALIGN_OPTIONS.map(({ value, icon: Icon, title }) => (
              <button
                key={value}
                type="button"
                title={title}
                onClick={() => updateAttributes({ align: value })}
                className={align === value ? 'is-active' : ''}
              >
                <Icon size={13} />
              </button>
            ))}
            <span className="tiptap-figure-toolbar-divider" />
            <button
              type="button"
              title="Remove image"
              className="tiptap-figure-remove"
              onClick={() => {
                if (window.confirm('Remove this image from the article?')) deleteNode();
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>

          <img src={src} alt={alt || ''} draggable={false} />

          {align !== 'full' && (
            <div
              onMouseDown={startResize}
              className={`tiptap-figure-resize-handle ${resizing ? 'is-resizing' : ''}`}
              title="Drag to resize"
            />
          )}

          <NodeViewContent as="figcaption" className="tiptap-figure-caption" data-placeholder="Add a caption…" />
        </div>
      </div>
    </NodeViewWrapper>
  );
}
