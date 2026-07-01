import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Profile, UpdateProfileInput } from "@secondmind/shared";
import { supabase } from "@/lib/supabase";

const KEY = ["profile"] as const;

export function useProfile() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Profile | null> => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;

      // Garante a existência do profile (caso o trigger não tenha criado).
      if (!data) {
        const { data: created, error: insErr } = await supabase
          .from("profiles")
          .insert({ id: user.id })
          .select()
          .single();
        if (insErr) throw insErr;
        return created as Profile;
      }
      return data as Profile;
    },
    staleTime: 60_000,
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: UpdateProfileInput): Promise<Profile> => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão expirada.");

      const { data, error } = await supabase
        .from("profiles")
        .update(patch)
        .eq("id", user.id)
        .select()
        .single();
      if (error) throw error;
      return data as Profile;
    },
    onSuccess: (profile) => {
      qc.setQueryData(KEY, profile);
      qc.invalidateQueries({ queryKey: KEY });
    },
  });
}
