import { useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { cls } from '../lib/format';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const A4_RATIO = 1.414;
/** 页数超过这个数量时，滚出视野的页面会释放画布以节省内存 */
const RELEASE_THRESHOLD = 30;

function PdfPage({ doc, index, defaultRatio }: { doc: PDFDocumentProxy; index: number; defaultRatio: number }) {
  const holderRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const [near, setNear] = useState(false);
  const [width, setWidth] = useState(0);
  const [ratio, setRatio] = useState(defaultRatio);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const holder = holderRef.current!;
    const io = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '900px 0px' });
    io.observe(holder);
    let timer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setWidth(Math.round(holder.clientWidth)), 120);
    });
    ro.observe(holder);
    setWidth(Math.round(holder.clientWidth));
    return () => {
      io.disconnect();
      ro.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!;
    if (!near) {
      if (doc.numPages > RELEASE_THRESHOLD) {
        canvas.width = 0;
        canvas.height = 0;
        setPainted(false);
      }
      return;
    }
    if (!width) return;
    let cancelled = false;
    let task: RenderTask | null = null;
    // 同一张画布不能同时进行两次渲染，这里排队执行
    chainRef.current = chainRef.current
      .catch(() => undefined)
      .then(async () => {
        if (cancelled) return;
        const page = await doc.getPage(index);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        setRatio(base.height / base.width);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: (width * dpr) / base.width });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        task = page.render({ canvas, viewport });
        await task.promise;
        if (!cancelled) setPainted(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [near, width, doc, index]);

  return (
    <div ref={holderRef} className={cls('pdf-page', painted && 'is-painted')} style={{ aspectRatio: `1 / ${ratio}` }}>
      <canvas ref={canvasRef} />
    </div>
  );
}

export default function PdfViewer({ url, onError }: { url: string; onError?: () => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(A4_RATIO);
  const errorRef = useRef(onError);
  errorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    setDoc(null);
    const task = pdfjs.getDocument({
      url,
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      wasmUrl: '/pdfjs/wasm/',
      iccUrl: '/pdfjs/iccs/',
      withCredentials: true,
    });
    task.promise
      .then(async (loaded) => {
        const first = await loaded.getPage(1);
        const viewport = first.getViewport({ scale: 1 });
        if (cancelled) return;
        setRatio(viewport.height / viewport.width);
        setDoc(loaded);
      })
      .catch(() => {
        if (!cancelled) errorRef.current?.();
      });
    return () => {
      cancelled = true;
      task.destroy();
    };
  }, [url]);

  if (!doc) {
    return (
      <div className="pdf">
        <PageSkeleton />
      </div>
    );
  }
  return (
    <div className="pdf">
      {Array.from({ length: doc.numPages }, (_, i) => (
        <PdfPage key={i} doc={doc} index={i + 1} defaultRatio={ratio} />
      ))}
    </div>
  );
}

export function PageSkeleton({ caption }: { caption?: string }) {
  return (
    <div className="pdf-page page-skeleton" style={{ aspectRatio: `1 / ${A4_RATIO}` }}>
      <div className="page-skeleton-lines">
        <span className="sk" style={{ width: '46%', height: 22 }} />
        {[92, 100, 96, 88, 100, 72, 0, 94, 100, 90, 97, 60].map((w, i) => (
          <span key={i} className="sk" style={{ width: `${w}%`, height: 12, visibility: w ? 'visible' : 'hidden' }} />
        ))}
      </div>
      {caption && <span className="page-skeleton-caption">{caption}</span>}
    </div>
  );
}
