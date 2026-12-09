import ProofClient from './ProofClient';
import { tokenId, WOODY } from '../lib/woodyProof.mjs';

export const metadata = {
  title: 'WOODY Proof | MultiversX Token Explorer',
  description: 'Check MultiversX token permissions, liquidity and on-chain evidence. No wallet needed.',
};

export default async function ProofPage({ searchParams }) {
  const params = await searchParams;
  return <ProofClient initialToken={typeof params?.token === 'string' ? (tokenId(params.token) ?? params.token.slice(0, 40)) : WOODY} />;
}
