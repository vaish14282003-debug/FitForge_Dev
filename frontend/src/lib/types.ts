export type Role = "SUPER_ADMIN" | "GYM_OWNER" | "TRAINER" | "STAFF" | "MEMBER";

// Mirrors backend/src/config/roles.js.
export type Permission =
  | "profile:read:own"
  | "profile:update:own"
  | "workout:create"
  | "workout:assign"
  | "clients:read:assigned"
  | "members:manage"
  | "trainers:manage"
  | "revenue:read"
  | "gym:settings"
  | "workout:log"
  | "memberships:manage";

export type UserRef = { id: string; name: string; email: string; avatarUrl?: string | null };

export type FitnessGoal = "LOSE_WEIGHT" | "BUILD_MUSCLE" | "GET_STRONGER" | "IMPROVE_FITNESS" | "STAY_HEALTHY";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  gym: string;
  trainer: UserRef | null;
  avatarUrl: string | null;
  phone: string;
  bio: string;
  heightCm: number | null;
  dateOfBirth: string | null;
  fitnessGoal: FitnessGoal | null;
  isActive: boolean;
  /** When the welcome tour was finished or skipped; null means it hasn't been seen yet. */
  tourCompletedAt: string | null;
  createdAt: string;
};

export type Session = { user: User; permissions: Permission[] };

export type Gym = { id: string; name: string; joinCode?: string };

export type GymOverview = { members: number; trainers: number; staff: number };

export type MuscleGroup =
  | "CHEST"
  | "BACK"
  | "SHOULDERS"
  | "BICEPS"
  | "TRICEPS"
  | "LEGS"
  | "GLUTES"
  | "CORE"
  | "FULL_BODY"
  | "CARDIO";

export type Equipment = "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "KETTLEBELL" | "BODYWEIGHT" | "BAND" | "OTHER";

export type Exercise = {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  instructions: string;
  imageUrl: string | null;
  isCustom: boolean;
  /** Detailed anatomy; empty for custom exercises that don't set it. IDs from the muscle catalog. */
  movementPattern: MovementPattern | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
};

export type MovementPattern =
  | "HORIZONTAL_PUSH"
  | "VERTICAL_PUSH"
  | "HORIZONTAL_PULL"
  | "VERTICAL_PULL"
  | "SQUAT"
  | "HINGE"
  | "LUNGE"
  | "ISOLATION"
  | "CORE"
  | "FULL_BODY"
  | "CARDIO";

export type PlanExercise = {
  exercise: Exercise;
  sets: number;
  reps: string;
  weight: number | null;
  restSeconds: number;
  notes: string;
};

export type PlanDay = { name: string; exercises: PlanExercise[] };

export type WorkoutPlan = {
  id: string;
  name: string;
  description: string;
  days: PlanDay[];
  assignedTo: UserRef[];
  createdBy: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
};

/** Shape the API accepts when creating or replacing a plan. */
export type PlanInput = {
  name: string;
  description: string;
  days: {
    name: string;
    exercises: { exercise: string; sets: number; reps: string; weight: number | null; restSeconds: number; notes: string }[];
  }[];
};

export type LoggedSet = { reps: number; weight: number | null; done: boolean };

export type WorkoutSession = {
  id: string;
  member: UserRef;
  plan: string | null;
  planName: string;
  dayIndex: number;
  dayName: string;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  totalVolume: number;
  completedSets: number;
  notes: string;
  entries: {
    exercise: string;
    exerciseName: string;
    muscleGroup: MuscleGroup;
    target: { sets: number; reps: string; weight: number | null };
    sets: LoggedSet[];
  }[];
  prs: { exercise: string; exerciseName: string; weight: number; reps: number }[];
  review: { reviewedBy: { id: string; name: string } | null; reviewedAt: string | null; comment: string };
  /** Copies sent to connected fitness services (Strava…), one per provider. */
  exports?: SessionExport[];
};

export type SessionExport = {
  provider: string;
  status: "uploaded" | "failed";
  externalId: string | null;
  url: string | null;
  error: string | null;
  at: string;
};

export type IntegrationConnection = {
  provider: string;
  externalId: string;
  displayName: string;
  scope: string;
  expiresAt: string;
  autoUpload: boolean;
};
/** A fitness service this server offers, with the member's connection to it (if any). */
export type Integration = { provider: string; name: string; connection: IntegrationConnection | null };

export type TrainingSummary = {
  totalWorkouts: number;
  streak: number;
  trainedToday: boolean;
  week: { date: string; count: number; volume: number }[];
  nextUp: { planId: string; dayIndex: number }[];
  recentPrs: { exercise: string; exerciseName: string; weight: number; reps: number; achievedAt: string }[];
};

export type PreviousSets = Record<string, { completedAt: string; sets: LoggedSet[] }>;

export type SessionInput = {
  planId: string;
  dayIndex: number;
  startedAt: string;
  /** When it finished; differs from the upload time for workouts logged offline. */
  completedAt?: string;
  /** Random per-workout id, so a retried upload is saved once. */
  clientId?: string;
  notes: string;
  entries: { exercise: string; sets: LoggedSet[] }[];
};

export type Measurements = { chest: number | null; waist: number | null; hips: number | null; arm: number | null; thigh: number | null };

export type BodyMetric = {
  id: string;
  day: string;
  weight: number | null;
  bodyFat: number | null;
  measurements: Measurements;
  note: string;
};

export type ProgressMetrics = {
  member: { id: string; name: string };
  goal: { targetWeight: number | null };
  metrics: BodyMetric[];
};

export type TrainingProgress = {
  weekly: { weekStart: string; workouts: number; volume: number }[];
  exercises: { exercise: string; name: string; muscleGroup: MuscleGroup; sessions: number; bestWeight: number | null }[];
};

export type StrengthSeries = {
  exercise: { id: string; name: string };
  points: { date: string; bestWeight: number | null; e1rm: number | null; topSet: { weight: number; reps: number } | null; reps: number; volume: number }[];
};

export type MetricInput = {
  day: string;
  weight?: number | null;
  bodyFat?: number | null;
  measurements?: Partial<Measurements>;
  note?: string;
};

export type Attendance = { id: string; member: string; day: string; checkedInAt: string; method: "QR" | "STAFF" };

export type AttendanceSummary = {
  checkedInToday: boolean;
  todayAt: string | null;
  thisMonth: number;
  last30Days: number;
  total: number;
  days: string[];
};

export type AttendanceStats = {
  today: number;
  daily: { day: string; count: number }[];
  checkIns: (Omit<Attendance, "member"> & { member: UserRef })[];
};

export type CheckInResult = { attendance: Attendance; alreadyCheckedIn: boolean; member?: { id: string; name: string } };

export type MembershipPlan = {
  id: string;
  name: string;
  durationMonths: number;
  price: number;
  description: string;
  isActive: boolean;
};

export type PaymentMethod = "CASH" | "UPI" | "CARD" | "BANK" | "OTHER";

export type Membership = {
  id: string;
  member: string | UserRef;
  plan: string;
  planName: string;
  durationMonths: number;
  price: number;
  startDate: string;
  endDate: string;
  status: "UPCOMING" | "ACTIVE" | "EXPIRED" | "CANCELLED";
  daysLeft: number | null;
  payment: { status: "PAID" | "PENDING"; method: PaymentMethod | null; reference: string; paidAt: string | null };
  renewalOf: string | null;
  cancelledAt: string | null;
};

export type Standing = "ACTIVE" | "EXPIRING" | "UPCOMING" | "EXPIRED" | "NONE";

export type RosterEntry = {
  member: { id: string; name: string; email: string; isActive: boolean; avatarUrl: string | null };
  status: Standing;
  current: Membership | null;
  upcoming: Membership | null;
  latest: Membership | null;
  pendingPayments: number;
};

export type MembershipOverview = {
  activeMembers: number;
  expiringSoon: (Membership & { member: UserRef })[];
  expiringDays: number;
  recentlyExpired: number;
  pendingPayments: { count: number; amount: number };
  revenue?: { thisMonth: number; lastMonth: number; months: { month: string; amount: number; count: number }[] };
};

export type MyMembership = {
  status: Standing;
  current: Membership | null;
  upcoming: Membership | null;
  latest: Membership | null;
  history: Membership[];
};

export type PaymentInput = { status: "PAID" | "PENDING"; method?: PaymentMethod | null; reference?: string };

export type WeeklyBlock = { day: number; start: string; end: string };
export type Availability = { weekly: WeeklyBlock[]; sessionMinutes: 30 | 45 | 60 | 90 };

export type Slot = { startsAt: string; endsAt: string; available: boolean; yours: boolean };
export type SlotDays = { trainer: UserRef; sessionMinutes: number; days: { date: string; slots: Slot[] }[] };

export type Booking = {
  id: string;
  trainer: UserRef;
  member: UserRef;
  startsAt: string;
  endsAt: string;
  status: "BOOKED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
  notes: string;
};

export type GymClass = {
  id: string;
  title: string;
  description: string;
  location: string;
  trainer: UserRef | null;
  startsAt: string;
  endsAt: string;
  capacity: number;
  spotsLeft: number;
  attendees: string[];
  cancelledAt: string | null;
};

export type NotificationType =
  | "PLAN_ASSIGNED"
  | "WORKOUT_REVIEWED"
  | "BOOKING_CREATED"
  | "BOOKING_CANCELLED"
  | "CLASS_CANCELLED"
  | "MEMBERSHIP_ADDED"
  | "MEMBERSHIP_EXPIRING"
  | "ANNOUNCEMENT"
  | "MESSAGE"
  | "RESOURCE_SHARED";

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  actor: UserRef | null;
  readAt: string | null;
  createdAt: string;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: "EVERYONE" | "MEMBERS" | "TRAINERS" | "STAFF";
  pinned: boolean;
  author: UserRef;
  createdAt: string;
};

export type ClientNote = { id: string; body: string; author: UserRef; createdAt: string };

export type Resource = {
  id: string;
  owner: UserRef;
  title: string;
  description: string;
  fileName: string;
  mimeType: string;
  size: number;
  shareWithAllClients: boolean;
  sharedWith: string[];
  downloadUrl: string;
  createdAt: string;
};

export type Meal = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
export type Macros = { calories: number; protein: number; carbs: number; fat: number };
export type NutritionGoals = { calories: number | null; protein: number | null; carbs: number | null; fat: number | null; waterMl: number | null };
export type FoodSource = "photo" | "describe" | "manual" | "list";
export type FoodEntry = Macros & {
  id: string;
  meal: Meal;
  name: string;
  source?: FoodSource;
  portionsAsked?: number;
  portionsConfirmed?: number;
  photoGuessKept?: boolean;
};
export type NutritionDay = {
  member: { id: string; name: string };
  day: string;
  goals: NutritionGoals;
  log: { day: string; entries: FoodEntry[]; waterMl: number };
  totals: Macros;
  week: (Macros & { day: string; waterMl: number; logged: boolean })[];
};

export type TrainerPerformance = {
  trainer: UserRef & { isActive: boolean };
  clients: number;
  activePlans: number;
  sessions: { completed: number; noShow: number; cancelled: number; upcoming: number };
  classes: { taught: number; fillRate: number | null };
  reviewsGiven: number;
  clientWorkouts: number;
  clientVisitsPerWeek: number | null;
};

// ---- AI coach ----

/** A saved AI answer and when it was written. */
export type Saved<T> = { data: T; generatedAt: string };

export type TitledPoint = { title: string; detail: string };

export type PlanExplanation = {
  summary: string;
  goalFit: string;
  weeklyStructure: { day: string; focus: string; why: string }[];
  principles: TitledPoint[];
  progression: string;
  alternatives: { exercise: string; swapFor: string; reason: string }[];
  tips: string[];
};

export type ProgressInsights = {
  headline: string;
  summary: string;
  consistency: { rating: "great" | "steady" | "patchy" | "getting_started"; note: string };
  wins: TitledPoint[];
  watchouts: TitledPoint[];
  muscleBalance: { group: string; status: "low" | "balanced" | "high"; note: string }[];
  nextSteps: TitledPoint[];
};

export type AiMessage = { role: "user" | "assistant"; content: string; at: string };

export type AiConversation = { id: string; title: string; messages: AiMessage[]; createdAt: string; updatedAt: string };

export type AiConversationSummary = { id: string; title: string; messageCount: number; preview: string; updatedAt: string };

// ---- Intelligence (recovery, progress, nutrition and today's suggestions)

export type SoreGroup = "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "LEGS" | "GLUTES" | "CORE";
export type CheckIn = { id: string; day: string; energy: number | null; sleepHours: number | null; soreness: { group: SoreGroup; level: 1 | 2 | 3 }[] };
export type RecoveryStatus = "ready" | "recovering" | "rest";
export type GroupRecovery = {
  group: SoreGroup;
  status: RecoveryStatus;
  recovered: number;
  hoursSince: number | null;
  lastSets: number;
  sets7: number;
  soreness: number;
  reasons: string[];
};
export type Recovery = {
  score: number;
  level: "good" | "moderate" | "low";
  label: string;
  confidence: "low" | "medium" | "high";
  factors: { effect: "up" | "down" | "neutral"; label: string; detail: string }[];
  groups: GroupRecovery[];
  load: { acuteSets: number; usualSets: number; ratio: number | null; trainingDays7: number; daysInARow: number };
  checkIn: CheckIn | null;
  basedOn: { workouts: number; checkIn: boolean };
};
export type TrendStatus = "up" | "steady" | "down" | "no_data";
export type ScoreSection = { status: TrendStatus; headline: string; detail: string };
export type ProgressScorecard = {
  strength: ScoreSection & { lifts: { name: string; from: number; to: number; pct: number }[] };
  consistency: ScoreSection & { perWeek: number; target: number; streak: number };
  body: ScoreSection & { changes: { key: string; label: string; from: number; to: number; change: number; since: string }[]; weight: { from: number; to: number; change: number; since: string } | null };
  goal: ScoreSection & { percent: number | null };
  nutrition: ScoreSection;
};
export type NutritionTrends = {
  days: (Macros & { day: string; logged: boolean; entries: number; waterMl: number })[];
  loggedDays: number;
  loggedDaysLastWeek: number;
  consistentWeeks: number;
  averages: Macros | null;
  lastWeekAverages: { calories: number; protein: number } | null;
  adherence: { calories?: number; protein?: number };
  goals: NutritionGoals;
  today: Macros & { waterMl: number; entries: number };
  remaining: { calories: number | null; protein: number | null };
  insights: { kind: "good" | "watch" | "habit"; title: string; detail: string }[];
};
export type TodayPick = {
  id: string;
  kind: "train" | "recover" | "nutrition" | "habit";
  title: string;
  detail: string;
  reasons: string[];
  sources: ("recovery" | "progress" | "nutrition")[];
};
export type Intelligence = {
  member: { id: string; name: string };
  day: string;
  today: TodayPick[];
  recovery: Recovery;
  progress: ProgressScorecard;
  nutrition: NutritionTrends;
  disclaimer: string;
};
export type NutritionLoggingReport = {
  from: string;
  to: string;
  members: number;
  loggers: number;
  entries: number;
  bySource: Record<FoodSource | "other", number>;
  completion: number | null;
  portionsConfirmed: number | null;
  photoGuessKept: number | null;
  consistency: number | null;
  avgDaysPerWeek: number | null;
};
