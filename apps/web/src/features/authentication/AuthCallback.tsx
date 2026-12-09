import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { createTeacherProfileFromGoogle, logout } from "../../services/apiAuth";

/** Google brings teachers back here; create the teacher profile if needed. */
export default function AuthCallback() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    async function handleCallback() {
      try {
        const teacher = await createTeacherProfileFromGoogle();
        queryClient.removeQueries({ queryKey: ["student"] });
        queryClient.setQueryData(["teacher"], teacher);
        navigate("/teacher/dashboard", { replace: true });
      } catch (error) {
        console.error(error);
        await logout().catch(() => undefined);
        queryClient.clear();
        toast.error(error instanceof Error ? error.message : "Could not sign in with Google");
        navigate("/teacher/login", { replace: true });
      }
    }

    handleCallback();
  }, [navigate, queryClient]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-brand-300 text-white">
      Signing you in...
    </div>
  );
}
