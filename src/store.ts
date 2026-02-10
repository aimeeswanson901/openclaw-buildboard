import fs from "node:fs";
import path from "node:path";
import os from "node:os";

export type TaskStatus = "todo" | "doing" | "blocked" | "done";
export type ProjectStatus = "todo" | "running" | "finished" | "paused";
export type Priority = "low" | "medium" | "high" | "critical";

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: string;
  owner?: string;
  links?: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  description?: string;
  owner?: string;
  tags?: string[];
  startDate?: string;
  targetDate?: string;
  links?: string[];
  notes?: string;
  tasks: Task[];
  createdAt: string;
  updatedAt: string;
}

export interface BuildBoardData {
  projects: Project[];
}

function expandHome(p: string) {
  if (!p) return p;
  if (p.startsWith("~")) return path.join(os.homedir(), p.slice(1));
  return p;
}

function ensureDir(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export function loadData(filePath: string): BuildBoardData {
  const full = expandHome(filePath);
  if (!fs.existsSync(full)) return { projects: [] };
  try {
    const raw = fs.readFileSync(full, "utf8");
    const parsed = JSON.parse(raw || "{}");
    return { projects: Array.isArray(parsed.projects) ? parsed.projects : [] };
  } catch {
    return { projects: [] };
  }
}

export function saveData(filePath: string, data: BuildBoardData) {
  const full = expandHome(filePath);
  ensureDir(full);
  fs.writeFileSync(full, JSON.stringify(data, null, 2));
}

export function nowIso() {
  return new Date().toISOString();
}

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}
