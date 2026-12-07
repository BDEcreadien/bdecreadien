import { redirigerQr } from '../_lib/qr.js';

// /qr/<slug>
export const onRequest = ({ params }) => redirigerQr(String(params.slug || ''));
