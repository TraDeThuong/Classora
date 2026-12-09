import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  getClassAttendance,
  getSessionAttendance,
  saveSessionAttendance,
} from "../../services/apiAttendance";
import { rescheduleSession } from "../../services/apiCalendars";

export function useSessionAttendance(sessionId: number) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["attendance", sessionId],
    queryFn: () => getSessionAttendance(sessionId),
  });
  return { data, isLoading, error };
}

export function useSaveAttendance() {
  const queryClient = useQueryClient();
  const { mutate: saveAttendance, isPending: isSaving } = useMutation({
    mutationFn: saveSessionAttendance,
    onSuccess: (data) => {
      toast.success("Attendance saved");
      queryClient.setQueryData(["attendance", data.session.id], data);
      queryClient.invalidateQueries({ queryKey: ["schedules"] });
      queryClient.invalidateQueries({ queryKey: ["class-attendance"] });
    },
    onError: (err) => toast.error(err.message),
  });
  return { saveAttendance, isSaving };
}

export function useClassAttendance(classId: number, month: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["class-attendance", classId, month],
    queryFn: () => getClassAttendance(classId, month),
  });
  return { data, isLoading, error };
}

export function useReschedule() {
  const queryClient = useQueryClient();
  const { mutate: reschedule, isPending: isRescheduling } = useMutation({
    mutationFn: rescheduleSession,
    onSuccess: () => {
      toast.success("Session moved");
      queryClient.invalidateQueries({ queryKey: ["schedules"] });
      queryClient.invalidateQueries({ queryKey: ["class-attendance"] });
    },
    onError: (err) => toast.error(err.message),
  });
  return { reschedule, isRescheduling };
}
