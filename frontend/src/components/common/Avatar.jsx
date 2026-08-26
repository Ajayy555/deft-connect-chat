/**
 * Avatar — user avatar with initials fallback and online indicator dot.
 */
export default function Avatar({ user, size = 'md', showOnline = false }) {
  const sizes = {
    xs: 'w-6 h-6 text-2xs',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm font-semibold',
    lg: 'w-12 h-12 text-base font-semibold',
    xl: 'w-16 h-16 text-xl font-bold',
  };

  const dotSizes = {
    xs: 'w-1.5 h-1.5',
    sm: 'w-2 h-2',
    md: 'w-2.5 h-2.5',
    lg: 'w-3 h-3',
    xl: 'w-3.5 h-3.5',
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : '?';

  // Deterministic pleasing gradient backgrounds
  const gradients = [
    'from-teal-500 to-emerald-600',
    'from-blue-500 to-indigo-600',
    'from-violet-500 to-purple-600',
    'from-amber-500 to-orange-600',
    'from-rose-500 to-pink-600',
    'from-cyan-500 to-blue-600',
    'from-emerald-500 to-teal-700',
  ];
  const colorIndex = user?.name
    ? user.name.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % gradients.length
    : 0;

  return (
    <div className={`relative flex-shrink-0 ${sizes[size]} rounded-full select-none shadow-2xs`}>
      {user?.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt={user.name || 'User'}
          className="w-full h-full rounded-full object-cover ring-1 ring-slate-200"
          onError={(e) => {
            // Fallback on broken image
            e.target.style.display = 'none';
          }}
        />
      ) : (
        <div
          className={`w-full h-full rounded-full flex items-center justify-center text-white bg-gradient-to-br ${gradients[colorIndex]} shadow-xs`}
        >
          {initials}
        </div>
      )}
      {showOnline && (
        <span
          className={`absolute bottom-0 right-0 rounded-full ring-2 ring-white ${dotSizes[size] || 'w-2.5 h-2.5'} ${
            user?.isOnline ? 'bg-emerald-500' : 'bg-slate-300'
          }`}
          title={user?.isOnline ? 'Online' : 'Offline'}
        />
      )}
    </div>
  );
}
