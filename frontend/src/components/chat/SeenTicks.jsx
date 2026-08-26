import { Check, CheckCheck } from 'lucide-react';

/**
 * SeenTicks — 
 * Unread: single check (✓) in soft white
 * Read / Seen: double check (✓✓) in vibrant electric cyan / sky blue (#38bdf8 / text-cyan-300)
 */
export default function SeenTicks({ seenBy = [], isOwn = true }) {
  const isReadByOthers = Array.isArray(seenBy) && seenBy.length > 1;

  if (isReadByOthers) {
    return (
      <span
        className="inline-flex items-center text-cyan-300"
        title={`Seen by ${seenBy.length > 1 ? seenBy.length - 1 : 1} member(s)`}
      >
        <CheckCheck
          size={15}
          className="text-cyan-300 animate-fade-in"
          strokeWidth={2.8}
        />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center text-teal-100/60" title="Delivered">
      <Check
        size={13}
        className="text-teal-100/60 animate-fade-in"
        strokeWidth={2}
      />
    </span>
  );
}
