import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  formatFileSizeAr,
  resolveExamAttachmentLinks,
  sanitizeDownloadFileName,
} from '../../lib/exam-documents';
import { triggerExamPdfDownload } from '../../services/api.service';
import {
  EXAM_ATTACHMENT_ROLE_LABELS,
  type ExamDocument,
  type ExamPdfAttachment,
} from '../../types/domain';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface IntegratedPdfViewerProps {
  examDoc: ExamDocument;
  initialAttachmentId?: string;
  bearerToken?: string;
  compactHeight?: boolean;
}

export function IntegratedPdfViewer({
  examDoc,
  initialAttachmentId,
  bearerToken,
  compactHeight = false,
}: IntegratedPdfViewerProps) {
  const attachments = useMemo(() => examDoc.attachments ?? [], [examDoc.attachments]);
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<string>(() => {
    if (initialAttachmentId && attachments.some((a) => a.id === initialAttachmentId)) {
      return initialAttachmentId;
    }
    return (
      attachments.find((a) => a.role === 'question_paper' && a.isAvailable)?.id ??
      attachments[0]?.id ??
      ''
    );
  });

  useEffect(() => {
    if (initialAttachmentId && attachments.some((a) => a.id === initialAttachmentId)) {
      setSelectedAttachmentId(initialAttachmentId);
      return;
    }
    setSelectedAttachmentId((prev) =>
      attachments.some((a) => a.id === prev)
        ? prev
        : attachments.find((a) => a.role === 'question_paper' && a.isAvailable)?.id ??
          attachments[0]?.id ??
          '',
    );
  }, [examDoc.id, initialAttachmentId, attachments]);

  const activeAttachment: ExamPdfAttachment | undefined = useMemo(
    () => attachments.find((a) => a.id === selectedAttachmentId) ?? attachments[0],
    [attachments, selectedAttachmentId],
  );

  const links = useMemo(() => {
    if (!activeAttachment) return null;
    return resolveExamAttachmentLinks(examDoc.id, activeAttachment);
  }, [examDoc.id, activeAttachment]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const activeRenderPromiseRef = useRef<Promise<void> | null>(null);
  const objectBlobUrlRef = useRef<string | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1);
  const [loadingPdf, setLoadingPdf] = useState<boolean>(false);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [renderedSignature, setRenderedSignature] = useState<string>('');
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [printing, setPrinting] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Track browser fullscreen transitions cleanly
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const activeAttachmentId = activeAttachment?.id ?? '';
  const activeSourceType = activeAttachment?.sourceType ?? 'local';
  const activeLocationKey =
    activeAttachment?.storagePath ?? activeAttachment?.externalUrl ?? '';
  const isAvailable = Boolean(links?.isAvailable);
  const isGoogleDrive = Boolean(links?.isGoogleDrive);
  const previewEndpoint = links?.previewEndpoint ?? '';
  const directExternalDownloadUrl = links?.directExternalDownloadUrl ?? '';

  // Load PDF binary via fetch -> pdfjs-dist whenever active attachment changes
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
    setPdfError(null);

    if (!activeAttachmentId) return cleanupPrevious;

    if (!isAvailable) {
      setPdfError('ملف PDF هذا غير متوفر حالياً للمعاينة أو التحميل.');
      return cleanupPrevious;
    }

    // Google Drive attachments render via Drive /preview iframe
    if (isGoogleDrive) {
      return cleanupPrevious;
    }

    const loadPdf = async () => {
      setLoadingPdf(true);
      try {
        const headers: Record<string, string> = {};
        if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
        const fetchTarget =
          activeSourceType === 'external_url' && directExternalDownloadUrl
            ? directExternalDownloadUrl
            : previewEndpoint;

        const res = await fetch(fetchTarget, { headers });
        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          throw new Error(errJson?.error || 'تعذر تحميل ملف PDF للمعاينة.');
        }

        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        const blob = new Blob([buffer], { type: 'application/pdf' });
        objectBlobUrlRef.current = URL.createObjectURL(blob);

        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const pdf = await loadingTask.promise;
        if (cancelled) {
          void pdf.cleanup();
          return;
        }
        pdfDocRef.current = pdf;
        setPdfDoc(pdf);
        setNumPages(pdf.numPages);
        setPageNumber(1);
      } catch (err) {
        if (!cancelled) {
          setPdfError(
            err instanceof Error
              ? err.message
              : 'تعذر عرض الملف داخل المعاين المدمج. يمكنك تحميل النسخة الأصلية مباشرة.',
          );
        }
      } finally {
        if (!cancelled) setLoadingPdf(false);
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
      cleanupPrevious();
    };
  }, [
    examDoc.id,
    activeAttachmentId,
    activeSourceType,
    activeLocationKey,
    isAvailable,
    isGoogleDrive,
    previewEndpoint,
    directExternalDownloadUrl,
    bearerToken,
  ]);

  // Render active page on canvas whenever pdfDoc, pageNumber, or zoom changes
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

        const containerWidth = containerRef.current?.clientWidth
          ? Math.max(280, containerRef.current.clientWidth - 40)
          : 780;
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(1.35, containerWidth / baseViewport.width);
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
          setRenderedSignature(`${activeAttachmentId}:${safePage}:${Math.round(zoom * 100)}`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!cancelled && !msg.includes('Rendering cancelled')) {
          setPdfError('تعذر رسم هذه الصفحة من ملف PDF.');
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
  }, [pdfDoc, activeAttachmentId, numPages, pageNumber, zoom]);

  const handleDownload = useCallback(async () => {
    if (!activeAttachment || !links || !links.isAvailable) return;
    setDownloading(true);
    try {
      const meaningfulName = sanitizeDownloadFileName(
        examDoc.title,
        activeAttachment.role,
        activeAttachment.fileName,
      );
      await triggerExamPdfDownload(links.downloadEndpoint, {
        bearerToken,
        fallbackFileName: meaningfulName,
        directExternalUrl: links.isGoogleDrive ? links.directExternalDownloadUrl : null,
      });
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'تعذر تنزيل الملف.');
    } finally {
      setDownloading(false);
    }
  }, [activeAttachment, links, examDoc.title, bearerToken]);

  const handlePrint = useCallback(() => {
    if (!activeAttachment || !links || !links.isAvailable) return;
    setPrinting(true);
    const printUrl = objectBlobUrlRef.current || links.previewEndpoint;

    if (links.isGoogleDrive && links.googleDriveEmbedUrl) {
      const frame = containerRef.current?.querySelector('iframe');
      try {
        frame?.contentWindow?.print();
      } catch {
        window.print();
      }
      setPrinting(false);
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

    const cleanup = () => {
      setTimeout(() => {
        iframe.remove();
        setPrinting(false);
      }, 1500);
    };

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        cleanup();
      }
    };

    document.body.appendChild(iframe);
  }, [activeAttachment, links]);

  const handleToggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside nested sandbox iframes
    }
  }, []);

  if (attachments.length === 0) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
        لا توجد مرفقات PDF متاحة لهذه الوثيقة حالياً.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="integrated-pdf-viewer"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
    >
      {/* Document Attachment Switcher (Question Paper / Model Answer / Supplements) */}
      {attachments.length > 1 && (
        <div
          role="tablist"
          aria-label="ملفات الامتحان المرفقة"
          className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-2"
        >
          {attachments.map((att) => {
            const isActive = att.id === activeAttachment?.id;
            const isAnswer = att.role === 'model_answer';
            return (
              <button
                key={att.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedAttachmentId(att.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  isActive
                    ? isAnswer
                      ? 'bg-[#006233] text-white'
                      : 'bg-[#123B5D] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-400'
                }`}
              >
                {isAnswer ? (
                  <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{att.title || EXAM_ATTACHMENT_ROLE_LABELS[att.role]}</span>
                {att.fileSizeBytes ? (
                  <span className="opacity-80 font-normal tabular-nums">
                    ({formatFileSizeAr(att.fileSizeBytes)})
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {/* Viewer Toolbar */}
      <div className="bg-slate-900 text-white px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        {/* Page Navigation */}
        <div className="flex items-center gap-1.5">
          {!links?.isGoogleDrive && (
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
                data-testid="pdf-page-indicator"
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
          {links?.isGoogleDrive && (
            <span className="text-xs font-medium text-slate-200">معاينة عبر Google Drive</span>
          )}
        </div>

        {/* Zoom Controls */}
        {!links?.isGoogleDrive && (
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
              data-testid="pdf-zoom-indicator"
              className="px-2 text-xs font-mono tabular-nums min-w-[48px] text-center"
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

        {/* Print, Fullscreen, and Download Original */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrint}
            disabled={!links?.isAvailable || printing}
            aria-label="طباعة ملف PDF"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium disabled:opacity-40 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">طباعة</span>
          </button>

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
            disabled={!links?.isAvailable || downloading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#006233] hover:bg-[#004d28] text-white text-xs font-bold disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{downloading ? 'جاري التنزيل...' : 'تحميل PDF'}</span>
          </button>
        </div>
      </div>

      {/* Canvas / Drive / Error Surface */}
      <div
        className={`bg-slate-100 overflow-auto p-3 sm:p-5 flex justify-center items-start ${
          isFullscreen
            ? 'flex-1'
            : compactHeight
              ? 'h-[58vh] min-h-[380px] max-h-[680px]'
              : 'min-h-[520px] max-h-[820px]'
        }`}
      >
        {pdfError ? (
          <div className="max-w-md my-auto bg-white border border-amber-200 rounded-xl p-6 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" aria-hidden="true" />
            <p className="text-sm font-bold text-[#123B5D]">{pdfError}</p>
            {links?.isAvailable && links.directExternalDownloadUrl && (
              <a
                href={links.directExternalDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                فتح الملف في نافذة جديدة
              </a>
            )}
          </div>
        ) : links?.isGoogleDrive && links.googleDriveEmbedUrl ? (
          <iframe
            title={activeAttachment?.title || examDoc.title}
            src={links.googleDriveEmbedUrl}
            className="w-full h-full min-h-[480px] rounded-lg border border-slate-200 bg-white"
            allow="autoplay"
          />
        ) : (
          <div className="relative flex flex-col items-center w-full">
            {(loadingPdf || (!renderedSignature && renderingPage)) && (
              <div className="py-16 text-sm font-medium text-slate-600">
                جاري تحميل صفحات ملف PDF...
              </div>
            )}
            <canvas
              ref={canvasRef}
              data-testid="pdf-viewer-canvas"
              data-rendered={renderedSignature || undefined}
              className={`bg-white shadow-md rounded border border-slate-200 max-w-full ${
                loadingPdf || numPages === 0 || !pdfDoc ? 'hidden' : 'block'
              }`}
            />
          </div>
        )}
      </div>

      {/* Page Footer Meta */}
      {activeAttachment && (
        <div className="bg-slate-50 border-t border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            {activeAttachment.title} · {EXAM_ATTACHMENT_ROLE_LABELS[activeAttachment.role]}
          </span>
          <span className="tabular-nums">
            {activeAttachment.fileSizeBytes ? formatFileSizeAr(activeAttachment.fileSizeBytes) : ''}
            {activeAttachment.pageCount || numPages
              ? ` · ${numPages || activeAttachment.pageCount} صفحات`
              : ''}
          </span>
        </div>
      )}
    </div>
  );
}
