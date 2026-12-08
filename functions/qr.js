import { redirigerQr } from './_lib/qr.js';

// Ancien QR imprimé : /qr = code "principal"
export const onRequest = ({ request }) => redirigerQr('principal', request);
