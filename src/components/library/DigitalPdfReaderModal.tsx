import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  isPdfDigitalAsset,
  sanitizeDigitalAssetDownloadName,
} from '../../lib/digital-library';
import { formatFileSizeAr } from '../../lib/exam-documents';
import { downloadDigitalAssetBlob } from '../../services/api.service';
import type { DigitalAsset } from '../../types/domain';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface DigitalPdfReaderModalProps {
  asset: DigitalAsset;
  inlineUrl: string;
  downloadUrl: string;
  bearerToken?: string;
  onClose: () => void;
  onDownloaded?: () => void;
}

export function DigitalPdfReaderModal({
  asset,
  inlineUrl,
  downloadUrl,
  bearerToken,
  onClose,
  onDownloaded,
}: DigitalPdfReaderModalProps) {
  const modalBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasSurfaceRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const activeRenderPromiseRef = useRef<Promise<void> | null>(null);
  const objectBlobUrlRef = useRef<string | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [renderedSignature, setRenderedSignature] = useState<string>('');
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const isGoogleDrive = asset.sourceType === 'google_drive' && Boolean(asset.googleDriveEmbedUrl);
  const expectPdf = isPdfDigitalAsset(asset);

  // Close on Escape key and navigate pages with RTL Left/Right arrows
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
        return;
      }
      if (numPages > 1 && !isGoogleDrive && textPreview === null) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setPageNumber((p) => Math.min(numPages, p + 1));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setPageNumber((p) => Math.max(1, p - 1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, numPages, isGoogleDrive, textPreview]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Load PDF binary or text preview from protected endpoint
  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const cleanupPrevious = () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      if (loadingTask) {
        try {
          void loadingTask.destroy();
        } catch {
          // ignore
        }
        loadingTask = null;
      }
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup();
        pdfDocRef.current = null;
      }
      if (objectBlobUrlRef.current) {
        URL.revokeObjectURL(objectBlobUrlRef.current);
        objectBlobUrlRef.current = null;
      }
    };

    cleanupPrevious();
    setPdfDoc(null);
    setNumPages(0);
    setPageNumber(1);
    setRenderedSignature('');
    setTextPreview(null);
    setError(null);

    if (isGoogleDrive) {
      setLoading(false);
      return cleanupPrevious;
    }

    const loadBook = async () => {
      setLoading(true);
      try {
        const headers: Record<string, string> = {};
        if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;

        const res = await fetch(inlineUrl, { headers });
        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          throw new Error(errJson?.error || 'تعذر فتح الملف للقراءة.');
        }

        const contentType = (res.headers.get('Content-Type') ?? '').toLowerCase();
        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        const bytes = new Uint8Array(buffer);
        const hasPdfHeader =
          bytes.length >= 5 &&
          bytes[0] === 0x25 && // %
          bytes[1] === 0x50 && // P
          bytes[2] === 0x44 && // D
          bytes[3] === 0x46 && // F
          bytes[4] === 0x2d; // -

        if (hasPdfHeader || (expectPdf && contentType.includes('pdf'))) {
          const blob = new Blob([buffer], { type: 'application/pdf' });
          objectBlobUrlRef.current = URL.createObjectURL(blob);

          loadingTask = pdfjsLib.getDocument({ data: bytes });
          const pdf = await loadingTask.promise;
          if (cancelled) {
            void pdf.cleanup();
            return;
          }
          pdfDocRef.current = pdf;
          setPdfDoc(pdf);
          setNumPages(pdf.numPages);
          setPageNumber(1);
          return;
        }

        if (contentType.includes('text/') || !expectPdf) {
          const decoded = new TextDecoder('utf-8').decode(bytes);
          setTextPreview(decoded);
          return;
        }

        throw new Error('صيغة هذا الملف غير مدعومة للقراءة المباشرة. يمكنك تحميله مباشرة.');
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'تعذر عرض الكتاب داخل القارئ المدمج. يمكنك تحميل النسخة الأصلية مباشرة.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadBook();

    return () => {
      cancelled = true;
      cleanupPrevious();
    };
  }, [asset.id, inlineUrl, bearerToken, isGoogleDrive, expectPdf]);

  // Serialized page rendering on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdfDoc || !canvas || numPages <= 0) return;

    let cancelled = false;

    const renderPage = async () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
      if (activeRenderPromiseRef.current) {
        await activeRenderPromiseRef.current.catch(() => {});
      }
      if (cancelled) return;

      setRenderingPage(true);
      try {
        const safePage = Math.min(Math.max(1, pageNumber), pdfDoc.numPages);
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;

        const containerWidth = canvasSurfaceRef.current?.clientWidth
          ? Math.max(280, canvasSurfaceRef.current.clientWidth - 40)
          : 780;
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(1.4, containerWidth / baseViewport.width);
        const effectiveScale = Math.max(0.5, fitScale * zoom);
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);

        const viewport = page.getViewport({ scale: effectiveScale });
        canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
        canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
        const task = page.render({
          canvas,
          viewport,
          transform,
          background: '#ffffff',
        });
        renderTaskRef.current = task;
        activeRenderPromiseRef.current = task.promise;
        await task.promise;
        if (!cancelled) {
          setRenderedSignature(`${asset.id}:${safePage}:${Math.round(zoom * 100)}`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!cancelled && !msg.includes('Rendering cancelled')) {
          setError('تعذر رسم هذه الصفحة من ملف PDF.');
        }
      } finally {
        renderTaskRef.current = null;
        activeRenderPromiseRef.current = null;
        if (!cancelled) setRenderingPage(false);
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, asset.id, numPages, pageNumber, zoom]);

  const handleDownload = useCallback(async () => {
    setDownloading(true);
    try {
      const meaningfulName = sanitizeDigitalAssetDownloadName(
        asset.title,
        asset.storagePath,
        asset.fileType,
        asset.sourceType,
        asset.externalUrl,
      );
      await downloadDigitalAssetBlob(downloadUrl, {
        bearerToken,
        fallbackFileName: meaningfulName,
      });
      onDownloaded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنزيل الملف.');
    } finally {
      setDownloading(false);
    }
  }, [asset, downloadUrl, bearerToken, onDownloaded]);

  const handlePrint = useCallback(() => {
    const printUrl = objectBlobUrlRef.current;
    if (!printUrl) {
      window.print();
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.src = printUrl;
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        setTimeout(() => iframe.remove(), 1500);
      }
    };
    document.body.appendChild(iframe);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const el = modalBoxRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // ignore if sandbox restricts fullscreen
    }
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="digital-reader-title"
      className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalBoxRef}
        data-testid="digital-pdf-reader-modal"
        className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-[#006233] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="digital-reader-title"
                className="text-sm sm:text-base font-extrabold text-[#123B5D] truncate"
              >
                {asset.title}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {asset.targetRole}
                {asset.subject ? ` · ${asset.subject}` : ''}
                {asset.fileSizeBytes ? ` · ${formatFileSizeAr(asset.fileSizeBytes)}` : ''}
                {numPages > 0 || asset.pageCount ? ` · ${numPages || asset.pageCount} صفحات` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق القارئ"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="bg-slate-900 text-white px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {!isGoogleDrive && !textPreview && (
              <>
                <button
                  type="button"
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  disabled={pageNumber <= 1 || numPages === 0}
                  aria-label="الصفحة السابقة"
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <span
                  data-testid="digital-pdf-page-indicator"
                  className="px-2 text-xs font-medium tabular-nums whitespace-nowrap"
                >
                  {numPages > 0 ? `صفحة ${pageNumber} من ${numPages}` : 'جاري التحميل...'}
                </span>
                <button
                  type="button"
                  onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                  disabled={pageNumber >= numPages || numPages === 0}
                  aria-label="الصفحة التالية"
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
            {isGoogleDrive && (
              <span className="text-xs font-medium text-slate-200">قراءة عبر Google Drive</span>
            )}
            {textPreview !== null && (
              <span className="text-xs font-medium text-slate-200">قارئ النصوص المدمج</span>
            )}
          </div>

          {!isGoogleDrive && !textPreview && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                aria-label="تصغير الصفحة"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700"
              >
                <ZoomOut className="w-4 h-4" aria-hidden="true" />
              </button>
              <span
                data-testid="digital-pdf-zoom-indicator"
                className="px-2 text-xs font-mono tabular-nums min-w-[46px] text-center"
              >
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                aria-label="تكبير الصفحة"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700"
              >
                <ZoomIn className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label="إعادة ضبط التكبير"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 hidden sm:inline-flex"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            {!isGoogleDrive && !textPreview && (
              <button
                type="button"
                onClick={handlePrint}
                disabled={loading || Boolean(error)}
                aria-label="طباعة الكتاب"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium disabled:opacity-40 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">طباعة</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#006233] hover:bg-[#004d28] text-white text-xs font-bold disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{downloading ? 'جاري التحميل...' : 'تحميل PDF'}</span>
            </button>
          </div>
        </div>

        {/* Reading Surface */}
        <div
          ref={canvasSurfaceRef}
          className="flex-1 bg-slate-100 overflow-auto p-3 sm:p-5 flex justify-center items-start"
        >
          {error ? (
            <div className="max-w-md my-auto bg-white border border-amber-200 rounded-xl p-6 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-[#123B5D]">{error}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  تحميل الملف مباشرة
                </button>
                {asset.externalUrl && (
                  <a
                    href={asset.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 text-[#123B5D] text-xs font-bold rounded-lg hover:border-[#123B5D]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    فتح الرابط الخارجي
                  </a>
                )}
              </div>
            </div>
          ) : isGoogleDrive && asset.googleDriveEmbedUrl ? (
            <iframe
              title={asset.title}
              src={asset.googleDriveEmbedUrl}
              className="w-full h-full min-h-[460px] rounded-lg border border-slate-200 bg-white"
              allow="autoplay"
            />
          ) : textPreview !== null ? (
            <article className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl p-6 text-sm leading-8 text-slate-800 whitespace-pre-wrap">
              {textPreview}
            </article>
          ) : (
            <div className="relative flex flex-col items-center w-full">
              {(loading || (!renderedSignature && renderingPage)) && (
                <div className="py-16 text-sm font-medium text-slate-600">
                  جاري تجهيز صفحات الكتاب للقراءة...
                </div>
              )}
              <canvas
                ref={canvasRef}
                data-testid="digital-pdf-canvas"
                data-rendered={renderedSignature || undefined}
                className={`bg-white shadow-md rounded border border-slate-200 max-w-full ${
                  loading || numPages === 0 || !pdfDoc ? 'hidden' : 'block'
                }`}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
