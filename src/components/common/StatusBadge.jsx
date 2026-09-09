import React from 'react';
import { STATUS_COLORS, LEAVE_STATUSES } from '../../utils/constants';

export const StatusBadge = ({ status, size = 'md', className = '' }) => {
  const colorClass = STATUS_COLORS[status] || 'bg-slate-100 text-slate-700 border-slate-300';

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-xs font-medium',
    lg: 'px-3 py-1.5 text-sm font-semibold',
  };

  const getDotColor = () => {
    switch (status) {
      case LEAVE_STATUSES.APPROVED:
        return 'bg-emerald-500';
      case LEAVE_STATUSES.REJECTED:
        return 'bg-rose-500';
      case LEAVE_STATUSES.EXIT_RECORDED:
        return 'bg-indigo-500';
      case LEAVE_STATUSES.COMPLETED:
        return 'bg-slate-500';
      case LEAVE_STATUSES.PARENT_VERIFIED:
        return 'bg-blue-500';
      default:
        return 'bg-amber-500';
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border shadow-sm ${colorClass} ${sizeClasses[size] || sizeClasses.md} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${getDotColor()} shrink-0`} />
      <span className="whitespace-nowrap">{status || 'Unknown'}</span>
    </span>
  );
};
