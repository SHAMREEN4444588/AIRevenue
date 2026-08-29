import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import type { StageUpdate } from "../lib/types";
import { client, type RangeKey } from "../services/apiClient";
import { useApp } from "../store/appStore";

export const qk = {
  dashboard: (range: RangeKey) => ["dashboard", range] as const,
  opportunities: (f: Record<string, unknown>) => ["opportunities", JSON.stringify(f)] as const,
  opportunity: (id: string) => ["opportunity", id] as const,
  agents: () => ["agents"] as const,
  audit: (f: Record<string, unknown>) => ["audit", JSON.stringify(f)] as const,
  insights: () => ["insights"] as const,
};

export function useDashboard(range: RangeKey) {
  return useQuery({
    queryKey: qk.dashboard(range),
    queryFn: () => client.dashboard(range),
    placeholderData: keepPreviousData,
    retry: 1,
  });
}

export function useOpportunities(f: { status?: string; impact?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: qk.opportunities(f),
    queryFn: () => client.opportunities(f),
    placeholderData: keepPreviousData,
    retry: 1,
  });
}

export function useOpportunity(id: string | undefined) {
  return useQuery({
    queryKey: qk.opportunity(id ?? "none"),
    queryFn: () => client.opportunity(id!),
    enabled: !!id,
    retry: 1,
  });
}

export function useAgents() {
  return useQuery({ queryKey: qk.agents(), queryFn: () => client.agents(), retry: 1 });
}

export function useAudit(f: { page?: number; eventType?: string; actorType?: string }) {
  return useQuery({
    queryKey: qk.audit(f),
    queryFn: () => client.audit(f),
    placeholderData: keepPreviousData,
    retry: 1,
  });
}

export function useInsights() {
  return useQuery({ queryKey: qk.insights(), queryFn: () => client.insights(), retry: 1 });
}

/* ── mutations ─────────────────────────────────────────────────────────── */

function useInvalidate() {
  const qc = useQueryClient();
  const bump = useApp((s) => s.bumpRun);
  return useCallback(
    (keys: (readonly unknown[])[] = []) => {
      for (const k of keys) qc.invalidateQueries({ queryKey: k });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["opportunities"] });
      bump();
    },
    [qc, bump],
  );
}

export function useApprove() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) => client.approve(id, comment),
    onSuccess: (_d, v) => inv([qk.opportunity(v.id), qk.agents()]),
  });
}

export function useExecute() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => client.execute(id),
    onSuccess: (_d, id) => inv([qk.opportunity(id), qk.agents(), qk.insights()]),
  });
}

export function useReject() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) => client.reject(id, comment),
    onSuccess: (_d, v) => inv([qk.opportunity(v.id), qk.agents()]),
  });
}

export function useModify() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: ({ id, discountPercent, comment }: { id: string; discountPercent: number; comment?: string }) =>
      client.modify(id, { discountPercent, comment }),
    onSuccess: (_d, v) => inv([qk.opportunity(v.id), qk.agents()]),
  });
}

export function useRunAgents() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: ({ mode, onStage }: { mode: "auto" | "violation" | "success"; onStage?: (u: StageUpdate) => void }) =>
      client.runAgents(mode, onStage),
    onSuccess: () => inv([qk.agents(), qk.insights()]),
  });
}

export function friendlyMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Something unexpected happened. Please try again.";
}
