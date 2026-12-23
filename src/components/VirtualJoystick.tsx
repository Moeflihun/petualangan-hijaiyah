import { useEffect, useRef, useState } from 'react';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
}

/**
 * Large, kid-friendly multitouch Virtual Joystick.
 * Tracks its own touch identifier so kids can steer with their left thumb
 * while pressing the Boost / Jump buttons simultaneously with their right thumb.
 */
export function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activeTouchId = useRef<number | null>(null);
  const mouseDragging = useRef(false);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const MAX_RADIUS = 42;

  const updateFromClientPos = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy, active: true });
    onMove(dx / MAX_RADIUS, dy / MAX_RADIUS);
  };

  const resetStick = () => {
    activeTouchId.current = null;
    mouseDragging.current = false;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  useEffect(() => {
    const handleWindowTouchMove = (e: TouchEvent) => {
      if (activeTouchId.current === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === activeTouchId.current) {
          e.preventDefault();
          updateFromClientPos(t.clientX, t.clientY);
          return;
        }
      }
    };
    const handleWindowTouchEnd = (e: TouchEvent) => {
      if (activeTouchId.current === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeTouchId.current) {
          resetStick();
          return;
        }
      }
    };
    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!mouseDragging.current) return;
      updateFromClientPos(e.clientX, e.clientY);
    };
    const handleWindowMouseUp = () => {
      if (!mouseDragging.current) return;
      resetStick();
    };
    const handleBlur = () => resetStick();

    window.addEventListener('touchmove', handleWindowTouchMove, { passive: false });
    window.addEventListener('touchend', handleWindowTouchEnd);
    window.addEventListener('touchcancel', handleWindowTouchEnd);
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('touchmove', handleWindowTouchMove);
      window.removeEventListener('touchend', handleWindowTouchEnd);
      window.removeEventListener('touchcancel', handleWindowTouchEnd);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Kontrol Arah"
      onTouchStart={(e) => {
        if (activeTouchId.current !== null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        e.preventDefault();
        activeTouchId.current = t.identifier;
        updateFromClientPos(t.clientX, t.clientY);
      }}
      onMouseDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        mouseDragging.current = true;
        updateFromClientPos(e.clientX, e.clientY);
      }}
      className="pointer-events-auto relative flex h-[126px] w-[126px] select-none items-center justify-center rounded-full border-4 border-white/80 transition-opacity sm:h-[138px] sm:w-[138px]"
      style={{
        backgroundColor: knob.active ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.24)',
        touchAction: 'none',
        boxShadow: '0 6px 20px rgba(15, 48, 38, 0.22), inset 0 2px 10px rgba(255,255,255,0.35)',
      }}
    >
      {/* Subtle compass chevrons */}
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        aria-hidden="true"
      >
        <path d="M50 12 L56 21 L44 21 Z" fill="#ffffff" />
        <path d="M50 88 L56 79 L44 79 Z" fill="#ffffff" />
        <path d="M12 50 L21 44 L21 56 Z" fill="#ffffff" />
        <path d="M88 50 L79 44 L79 56 Z" fill="#ffffff" />
      </svg>

      {/* Movable thumb knob */}
      <div
        className="pointer-events-none flex h-[56px] w-[56px] items-center justify-center rounded-full border-[3px] border-white sm:h-[62px] sm:w-[62px]"
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          background: knob.active
            ? 'linear-gradient(145deg, #fde047, #f59e0b)'
            : 'linear-gradient(145deg, #ffffff, #fef08a)',
          boxShadow: '0 5px 12px rgba(0, 0, 0, 0.24), inset 0 2px 4px rgba(255,255,255,0.8)',
          transition: knob.active ? 'none' : 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div className="h-3.5 w-3.5 rounded-full bg-amber-600/35" />
      </div>
    </div>
  );
}
