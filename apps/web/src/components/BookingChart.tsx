'use client';
export function BookingChart({ counts }: { counts: Record<string,number> }) {
  const entries = Object.entries(counts);
  const max = Math.max(1,...entries.map(([,value]) => value));
  return <figure className="bg-white p-6 border border-ivory-300 rounded-3xl">
    <figcaption className="font-serif font-bold text-xl mb-4">Bookings by status</figcaption>
    <svg role="img" aria-label="Booking status chart" viewBox="0 0 600 160" className="w-full max-h-52">
      {entries.map(([label,value],index) => <g key={label}><title>{label}: {value}</title><rect x={index*100+15} y={115-value/max*95} width="65" height={Math.max(1,value/max*95)} rx="5" fill={label==='CANCELLED'?'#c1785c':'#245a46'}/><text x={index*100+47} y="136" textAnchor="middle" fontSize="9">{label}</text><text x={index*100+47} y={107-value/max*95} textAnchor="middle" fontSize="12">{value}</text></g>)}
    </svg>
    <p className="text-xs text-gray-500">Counts come from current reservations. Payments use the sandbox.</p>
  </figure>;
}
