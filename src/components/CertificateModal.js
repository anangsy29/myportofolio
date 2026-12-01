'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { certifications } from '@/data/portfolioData';

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 3.5;

export default function CertificateModal({ selectedCert, onClose, onSelectCert }) {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isChanging, setIsChanging] = useState(false);

  const viewportRef = useRef(null);
  const imgRef = useRef(null);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });
  // Keep latest zoomLevel & pan accessible inside non-passive wheel listener
  const stateRef = useRef({ zoomLevel: 1, pan: { x: 0, y: 0 }, rotation: 0 });
  stateRef.current = { zoomLevel, pan, rotation };

  const currentIndex = certifications.findIndex((c) => c.id === selectedCert?.id);

  // Clamp pan offset so the certificate stays reachable inside the viewport
  const clampPan = useCallback((nextPan, zoom, rot) => {
    if (zoom <= 1) return { x: 0, y: 0 };
    const vp = viewportRef.current;
    const img = imgRef.current;
    if (!vp || !img) return nextPan;

    const isSideways = rot % 180 !== 0;
    const baseW = isSideways ? img.offsetHeight : img.offsetWidth;
    const baseH = isSideways ? img.offsetWidth : img.offsetHeight;

    const maxX = Math.max(60, (baseW * zoom - vp.clientWidth * 0.45) / 2);
    const maxY = Math.max(60, (baseH * zoom - vp.clientHeight * 0.45) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, nextPan.x)),
      y: Math.min(maxY, Math.max(-maxY, nextPan.y)),
    };
  }, []);

  const applyZoom = useCallback(
    (nextZoom, clientX = null, clientY = null) => {
      const clampedZoom = Number(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom)).toFixed(2));
      const { zoomLevel: prevZoom, pan: prevPan, rotation: rot } = stateRef.current;

      if (clampedZoom <= 1) {
        setZoomLevel(clampedZoom);
        setPan({ x: 0, y: 0 });
        return;
      }

      if (clientX !== null && clientY !== null && viewportRef.current) {
        const rect = viewportRef.current.getBoundingClientRect();
        const mx = clientX - (rect.left + rect.width / 2);
        const my = clientY - (rect.top + rect.height / 2);
        const ratio = clampedZoom / prevZoom;
        const nextPan = {
          x: mx - (mx - prevPan.x) * ratio,
          y: my - (my - prevPan.y) * ratio,
        };
        setZoomLevel(clampedZoom);
        setPan(clampPan(nextPan, clampedZoom, rot));
      } else {
        setZoomLevel(clampedZoom);
        setPan((p) => clampPan(p, clampedZoom, rot));
      }
    },
    [clampPan]
  );

  const resetView = useCallback(() => {
    setZoomLevel(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  }, []);

  const goToIndex = useCallback(
    (index) => {
      if (index >= 0 && index < certifications.length) {
        setIsChanging(true);
        resetView();
        setTimeout(() => {
          onSelectCert(certifications[index]);
          setIsChanging(false);
        }, 220);
      }
    },
    [onSelectCert, resetView]
  );

  const handleNext = useCallback(() => {
    const nextIdx = (currentIndex + 1) % certifications.length;
    goToIndex(nextIdx);
  }, [currentIndex, goToIndex]);

  const handlePrev = useCallback(() => {
    const prevIdx = (currentIndex - 1 + certifications.length) % certifications.length;
    goToIndex(prevIdx);
  }, [currentIndex, goToIndex]);

  // Keyboard shortcuts: Esc, Arrows, +, -, 0
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === '+' || e.key === '=') {
        applyZoom(stateRef.current.zoomLevel + 0.25);
      } else if (e.key === '-') {
        applyZoom(stateRef.current.zoomLevel - 0.25);
      } else if (e.key === '0') {
        resetView();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [onClose, handleNext, handlePrev, applyZoom, resetView]);

  useEffect(() => {
    resetView();
  }, [selectedCert, resetView]);

  // Non-passive wheel listener on viewport for smooth cursor-centered zoom
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const handleWheel = (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      applyZoom(stateRef.current.zoomLevel + delta, e.clientX, e.clientY);
    };

    vp.addEventListener('wheel', handleWheel, { passive: false });
    return () => vp.removeEventListener('wheel', handleWheel);
  }, [applyZoom, selectedCert]);

  // Left-click hold & drag (or touch drag) to pan when zoomed in
  const handlePointerDown = (e) => {
    if (e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };

    if (zoomLevel > 1) {
      setIsDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragStartRef.current.moved = true;
    }

    const nextPan = {
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    };
    setPan(clampPan(nextPan, zoomLevel, rotation));
  };

  const handlePointerUp = (e) => {
    if (isDragging) {
      setIsDragging(false);
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // Double-click image area to quickly toggle between 1x and 2x zoom at cursor
  const handleDoubleClick = (e) => {
    if (e.target.closest('button')) return;
    if (zoomLevel > 1.05) {
      applyZoom(1);
    } else {
      applyZoom(2, e.clientX, e.clientY);
    }
  };

  if (!selectedCert) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#1c1917]/70 dark:bg-black/85 backdrop-blur-md animate-modal-backdrop-slow select-none transition-all duration-300"
      onClick={onClose}
    >
      <div
        className="relative max-w-5xl w-full bg-white dark:bg-[#0d1322] rounded-2xl border border-[#fed7aa] dark:border-white/40 overflow-hidden shadow-2xl shadow-black/20 dark:shadow-[0_0_50px_rgba(255,255,255,0.15)] animate-modal-card-slow flex flex-col max-h-[92vh] transition-colors duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#fed7aa] dark:border-[#1e293b] bg-[#faf8f5] dark:bg-[#070b14]/90 transition-colors">
          <div className="pr-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#fff7ed] dark:bg-[#0d1322] border border-[#ea580c]/30 dark:border-white/30 text-[#ea580c] dark:text-[#f8fafc]">
                {selectedCert.badge}
              </span>
              <span className="text-xs font-mono text-[#78716c] dark:text-[#94a3b8]">
                Sertifikat {currentIndex + 1} dari {certifications.length}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#1c1917] dark:text-[#f8fafc] tracking-wide">
              {selectedCert.title}
            </h3>
            <p className="text-xs text-[#78716c] dark:text-[#94a3b8] font-mono mt-0.5">
              {selectedCert.issuer} • {selectedCert.date}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 sm:p-2.5 rounded-xl text-[#78716c] hover:text-[#1c1917] hover:bg-[#fed7aa]/60 dark:text-[#94a3b8] dark:hover:text-[#f8fafc] dark:hover:bg-[#1e293b] hover:scale-105 transition-all duration-200 cursor-pointer shrink-0"
            aria-label="Tutup Modal"
            title="Tutup (Esc)"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#fff7ed]/80 dark:bg-[#070b14]/60 border-b border-[#fed7aa] dark:border-[#1e293b]/60 text-xs font-mono transition-colors">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => applyZoom(zoomLevel - 0.25)}
              className="px-2.5 py-1 rounded bg-white dark:bg-[#0d1322] border border-[#fed7aa] dark:border-[#1e293b] text-[#57534e] dark:text-[#cbd5e1] hover:border-[#ea580c] dark:hover:border-white hover:text-[#ea580c] dark:hover:text-white transition-all flex items-center gap-1 cursor-pointer shadow-sm"
              title="Perkecil Zoom (-)"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4" />
              </svg>
              <span className="hidden sm:inline">Zoom -</span>
            </button>

            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoomLevel}
              onChange={(e) => applyZoom(parseFloat(e.target.value))}
              aria-label="Pengatur Tingkat Zoom"
              className="w-20 sm:w-28 accent-[#ea580c] dark:accent-[#38bdf8] cursor-pointer"
            />

            <button
              onClick={() => applyZoom(zoomLevel + 0.25)}
              className="px-2.5 py-1 rounded bg-white dark:bg-[#0d1322] border border-[#fed7aa] dark:border-[#1e293b] text-[#57534e] dark:text-[#cbd5e1] hover:border-[#ea580c] dark:hover:border-white hover:text-[#ea580c] dark:hover:text-white transition-all flex items-center gap-1 cursor-pointer shadow-sm"
              title="Perbesar Zoom (+)"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
              </svg>
              <span className="hidden sm:inline">Zoom +</span>
            </button>

            <button
              onClick={resetView}
              className="px-2.5 py-1 rounded bg-white dark:bg-[#0d1322] border border-[#fed7aa] dark:border-[#1e293b] text-[#57534e] dark:text-[#cbd5e1] hover:border-[#ea580c] dark:hover:border-white hover:text-[#ea580c] dark:hover:text-white transition-all cursor-pointer shadow-sm"
              title="Reset Tampilan (0)"
            >
              Reset ({Math.round(zoomLevel * 100)}%)
            </button>

            <button
              onClick={() => {
                const nextRot = (rotation + 90) % 360;
                setRotation(nextRot);
                setPan((p) => clampPan(p, zoomLevel, nextRot));
              }}
              className="hidden sm:flex px-2.5 py-1 rounded bg-white dark:bg-[#0d1322] border border-[#fed7aa] dark:border-[#1e293b] text-[#57534e] dark:text-[#cbd5e1] hover:border-[#ea580c] dark:hover:border-white hover:text-[#ea580c] dark:hover:text-white transition-all items-center gap-1 cursor-pointer shadow-sm"
              title="Putar 90 Derajat"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Putar</span>
            </button>
          </div>

          {/* Quick Navigator Counter Dots */}
          <div className="flex items-center gap-1">
            {certifications.map((cert, idx) => (
              <button
                key={cert.id}
                onClick={() => goToIndex(idx)}
                className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                  currentIndex === idx
                    ? 'w-6 bg-[#ea580c] dark:bg-white shadow-[0_0_8px_rgba(234,88,12,0.4)] dark:shadow-[0_0_8px_rgba(255,255,255,0.6)]'
                    : 'w-2.5 bg-[#fed7aa] dark:bg-[#1e293b] hover:bg-[#ea580c]/60 dark:hover:bg-white/50'
                }`}
                title={cert.title}
              />
            ))}
          </div>
        </div>

        {/* Certificate Display Area with Zoom & Click-Drag Pan */}
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleDoubleClick}
          className={`relative flex-1 min-h-[350px] sm:min-h-[460px] max-h-[65vh] overflow-hidden flex items-center justify-center bg-[#faf8f5]/90 dark:bg-black/75 p-4 transition-colors touch-none ${
            zoomLevel > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
          }`}
        >
          <button
            onClick={handlePrev}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-3 sm:left-4 z-20 p-2.5 sm:p-3 rounded-full bg-white/90 dark:bg-[#070b14]/85 border border-[#fed7aa] dark:border-white/40 text-[#57534e] dark:text-[#f8fafc] hover:bg-[#ea580c] hover:text-white dark:hover:bg-white dark:hover:text-[#070b14] hover:scale-110 shadow-lg shadow-black/10 dark:shadow-black/50 transition-all duration-200 cursor-pointer"
            title="Sertifikat Sebelumnya (Panah Kiri)"
            aria-label="Previous Certificate"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <button
            onClick={handleNext}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute right-3 sm:right-4 z-20 p-2.5 sm:p-3 rounded-full bg-white/90 dark:bg-[#070b14]/85 border border-[#fed7aa] dark:border-white/40 text-[#57534e] dark:text-[#f8fafc] hover:bg-[#ea580c] hover:text-white dark:hover:bg-white dark:hover:text-[#070b14] hover:scale-110 shadow-lg shadow-black/10 dark:shadow-black/50 transition-all duration-200 cursor-pointer"
            title="Sertifikat Selanjutnya (Panah Kanan)"
            aria-label="Next Certificate"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>

          <div
            className={`flex items-center justify-center max-w-full max-h-full ${
              isChanging ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
            }`}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomLevel}) rotate(${rotation}deg)`,
              transition: isDragging
                ? 'opacity 0.22s ease-out'
                : 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease-out',
            }}
          >
            <img
              ref={imgRef}
              src={selectedCert.image}
              alt={selectedCert.title}
              draggable={false}
              className="max-h-[55vh] sm:max-h-[58vh] w-auto max-w-full object-contain rounded-lg shadow-xl dark:shadow-2xl border border-[#fed7aa]/50 dark:border-transparent pointer-events-none"
            />
          </div>

          {/* Subtle Gesture Hint */}
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-[#1c1917]/65 dark:bg-[#070b14]/80 text-white/90 text-[10px] font-mono backdrop-blur-sm pointer-events-none whitespace-nowrap border border-white/10">
            {zoomLevel > 1
              ? 'Klik kiri & tahan untuk geser • Scroll / klik 2x untuk zoom'
              : 'Scroll mouse / klik 2x untuk zoom in'}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-[#fed7aa] dark:border-[#1e293b] bg-[#faf8f5] dark:bg-[#070b14]/90 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#57534e] dark:text-[#cbd5e1] transition-colors">
          <p className="leading-relaxed text-center sm:text-left">{selectedCert.desc}</p>
          <a
            href={selectedCert.image}
            target="_blank"
            rel="noreferrer"
            download
            className="px-5 py-2.5 rounded-lg bg-[#ea580c] hover:bg-[#c2410c] text-white dark:bg-[#f8fafc] dark:hover:bg-white dark:text-[#070b14] font-mono font-semibold shadow-md hover:shadow-[0_0_15px_rgba(234,88,12,0.3)] dark:hover:shadow-[0_0_15px_rgba(255,255,255,0.3)] transition-all duration-200 flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span>Unduh File Gambar</span>
          </a>
        </div>
      </div>
    </div>
  );
}
