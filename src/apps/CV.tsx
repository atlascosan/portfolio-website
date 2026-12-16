import { useLocale } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask, TextLayer } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { usePortfolio } from '../data/localizedPortfolio';
import Icon from '../components/Icon';
import './CV.css';

type PDFLibrary = typeof import('pdfjs-dist');
type DocumentState = { pdf: PDFDocumentProxy; library: PDFLibrary };
type PageLink = {url: string; x: number; y: number; width: number; height: number};

function Page({document, number, width, zoom}: {document: DocumentState; number: number; width: number; zoom: number}) {
  const { t } = useLocale();
  const frame = useRef<HTMLDivElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const textHost = useRef<HTMLDivElement>(null);
  const [rendering, setRendering] = useState(true);
  const [error, setError] = useState(false);
  const [links, setLinks] = useState<PageLink[]>([]);

  useEffect(() => {
    let cancelled = false;
    let render: RenderTask | undefined;
    let text: TextLayer | undefined;
    setRendering(true); setError(false); setLinks([]);
    async function draw() {
      try {
        const page = await document.pdf.getPage(number);
        if (cancelled || !frame.current || !canvasHost.current || !textHost.current) return;
        const natural = page.getViewport({scale: 1});
        const viewport = page.getViewport({scale: width / natural.width * zoom});
        const density = Math.min(window.devicePixelRatio || 1, 2);
        // A fresh canvas prevents a cancelled resize render from sharing its surface.
        const canvas = window.document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        canvas.width = Math.ceil(viewport.width * density);
        canvas.height = Math.ceil(viewport.height * density);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        frame.current.style.width = `${viewport.width}px`;
        frame.current.style.height = `${viewport.height}px`;
        frame.current.style.setProperty('--total-scale-factor', String(viewport.scale));
        canvasHost.current.replaceChildren(canvas);
        textHost.current.replaceChildren();
        render = page.render({canvas, viewport, transform: [density, 0, 0, density, 0, 0]});
        await render.promise;
        if (cancelled) return;
        text = new document.library.TextLayer({textContentSource: page.streamTextContent(), container: textHost.current, viewport});
        await text.render();
        const annotations = await page.getAnnotations();
        if (!cancelled) {
          setLinks(annotations.flatMap(annotation => {
            if (annotation.subtype !== 'Link' || typeof annotation.url !== 'string' || !/^(https?:|mailto:|tel:)/i.test(annotation.url) || !Array.isArray(annotation.rect)) return [];
            const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(annotation.rect);
            return [{url: annotation.url, x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1)}];
          }));
          setRendering(false);
        }
      } catch {
        if (!cancelled) {setError(true); setRendering(false);}
      }
    }
    void draw();
    return () => {cancelled = true; render?.cancel(); text?.cancel();};
  }, [document, number, width, zoom]);

  return <section className="cv-page-section" aria-label={t('CV page {page}', { page: number })}>
    <div className="cv-page" ref={frame} aria-busy={rendering}>
      <div ref={canvasHost}/><div ref={textHost} className="cv-text-layer"/>
      {links.map((link, index) => <a className="cv-document-link" key={index} href={link.url} aria-label={t('Open {name}', { name: link.url })} title={link.url} target="_blank" rel="noreferrer" style={{left: link.x, top: link.y, width: link.width, height: link.height}}/>)}
      {rendering && <p className="cv-page-notice" role="status">{t('Rendering page {page}…', { page: number })}</p>}
      {error && <p className="cv-page-notice" role="alert">{t("This page could not be displayed. Please download the PDF.")}</p>}
    </div>
    <span className="cv-page-caption">{t('Page {page} of {total}', { page: number, total: document.pdf.numPages })}</span>
  </section>;
}

export default function CV() {
  const { t } = useLocale();
  const { profile: { cv } } = usePortfolio();
  const [document, setDocument] = useState<DocumentState | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(600);
  const scroll = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let task: PDFDocumentLoadingTask | undefined;
    setDocument(null); setError(false);
    async function load() {
      try {
        // Load the renderer and its local worker only when the CV window opens.
        const library = await import('pdfjs-dist');
        if (cancelled) return;
        library.GlobalWorkerOptions.workerSrc = workerUrl;
        task = library.getDocument({url: cv, isEvalSupported: false});
        const pdf = await task.promise;
        if (!cancelled) setDocument({pdf, library});
      } catch {if (!cancelled) setError(true);}
    }
    void load();
    return () => {cancelled = true; void task?.destroy().catch(() => {});};
  }, [attempt, cv]);

  useEffect(() => {
    const element = scroll.current;
    if (!element) return;
    let timer = 0;
    const observer = new ResizeObserver(() => {
      // Re-rasterising every page on each pixel of a resize drag would stutter,
      // so wait for the size to settle. A hidden (minimised) window keeps its width.
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (element.clientWidth > 0) setWidth(Math.max(200, element.clientWidth - 32));
      }, 120);
    });
    observer.observe(element);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return <div className="cv-view">
    <div className="cv-toolbar"><Icon name="document" size={32}/><div><strong>{t("Atlas Deha Coşan — CV")}</strong><span>{t("September 2026 · PDF document")}</span></div><a className="xp-button is-default" href={cv} download>{t("Download CV")}</a></div>
    <div className="cv-reader-toolbar" aria-label={t("PDF view controls")}>
      <button className="xp-button" aria-label={t("Zoom out")} disabled={zoom <= .75 || !document} onClick={() => setZoom(z => Math.max(.75, z - .25))}>−</button>
      <span aria-live="polite">{Math.round(zoom * 100)}%</span>
      <button className="xp-button" aria-label={t("Zoom in")} disabled={zoom >= 2 || !document} onClick={() => setZoom(z => Math.min(2, z + .25))}>+</button>
      <button className="xp-button" disabled={!document} onClick={() => setZoom(1)}>{t("Fit width")}</button>
      <span className="cv-page-count">{document ? t(document.pdf.numPages === 1 ? '{count} page' : '{count} pages', { count: document.pdf.numPages }) : 'PDF'}</span>
    </div>
    <div className="cv-pages" ref={scroll} tabIndex={0} aria-label={t("CV document")}>
      {!document && !error && <p className="cv-loading" role="status">{t("Opening your copy of my CV…")}</p>}
      {error && <div className="cv-fallback" role="alert"><Icon name="document" size={48}/><h2>{t("The preview could not open.")}</h2><p>{t("You can download the CV or try the preview again.")}</p><button className="xp-button" onClick={() => setAttempt(a => a + 1)}>{t("Try again")}</button><a className="xp-button is-default" href={cv} download>{t("Download PDF")}</a></div>}
      {document && Array.from({length: document.pdf.numPages}, (_, index) => <Page key={`${attempt}-${index}`} document={document} number={index + 1} width={width} zoom={zoom}/>)}
    </div>
    <a className="cv-open-link" href={cv} target="_blank" rel="noreferrer">{t("Open PDF in a separate tab ↗")}</a>
  </div>;
}
