// Web preview: RevenueCat's native paywall is not available, so the preview keeps the app's own screen.
import React, { useEffect, useState } from 'react';
import { Modal } from 'react-native';
import Paywall from '../screens/Paywall';

export const CLOSE_DELAY_MS = 3000;
type Request = { resolve: () => void };
let listener: ((r: Request | null) => void) | null = null;
const colors = { bg: '#0A0E17', card: '#1E293B', text: '#F1F5F9', sub: '#94A3B8', border: '#334155', accent: '#3B82F6', isDark: true };

export function showPaywallModal(_offering?: unknown): Promise<void> {
  return new Promise((resolve) => listener?.({ resolve }) ?? resolve());
}

export function PaywallHost() {
  const [req, setReq] = useState<Request | null>(null);
  useEffect(() => { listener = setReq; return () => { listener = null; }; }, []);
  const close = () => { const r = req; setReq(null); r?.resolve(); };
  return (
    <Modal visible={!!req} animationType="slide">
      {req ? <Paywall colors={colors as any} isPro={false} onClose={close} onProChange={() => {}} /> : null}
    </Modal>
  );
}
