import React, { useState, useEffect, useMemo } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
} from 'date-fns';
import ModalOverlay from './ModalOverlay';
import Button from './Button';

interface CopyWorkoutModalProps {
  isOpen: boolean;
  onCopy: (targetDate: string) => void;
  onCancel: () => void;
  isCopying?: boolean;
}

const CopyWorkoutModal: React.FC<CopyWorkoutModalProps> = ({
  isOpen,
  onCopy,
  onCancel,
  isCopying = false,
}) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  useEffect(() => {
    if (isOpen) {
      setCurrentMonth(new Date());
    }
  }, [isOpen]);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [currentMonth]);

  const handleDayClick = (day: Date) => {
    if (!isSameMonth(day, currentMonth) || isCopying) return;
    onCopy(format(day, 'yyyy-MM-dd'));
  };

  const dayHeaders = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <ModalOverlay isOpen={isOpen} onClose={onCancel}>
      <div className='bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full mx-4 p-5' style={{ maxWidth: '360px' }}>
        <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-1'>Copy Session</h2>
        <p className='text-xs text-gray-500 dark:text-gray-400 mb-4'>
          Tap a day to copy this session to that date.
        </p>

        {/* Month navigation */}
        <div className='flex items-center justify-between mb-3'>
          <button
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            disabled={isCopying}
            className='p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'>
            <svg className='w-4 h-4 text-gray-600 dark:text-gray-300' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
              <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M15 19l-7-7 7-7' />
            </svg>
          </button>
          <span className='text-sm font-semibold text-gray-800 dark:text-white'>
            {format(currentMonth, 'MMMM yyyy')}
          </span>
          <button
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            disabled={isCopying}
            className='p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'>
            <svg className='w-4 h-4 text-gray-600 dark:text-gray-300' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
              <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
            </svg>
          </button>
        </div>

        {/* Day headers */}
        <div className='grid grid-cols-7 mb-1'>
          {dayHeaders.map((d) => (
            <div key={d} className='text-center text-xs font-medium text-gray-400 dark:text-gray-500 py-1'>
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className='grid grid-cols-7 gap-px'>
          {calendarDays.map((day, index) => {
            const isCurrentMonth = isSameMonth(day, currentMonth);
            const isTodayDate = isToday(day);
            const isClickable = isCurrentMonth && !isCopying;

            return (
              <button
                key={index}
                onClick={() => handleDayClick(day)}
                disabled={!isClickable}
                className={`
                  aspect-square flex items-center justify-center rounded-md text-sm transition-all
                  ${isCurrentMonth ? 'text-gray-900 dark:text-white' : 'text-gray-300 dark:text-gray-600 pointer-events-none'}
                  ${isTodayDate && isCurrentMonth ? 'ring-2 ring-blue-500 font-bold text-blue-600 dark:text-blue-400' : ''}
                  ${isClickable ? 'hover:bg-blue-100 dark:hover:bg-blue-900 active:bg-blue-200 dark:active:bg-blue-800 active:scale-95 cursor-pointer' : 'cursor-default'}
                `}>
                {format(day, 'd')}
              </button>
            );
          })}
        </div>

        {/* Loading indicator */}
        {isCopying && (
          <div className='flex items-center justify-center gap-2 mt-4 text-sm text-gray-500 dark:text-gray-400'>
            <div className='animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500'></div>
            Copying...
          </div>
        )}

        {/* Cancel */}
        <div className='mt-4'>
          <Button onClick={onCancel} variant='secondary' fullWidth disabled={isCopying}>
            Cancel
          </Button>
        </div>
      </div>
    </ModalOverlay>
  );
};

export default CopyWorkoutModal;
