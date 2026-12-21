import { tokenId, WOODY } from './woodyProof.mjs';

export const proofInitialToken = (value) =>
  typeof value === 'string' ? (tokenId(value) ?? value.trim().slice(0, 40)) : WOODY;

export const proofReportPath = (token) => '/proof?token=' + encodeURIComponent(token);
