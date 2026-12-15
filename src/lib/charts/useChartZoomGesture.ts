"use client";

import { useEffect, useRef } from "react";

interface UseChartZoomGestureOptions {
  /** Dipanggil saat gestur zoom in (+steps) atau zoom out (-steps) terpicu */
  onZoomStep: (direction: "in" | "out", steps: number) => void;
  /** Dipanggil saat pengguna menggeser (drag mouse klik kiri / geser 1 jari / horizontal swipe) */
  onPanDeltaPx?: (deltaPx: number, containerWidthPx: number) => void;
  /** Opsional notifikasi mulai/selesai drag agar UI bisa menyesuaikan kursor */
  onPanStateChange?: (panning: boolean) => void;
  enabled?: boolean;
}

/**
 * Mengaitkan event listener DOM non-pasif (`{ passive: false }`) untuk:
 * 1. Mouse wheel / trackpad zoom in & out pada desktop (mencegah scroll halaman utama).
 * 2. Klik kiri tahan & geser (left-click hold & drag) pada PC/laptop serta trackpad horizontal swipe.
 * 3. Pinch-to-zoom dua jari DAN geser satu jari kiri-kanan pada layar sentuh smartphone/tablet.
 */
export function useChartZoomGesture<T extends HTMLElement>(
  options: UseChartZoomGestureOptions
) {
  const containerRef = useRef<T | null>(null);
  const onZoomStepRef = useRef(options.onZoomStep);
  const onPanDeltaRef = useRef(options.onPanDeltaPx);
  const onPanStateRef = useRef(options.onPanStateChange);
  onZoomStepRef.current = options.onZoomStep;
  onPanDeltaRef.current = options.onPanDeltaPx;
  onPanStateRef.current = options.onPanStateChange;

  const wheelAccumRef = useRef(0);
  const lastWheelResetRef = useRef(0);
  const pinchDistRef = useRef<number | null>(null);

  const enabled = options.enabled ?? true;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !enabled) return;

    let isMouseDown = false;
    let isMouseDragging = false;
    let mouseStartX = 0;
    let lastMouseX = 0;

    let touchPanX: number | null = null;
    let isTouchPanning = false;

    const getPinchDistance = (touches: TouchList): number => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const handleWheel = (e: WheelEvent) => {
      // Trackpad horizontal swipe -> pan kiri/kanan jika handler tersedia
      if (
        Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 &&
        Math.abs(e.deltaX) >= 3 &&
        onPanDeltaRef.current
      ) {
        e.preventDefault();
        e.stopPropagation();
        onPanDeltaRef.current(-e.deltaX, el.clientWidth || 700);
        return;
      }

      if (Math.abs(e.deltaY) < 4) return;

      e.preventDefault();
      e.stopPropagation();

      const now = Date.now();
      if (now - lastWheelResetRef.current > 240) {
        wheelAccumRef.current = 0;
      }
      lastWheelResetRef.current = now;

      wheelAccumRef.current += e.deltaY;
      const threshold = 42;

      if (Math.abs(wheelAccumRef.current) >= threshold) {
        const direction: "in" | "out" = wheelAccumRef.current < 0 ? "in" : "out";
        const steps = Math.min(3, Math.floor(Math.abs(wheelAccumRef.current) / threshold));
        wheelAccumRef.current = wheelAccumRef.current % threshold;
        onZoomStepRef.current(direction, Math.max(1, steps));
      }
    };

    // Desktop: klik kiri tahan (button === 0) dan geser kiri/kanan
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || !onPanDeltaRef.current) return;
      isMouseDown = true;
      isMouseDragging = false;
      mouseStartX = e.clientX;
      lastMouseX = e.clientX;
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!isMouseDown || !onPanDeltaRef.current) return;
      if (!isMouseDragging) {
        if (Math.abs(e.clientX - mouseStartX) < 3) return;
        isMouseDragging = true;
        onPanStateRef.current?.(true);
      }
      const dx = e.clientX - lastMouseX;
      lastMouseX = e.clientX;
      if (dx !== 0) {
        onPanDeltaRef.current(dx, el.clientWidth || 700);
      }
    };

    const handleWindowMouseUp = () => {
      if (!isMouseDown) return;
      isMouseDown = false;
      if (isMouseDragging) {
        isMouseDragging = false;
        onPanStateRef.current?.(false);
      }
    };

    // Smartphone / layar sentuh: 2 jari untuk pinch zoom, 1 jari untuk geser kiri/kanan
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        touchPanX = null;
        if (isTouchPanning) {
          isTouchPanning = false;
          onPanStateRef.current?.(false);
        }
        pinchDistRef.current = getPinchDistance(e.touches);
      } else if (e.touches.length === 1 && onPanDeltaRef.current) {
        pinchDistRef.current = null;
        touchPanX = e.touches[0].clientX;
      } else {
        pinchDistRef.current = null;
        touchPanX = null;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        e.stopPropagation();

        const nextDist = getPinchDistance(e.touches);
        const prevDist = pinchDistRef.current;
        if (prevDist === null || prevDist <= 0) {
          pinchDistRef.current = nextDist;
          return;
        }

        const ratio = nextDist / prevDist;
        if (ratio >= 1.09) {
          onZoomStepRef.current("in", 1);
          pinchDistRef.current = nextDist;
        } else if (ratio <= 0.91) {
          onZoomStepRef.current("out", 1);
          pinchDistRef.current = nextDist;
        }
        return;
      }

      if (e.touches.length === 1 && touchPanX !== null && onPanDeltaRef.current) {
        const curX = e.touches[0].clientX;
        const dx = curX - touchPanX;
        if (!isTouchPanning && Math.abs(dx) < 2) return;
        if (!isTouchPanning) {
          isTouchPanning = true;
          onPanStateRef.current?.(true);
        }
        e.preventDefault();
        e.stopPropagation();
        touchPanX = curX;
        if (dx !== 0) {
          onPanDeltaRef.current(dx, el.clientWidth || 360);
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 2) return;
      pinchDistRef.current = null;
      if (e.touches.length === 1 && onPanDeltaRef.current) {
        touchPanX = e.touches[0].clientX;
      } else {
        touchPanX = null;
        if (isTouchPanning) {
          isTouchPanning = false;
          onPanStateRef.current?.(false);
        }
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    el.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
    el.addEventListener("touchstart", handleTouchStart, { passive: false });
    el.addEventListener("touchmove", handleTouchMove, { passive: false });
    el.addEventListener("touchend", handleTouchEnd, { passive: true });
    el.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      el.removeEventListener("wheel", handleWheel);
      el.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
      el.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [enabled]);

  return containerRef;
}
