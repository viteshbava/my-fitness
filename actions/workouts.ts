'use server';

import { createClient } from '@/lib/supabase/server';
import { Workout, WorkoutWithExercises, ApiResponse, ApiSuccessResponse } from '@/types/database';


/**
 * Fetch all workouts
 */
export const fetchWorkouts = async (): Promise<ApiResponse<Workout[]>> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('workouts')
      .select('*')
      .order('date', { ascending: false });

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to fetch workouts',
    };
  }
};

/**
 * Fetch workouts by date range
 */
export const fetchWorkoutsByDateRange = async (
  startDate: string,
  endDate: string
): Promise<ApiResponse<Workout[]>> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('workouts')
      .select('*')
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true });

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to fetch workouts by date range',
    };
  }
};

/**
 * Fetch a single workout by ID with exercises
 */
export const fetchWorkoutById = async (
  workoutId: string
): Promise<ApiResponse<WorkoutWithExercises>> => {
  try {
    const supabase = await createClient();

    // First fetch the workout
    const { data: workout, error: workoutError } = await supabase
      .from('workouts')
      .select('*')
      .eq('id', workoutId)
      .single();

    if (workoutError) return { data: null, error: workoutError.message };
    if (!workout) return { data: null, error: 'Workout not found' };

    // Then fetch the workout exercises with proper ordering
    const { data: workoutExercises, error: exercisesError } = await supabase
      .from('workout_exercises')
      .select(`
        *,
        exercise:exercises (*)
      `)
      .eq('workout_id', workoutId)
      .order('order_index', { ascending: true });

    if (exercisesError) return { data: null, error: exercisesError.message };

    // Combine the data
    const data: WorkoutWithExercises = {
      ...workout,
      workout_exercises: workoutExercises || [],
    };

    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to fetch workout',
    };
  }
};

/**
 * Create a new workout
 */
export const createWorkout = async (
  date: string,
  name: string,
  color: string = 'green'
): Promise<ApiResponse<Workout>> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('workouts')
      .insert({ date, name, color })
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to create workout',
    };
  }
};

/**
 * Update workout name
 */
export const updateWorkoutName = async (
  workoutId: string,
  name: string
): Promise<ApiResponse<Workout>> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('workouts')
      .update({ name })
      .eq('id', workoutId)
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to update workout name',
    };
  }
};

/**
 * Update workout color
 */
export const updateWorkoutColor = async (
  workoutId: string,
  color: string
): Promise<ApiResponse<Workout>> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('workouts')
      .update({ color })
      .eq('id', workoutId)
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to update workout color',
    };
  }
};

/**
 * Delete a workout
 */
export const deleteWorkout = async (
  workoutId: string
): Promise<ApiSuccessResponse> => {
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from('workouts')
      .delete()
      .eq('id', workoutId);

    if (error) return { success: false, error: error.message };
    return { success: true, error: null };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete workout',
    };
  }
};

/**
 * Fetch workouts for a specific date
 */
export const fetchWorkoutsByDate = async (
  date: string
): Promise<ApiResponse<Workout[]>> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('workouts')
      .select('*')
      .eq('date', date)
      .order('created_at', { ascending: true });

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to fetch workouts for date',
    };
  }
};

/**
 * Copy a workout to a new date with exercises reset to not-yet-started
 */
export const copyWorkoutToDate = async (
  workoutId: string,
  targetDate: string
): Promise<ApiResponse<Workout>> => {
  try {
    const supabase = await createClient();

    // Fetch the source workout
    const { data: sourceWorkout, error: workoutError } = await supabase
      .from('workouts')
      .select('*')
      .eq('id', workoutId)
      .single();

    if (workoutError) return { data: null, error: workoutError.message };
    if (!sourceWorkout) return { data: null, error: 'Workout not found' };

    // Fetch the workout exercises
    const { data: sourceExercises, error: exercisesError } = await supabase
      .from('workout_exercises')
      .select('exercise_id, order_index')
      .eq('workout_id', workoutId)
      .order('order_index', { ascending: true });

    if (exercisesError) return { data: null, error: exercisesError.message };

    // Create the new workout with the same name and color on the target date
    const { data: newWorkout, error: createError } = await supabase
      .from('workouts')
      .insert({
        name: sourceWorkout.name,
        date: targetDate,
        color: sourceWorkout.color || 'green',
      })
      .select()
      .single();

    if (createError) return { data: null, error: createError.message };

    const exercises = sourceExercises || [];

    if (exercises.length > 0) {
      const workoutExercisesData = await Promise.all(
        exercises.map(async (exercise: any) => {
          // Determine default set count from most recent previous workout
          const { data: previousWorkoutExercises } = await supabase
            .from('workout_exercises')
            .select('sets')
            .eq('exercise_id', exercise.exercise_id)
            .order('created_at', { ascending: false })
            .limit(1);

          let defaultSets = [
            { set_number: 1, weight: null, reps: null },
            { set_number: 2, weight: null, reps: null },
            { set_number: 3, weight: null, reps: null },
          ];

          if (previousWorkoutExercises && previousWorkoutExercises.length > 0) {
            const previousSets = previousWorkoutExercises[0].sets || [];
            const completedSets = previousSets.filter(
              (set: any) =>
                (set.weight !== null && set.weight !== undefined) ||
                (set.reps !== null && set.reps !== undefined)
            );

            if (completedSets.length > 0) {
              defaultSets = Array.from({ length: completedSets.length }, (_, index) => ({
                set_number: index + 1,
                weight: null,
                reps: null,
              }));
            }
          }

          return {
            workout_id: newWorkout.id,
            exercise_id: exercise.exercise_id,
            order_index: exercise.order_index,
            sets: defaultSets,
          };
        })
      );

      const { error: insertError } = await supabase
        .from('workout_exercises')
        .insert(workoutExercisesData);

      if (insertError) {
        await supabase.from('workouts').delete().eq('id', newWorkout.id);
        return { data: null, error: insertError.message };
      }
    }

    return { data: newWorkout, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to copy workout',
    };
  }
};
