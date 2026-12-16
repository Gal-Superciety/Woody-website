import ProofClient from './ProofClient';
import { proofInitialToken } from '../lib/proofNavigation.mjs';

export const metadata = {
  title: 'WOODY Proof | MultiversX Token Explorer',
  description: 'Check MultiversX token permissions, liquidity and on-chain evidence. No wallet needed.',
};

export default async function ProofPage({ searchParams }) {
  const params = await searchParams;
  const initialToken = proofInitialToken(params?.token);
  return <ProofClient key={initialToken} initialToken={initialToken} />;
}
