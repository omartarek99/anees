import { useEffect, useState } from 'react';

// A pop-up window is drawn into <body>, but while the browser shows one element full screen (the map, MapPage.tsx) only that element and what is inside it
// are visible -- so the window must go inside it. This gives the element to draw into: the full-screen one if there is one, else the body.
const current = (): HTMLElement =>
  ((document.fullscreenElement ?? (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement) as HTMLElement | null) ?? document.body;

export function usePortalTarget(): HTMLElement {
  const [target, setTarget] = useState<HTMLElement>(current);
  useEffect(() => {
    const onChange = () => setTarget(current());
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);
  return target;
}
