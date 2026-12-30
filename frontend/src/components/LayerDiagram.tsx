/** Isometric section through the three transformations in a .clyr file. */
export default function LayerDiagram() {
  return (
    <svg viewBox="0 0 520 364" role="img" aria-label="File encoding with Base64, the classical cipher chain and the AES-256-GCM protection layer"
      className="mx-auto w-full max-w-[515px] text-slate-700 dark:text-indigo-100">
      <defs>
        <linearGradient id="top" x2=".87" y2=".94"><stop stopColor="#a8b8ff"/><stop offset=".5" stopColor="#7169fa"/><stop offset="1" stopColor="#4935d4"/></linearGradient>
        <linearGradient id="mid" x2="1" y2=".6"><stop stopColor="#e9fffe"/><stop offset=".5" stopColor="#83eee2"/><stop offset="1" stopColor="#3bb6c8"/></linearGradient>
        <linearGradient id="low" x2=".5" y2="1"><stop stopColor="#fafbff"/><stop offset="1" stopColor="#b7c8fc"/></linearGradient>
        <linearGradient id="thickness"><stop stopColor="#706dff"/><stop offset=".5" stopColor="#4e49df"/><stop offset=".5" stopColor="#2e30a2"/><stop offset="1" stopColor="#4940dc"/></linearGradient>
        <linearGradient id="glass"><stop stopColor="#89e9db"/><stop offset=".5" stopColor="#4ccfca"/><stop offset=".5" stopColor="#17919f"/><stop offset="1" stopColor="#50b8c8"/></linearGradient>
        <filter id="plate-shadow" x="-50%" y="-100%" width="200%" height="350%"><feGaussianBlur stdDeviation="12"/></filter>
        <path id="plate" d="M-142 6Q-155 0 -142 -6L-12 -73Q0 -79 12 -73L142 -6Q155 0 142 6L12 73Q0 79 -12 73Z"/>
        <path id="rim" d="M-148.5 0V12Q-149 16 -142 19L-12 86Q0 92 12 86L142 19Q149 16 148.5 12V0Z"/>
        <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.25" fill="#8190ce" opacity=".35"/></pattern>
        <pattern id="mesh" width="36" height="18" patternUnits="userSpaceOnUse"><path d="M0 0L36 18M36 0L0 18" stroke="white" opacity=".4" strokeWidth="1"/></pattern>
      </defs>
      <rect x="15" y="6" width="490" height="352" fill="url(#dots)"/>
      <g transform="translate(255 242)">
        <use href="#plate" y="28" filter="url(#plate-shadow)" fill="#293e98" opacity=".24"/>
        <use href="#rim" fill="#8498dd"/>
        <use href="#plate" fill="url(#low)" stroke="#e8f3ff" strokeWidth="2"/>
        <use href="#plate" fill="url(#mesh)"/>
        <g fill="#677bc0" fontFamily="monospace" fontSize="12" fontWeight="700" letterSpacing="3">
          <text transform="matrix(.94 .48 -.94 .48 -98 14)">01000110</text>
          <text transform="matrix(.94 -.48 .94 .48 18 55)">00110001</text>
        </g>
      </g>
      <g transform="translate(255 173)">
        <use href="#plate" y="29" fill="#246a9a" opacity=".26" filter="url(#plate-shadow)"/>
        <use href="#rim" fill="url(#glass)"/>
        <use href="#plate" fill="url(#mid)" stroke="#dffefc" strokeWidth="2"/>
        <g fill="#136d83" fontSize="15" fontFamily="monospace" letterSpacing="4">
          <text transform="matrix(.9 .46 -.9 .46 -100 14)">A  B  C  D</text>
          <text transform="matrix(.9 -.46 .9 .46 15 58)">L  X  F  O</text>
        </g>
      </g>
      <g transform="translate(255 100)">
        <use href="#plate" y="30" filter="url(#plate-shadow)" opacity=".36" fill="#13267a"/>
        <use href="#rim" fill="url(#thickness)"/>
        <use href="#plate" fill="url(#top)" stroke="#cbccff" strokeWidth="2"/>
        <use href="#plate" transform="scale(.89)" fill="none" stroke="white" opacity=".35" strokeWidth="1.2"/>
        <g transform="translate(0 -5)">
          <path d="M-24 -2V-19a24 24 0 0 1 48 0V-2" fill="none" stroke="#35289e" strokeWidth="12" transform="translate(0 4)"/>
          <path d="M-24 -2V-19a24 24 0 0 1 48 0V-2" fill="none" stroke="white" strokeWidth="10"/>
          <rect x="-36" y="-7" width="72" height="55" rx="11" fill="#37308f" opacity=".65"/>
          <rect x="-36" y="-12" width="72" height="55" rx="11" fill="white"/>
          <circle cy="10" r="7" fill="#5246dc"/><path d="M-3 12H3L5 28H-5Z" fill="#5246dc"/>
        </g>
        {[0,1,2].map(i => <circle key={i} cx={-124+i*9} cy={22+i*4.6} r="2.1" fill="#d6ffff"/>)}
      </g>
      <g fill="none" stroke="currentColor" opacity=".65" strokeWidth="1.25">
        <path d="M345 76L390 35H502M150 188L102 147H14M346 277L400 307H502"/>
      </g>
      {[[345,76],[150,188],[346,277]].map(([cx,cy]) => <circle key={cx} cx={cx} cy={cy} r="4" fill="currentColor" stroke="white" strokeWidth="2"/>)}
      <g fontSize="14" fontWeight="800" fill="currentColor">
        <text x="500" y="26" textAnchor="end">AES-256-GCM</text>
        <text x="14" y="137">Cipher chain</text>
        <text x="500" y="298" textAnchor="end">Base64</text>
      </g>
    </svg>
  );
}
