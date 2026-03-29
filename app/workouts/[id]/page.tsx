'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { fetchWorkoutById, deleteWorkout, updateWorkoutName, updateWorkoutColor, copyWorkoutToDate } from '@/actions/workouts';
import {
  updateWorkoutExercisesOrder,
  fetchBestSetsForExercises,
} from '@/actions/workout-exercises';
import { WorkoutWithExercises, WorkoutExerciseWithExercise, Set } from '@/types/database';
import AlertModal from '@/components/AlertModal';
import ConfirmationModal from '@/components/ConfirmationModal';
import RenameWorkoutModal from '@/components/RenameWorkoutModal';
import ColorSelectorModal from '@/components/ColorSelectorModal';
import { useToast } from '@/components/ToastProvider';
import { format } from 'date-fns';
import { formatSetsSummary } from '@/lib/controllers/workout-exercise-controller';
import KebabMenu from '@/components/KebabMenu';
import CopyWorkoutModal from '@/components/CopyWorkoutModal';
import { getColorPillClasses } from '@/lib/utils/colors';
import SectionLoader from '@/components/SectionLoader';
import SwapButton from '@/components/SwapButton';
import SupersetButton from '@/components/SupersetButton';
import SwapAnimationStyles from '@/components/SwapAnimationStyles';

// Exercise Card Component
interface ExerciseCardProps {
  workoutExercise: WorkoutExerciseWithExercise;
  workoutId: string;
  bestSet: Set | null;
  loadingBestSet: boolean;
  animationDirection?: 'up' | 'down' | null;
}

const ExerciseCard: React.FC<ExerciseCardProps> = ({
  workoutExercise,
  workoutId,
  bestSet,
  loadingBestSet,
  animationDirection,
}) => {
  const router = useRouter();

  const handleClick = () => {
    router.push(`/workouts/${workoutId}/exercises/${workoutExercise.id}`);
  };

  // Get completion status and formatting
  const sets = workoutExercise.sets || [];
  const setsSummary = formatSetsSummary(sets);

  // Animation classes based on direction
  const getAnimationClass = () => {
    if (animationDirection === 'up') {
      return 'animate-slide-up';
    }
    if (animationDirection === 'down') {
      return 'animate-slide-down';
    }
    return '';
  };

  return (
    <div
      onClick={handleClick}
      className={`bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg hover:border hover:border-blue-500 dark:hover:border-blue-400 active:shadow-md active:scale-[0.98] active:border-blue-600 dark:active:border-blue-500 transition-all border border-transparent cursor-pointer ${getAnimationClass()}`}>
      <h3 className='text-xl font-semibold text-gray-900 dark:text-white mb-2'>
        {workoutExercise.exercise.name}
      </h3>
      {/* Pattern - Prominent */}
      <div className='mb-3'>
        <span className='inline-block px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-md text-base font-semibold'>
          {workoutExercise.exercise.pattern}
        </span>
      </div>
      <div className='space-y-1 text-sm text-gray-600 dark:text-gray-400'>
        <SectionLoader
          loading={loadingBestSet}
          skeleton='text'
          skeletonLines={1}
          isEmpty={!bestSet}>
          {bestSet && (
            <p>
              <span className='font-medium'>Best Set:</span> {bestSet.weight}kg × {bestSet.reps}reps
            </p>
          )}
        </SectionLoader>
        <p className='font-medium text-gray-700 dark:text-gray-300'>{setsSummary}</p>
      </div>
    </div>
  );
};

const WorkoutDetailPage = () => {
  const params = useParams();
  const router = useRouter();
  const workoutId = params.id as string;
  const { showToast } = useToast();

  const [workout, setWorkout] = useState<WorkoutWithExercises | null>(null);
  const [workoutExercises, setWorkoutExercises] = useState<WorkoutExerciseWithExercise[]>([]);
  const [bestSets, setBestSets] = useState<Record<string, Set | null>>({});
  const [loading, setLoading] = useState(true);
  const [loadingBestSets, setLoadingBestSets] = useState(false);

  // Animation state: tracks which cards are animating and their direction
  const [animatingCards, setAnimatingCards] = useState<Record<string, 'up' | 'down'>>({});

  // Alert modal state
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [alertModalContent, setAlertModalContent] = useState({
    title: '',
    message: '',
    type: 'error' as 'error' | 'warning' | 'info' | 'success',
  });

  // Delete workout confirmation modal state
  const [deleteWorkoutModalOpen, setDeleteWorkoutModalOpen] = useState(false);

  // Rename workout modal state
  const [renameWorkoutModalOpen, setRenameWorkoutModalOpen] = useState(false);
  const [newWorkoutName, setNewWorkoutName] = useState('');

  // Color selector modal state
  const [colorSelectorModalOpen, setColorSelectorModalOpen] = useState(false);

  // Copy workout modal state
  const [copyWorkoutModalOpen, setCopyWorkoutModalOpen] = useState(false);
  const [isCopying, setIsCopying] = useState(false);

  const showAlert = (
    title: string,
    message: string,
    type: 'error' | 'warning' | 'info' | 'success' = 'error'
  ) => {
    setAlertModalContent({ title, message, type });
    setAlertModalOpen(true);
  };

  useEffect(() => {
    loadWorkout();
  }, [workoutId]);

  /**
   * Phase 1: Load only workout data to show page quickly
   */
  const loadWorkout = async () => {
    setLoading(true);
    const { data, error } = await fetchWorkoutById(workoutId);

    if (error) {
      showAlert('Error Loading Workout', error, 'error');
      setLoading(false);
      return;
    }

    if (data) {
      setWorkout(data);
      setWorkoutExercises(data.workout_exercises || []);
      setLoading(false);

      // Phase 2: Load best sets progressively in background
      const exerciseIds = (data.workout_exercises || []).map((we) => we.exercise_id);
      if (exerciseIds.length > 0) {
        loadBestSets(exerciseIds);
      }
    } else {
      setLoading(false);
    }
  };

  /**
   * Phase 2: Load best sets for all exercises progressively
   */
  const loadBestSets = async (exerciseIds: string[]) => {
    setLoadingBestSets(true);
    const { data: bestSetsData } = await fetchBestSetsForExercises(exerciseIds);
    if (bestSetsData) {
      setBestSets(bestSetsData);
    }
    setLoadingBestSets(false);
  };

  const moveExercise = async (fromIndex: number, toIndex: number) => {
    // Store original order for reverting if needed
    const originalExercises = [...workoutExercises];

    // Create new array with swapped items
    const reorderedExercises = [...workoutExercises];
    const [movedItem] = reorderedExercises.splice(fromIndex, 1);
    reorderedExercises.splice(toIndex, 0, movedItem);

    // Update state optimistically
    setWorkoutExercises(reorderedExercises);

    // Update order_index for all exercises
    const updates = reorderedExercises.map((we, index) => ({
      id: we.id,
      order_index: index,
    }));

    // Save to database
    const { success, error } = await updateWorkoutExercisesOrder(updates);

    if (error || !success) {
      // Revert on error
      setWorkoutExercises(originalExercises);
      showAlert('Error Reordering', error || 'Failed to save order', 'error');
    }
  };

  const handleSwap = (index: number) => {
    // Swap exercise at index with the one below it (index + 1)
    if (index < workoutExercises.length - 1) {
      const topCardId = workoutExercises[index].id;
      const bottomCardId = workoutExercises[index + 1].id;

      // Set animation directions: top card moves down, bottom card moves up
      setAnimatingCards({
        [topCardId]: 'down',
        [bottomCardId]: 'up',
      });

      // Perform the swap
      moveExercise(index, index + 1);

      // Clear animations after they complete
      setTimeout(() => {
        setAnimatingCards({});
      }, 300);
    }
  };

  const handleRenameWorkoutClick = () => {
    if (workout) {
      setNewWorkoutName(workout.name);
      setRenameWorkoutModalOpen(true);
    }
  };

  const handleChangeColorClick = () => {
    setColorSelectorModalOpen(true);
  };

  const handleColorChange = async (colorId: string) => {
    if (!workout) return;

    const { data, error } = await updateWorkoutColor(workout.id, colorId);

    if (error) {
      showAlert('Error Changing Color', error, 'error');
      return;
    }

    if (data) {
      setWorkout({ ...workout, color: data.color });
      showToast('Workout color updated', 'success');
    }
  };

  const handleRenameWorkout = async () => {
    if (!workout) return;

    if (!newWorkoutName.trim()) {
      showAlert('Name Required', 'Please enter a workout name', 'warning');
      return;
    }

    const { data, error } = await updateWorkoutName(workout.id, newWorkoutName.trim());

    if (error) {
      showAlert('Error Renaming Workout', error, 'error');
      return;
    }

    if (data) {
      setWorkout({ ...workout, name: data.name });
      setRenameWorkoutModalOpen(false);
      showToast('Workout renamed successfully', 'success');
    }
  };

  const handleCopyWorkoutClick = () => {
    setCopyWorkoutModalOpen(true);
  };

  const handleCopyWorkout = async (targetDate: string) => {
    setIsCopying(true);
    const { data, error } = await copyWorkoutToDate(workoutId, targetDate);

    if (error) {
      setIsCopying(false);
      showAlert('Error Copying Session', error, 'error');
      return;
    }

    if (data) {
      setIsCopying(false);
      setCopyWorkoutModalOpen(false);
      showToast('Session copied successfully', 'success');
      const [year, month] = targetDate.split('-');
      router.push(`/workouts?month=${year}-${month}`);
    }
  };

  const handleDeleteWorkoutClick = () => {
    setDeleteWorkoutModalOpen(true);
  };

  const confirmDeleteWorkout = async () => {
    if (!workout) return;

    const { success, error } = await deleteWorkout(workout.id);

    if (error) {
      setDeleteWorkoutModalOpen(false);
      showAlert('Error Deleting Workout', error, 'error');
      return;
    }

    if (success) {
      showToast('Workout deleted successfully', 'success');
      router.push('/workouts');
    }
  };

  const cancelDeleteWorkout = () => {
    setDeleteWorkoutModalOpen(false);
  };

  if (loading) {
    return (
      <div className='min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center'>
        <div className='text-center'>
          <div className='animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto'></div>
          <p className='mt-4 text-gray-600 dark:text-gray-400'>Loading workout...</p>
        </div>
      </div>
    );
  }

  if (!workout) {
    return (
      <div className='min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center'>
        <div className='text-center'>
          <p className='text-gray-600 dark:text-gray-400'>Workout not found</p>
          <Link
            href='/workouts'
            className='mt-4 inline-block text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer'>
            Back to Calendar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-gray-50 dark:bg-gray-900'>
      <SwapAnimationStyles />
      <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8'>
        {/* Header */}
        <div className='mb-8'>
          <Link
            href='/workouts'
            className='text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 mb-4 inline-block cursor-pointer'>
            ← Back to Calendar
          </Link>
          <div className='flex items-start justify-between'>
            <div className='flex items-center gap-3 flex-1'>
              <div
                className={`w-6 h-6 rounded-full ${getColorPillClasses(workout.color)}`}
                aria-label={`Workout color: ${workout.color || 'green'}`}
              />
              <div>
                <h1 className='text-3xl font-bold text-gray-900 dark:text-white mb-1'>
                  {workout.name}
                </h1>
                <p className='text-lg text-gray-600 dark:text-gray-400'>
                  {format(new Date(workout.date), 'EEEE, MMMM d, yyyy')}
                </p>
              </div>
            </div>

            {/* Kebab Menu */}
            <KebabMenu
              items={[
                {
                  label: 'Rename',
                  onClick: handleRenameWorkoutClick,
                  icon: (
                    <svg fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'
                      />
                    </svg>
                  ),
                  isDangerous: false,
                },
                {
                  label: 'Change Color',
                  onClick: handleChangeColorClick,
                  icon: (
                    <svg fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01'
                      />
                    </svg>
                  ),
                  isDangerous: false,
                },
                {
                  label: 'Copy',
                  onClick: handleCopyWorkoutClick,
                  icon: (
                    <svg fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z'
                      />
                    </svg>
                  ),
                  isDangerous: false,
                },
                {
                  label: 'Delete Workout',
                  onClick: handleDeleteWorkoutClick,
                  icon: (
                    <svg fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'
                      />
                    </svg>
                  ),
                  isDangerous: true,
                },
              ]}
            />
          </div>
        </div>

        {/* Exercise List */}
        {workoutExercises.length === 0 ? (
          <Link
            href={`/workouts/${workoutId}/add-exercise`}
            className='block bg-white dark:bg-gray-800 rounded-lg shadow p-12 text-center hover:shadow-lg transition-shadow cursor-pointer'>
            <svg
              className='w-16 h-16 mx-auto text-gray-400 mb-4'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'>
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10'
              />
            </svg>
            <p className='text-gray-500 dark:text-gray-400 text-lg mb-4'>
              No exercises in this workout yet
            </p>
            <span className='inline-block text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300'>
              Add your first exercise
            </span>
          </Link>
        ) : (
          <>
            <div className='space-y-0'>
              {workoutExercises.map((we, index) => (
                <React.Fragment key={we.id}>
                  <ExerciseCard
                    workoutExercise={we}
                    workoutId={workoutId}
                    bestSet={bestSets[we.exercise_id] || null}
                    loadingBestSet={loadingBestSets}
                    animationDirection={animatingCards[we.id] || null}
                  />
                  {/* Swap and Superset buttons between cards (not after the last one) */}
                  {index < workoutExercises.length - 1 && (
                    <div className='flex justify-between items-center py-1'>
                      <SwapButton onSwap={() => handleSwap(index)} />
                      <SupersetButton
                        workoutId={workoutId}
                        exerciseId1={we.id}
                        exerciseId2={workoutExercises[index + 1].id}
                      />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Add Exercise Button - shown at the bottom when exercises exist */}
            <div className='mt-6'>
              <Link
                href={`/workouts/${workoutId}/add-exercise`}
                className='inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 active:scale-95 text-white font-medium rounded-md transition-all cursor-pointer'>
                <svg className='w-5 h-5 mr-2' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M12 4v16m8-8H4'
                  />
                </svg>
                Add Exercise
              </Link>
            </div>
          </>
        )}
      </div>

      {/* Alert Modal */}
      <AlertModal
        isOpen={alertModalOpen}
        title={alertModalContent.title}
        message={alertModalContent.message}
        type={alertModalContent.type}
        onClose={() => setAlertModalOpen(false)}
      />

      {/* Delete Workout Confirmation Modal */}
      <ConfirmationModal
        isOpen={deleteWorkoutModalOpen}
        title='Delete Workout'
        message={`Are you sure you want to delete this workout from ${
          workout ? format(new Date(workout.date), 'MMMM d, yyyy') : ''
        }? This will also remove all exercises in this workout. This action cannot be undone.`}
        confirmText='Delete Workout'
        cancelText='Cancel'
        onConfirm={confirmDeleteWorkout}
        onCancel={cancelDeleteWorkout}
        isDangerous={true}
      />

      {/* Rename Workout Modal */}
      <RenameWorkoutModal
        isOpen={renameWorkoutModalOpen}
        workoutName={newWorkoutName}
        onWorkoutNameChange={setNewWorkoutName}
        onSave={handleRenameWorkout}
        onCancel={() => {
          setRenameWorkoutModalOpen(false);
          setNewWorkoutName('');
        }}
      />

      {/* Color Selector Modal */}
      <ColorSelectorModal
        isOpen={colorSelectorModalOpen}
        selectedColorId={workout?.color || 'green'}
        onColorChange={handleColorChange}
        onClose={() => setColorSelectorModalOpen(false)}
      />

      {/* Copy Workout Modal */}
      <CopyWorkoutModal
        isOpen={copyWorkoutModalOpen}
        onCopy={handleCopyWorkout}
        onCancel={() => setCopyWorkoutModalOpen(false)}
        isCopying={isCopying}
      />
    </div>
  );
};

export default WorkoutDetailPage;
