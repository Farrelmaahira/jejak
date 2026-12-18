import { useEffect, useRef, useState } from "react";
import type { AiRetryWait, ApiResult } from "@/interfaces/api";
import { withAiRetry } from "@/lib/api/ai-retry";

export function useAiRetry() {
  const ctl = useRef<AbortController | null>(null);
  const [wait, setWait] = useState<AiRetryWait | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  const run = <T>(call: () => Promise<ApiResult<T>>) => {
    ctl.current?.abort();
    ctl.current = new AbortController();
    setWait(null);
    return withAiRetry(call, ctl.current.signal, setWait);
  };
  const cancel = () => {
    ctl.current?.abort();
    setWait(null);
  };
  return { wait, run, cancel };
}
