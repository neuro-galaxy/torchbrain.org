import { useSyncExternalStore } from "react";

// Short laptop screens (e.g. 1280x720) get shorter figures, so a station's
// text and figure fit on screen together.
const QUERY = "(max-height: 820px) and (min-width: 1024px)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function useCompact(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
