import { queryOptions, infiniteQueryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

const nodeSchema = z.object({
  member_id: z.string(), full_name: z.string(), created_at: z.string(), activated_at: z.string().nullable(),
  direct_members: z.number(), team_members: z.number(), short_amount: z.number(), long_amount: z.number(),
  topup_amount: z.number(), team_volume: z.number(),
});
export type TreeMember = z.infer<typeof nodeSchema>;
const pageSchema = z.object({ nodes: z.array(nodeSchema), total: z.number() });
export async function readTree(parent: string | null, search = "", offset = 0) {
  const { data, error } = await supabase.rpc("get_my_tree", { ...(parent === null ? {} : { p_parent: parent }), p_search: search.slice(0, 100), p_offset: offset });
  if (error) throw new Error(error.message);
  return pageSchema.parse(data);
}
export const treeRootQuery = (userId: string) => queryOptions({
  queryKey: ["member", userId, "tree-root"], queryFn: () => readTree(null),
});
export function nextTreePage(last: { nodes: TreeMember[]; total: number }, pages: { nodes: TreeMember[] }[]) {
  const loaded = pages.reduce((count, page) => count + page.nodes.length, 0);
  return last.nodes.length > 0 && loaded < last.total ? loaded : undefined;
}
export const treeListQuery = (userId: string, parent: string | null, search = "") => infiniteQueryOptions({
  queryKey: ["member", userId, "tree-list", parent, search], initialPageParam: 0,
  queryFn: ({ pageParam }) => readTree(parent, search, pageParam), getNextPageParam: nextTreePage,
});