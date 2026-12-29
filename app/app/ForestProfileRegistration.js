'use client';

import {signText} from '../lib/forestSigner.mjs';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { forestRequest } from '../lib/forestRequest.mjs';

const NAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

function errorText(code) {
  if (code === 'profile_request_timeout' || code === 'AbortError') return 'Saving took too long to confirm. You can retry; your existing profile will be recovered if it was saved.';
  if (code === 'wallet_proof_required') return 'Request a fresh signature and approve with the connected wallet.';
  if (code === 'username_taken') return 'That game name is already taken. Try another one.';
  if (code === 'profile_already_exists') return 'This wallet already has a game profile.';
  return 'Player profiles are not available right now. Please try again later.';
}

export default function ForestProfileRegistration({
  wallet,
  onProfileCreated,
  gameTitle = 'Forest Adventure',
  leaderboardHref = '/forest-adventure#leaderboard',
  leaderboardLabel = 'View leaderboard ↗',
}) {
  const [username, setUsername] = useState('');
  const [profile, setProfile] = useState(null);
  const [serviceState, setServiceState] = useState('loading');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setServiceState('loading');
    setProfile(null);
    setError('');
    forestRequest(`/api/forest/profile?wallet=${encodeURIComponent(wallet)}`, { signal: controller.signal, cache: 'no-store' })
      .catch(cause => { if (cause.message === 'profile_not_found') return { profile: null }; throw cause; })
      .then((result) => {
        if (controller.signal.aborted) return;
        setProfile(result.profile);
        setServiceState(result.profile ? 'registered' : 'ready');
      })
      .catch((cause) => {
        if (!controller.signal.aborted && cause.name !== 'AbortError') setServiceState('unavailable');
      });
    return () => controller.abort();
  }, [wallet, loadAttempt]);

  const register = async (event) => {
    event.preventDefault();
    const cleanName = username.trim();
    if (!NAME_PATTERN.test(cleanName)) {
      setError('Choose a game name with 3–20 letters, numbers or underscores.');
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      const proof=await forestRequest('/api/forest/profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'challenge',wallet,username:cleanName})})
      const signature=await signText(wallet,proof.message)
      const result = await forestRequest('/api/forest/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet, username: cleanName,id:proof.id,signature }),
      });
      setProfile(result.profile);
      setServiceState('registered');
      onProfileCreated?.(result.profile);
    } catch (cause) {
      if (['profile_already_exists', 'username_taken'].includes(cause.message)) {
        try {
          const recovered = await forestRequest(`/api/forest/profile?wallet=${encodeURIComponent(wallet)}`, { cache: 'no-store' });
          setProfile(recovered.profile);
          setServiceState('registered');
          onProfileCreated?.(recovered.profile);
          return;
        } catch { /* Keep the original actionable error below. */ }
      }
      setError(errorText(cause.name === 'AbortError' ? cause.name : cause.message));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section id="player-profile" className="relative z-10 mt-5 rounded-2xl border border-emerald-400/30 bg-slate-950/70 p-5 text-white">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-emerald-300">{gameTitle} · Player profile</p>
      <h3 className="mt-2 text-xl font-black">Choose your game name</h3>
      <p className="mt-1 text-sm text-white/65">Your name is linked to this wallet. Your connected wallet address is saved with this name. Approve a free signature in xPortal or the browser extension to register. No transfer.</p>

      {serviceState === 'loading' && <p className="mt-4 text-sm text-white/60">Checking your player profile…</p>}
      {serviceState === 'unavailable' && <div role="alert" className="mt-4 rounded-lg border border-amber-300/20 bg-amber-950/40 p-3 text-sm text-amber-100">Player profiles are temporarily unavailable. <button type="button" onClick={() => setLoadAttempt(attempt => attempt + 1)} className="ml-1 underline underline-offset-2">Try again</button></div>}
      {serviceState === 'registered' && profile && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-950/60 p-4">
          <p><span className="block text-xs text-white/55">Your game name</span><strong className="text-lg text-emerald-200">{profile.username}</strong>{profile.ranked&&<span className="block">Forest XP · {profile.ranked.xp} · {profile.ranked.runs} ranked runs</span>}</p>
          <Link href={leaderboardHref} className="rounded-lg bg-emerald-400 px-4 py-2 font-bold text-slate-950">{leaderboardLabel}</Link>
        </div>
      )}
      {serviceState === 'ready' && (
        <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={register}>
          <label className="flex-1">
            <span className="sr-only">Game name</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              minLength={3}
              maxLength={20}
              autoComplete="nickname"
              pattern="[A-Za-z0-9_]{3,20}"
              placeholder="YourGameName"
              className="w-full rounded-lg border border-white/15 bg-slate-900 px-4 py-3 text-white placeholder:text-white/35 focus:border-emerald-300 focus:outline-none"
              aria-describedby="forest-name-help"
              required
            />
            <span id="forest-name-help" className="mt-1 block text-xs text-white/50">3–20 characters · letters, numbers and underscore · unique across players</span>
          </label>
          <button type="submit" disabled={isSaving} className="rounded-lg bg-emerald-400 px-5 py-3 font-bold text-slate-950 disabled:cursor-wait disabled:opacity-60">
            {isSaving ? 'Saving…' : 'Create player profile'}
          </button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-orange-200">{error}</p>}
    </section>
  );
}
