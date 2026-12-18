/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import { observeCanvasResize } from './resizeObserver';

afterEach(() => {
  vi.unstubAllGlobals();
});

// Why: without notifications the image keeps its old size after a window resize, and without the cleanup a closed view stays in memory.
it('reports every resize of the element until the cleanup', () => {
  const observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        this.notify = callback;
        this.observe = vi.fn();
        this.disconnect = vi.fn();
        observers.push(this);
      }
    }
  );
  const canvas = document.createElement('canvas');
  const onResize = vi.fn();

  const stop = observeCanvasResize(canvas, onResize);
  const [observer] = observers;
  expect(observer.observe).toHaveBeenCalledExactlyOnceWith(canvas);
  expect(onResize).not.toHaveBeenCalled();

  observer.notify();
  observer.notify();
  expect(onResize).toHaveBeenCalledTimes(2);
  expect(observer.disconnect).not.toHaveBeenCalled();

  stop();
  expect(observer.disconnect).toHaveBeenCalledOnce();
});
