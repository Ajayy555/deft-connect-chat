/**
 * TypingIndicator — shows animated dots when someone is typing.
 */
export default function TypingIndicator({ typingUserIds, users }) {
  const names = typingUserIds
    .map((uid) => {
      const u = users.find((x) => (x._id || x.id || '').toString() === uid.toString());
      return u?.name?.split(' ')[0] || null;
    })
    .filter(Boolean);

  if (names.length === 0) return null;

  const label = names.length === 1
    ? `${names[0]} is typing`
    : `${names.slice(0, 2).join(', ')} are typing`;

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100/90 border border-slate-200/80 rounded-full shadow-2xs w-fit mb-2 animate-fade-in select-none">
      {/* Animated dots */}
      <div className="flex gap-1 items-center">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce"
            style={{
              animationDelay: `${i * 0.15}s`,
              animationDuration: '0.9s',
            }}
          />
        ))}
      </div>
      <span className="text-xs font-medium text-slate-600">{label}…</span>
    </div>
  );
}
