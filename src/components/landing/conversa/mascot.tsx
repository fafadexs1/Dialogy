'use client';

import { useEffect, useRef } from 'react';
import s from './conversa.module.css';

export function Mascot() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let controller: AbortController | undefined;

    function update() {
      controller?.abort();
      if (motion.matches || !window.WebGL2RenderingContext) return;

      controller = new AbortController();
      const { signal } = controller;
      import('./mascot-scene')
        .then(({ startMascot }) => startMascot(element, signal))
        .catch(() => {
          // Keep the illustrated landscape if the model or WebGL is unavailable.
          if (!signal.aborted) controller?.abort();
        });
    }

    update();
    motion.addEventListener('change', update);
    return () => {
      motion.removeEventListener('change', update);
      controller?.abort();
    };
  }, []);

  return (
    <div className={s.mascot}>
      <div className={s.mascotFrame}>
        <canvas ref={canvas} />
      </div>
    </div>
  );
}
