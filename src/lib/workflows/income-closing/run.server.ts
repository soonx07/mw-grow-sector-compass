// Asks the database to run every automatic income closing whose Indian-time moment has come.
// The database skips any closing that is already done, so calling this twice is harmless.
export async function runDueClosings() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("run_due_income_closings");
  if (error) throw new Error(error.message);
  return data ?? 0;
}
