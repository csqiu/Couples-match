import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK } from './looks';
import { useHydrated, useNow } from './use-hydrated';
import { useIsPhone } from './use-is-phone';
import { useSavedLook } from './use-saved-look';

// The server render (and so the first render while hydrating) must not depend on anything only
// the browser knows, or React would warn that the HTML doesn't match.
function serverRender(useValue: () => unknown) {
  function Probe() {
    return createElement('span', null, JSON.stringify(useValue()));
  }
  return renderToString(createElement(Probe));
}

describe('browser-only values on the server', () => {
  it('useHydrated is false', () => {
    expect(serverRender(useHydrated)).toContain('false');
  });

  it('useNow has no time yet', () => {
    expect(serverRender(useNow)).toContain('null');
  });

  it('useIsPhone is false, so the desktop layout is what the server sends', () => {
    expect(serverRender(useIsPhone)).toContain('false');
  });

  it('useSavedLook gives the default look', () => {
    expect(serverRender(useSavedLook)).toContain(JSON.stringify(DEFAULT_LOOK).replaceAll('"', '&quot;'));
  });
});
