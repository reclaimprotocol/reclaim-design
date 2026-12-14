'use client';

import {useEffect} from 'react';
import {initReclaimBehaviors} from '@reclaimprotocol/design/behaviors';
import {defineReclaimElements} from '@reclaimprotocol/design/elements';

export function Behaviors() {
  useEffect(() => {
    defineReclaimElements();
    const behaviors = initReclaimBehaviors(document);
    return () => behaviors.destroy();
  }, []);
  return null;
}
