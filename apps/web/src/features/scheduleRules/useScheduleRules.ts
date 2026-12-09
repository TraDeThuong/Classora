import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  createScheduleRules,
  deleteScheduleRule,
  getScheduleRules,
} from "../../services/apiScheduleRules";

export function useScheduleRules(classId: number) {
  const { data: rules = [], isLoading, error } = useQuery({
    queryKey: ["schedule-rules", classId],
    queryFn: () => getScheduleRules(classId),
    enabled: Number.isFinite(classId),
  });
  return { rules, isLoading, error };
}

/** Rules generate sessions, so every schedule view must refresh too. */
function useInvalidateSchedules() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["schedule-rules"] });
    queryClient.invalidateQueries({ queryKey: ["schedules"] });
    queryClient.invalidateQueries({ queryKey: ["class-attendance"] });
  };
}

export function useCreateScheduleRules() {
  const invalidate = useInvalidateSchedules();
  const { mutate: createRules, isPending: isCreating } = useMutation({
    mutationFn: createScheduleRules,
    onSuccess: (result) => {
      toast.success(`Recurring schedule saved, ${result.sessions_created} sessions created`);
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  return { createRules, isCreating };
}

export function useDeleteScheduleRule() {
  const invalidate = useInvalidateSchedules();
  const { mutate: deleteRule, isPending: isDeleting } = useMutation({
    mutationFn: deleteScheduleRule,
    onSuccess: () => {
      toast.success("Recurring schedule removed. Past sessions were kept.");
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  return { deleteRule, isDeleting };
}
