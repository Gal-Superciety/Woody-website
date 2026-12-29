'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import ForestProfileRegistration from '../app/ForestProfileRegistration';
import SkybridgeChapter from './SkybridgeChapter';
import { forestRequest } from '../lib/forestRequest.mjs';
import { restoreVerifiedWalletSession } from '../lib/verifiedWalletSession.mjs';

const SESSION_KEY = 'woody:multiversx-wallet-session';

export default function ForestPlayerGate({ onReady, onTryDemo }) {
  const [session, setSession] = useState(null);
  const [state, setState] = useState('checking-session');
  const [profile, setProfile] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setState('checking-session');
      setSession(null);
      setProfile(null);

      // Never trust an arbitrary address from sessionStorage; re-check the
      // live wallet provider, including on return from the xPortal mobile app.
      const verified = await restoreVerifiedWalletSession();
      if (!active) return;
      if (!verified?.address) {
        setState('connect');
        return;
      }

      setSession(verified);
      setState('loading');
      try {
        const result = await forestRequest(
          `/api/forest/profile?wallet=${encodeURIComponent(verified.address)}`,
          { cache: 'no-store' },
        );
        if (!active) return;
        setProfile(result.profile);
        setState(result.profile ? 'registered' : 'create');
      } catch (error) {
        if (!active) return;
        setState(error.message === 'profile_not_found' ? 'create' : 'unavailable');
      }
    }

    loadProfile().catch(() => { if (active) setState('unavailable'); });
    return () => { active = false; };
  }, [retryCount]);

  const enterForest = () => onReady(profile);

  return (
    <main className="forest-landing">
      <section className="forest-landing-frame">
        <div className="forest-landing-copy">
          <p className="forest-kicker">WOODY ARCADE <span>/</span> PLATFORMER</p>
          <h1>Forest <em>Adventure</em></h1>
          <p>Explore five regions, outrun dragons and race the clock in a coin rush after each chapter.</p>
          <div className="forest-landing-tags"><span>SKYBRIDGE PROLOGUE + 5 CHAPTERS</span><span>TOUCH + KEYBOARD</span><span>FREE PRACTICE</span></div>
          <a href="#leaderboard">View public rankings <span aria-hidden="true">↓</span></a>
        </div>
        <div className="forest-landing-art" aria-hidden="true"><Image src="/woody-hero.png" alt="" width={729} height={1024} priority sizes="(max-width: 680px) 140px, 250px" /></div>
      </section>
      <section className="forest-signin space-y-3" aria-label="Player check-in">
        <SkybridgeChapter standalone />
        <div className="rounded-2xl border border-emerald-300/30 bg-emerald-950/50 p-5">
          <h2 className="text-xl font-black text-emerald-100">Try the forest without a wallet</h2>
          <p className="mt-2 text-sm text-emerald-100/75">Play Chapter 1 and its timed Coin Rush. Demo runs don’t save progress or count toward rankings.</p>
          <button type="button" onClick={onTryDemo} className="mt-4 rounded-xl bg-emerald-400 px-5 py-3 font-black text-slate-950 hover:bg-emerald-300">Try the free demo →</button>
        </div>
        {state === 'checking-session' || state === 'loading' ? (
          <p role="status" className="rounded-xl bg-slate-900/80 p-4 text-sm text-white/70">{state === 'loading' ? 'Checking your player profile…' : 'Checking your wallet connection…'}</p>
        ) : null}

        {state === 'connect' ? (
          <div className="rounded-2xl border border-sky-300/20 bg-slate-950/70 p-5">
            <h2 className="text-xl font-bold text-sky-200">Connect for the full adventure</h2>
            <p className="mt-2 text-sm text-white/65">Sign a free message to register one profile per wallet. Practice earns no competitive XP. Ranked rounds cost 1,000 WOODY plus network fees when available. Only pay through the game.</p>
            <Link href="/profile?returnTo=%2Fforest-adventure" className="mt-4 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-black text-white hover:bg-orange-400">Connect wallet ↗</Link>
          </div>
        ) : null}

        {state === 'create' && session ? (
          <ForestProfileRegistration wallet={session.address} onProfileCreated={(nextProfile) => {
            setProfile(nextProfile);
            setState('registered');
          }} />
        ) : null}

        {state === 'registered' && profile ? (
          <div className="rounded-2xl border border-emerald-300/30 bg-emerald-950/50 p-5">
            <p className="text-sm text-emerald-100/70">PLAYER PROFILE READY</p>
            <p className="mt-1 text-2xl font-black text-emerald-200">{profile.username}</p>
            <button type="button" onClick={enterForest} className="mt-4 rounded-xl bg-emerald-400 px-6 py-3 font-black text-slate-950 hover:bg-emerald-300">Enter the forest →</button>
          </div>
        ) : null}

        {state === 'unavailable' ? (
          <div role="alert" className="rounded-xl border border-amber-300/20 bg-amber-950/40 p-4 text-sm text-amber-100">Player profiles are temporarily unavailable. <button type="button" onClick={() => setRetryCount(count => count + 1)} className="ml-1 underline underline-offset-2">Try again</button></div>
        ) : null}
      </section>
    </main>
  );
}
