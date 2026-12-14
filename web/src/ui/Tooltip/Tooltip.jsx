/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useLayoutEffect, useState } from 'react';
import { createPopper } from '@popperjs/core';

import css from './Tooltip.module.css';

export const Tooltip = ({ children, content, placement = 'bottom' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [refEl, setRefEl] = useState(null);
  const [popperEl, setPopperEl] = useState(null);
  const [arrowEl, setArrowEl] = useState(null);

  useLayoutEffect(() => {
    if (!refEl || !popperEl) {
      return;
    }
    const popper = createPopper(refEl, popperEl, {
      modifiers: [
        { name: 'offset', enabled: true, options: { offset: [0, 10] } },
        { name: 'arrow', options: { element: arrowEl } },
      ],
      placement,
    });
    return () => popper.destroy();
  }, [refEl, popperEl, arrowEl, placement]);

  const hide = useCallback(() => setIsOpen(false), []);
  const show = useCallback(() => setIsOpen(true), []);

  return (
    <>
      <div ref={setRefEl} onMouseLeave={hide} onMouseEnter={show} className={css.wrapper}>
        {children}
      </div>
      {isOpen && (
        <div className={css.tooltip} ref={setPopperEl} role="tooltip">
          <div className={css.body}>{content}</div>
          <div ref={setArrowEl} className={css.arrow} />
        </div>
      )}
    </>
  );
};
