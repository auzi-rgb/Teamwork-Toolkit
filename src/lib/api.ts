'use client';
// REST client and react-query hooks. The server sends JSON errors as { error }, which become Error messages here.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Answers, Focus, Result, Test } from '@shared/assessments';
import type { Book, Module } from '@shared/content';
import { withBase } from './base';

export async function api<T = unknown>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(withBase('/api' + path), body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Request failed.');
  return data as T;
}

export type Role = 'admin' | 'manager' | 'member';
export interface Me { id: number; name: string; email: string; role: Role; team: string; mustChange: boolean; inviteCode?: string }
/** Where each kind of person lands after signing in. */
export const homeFor = (role: Role) => (role === 'admin' ? '/admin/users' : role === 'manager' ? '/' : '/overview');
export interface Gate { locked: boolean; done: number; total: number }
export type LearnModule = Module & { completed: boolean; locked?: boolean };
export interface Learn { gate: Gate; books: { intro: string; books: Book[]; together: string }; modules: LearnModule[] }
export type AssessmentView = Partial<Test> & { key: string; title: string; blurb: string; scope: string; type: string; locked?: boolean; completedAt: number | null };
export interface Settings { teamName: string; inviteCode: string; allowSignup: boolean; gateEnabled: boolean }
export interface TeamMember {
  id: number; name: string; email: string; role: 'manager' | 'member'; lastLogin: number | null; loginCount: number; mustChange: boolean;
  assessments: Record<string, number | null>; lessonsDone: number; lessonsTotal: number;
}
export type ResultsMap = Record<string, Result & { completedAt: number }>;
export interface Dim { key: string; name: string; average: number; max: number; status: 'strong' | 'watch' | 'work'; counts: Record<string, number>; advice: string[]; learn: string }
export interface Statement { number: number; text: string; average: number }
export interface ReportTest {
  key: string; title: string; scope: string; responded: number; teamSize: number; summary: string[];
  dimensions?: Dim[]; highPoints?: Statement[]; lowPoints?: Statement[];
  people: { id: number; name: string; dimensions: Result['dimensions']; primaryName: string; secondary: string; blindSpot: string; how: string }[];
  languages?: { key: string; name: string; how: string; primaryCount: number; blindSpotCount: number; averagePoints: number }[];
}
export type Report = { tests: Record<string, ReportTest> };

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<{ user: Me | null; signup?: { supervisor: boolean } }>('/me') });
export const useLearn = () => useQuery({ queryKey: ['learn'], queryFn: () => api<Learn>('/learn') });
export const useAssessments = () => useQuery({ queryKey: ['assessments'], queryFn: () => api<{ gate: Gate; assessments: AssessmentView[] }>('/assessments') });
export const usePlan = () => useQuery({ queryKey: ['plan'], queryFn: () => api<{ plan: string[] }>('/plan') });
export const useResults = () => useQuery({ queryKey: ['results'], queryFn: () => api<{ results: ResultsMap; focus: Focus[] }>('/results') });
export const useTeam = () => useQuery({ queryKey: ['team'], queryFn: () => api<{ members: TeamMember[] }>('/team') });
export const useReport = () => useQuery({ queryKey: ['report'], queryFn: () => api<Report>('/team/report') });
export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings') });
export const useMember = (id: string) => useQuery({
  queryKey: ['member', id], queryFn: () => api<{ member: { id: number; name: string; email: string; role: string }; results: ResultsMap; focus: Focus[] }>(`/team/member/${id}`),
});

// ---- site administrator ----
export interface AdminUser { id: number; name: string; email: string; role: Role; teamId: number | null; team: string; lastLogin: number | null; mustChange: boolean }
export interface DocSummary { key: string; title: string; group: string; edited: number }
export interface DocField { path: string; label: string; original: string; value: string; edited: boolean }
export interface DocView { key: string; title: string; group: string; content: unknown; fields: DocField[] }
export const useAdminUsers = () => useQuery({ queryKey: ['admin-users'], queryFn: () => api<{ users: AdminUser[]; teams: { id: number; name: string }[] }>('/admin/users') });
export const useAdminSettings = () => useQuery({ queryKey: ['admin-settings'], queryFn: () => api<{ supervisorSignup: boolean }>('/admin/settings') });
export const useAdminDocs = () => useQuery({ queryKey: ['admin-docs'], queryFn: () => api<{ docs: DocSummary[] }>('/admin/content') });
export const useAdminDoc = (key: string | null) => useQuery({
  queryKey: ['admin-doc', key], enabled: !!key, queryFn: () => api<DocView>(`/admin/content/doc?key=${encodeURIComponent(key!)}`),
});

/** A POST that refreshes everything on success: simplest way to keep the dashboards honest. */
export function useAction<V, R = unknown>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries() });
}

export type { Answers };
