'use client';
const labels = {
  live: 'Live data',
  loading: 'Connecting',
  stale: 'Stale data',
  unavailable: 'Feed unavailable',
};
const utc = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC',
});

export default function MonitorStatus({ status, updatedAt, refreshing, refresh }) {
  const date = updatedAt ? new Date(updatedAt * 1000) : null;
  return <div className="monitor-status">
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className={`feed-state ${status}`}><span aria-hidden="true" />{labels[status]}</span>
      {date && <time dateTime={date.toISOString()}>Last update: {utc.format(date)} UTC</time>}
    </div>
    <button type="button" onClick={refresh} disabled={refreshing} className="refresh-feed">{refreshing ? 'Refreshing…' : 'Refresh ↻'}</button>
  </div>;
}
