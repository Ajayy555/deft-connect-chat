/**
 * Skeleton — shimmer placeholder for loading states.
 */
export function SkeletonLine({ className = '' }) {
  return <div className={`skeleton h-3 rounded ${className}`} />;
}

export function SkeletonConversationItem() {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <div className="skeleton w-10 h-10 rounded-full flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="skeleton h-3 w-1/3 rounded" />
        <div className="skeleton h-2.5 w-2/3 rounded" />
      </div>
    </div>
  );
}

export function SkeletonMessage({ isSent = false }) {
  return (
    <div className={`flex ${isSent ? 'justify-end' : 'justify-start'} gap-2 mb-3`}>
      {!isSent && <div className="skeleton w-8 h-8 rounded-full flex-shrink-0" />}
      <div className="space-y-1.5">
        <div className={`skeleton h-9 ${isSent ? 'w-40' : 'w-56'} rounded-2xl`} />
        <div className={`skeleton h-2 w-12 rounded ${isSent ? 'ml-auto' : ''}`} />
      </div>
    </div>
  );
}

export default SkeletonConversationItem;
