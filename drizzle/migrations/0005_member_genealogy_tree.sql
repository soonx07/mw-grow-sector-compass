CREATE FUNCTION public.get_my_tree(p_parent text DEFAULT NULL, p_search text DEFAULT '', p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please log in again'; END IF;
 IF p_offset < 0 OR length(coalesce(p_search,'')) > 100 THEN RAISE EXCEPTION 'Invalid tree search'; END IF;
 WITH RECURSIVE down AS (
 SELECT p.id, p.member_id, p.full_name, p.created_at, p.activated_at, NULL::uuid AS parent_id, ARRAY[p.id] AS path FROM public.profiles p WHERE p.id = auth.uid()
 UNION ALL
 SELECT p.id,p.member_id,p.full_name,p.created_at,p.activated_at,p.sponsor_id,d.path || p.id FROM public.profiles p JOIN down d ON p.sponsor_id=d.id WHERE NOT p.id=ANY(d.path)
 ), matches AS (
 SELECT d.* FROM down d WHERE
 CASE WHEN trim(coalesce(p_search,'')) <> '' THEN strpos(lower(d.full_name),lower(trim(p_search)))>0 OR strpos(lower(d.member_id),lower(trim(p_search)))>0
 WHEN p_parent IS NULL THEN d.id=auth.uid()
 ELSE d.parent_id=(SELECT x.id FROM down x WHERE x.member_id=p_parent) END
 ), page AS (SELECT * FROM matches ORDER BY member_id LIMIT 50 OFFSET p_offset), enriched AS (
 SELECT p.member_id,p.full_name,p.created_at,p.activated_at,
 (SELECT count(*) FROM public.profiles c WHERE c.sponsor_id=p.id) AS direct_members,
 (SELECT count(*) FROM down c WHERE c.id<>p.id AND p.id=ANY(c.path)) AS team_members,
 coalesce((SELECT sum(i.amount) FROM public.investments i WHERE i.user_id=p.id AND i.account='short'),0) AS short_amount,
 coalesce((SELECT sum(i.amount) FROM public.investments i WHERE i.user_id=p.id AND i.account='long'),0) AS long_amount,
 coalesce((SELECT sum(i.amount) FROM public.investments i WHERE i.user_id=p.id AND i.source='topup'),0) AS topup_amount,
 coalesce((SELECT sum(i.amount) FROM public.investments i JOIN down c ON c.id=i.user_id WHERE c.id<>p.id AND p.id=ANY(c.path)),0) AS team_volume
 FROM page p
 ) SELECT jsonb_build_object('nodes',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.member_id) FROM enriched e),'[]'::jsonb),'total',(SELECT count(*) FROM matches)) INTO v_result;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.get_my_tree(text,text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_tree(text,text,integer) TO authenticated;