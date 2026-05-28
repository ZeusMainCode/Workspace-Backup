export interface WorkEntry {
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string; // HH:MM
  pauseMin: number;
  hours: number;
  earnings: number;
}

export interface AppSettings {
  hourlyRate: number;
  minijobLimit: number;
  visibleSections: {
    minijob: boolean;
    todo: boolean;
    projects: boolean;
    wishlist: boolean;
    bucketlist: boolean;
    calories: boolean;
  };
}

export type TodoStatus = "open" | "in_progress" | "done";

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  status: TodoStatus;
  createdAt: string;
}

export interface ProjectTask {
  id: string;
  text: string;
  done: boolean;
}

export interface ProjectLink {
  id: string;
  title: string;
  url: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string; // accent hex color
  imagePaths: string[]; // e.g. "/project-images/foto.jpg"
  tasks: ProjectTask[];
  links: ProjectLink[];
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  name: string;
  price: number | null;
  url: string;
  bought: boolean;
  createdAt: string;
}

export interface WishlistCategory {
  id: string;
  name: string;
  items: WishlistItem[];
  createdAt: string;
}

export interface BucketlistLink {
  id: string;
  title: string;
  url: string;
}

export interface BucketlistItem {
  id: string;
  headline: string;
  description: string;
  links: BucketlistLink[];
  imagePaths: string[];
  done: boolean;
  createdAt: string;
}

export interface BucketlistCategory {
  id: string;
  name: string;
  items: BucketlistItem[];
  createdAt: string;
}

export interface FoodMacros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
}

export interface FoodEntry {
  id: string;
  name: string;
  barcode?: string;
  portionG: number;
  per100g: FoodMacros;
  createdAt: string;
}

export interface DayLog {
  date: string; // YYYY-MM-DD
  entries: FoodEntry[];
}

export interface CalorieSettings {
  kcalGoal: number;
  proteinGoal: number;
  carbsGoal: number;
  fatGoal: number;
}

export interface AppData {
  settings: AppSettings;
  entries: WorkEntry[];
  todos: TodoItem[];
  projects: Project[];
  wishlist: WishlistCategory[];
  bucketlist: BucketlistCategory[];
  foodLogs: DayLog[];
  calorieSettings: CalorieSettings;
}
