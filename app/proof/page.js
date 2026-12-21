import ProofClient from './ProofClient';
import { proofInitialToken } from '../lib/proofNavigation.mjs';

export const metadata = {
  title: 'WOODY Proof | MultiversX Token Explorer',
  description: 'Search by token name on MultiversX. See price, indexed liquidity, and evidence about token controls. No wallet needed.',
};

export default async function ProofPage({ searchParams }) {
  const params = await searchParams;
  const initialToken = proofInitialToken(params?.token);
  return <ProofClient key={initialToken} initialToken={initialToken} initialInput={typeof params?.token === 'string' ? initialToken : ''} />;
}
