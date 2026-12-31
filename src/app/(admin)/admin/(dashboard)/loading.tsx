import { AdminDashboardSkeleton } from "@/components/ui/Skeleton";

export default function AdminLoading() {
  return (
    <div className="px-5 py-6 lg:px-8" aria-busy="true" aria-label="Loading dashboard content">
      <AdminDashboardSkeleton />
    </div>
  );
}
