export const MUSCLE_GROUPS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core"] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENT = ["Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight", "Kettlebell", "Other"] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export type Unit = "kg" | "lbs";

// Row types are `type` aliases, not interfaces: supabase-js needs the implicit index signature.
export type Exercise = {
  id: string;
  user_id: string | null;
  name: string;
  muscle_group: MuscleGroup;
  equipment: Equipment;
  is_custom: boolean;
  created_at: string;
};

export type Workout = {
  id: string;
  user_id: string;
  name: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  total_volume: number;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
};

export type WorkoutSet = {
  id: string;
  workout_id: string;
  exercise_id: string;
  exercise_order: number;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  is_completed: boolean;
  created_at: string;
};

export type WorkoutTemplate = {
  id: string;
  user_id: string | null;
  name: string;
  description: string | null;
  created_at: string;
};

export type TemplateExercise = {
  id: string;
  template_id: string;
  exercise_id: string;
  position: number;
  target_sets: number;
  target_reps: number;
};

export type BodyMetric = {
  id: string;
  user_id: string;
  recorded_at: string;
  weight: number;
  body_fat_pct: number | null;
  is_demo: boolean;
};

export type ExerciseSession = {
  workout_id: string;
  started_at: string;
  exercise_id: string;
  exercise_name: string;
  muscle_group: MuscleGroup;
  set_count: number;
  max_weight: number;
  best_e1rm: number;
  volume: number;
};

export type PreviousSet = {
  exercise_id: string;
  set_number: number;
  weight: number;
  reps: number;
  rpe: number | null;
  performed_at: string;
};

export type PersonalRecord = {
  exercise_id: string;
  exercise_name: string;
  muscle_group: MuscleGroup;
  equipment: Equipment;
  max_weight: number;
  max_weight_reps: number;
  max_weight_at: string;
  best_volume: number;
  best_volume_weight: number;
  best_volume_reps: number;
  best_volume_at: string;
  best_e1rm: number;
  best_e1rm_weight: number;
  best_e1rm_reps: number;
  best_e1rm_at: string;
};

export type TemplateWithExercises = WorkoutTemplate & { template_exercises: TemplateExercise[] };

type Table<Row, Required extends keyof Row, Relationships extends unknown[] = []> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: Relationships;
};

export type Database = {
  public: {
    Tables: {
      exercises: Table<Exercise, "name" | "muscle_group" | "equipment">;
      workouts: Table<Workout, never>;
      workout_sets: Table<WorkoutSet, "workout_id" | "exercise_id" | "set_number">;
      workout_templates: Table<WorkoutTemplate, "name">;
      template_exercises: Table<
        TemplateExercise,
        "template_id" | "exercise_id" | "position",
        [
          {
            foreignKeyName: "template_exercises_template_id_fkey";
            columns: ["template_id"];
            isOneToOne: false;
            referencedRelation: "workout_templates";
            referencedColumns: ["id"];
          },
        ]
      >;
      body_metrics: Table<BodyMetric, "weight">;
    };
    Views: {
      exercise_sessions: { Row: ExerciseSession; Relationships: [] };
    };
    Functions: {
      last_session_sets: { Args: { p_exercise_ids: string[] }; Returns: PreviousSet[] };
      personal_records: { Args: Record<PropertyKey, never>; Returns: PersonalRecord[] };
      lifetime_volume: { Args: Record<PropertyKey, never>; Returns: number };
      finish_workout: { Args: { p_workout_id: string; p_duration_seconds?: number | null }; Returns: Workout };
      save_template: {
        Args: {
          p_template_id: string | null;
          p_name: string;
          p_description: string | null;
          p_exercises: { exercise_id: string; target_sets: number; target_reps: number }[];
        };
        Returns: string;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
