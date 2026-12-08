import { redirigerQr } from '../_lib/qr.js';

// /qr/<slug>
export const onRequest = ({ params, request }) => redirigerQr(String(params.slug || ''), request);
