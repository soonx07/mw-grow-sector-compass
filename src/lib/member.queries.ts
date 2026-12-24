import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

// Browser-only reads for the signed-in member; access rules in the database limit each to the caller.
export const myProfileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "profile"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("member_id, full_name, mobile, created_at")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const mySponsorQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "sponsor"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_sponsor");
      if (error) throw new Error(error.message);
      return data[0] ?? null;
    },
  });

export const myTeamQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "team"],
    queryFn: async () => {
      const [team, count] = await Promise.all([supabase.rpc("get_my_team"), supabase.rpc("get_my_team_count")]);
      if (team.error) throw new Error(team.error.message);
      if (count.error) throw new Error(count.error.message);
      return { members: team.data, total: count.data };
    },
  });
