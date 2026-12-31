import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Dashboard from "@/components/dashboard";
import HouseholdSetup from "@/components/household-setup";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const { data: membership } = await supabase.from("household_members").select("household_id").eq("user_id", user.id).maybeSingle();
  if (!membership) return <HouseholdSetup name={profile?.full_name || user.user_metadata?.full_name || "there"} />;

  const { data: householdMembers } = await supabase.from("household_members").select("user_id").eq("household_id", membership.household_id);
  const memberIds = (householdMembers || []).map((member: { user_id: string }) => member.user_id);
  const { data: memberProfiles } = memberIds.length
    ? await supabase.from("profiles").select("id,full_name").in("id", memberIds)
    : { data: [] };

  const { data: resolutions } = await supabase.from("resolutions")
    .select("id,title,description,category,visibility,status,created_at,measurement_type,success_criteria,category_details,tracking_frequency,target_date,allow_comments,allow_progress_updates,progress_update_permission,created_by")
    .eq("household_id", membership.household_id)
    .order("created_at", { ascending: false });

  const { data: household } = await supabase.from("households").select("invite_code,name").eq("id", membership.household_id).maybeSingle();
  return <Dashboard
    name={profile?.full_name || user.user_metadata?.full_name || "there"}
    householdId={membership.household_id}
    householdName={household?.name || "Our 2027"}
    inviteCode={household?.invite_code || ""}
    resolutions={resolutions || []}
    members={(householdMembers || []).map((member: { user_id: string }) => ({ id: member.user_id, name: memberProfiles?.find((profile: { id: string }) => profile.id === member.user_id)?.full_name || "Partner" }))}
    currentUserId={user.id}
  />;
}
