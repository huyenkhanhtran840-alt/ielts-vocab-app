import { useEffect, useRef } from 'react';

export function isEditableElement(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(target.isContentEditable);
}

function matchesCombo(event, combo) {
  const parts = combo
    .toLowerCase()
    .split('+')
    .map((p) => p.trim());
  const key = parts[parts.length - 1];
  const needsCtrl = parts.includes('ctrl');
  const needsShift = parts.includes('shift');
  const needsAlt = parts.includes('alt');

  const hasCtrl = event.ctrlKey || event.metaKey;
  if (needsCtrl !== hasCtrl) return false;
  if (needsShift !== event.shiftKey) return false;
  if (needsAlt !== event.altKey) return false;

  const eventKey = String(event.key || '').toLowerCase();
  const eventCode = String(event.code || '').toLowerCase();

  if (key === 'space') return eventKey === ' ' || eventCode === 'space';
  if (key === 'left') return eventKey === 'arrowleft';
  if (key === 'right') return eventKey === 'arrowright';
  if (key === 'up') return eventKey === 'arrowup';
  if (key === 'down') return eventKey === 'arrowdown';
  if (key === 'enter') return eventKey === 'enter';

  return eventKey === key || eventCode === `digit${key}` || eventCode === `key${key}`;
}

/**
 * Registers keyboard shortcuts for game screens.
 * Shortcuts containing Ctrl/Meta work even while focused inside an input;
 * bare single keys (e.g. 'space', '1'-'4') are ignored while typing in inputs.
 */
export function useGameShortcuts(bindings, enabled = true) {
  const bindingsRef = useRef(bindings);
  bindingsRef.current = bindings;

  useEffect(() => {
    if (!enabled) return undefined;

    const handleKeyDown = (event) => {
      const current = bindingsRef.current || {};
      const editable = isEditableElement(event.target);

      for (const [combo, handler] of Object.entries(current)) {
        if (typeof handler !== 'function') continue;
        const hasModifier = combo.toLowerCase().includes('ctrl') || combo.toLowerCase().includes('alt');
        if (editable && !hasModifier) continue;
        if (matchesCombo(event, combo)) {
          event.preventDefault();
          handler(event);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
