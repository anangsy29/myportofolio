'use client';

import { useEffect, useRef, useState } from 'react';

export default function ScrollReveal({
  children,
  className = '',
  direction = 'up',
  delay = 0,
  duration = 700,
  distance = '30px',
  threshold = 0.05,
  once = false,
}) {
  const [isVisible, setIsVisible] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    if (!('IntersectionObserver' in window)) {
      setIsVisible(true);
      return;
    }

    let enterObserver = null;
    let exitObserver = null;
    let rafId1 = 0;
    let rafId2 = 0;

    // Wait for initial paint at hidden state so page refresh / initial load animates smoothly
    rafId1 = requestAnimationFrame(() => {
      rafId2 = requestAnimationFrame(() => {
        enterObserver = new IntersectionObserver(
          ([entry]) => {
            if (entry.isIntersecting) {
              setIsVisible(true);
              if (once && enterObserver) {
                enterObserver.unobserve(el);
                enterObserver.disconnect();
              }
            }
          },
          { threshold, rootMargin: '-15px 0px -30px 0px' }
        );
        enterObserver.observe(el);

        // Separate exit observer with positive margin creates hysteresis buffer
        // so borderline ("nanggung") scroll positions never cause tug-of-war jitter
        if (!once) {
          exitObserver = new IntersectionObserver(
            ([entry]) => {
              if (!entry.isIntersecting) {
                setIsVisible(false);
              }
            },
            { threshold: 0, rootMargin: '30px 0px 30px 0px' }
          );
          exitObserver.observe(el);
        }
      });
    });

    return () => {
      cancelAnimationFrame(rafId1);
      cancelAnimationFrame(rafId2);
      if (enterObserver) enterObserver.disconnect();
      if (exitObserver) exitObserver.disconnect();
    };
  }, [threshold, once]);

  const getHiddenTransform = () => {
    switch (direction) {
      case 'up':    return `translate3d(0, ${distance}, 0)`;
      case 'down':  return `translate3d(0, -${distance}, 0)`;
      case 'left':  return `translate3d(${distance}, 0, 0)`;
      case 'right': return `translate3d(-${distance}, 0, 0)`;
      case 'scale': return 'scale(0.92) translate3d(0, 15px, 0)';
      case 'fade':
      default:      return 'translate3d(0, 0, 0)';
    }
  };

  return (
    /* Stationary outer wrapper observed by IntersectionObserver — never transforms */
    <div ref={wrapperRef} className={className}>
      <div
        style={{
          transitionDuration: `${duration}ms`,
          transitionDelay: isVisible ? `${delay}ms` : '0ms',
          transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
          transform: isVisible ? 'translate3d(0, 0, 0) scale(1)' : getHiddenTransform(),
        }}
        className={`h-full transition-[transform,opacity] will-change-[transform,opacity] ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
