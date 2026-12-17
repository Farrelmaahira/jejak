"use client";

import FormAlert from "@/components/atoms/FormAlert";
import Activity from "@/components/molecules/Activity";
import { useActivity } from "@/hooks/use-activity";
import SkeletonList from "@/components/molecules/SkeletonList";

interface ActivityFeedProps {
  limit: number;
  contractId?: number;
  empty?: string;
}

export default function ActivityFeed({
  limit,
  contractId,
  empty,
}: ActivityFeedProps) {
  const { items, error, loading } = useActivity(limit, contractId);
  if (loading)
    return (
      <SkeletonList label="Memuat aktivitas" rows={limit && limit < 4 ? limit : 4} />
    );
  if (error) return <FormAlert>{error}</FormAlert>;
  return <Activity logs={items} empty={empty} />;
}
