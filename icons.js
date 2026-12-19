// All symbols share a 24-unit grid. Filled playback shapes stay clear at small sizes.
const paths = {
  view:'<rect x="2.5" y="3.5" width="19" height="17" rx="4"/><circle cx="8.2" cy="9" r="1.8"/><path d="m3 17 3.7-3.6a2 2 0 0 1 3 0l2.7 2.7m-2-2 4.2-4.2a2 2 0 0 1 3 0l3.8 4.1"/>',
  sliders:'<path d="M5 3v4m0 5v9M12 3v10m0 5v3m7-18v5m0 5v8"/><circle cx="5" cy="9.5" r="2.2"/><circle cx="12" cy="15.5" r="2.2"/><circle cx="19" cy="10.5" r="2.2"/>',
  timer:'<circle cx="12" cy="13.7" r="8.2"/><path d="M10 2h4m-2 0v3.5m6 2.5 2-2M12 9v5l3.2 1.8"/>',
  lotus:'<path d="M12 20C6 15 6.5 9 12 3c5.5 6 6 12 0 17ZM8 10C6 8.5 4 8 1.8 8.1c0 8 4.6 12 10.2 12 5.6 0 10.2-4 10.2-11.9-2.3 0-4.2.4-6.2 2M2.4 18.6q3.2 3.2 9.6 1.4 6.4 1.8 9.6-1.4"/>',
  chart:'<path stroke-width="2.2" d="M4 20v-7m5.4 7V7m5.3 13V10M20 20V4"/>',
  rain:'<path d="M6.2 14H5a4 4 0 0 1-.2-8 6 6 0 0 1 11.3 1 3.8 3.8 0 1 1 2.5 7H18M9 12l-1.3 3.4m5.2-2.4-1.8 4.6m5-5.6-1 2.6m-8.6 4.1-.6 1.6m4.1.1-.5 1.3m4.4-4.1-.9 2.4m4.6-2.8-.4 1.2"/>',
  thunder:'<path d="M6.5 15H6A4 4 0 0 1 5 7a6 6 0 0 1 11.5.5 4 4 0 0 1 1.1 7.8M13.1 10l-4.8 6h4l-1 5.5 5-7.5h-4z"/>',
  fire:'<path d="M7.1 8.7C2 14 5.2 21 12 21.5c6 0 10.2-5.8 6-12-.2 2-1.4 3-2.7 3C18.1 6 11.5 2.7 10 2.3c2 5.2-4 5.4-2 10.3-1.3-.7-1.6-2.4-.9-3.9ZM12 21c-3.5-1.4-3.3-4-.2-6.8 1.1 2.8 4.4 4.4.2 6.8Z"/>',
  wind:'<path d="M3 8h9a2.7 2.7 0 1 0-2.5-3.7M2 12h17a2.8 2.8 0 1 0-2.7-3.6M5 16h8a2.7 2.7 0 1 1-2.6 3.7"/>',
  sea:'<path d="M2 7q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 17q2.5-3 5 0t5 0 5 0 5 0"/>',
  bug:'<path d="M7 16c8 0 11-4 13-11C10 6 4 3 4 15m0 5c4-6 6-7 10-9m4 5v5m-2.5-2.5h5M4 3v4M2 5h4"/>',
  train:'<rect x="4.5" y="2.5" width="15" height="16" rx="4"/><path d="M5 11h14M5 6h14M8 15h1m6 0h1m-7.5 4L6 22m9.5-3 2.5 3M12 6v5"/>',
  tea:'<path d="M3 9h14v4c0 8-14 8-14 0zm14 1h1.5a3 3 0 1 1 0 6H16M3 21h15M7.2 6C5 4 9 4 7.2 2m5 4c-2-2 2-2 0-4"/>',
  bowl:'<path d="M3 10h18a9 9 0 0 1-18 0Zm5 11h8M6 7l12-4"/><circle cx="19.6" cy="3" r="1.7"/>',
  keys:'<path d="M9 17V6l11-3v11M9 10l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="17" cy="15" rx="3" ry="2.6"/>',
  speaker:'<path d="M3 9h3.7L12 4.5v15L6.7 15H3zm12.6 0a4.4 4.4 0 0 1 0 6m2.9-9.2a8.4 8.4 0 0 1 0 12.4"/>',
  mute:'<path d="M3 9h3.7L12 4.5v15L6.7 15H3zm13.5.5 5 5m0-5-5 5"/>',
  expand:'<path d="M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4M4 15v4a1 1 0 0 0 1 1h4m6 0h4a1 1 0 0 0 1-1v-4"/>',
  left:'<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>', right:'<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  play:'<path d="M6.3 4.7c0-1.35 1.1-2.05 2.25-1.4l12 7.3c1.1.7 1.1 2.1 0 2.8l-12 7.3c-1.15.65-2.25-.05-2.25-1.4Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4.2"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  reset:'<path d="M4 5v5h5m-5 0a8.4 8.4 0 1 1 .6 6"/>',
  bookmark:'<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5zm4-12h6m-3-3v6"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  pen:'<path d="m4 15 12-12q1.5-1.5 3 0l2 2q1.5 1.5 0 3L9 20l-6 1zm10-10 5 5"/>',
  tag:'<path d="M4 4h8l9 9-8 8-9-9z"/><circle cx="8.5" cy="8.5" r="1"/>',
  moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM17 3v6m-3-3h6"/>',
  book:'<path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4Q16 3 12 6v15"/>'
};
function icon(type) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65">'+paths[type]+'</svg>';
}
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML=icon(el.dataset.icon));
