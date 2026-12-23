import React from 'react';

function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)
  );
}

/**
 * Opens an external URL in the OS default browser when running inside Tauri Windows,
 * while letting normal `<a target="_blank">` behavior work natively on Web & Android.
 */
export function handleExternalLinkClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  url: string,
) {
  if (!isTauriRuntime()) return;
  e.preventDefault();
  import('@tauri-apps/plugin-opener')
    .then(({ openUrl }) => openUrl(url))
    .catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
}
