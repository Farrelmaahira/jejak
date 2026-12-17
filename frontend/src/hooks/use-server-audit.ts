import { useEffect, useState } from "react";
import type { ApiResult, ContractAudit } from "@/interfaces/api";
import { useAiRetry } from "@/hooks/use-ai-retry";
import { useAiStatus } from "@/hooks/use-ai-status";
import { auditContract } from "@/lib/api/audit-contract";
import { fetchLatestAudit } from "@/lib/api/fetch-latest-audit";

/* The server-side audit of a contract: loads the latest one, and runs a new one on request (with the chosen AI model, retried while the AI starts). */
export function useServerAudit(apiId?: number, enabled = true) {
  // null = not loaded yet; ok with data null = the server has no audit for this contract yet
  const [audit, setAudit] = useState<ApiResult<ContractAudit | null> | null>(
    null,
  );
  const [auditing, setAuditing] = useState(false);
  // asking the AI status also wakes the engine before "Audit ulang" is pressed
  const ai = useAiStatus(Boolean(apiId) && enabled);
  const [model, setModel] = useState("");
  const retry = useAiRetry();

  // a failed load is retried as a load (GET), never as a new audit (POST)
  const [loadFailed, setLoadFailed] = useState(false);
  const load = async () => {
    if (!apiId) return;
    if (!enabled) return;
    const r = await fetchLatestAudit(apiId);
    setAudit(r);
    setLoadFailed(!r.ok);
  };

  useEffect(() => {
    if (!apiId || !enabled) return;
    let active = true;
    fetchLatestAudit(apiId).then((r) => {
      if (!active) return;
      setAudit(r);
      setLoadFailed(!r.ok);
    });
    return () => {
      active = false;
    };
  }, [apiId, enabled]);

  const run = async () => {
    if (!apiId) return;
    setAuditing(true);
    const r = await retry.run(() => auditContract(apiId, model));
    if (!r) return;
    setAudit(r);
    setLoadFailed(false);
    setAuditing(false);
  };

  return {
    audit,
    auditing,
    wait: retry.wait,
    ai,
    model,
    setModel,
    run,
    retry: loadFailed ? load : run,
    clear: () => setAudit({ ok: true, data: null }),
  };
}
