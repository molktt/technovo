import React from 'react';
import { cn } from './index';

/**
 * SegmentedTabs - tab selector dengan tampilan pill/segmented control
 * Sesuai dengan DESIGN.md: container bg-gray-100, tab aktif bg-white dengan shadow
 */
export function SegmentedTabs({ tabs, value, onChange, className = '' }) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 p-1 bg-gray-100 rounded-lg',
        className
      )}
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = value === tab.key;
        const Icon = tab.icon;

        return (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            role="tab"
            aria-selected={isActive}
            className={cn(
              'flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md transition-all duration-150',
              isActive
                ? 'bg-white text-primary shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            )}
          >
            {Icon && <Icon size={14} className="flex-shrink-0" />}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedTabs;
