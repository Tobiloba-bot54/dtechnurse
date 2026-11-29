'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from 'react';
import { useEditor, EditorContent, BubbleMenu, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import { Undo2, Redo2, ImagePlus } from 'lucide-react';
import { Figure } from './Figure';

interface TiptapEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  /** Uploads a file (e.g. to /api/admin/media) and resolves to its public URL, or null on failure. */
  uploadImage: (file: File) => Promise<string | null>;
}

/** Imperative handle so a caller (the media library panel in
 * article-editor.tsx) can insert an already-uploaded image at the
 * current cursor position without owning the editor instance itself. */
export interface TiptapEditorHandle {
  insertFigure: (src: string, alt?: string, caption?: string) => void;
}

/**
 * Rich WYSIWYG editor built on Tiptap (ProseMirror), replacing the old
 * raw contentEditable + document.execCommand editor. Images are a real
 * schema node (Figure) that ProseMirror manages the position of, so
 * inserting, dragging to reposition, resizing and aligning an image all
 * just work — including on mobile — instead of being hand-rolled with
 * the browser Selection/Range APIs.
 *
 * Security: as defense-in-depth, every HTML snapshot from onUpdate still
 * goes through the server's sanitizeHtml() on save (see the articles API
 * routes) — this component only constrains what nodes/marks CAN exist.
 */
export const TiptapEditor = forwardRef<TiptapEditorHandle, TiptapEditorProps>(function TiptapEditor(
  { value, onChange, placeholder = 'Start writing your article here…', uploadImage },
  ref
) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleUpload = useCallback(
    async (file: File): Promise<string | null> => {
      setUploadError(null);
      if (!file.type.startsWith('image/')) {
        setUploadError('Only image files can be inserted.');
        return null;
      }
      setUploading(true);
      try {
        return await uploadImage(file);
      } catch {
        setUploadError('Image upload failed. Check your connection.');
        return null;
      } finally {
        setUploading(false);
      }
    },
    [uploadImage]
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Placeholder.configure({ placeholder }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: 'noreferrer', target: '_blank' },
      }),
      Underline,
      Figure,
    ],
    content: value,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: { class: 'admin-rich-editor', 'aria-label': 'Article body editor' },
      handleDrop(view, event) {
        const file = event.dataTransfer?.files?.[0];
        if (!file || !file.type.startsWith('image/')) return false;
        event.preventDefault();
        handleUpload(file).then((url) => {
          if (!url || !editor) return;
          const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
          const pos = coords?.pos ?? view.state.selection.from;
          editor.chain().focus().insertContentAt(pos, { type: 'figure', attrs: { src: url } }).run();
        });
        return true;
      },
      handlePaste(_view, event) {
        const file = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
        if (!file) return false;
        event.preventDefault();
        handleUpload(file).then((url) => {
          if (!url || !editor) return;
          editor.chain().focus().insertFigure({ src: url }).run();
        });
        return true;
      },
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) editor.commands.setContent(value, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useImperativeHandle(
    ref,
    () => ({
      insertFigure: (src: string, alt = '', caption = '') => {
        editor?.chain().focus().insertFigure({ src, alt, caption }).run();
      },
    }),
    [editor]
  );

  if (!editor) return null;

  return (
    <div>
      <Toolbar
        editor={editor}
        onInsertImage={async (file) => {
          const url = await handleUpload(file);
          if (url) editor.chain().focus().insertFigure({ src: url }).run();
        }}
      />
      {uploadError && <p className="admin-status-message tiptap-upload-error" role="status">{uploadError}</p>}
      {uploading && <p className="admin-status-message" role="status">Uploading image…</p>}

      <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }}>
        <div className="tiptap-bubble-menu">
          <MarkButton editor={editor} mark="bold" label="B" />
          <MarkButton editor={editor} mark="italic" label="I" />
          <MarkButton editor={editor} mark="underline" label="U" />
          <button
            type="button"
            onClick={() => {
              const url = window.prompt('Enter a link URL', editor.getAttributes('link').href || '');
              if (url === null) return;
              if (url === '') { editor.chain().focus().unsetLink().run(); return; }
              if (/^https?:\/\//i.test(url)) editor.chain().focus().setLink({ href: url }).run();
            }}
            className={editor.isActive('link') ? 'is-active' : ''}
          >
            Link
          </button>
        </div>
      </BubbleMenu>

      <EditorContent editor={editor} />
    </div>
  );
});

function MarkButton({ editor, mark, label }: { editor: Editor; mark: 'bold' | 'italic' | 'underline'; label: string }) {
  const run = () => {
    if (mark === 'bold') editor.chain().focus().toggleBold().run();
    if (mark === 'italic') editor.chain().focus().toggleItalic().run();
    if (mark === 'underline') editor.chain().focus().toggleUnderline().run();
  };
  return (
    <button type="button" onClick={run} className={editor.isActive(mark) ? 'is-active' : ''}>
      {label}
    </button>
  );
}

function Toolbar({ editor, onInsertImage }: { editor: Editor; onInsertImage: (file: File) => void }) {
  const fileInputId = 'tiptap-image-input';
  return (
    <div className="admin-editor-toolbar" role="toolbar" aria-label="Article formatting">
      <button type="button" title="Undo" onClick={() => editor.chain().focus().undo().run()}><Undo2 size={13} /></button>
      <button type="button" title="Redo" onClick={() => editor.chain().focus().redo().run()}><Redo2 size={13} /></button>
      <button type="button" className={editor.isActive('bold') ? 'is-active' : ''} onClick={() => editor.chain().focus().toggleBold().run()}><b>B</b></button>
      <button type="button" className={editor.isActive('italic') ? 'is-active' : ''} onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></button>
      <button type="button" className={editor.isActive('underline') ? 'is-active' : ''} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></button>
      <button type="button" className={editor.isActive('heading', { level: 2 }) ? 'is-active' : ''} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</button>
      <button type="button" className={editor.isActive('heading', { level: 3 }) ? 'is-active' : ''} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</button>
      <button type="button" className={editor.isActive('bulletList') ? 'is-active' : ''} onClick={() => editor.chain().focus().toggleBulletList().run()}>• List</button>
      <button type="button" className={editor.isActive('orderedList') ? 'is-active' : ''} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1. List</button>
      <button
        type="button"
        onClick={() => {
          const url = window.prompt('Enter a link URL');
          if (url && /^https?:\/\//i.test(url)) editor.chain().focus().setLink({ href: url }).run();
        }}
      >
        Link
      </button>
      <button type="button" className={editor.isActive('blockquote') ? 'is-active' : ''} onClick={() => editor.chain().focus().toggleBlockquote().run()}>Quote</button>
      <label htmlFor={fileInputId} className="tiptap-image-button" title="Insert image">
        <ImagePlus size={14} /> Image
      </label>
      <input
        id={fileInputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onInsertImage(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
