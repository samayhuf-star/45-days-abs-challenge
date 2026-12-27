import React, { useEffect, useState } from 'react';
import { Modal } from 'react-native';
import Paywall from '../screens/Paywall';
import { trackPaywallDismissed, trackPaywallShown, type PaywallPlacement } from './analytics';
import { setAdContext } from './ads/fullscreen';
import { refreshEntitlements } from './purchases';

/**
 * Full-screen paywall modal. The close X is part of the first frame (no delay).
 * showPaywallModal() resolves when the paywall closes (purchase, restore or close).
 */
type Request = { placement: PaywallPlacement; resolve: () => void };
let listener: ((r: Request | null) => void) | null = null;
let pending: Request | null = null;

const colors = { bg: '#0A0E17', card: '#1E293B', text: '#F1F5F9', sub: '#94A3B8', border: '#334155', accent: '#3B82F6', isDark: true };

export function showPaywallModal(placement: PaywallPlacement = 'unknown'): Promise<void> {
  return new Promise((resolve) => {
    const req = { placement, resolve };
    if (listener) listener(req);
    else pending = req;
  });
}

export function PaywallHost() {
  const [req, setReq] = useState<Request | null>(null);
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    listener = setReq;
    if (pending) {
      setReq(pending);
      pending = null;
    }
    return () => {
      listener = null;
    };
  }, []);

  useEffect(() => {
    if (!req) return;
    setAdContext({ paywallVisible: true });
    trackPaywallShown(req.placement);
    refreshEntitlements().then(setIsPro);
  }, [req]);

  const close = () => {
    const r = req;
    if (!r) return;
    setReq(null);
    setAdContext({ paywallVisible: false });
    trackPaywallDismissed(r.placement);
    r.resolve();
  };

  return (
    <Modal visible={!!req} animationType="slide" presentationStyle="fullScreen" onRequestClose={close}>
      {req ? <Paywall colors={colors} isPro={isPro} onClose={close} onProChange={setIsPro} /> : null}
    </Modal>
  );
}
