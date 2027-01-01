// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Select } from './field';

// React resets a form after its action runs. On Setup that switched the specialty to the first
// one in the list, and saving again stored it (DECISIONS #183).
function Form() {
  const [value, setValue] = useState('');
  return createElement(
    'form',
    null,
    createElement(
      Select,
      { value, onChange: (e) => setValue(e.target.value) },
      createElement('option', { value: '', disabled: true }, 'Choose…'),
      createElement('option', { value: 'first' }, 'First'),
      createElement('option', { value: 'second' }, 'Second'),
    ),
  );
}

describe('Select', () => {
  let root: Root;
  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });
  afterEach(() => act(() => root.unmount()));

  function pickThenReset(box: HTMLElement) {
    const select = box.querySelector('select')!;
    expect(select.value).toBe('');
    act(() => {
      select.value = 'second';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    act(() => box.querySelector('form')!.reset());
    expect(select.value).toBe('second');
  }

  it('keeps its value through a form reset', () => {
    const box = document.createElement('div');
    act(() => {
      root = createRoot(box);
      root.render(createElement(Form));
    });
    pickThenReset(box);
  });

  it('keeps it on a page the server rendered too', () => {
    const box = document.createElement('div');
    box.innerHTML = renderToString(createElement(Form));
    act(() => {
      root = hydrateRoot(box, createElement(Form));
    });
    pickThenReset(box);
  });
});
