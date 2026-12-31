"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Activity, ArrowRight, BookOpen, ChevronRight, Compass, Heart, House, LogOut, Plus, ShieldCheck, Sparkles, Target, Users, Wallet, X, MessageCircle, CalendarDays, CheckCircle2 } from "lucide-react";

type Resolution = {
  id: string; title: string; description?: string; category: string; visibility: string; status: string; created_at: string;
  measurement_type?: string; success_criteria?: Record<string, any>; category_details?: Record<string, string>;
  tracking_frequency?: string; target_date?: string; allow_comments?: boolean; allow_progress_updates?: boolean;
  progress_update_permission?: string; created_by?: string;
};
type Update = { id: string; author_id: string; entry_type: string; body: string; numeric_value: number | null; created_at: string };
type ResolutionStep = { id: string; resolution_id: string; title: string; completed_at: string | null; sort_order: number };
type ResolutionTarget = { id: string; resolution_id: string; owner_id: string; target_value: number | null; current_value: number; unit: string; tracking_frequency: string };
type ProgressEntry = { id: string; resolution_id: string; owner_id: string; amount: number; note: string; logged_on: string; created_at: string };
type Reflection = { id: string; author_id: string; title: string; body: string; visibility: string; reflected_on: string; created_at: string };
type Field = { key: string; label: string; placeholder: string; type?: "text" | "date" | "number" };
const categories = [
  { name: "Health & fitness", icon: Activity, tint: "rose", desc: "Feel stronger, healthier and more energised." },
  { name: "Marriage & relationship", icon: Heart, tint: "pink", desc: "Keep choosing each other, in the everyday." },
  { name: "Parenting & family", icon: Users, tint: "amber", desc: "Create a home and memories that matter." },
  { name: "Financial goals", icon: Wallet, tint: "green", desc: "Build security and make intentional choices." },
  { name: "Personal development", icon: BookOpen, tint: "violet", desc: "Learn, grow and become who you want to be." },
  { name: "Experiences & adventures", icon: Compass, tint: "blue", desc: "Make room for stories worth remembering." },
];
const categoryFields: Record<string, { intro: string; fields: Field[] }> = {
  "Health & fitness": { intro: "Define the health, fitness or wellbeing change you're working towards.", fields: [
    { key: "focus", label: "What area are you focusing on?", placeholder: "e.g. Strength, running, sleep, nutrition" },
    { key: "starting_point", label: "Where are you starting from?", placeholder: "Your current baseline (optional)" },
    { key: "plan", label: "What activities will help you get there?", placeholder: "e.g. Gym sessions, walks, meal planning" },
  ] },
  "Marriage & relationship": { intro: "Make the intention practical, positive and meaningful for your relationship.", fields: [
    { key: "focus", label: "What part of your relationship will this nurture?", placeholder: "e.g. Quality time, communication, affection" },
    { key: "activity", label: "What will you actually do together?", placeholder: "e.g. A date night without phones" },
    { key: "commitment", label: "What commitment will each of you make?", placeholder: "Describe how you'll both contribute" },
  ] },
  "Parenting & family": { intro: "Capture the family experience or parenting change you want to create.", fields: [
    { key: "who", label: "Who is involved?", placeholder: "e.g. All of us, just the children" },
    { key: "activity", label: "What will you do differently or more often?", placeholder: "e.g. One family adventure each weekend" },
    { key: "meaning", label: "Why is this important to your family?", placeholder: "The memory, value or outcome you're aiming for" },
  ] },
  "Financial goals": { intro: "Set a clear money goal and decide how you'll measure contributions.", fields: [
    { key: "purpose", label: "What are you saving for or changing?", placeholder: "e.g. Emergency fund, house deposit, reduce debt" },
    { key: "starting_amount", label: "Starting amount (optional)", placeholder: "0", type: "number" },
    { key: "currency", label: "Currency", placeholder: "e.g. NZD" },
    { key: "contribution_plan", label: "How will you contribute?", placeholder: "e.g. Automatic transfer every payday" },
  ] },
  "Personal development": { intro: "Turn personal growth into a specific skill, habit or learning journey.", fields: [
    { key: "skill", label: "What skill, habit or area will you develop?", placeholder: "e.g. Learn te reo Māori, read more" },
    { key: "motivation", label: "Why does this matter to you?", placeholder: "What will change if you achieve it?" },
    { key: "method", label: "How will you practise or learn?", placeholder: "e.g. Course, daily practice, reading" },
  ] },
  "Experiences & adventures": { intro: "Plan an experience worth looking forward to and remembering.", fields: [
    { key: "experience", label: "What experience do you want to have?", placeholder: "e.g. A South Island road trip" },
    { key: "participants", label: "Who is coming?", placeholder: "e.g. Both of us, whole family, friends" },
    { key: "location", label: "Where will it happen?", placeholder: "Location (if known)" },
    { key: "budget", label: "Estimated budget (optional)", placeholder: "e.g. 1500 NZD" },
  ] },
};
const measurementOptions = [
  { value: "frequency", label: "Frequency", description: "Track how often you do something" },
  { value: "numeric", label: "Numeric target", description: "Reach a number, amount or distance" },
  { value: "milestone", label: "Milestones", description: "Complete steps along the way" },
  { value: "completion", label: "Completion", description: "Mark the resolution done when achieved" },
  { value: "reflection", label: "Reflection", description: "Record how things are going" },
  { value: "custom", label: "Custom", description: "Define your own measure of success" },
];

export default function Dashboard({ name, householdId, householdName, inviteCode, resolutions: initial, members, currentUserId }: { name: string; householdId: string; householdName: string; inviteCode: string; resolutions: Resolution[]; members: { id: string; name: string }[]; currentUserId: string }) {
  const [resolutions, setResolutions] = useState(initial);
  const [show, setShow] = useState(false);
  const [selected, setSelected] = useState<Resolution | null>(null);
  const [editingResolution, setEditingResolution] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDate, setEditDate] = useState("");
  const [resolutionBusy, setResolutionBusy] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [reflections, setReflections] = useState<Reflection[]>([]);
  const [reflectionTitle, setReflectionTitle] = useState("");
  const [reflectionBody, setReflectionBody] = useState("");
  const [reflectionVisibility, setReflectionVisibility] = useState("personal");
  const [reflectionBusy, setReflectionBusy] = useState(false);
  const [editingReflectionId, setEditingReflectionId] = useState<string | null>(null);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [steps, setSteps] = useState<ResolutionStep[]>([]);
  const [targets, setTargets] = useState<ResolutionTarget[]>([]);
  const [progressEntries, setProgressEntries] = useState<ProgressEntry[]>([]);
  const [progressAmount, setProgressAmount] = useState("1");
  const [progressNote, setProgressNote] = useState("");
  const [progressBusy, setProgressBusy] = useState(false);
  const [targetBusy, setTargetBusy] = useState<string | null>(null);
  const [stepTitle, setStepTitle] = useState("");
  const [stepsBusy, setStepsBusy] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [updateText, setUpdateText] = useState("");
  const [updateType, setUpdateType] = useState<"progress" | "comment">("progress");
  const [updateBusy, setUpdateBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(categories[0].name);
  const [visibility, setVisibility] = useState("shared");
  const [measurement, setMeasurement] = useState("frequency");
  const [target, setTarget] = useState("");
  const [unit, setUnit] = useState("");
  const [frequency, setFrequency] = useState("weekly");
  const [targetDate, setTargetDate] = useState("");
  const [customMeasure, setCustomMeasure] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [allowComments, setAllowComments] = useState(true);
  const [progressPermission, setProgressPermission] = useState("both");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const counts = useMemo(() => categories.map(c => ({ ...c, count: resolutions.filter(r => r.category === c.name && r.status !== "archived").length })), [resolutions]);
  const selectedCategory = categoryFields[category];
  const visibleResolutions = resolutions.filter(r => r.status !== "archived");
  const completedResolutions = visibleResolutions.filter(r => r.status === "completed").length;
  const activeResolutions = visibleResolutions.filter(r => r.status === "active").length;

  // Keep both partners' dashboards current without requiring a manual refresh.
  useEffect(() => {
    const supabase = createClient();
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const refreshDashboard = async () => {
      const { data } = await supabase.from("resolutions")
        .select("id,title,description,category,visibility,status,created_at,measurement_type,success_criteria,category_details,tracking_frequency,target_date,allow_comments,allow_progress_updates,progress_update_permission,created_by")
        .eq("household_id", householdId).order("created_at", { ascending: false });
      if (data) setResolutions(data as Resolution[]);
    };
    const refreshSelected = async () => {
      if (!selected) return;
      const [u, s, t, p] = await Promise.all([
        supabase.from("resolution_updates").select("id,author_id,entry_type,body,numeric_value,created_at").eq("resolution_id", selected.id).order("created_at", { ascending: false }),
        supabase.from("resolution_steps").select("id,resolution_id,title,completed_at,sort_order").eq("resolution_id", selected.id).order("sort_order", { ascending: true }),
        supabase.from("resolution_targets").select("id,resolution_id,owner_id,target_value,current_value,unit,tracking_frequency").eq("resolution_id", selected.id),
        supabase.from("resolution_progress_entries").select("id,resolution_id,owner_id,amount,note,logged_on,created_at").eq("resolution_id", selected.id).order("logged_on", { ascending: false }).order("created_at", { ascending: false }),
      ]);
      if (u.data) setUpdates(u.data as Update[]);
      if (s.data) setSteps(s.data as ResolutionStep[]);
      if (t.data) setTargets(t.data as ResolutionTarget[]);
      if (p.data) setProgressEntries(p.data as ProgressEntry[]);
    };
    const scheduleRefresh = (fn: () => Promise<void>) => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => { void fn(); }, 180);
    };
    const channel = supabase.channel(`household-live-${householdId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "resolutions", filter: `household_id=eq.${householdId}` }, () => scheduleRefresh(refreshDashboard));
    if (selected) {
      for (const table of ["resolution_updates", "resolution_steps", "resolution_targets", "resolution_progress_entries"]) {
        channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `resolution_id=eq.${selected.id}` }, () => scheduleRefresh(refreshSelected));
      }
    }
    if (journalOpen) {
      channel.on("postgres_changes", { event: "*", schema: "public", table: "reflections", filter: `household_id=eq.${householdId}` }, () => scheduleRefresh(async () => {
        const { data } = await supabase.from("reflections").select("id,author_id,title,body,visibility,reflected_on,created_at").eq("household_id", householdId).order("reflected_on", { ascending: false }).order("created_at", { ascending: false });
        if (data) setReflections(data as Reflection[]);
      }));
    }
    channel.subscribe();
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [householdId, selected?.id, journalOpen]);

  function resetBuilder(nextCategory = categories[0].name) {
    setTitle(""); setDescription(""); setCategory(nextCategory); setVisibility("shared"); setMeasurement("frequency");
    setTarget(""); setUnit(""); setFrequency("weekly"); setTargetDate(""); setCustomMeasure(""); setDetails({});
    setAllowComments(true); setProgressPermission("both"); setError("");
  }
  async function add(e: FormEvent) {
    e.preventDefault(); setSaving(true); setError("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/login"); setSaving(false); return; }
    const successCriteria = { type: measurement, target: target.trim() ? Number(target) : null, unit: unit.trim() || null, frequency: measurement === "frequency" ? frequency : null, custom_description: customMeasure.trim() || null, target_date: targetDate || null };
    const { data, error } = await supabase.from("resolutions").insert({
      household_id: householdId, title: title.trim(), description: description.trim(), category, visibility, status: "active", created_by: user.id,
      measurement_type: measurement, success_criteria: successCriteria, category_details: details,
      tracking_frequency: measurement === "frequency" ? frequency : null, allow_comments: allowComments,
      allow_progress_updates: true, progress_update_permission: progressPermission, target_date: targetDate || null,
    }).select("id,title,description,category,visibility,status,created_at,measurement_type,success_criteria,category_details,tracking_frequency,target_date,allow_comments,allow_progress_updates,progress_update_permission,created_by").single();
    if (error) { setError(error.message); setSaving(false); return; }
    setResolutions(v => [data as Resolution, ...v]); resetBuilder(); setShow(false); setSaving(false);
  }
  async function openResolution(r: Resolution) {
    setSelected(r); setUpdates([]); setSteps([]); setProgressEntries([]); setProgressAmount("1"); setProgressNote(""); setUpdateText(""); setStepTitle(""); setLoadingUpdates(true); setStatusError("");
    const supabase = createClient();
    const [updatesResult, stepsResult, targetsResult, progressResult] = await Promise.all([
      supabase.from("resolution_updates").select("id,author_id,entry_type,body,numeric_value,created_at").eq("resolution_id", r.id).order("created_at", { ascending: false }),
      supabase.from("resolution_steps").select("id,resolution_id,title,completed_at,sort_order").eq("resolution_id", r.id).order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
      supabase.from("resolution_targets").select("id,resolution_id,owner_id,target_value,current_value,unit,tracking_frequency").eq("resolution_id", r.id),
      supabase.from("resolution_progress_entries").select("id,resolution_id,owner_id,amount,note,logged_on,created_at").eq("resolution_id", r.id).order("logged_on", { ascending: false }).order("created_at", { ascending: false }),
    ]);
    if (!updatesResult.error) setUpdates((updatesResult.data || []) as Update[]);
    if (!stepsResult.error) setSteps((stepsResult.data || []) as ResolutionStep[]);
    if (!targetsResult.error) setTargets((targetsResult.data || []) as ResolutionTarget[]);
    if (!progressResult.error) setProgressEntries((progressResult.data || []) as ProgressEntry[]);
    setLoadingUpdates(false);
  }
  function localDateString(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function periodStart(frequency: string) {
    const d = new Date();
    if (frequency === "once") return "0000-01-01";
    if (frequency === "daily") return localDateString(d);
    if (frequency === "weekly") {
      const day = (d.getDay() + 6) % 7;
      d.setDate(d.getDate() - day);
    } else if (frequency === "monthly") d.setDate(1);
    else if (frequency === "yearly") { d.setMonth(0, 1); }
    return localDateString(d);
  }
  function currentPeriodTotal(ownerId: string, frequency: string) {
    const start = periodStart(frequency);
    return progressEntries.filter(entry => entry.owner_id === ownerId && entry.logged_on >= start)
      .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
  }
  async function addProgressEntry(e: FormEvent, targetRow: ResolutionTarget) {
    e.preventDefault();
    const amount = Number(progressAmount);
    if (!selected || targetRow.owner_id !== currentUserId || !Number.isFinite(amount) || amount <= 0) return;
    setProgressBusy(true); setStatusError("");
    const supabase = createClient();
    const { data, error } = await supabase.from("resolution_progress_entries").insert({
      resolution_id: selected.id, owner_id: currentUserId, amount, note: progressNote.trim(),
      logged_on: localDateString(new Date()),
    }).select("id,resolution_id,owner_id,amount,note,logged_on,created_at").single();
    if (error || !data) {
      setStatusError(`Could not log progress: ${error?.message || "No entry was created."}`);
      setProgressBusy(false); return;
    }
    setProgressEntries(v => [data as ProgressEntry, ...v]);
    const { data: refreshedTarget } = await supabase.from("resolution_targets")
      .select("id,resolution_id,owner_id,target_value,current_value,unit,tracking_frequency")
      .eq("id", targetRow.id).single();
    if (refreshedTarget) setTargets(v => v.map(t => t.id === targetRow.id ? refreshedTarget as ResolutionTarget : t));
    setProgressAmount("1"); setProgressNote(""); setProgressBusy(false);
  }
  async function deleteProgressEntry(entry: ProgressEntry, targetRow: ResolutionTarget) {
    if (entry.owner_id !== currentUserId) return;
    setProgressBusy(true); setStatusError("");
    const supabase = createClient();
    const { error } = await supabase.from("resolution_progress_entries").delete().eq("id", entry.id).eq("owner_id", currentUserId);
    if (error) { setStatusError(`Could not delete progress entry: ${error.message}`); setProgressBusy(false); return; }
    setProgressEntries(v => v.filter(item => item.id !== entry.id));
    const { data } = await supabase.from("resolution_targets")
      .select("id,resolution_id,owner_id,target_value,current_value,unit,tracking_frequency")
      .eq("id", targetRow.id).single();
    if (data) setTargets(v => v.map(t => t.id === targetRow.id ? data as ResolutionTarget : t));
    setProgressBusy(false);
  }
  async function addUpdate(e: FormEvent) {
    e.preventDefault(); if (!selected || !updateText.trim()) return;
    setUpdateBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setUpdateBusy(false); router.push("/login"); return; }
    const { data, error } = await supabase.from("resolution_updates").insert({ resolution_id: selected.id, author_id: user.id, entry_type: updateType, body: updateText.trim() }).select("id,author_id,entry_type,body,numeric_value,created_at").single();
    if (error) { alert(error.message); setUpdateBusy(false); return; }
    setUpdates(v => [data as Update, ...v]); setUpdateText(""); setUpdateBusy(false);
  }
  async function addStep(e: FormEvent) {
    e.preventDefault();
    if (!selected || !stepTitle.trim()) return;
    setStepsBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.from("resolution_steps").insert({
      resolution_id: selected.id, title: stepTitle.trim(), sort_order: steps.length,
    }).select("id,resolution_id,title,completed_at,sort_order").single();
    if (error) { setStatusError(`Could not add step: ${error.message}`); setStepsBusy(false); return; }
    setSteps(v => [...v, data as ResolutionStep]); setStepTitle(""); setStepsBusy(false);
  }
  async function toggleStep(step: ResolutionStep) {
    if (!selected) return;
    setStepsBusy(true); setStatusError("");
    const completed_at = step.completed_at ? null : new Date().toISOString();
    const supabase = createClient();
    const { data, error } = await supabase.from("resolution_steps").update({ completed_at }).eq("id", step.id).select("id,resolution_id,title,completed_at,sort_order").single();
    if (error) { setStatusError(`Could not update step: ${error.message}`); setStepsBusy(false); return; }
    setSteps(v => v.map(item => item.id === step.id ? data as ResolutionStep : item)); setStepsBusy(false);
  }
  async function deleteStep(step: ResolutionStep) {
    if (!selected) return;
    setStepsBusy(true); setStatusError("");
    const supabase = createClient();
    const { error } = await supabase.from("resolution_steps").delete().eq("id", step.id);
    if (error) { setStatusError(`Could not delete step: ${error.message}`); setStepsBusy(false); return; }
    setSteps(v => v.filter(item => item.id !== step.id)); setStepsBusy(false);
  }
  function beginEditResolution() {
    if (!selected) return;
    setEditTitle(selected.title);
    setEditDescription(selected.description || "");
    setEditDate(selected.target_date || "");
    setEditingResolution(true);
  }
  async function saveResolutionEdits(e: FormEvent) {
    e.preventDefault();
    if (!selected || !editTitle.trim()) return;
    setResolutionBusy(true); setStatusError("");
    const supabase = createClient();
    const { data, error } = await supabase.from("resolutions")
      .update({ title: editTitle.trim(), description: editDescription.trim(), target_date: editDate || null })
      .eq("id", selected.id).eq("created_by", currentUserId)
      .select("id,title,description,target_date").single();
    if (error || !data) {
      setStatusError(`Could not save resolution: ${error?.message || "Only the creator can edit this resolution."}`);
      setResolutionBusy(false); return;
    }
    setSelected(v => v ? { ...v, title: data.title, description: data.description, target_date: data.target_date } : v);
    setResolutions(v => v.map(r => r.id === selected.id ? { ...r, title: data.title, description: data.description, target_date: data.target_date } : r));
    setEditingResolution(false); setResolutionBusy(false);
  }
  async function deleteResolution() {
    if (!selected || selected.created_by !== currentUserId) return;
    if (!window.confirm(`Delete "${selected.title}" and all its steps and progress history? This cannot be undone.`)) return;
    setResolutionBusy(true); setStatusError("");
    const supabase = createClient();
    const { error } = await supabase.from("resolutions").delete().eq("id", selected.id).eq("created_by", currentUserId);
    if (error) { setStatusError(`Could not delete resolution: ${error.message}`); setResolutionBusy(false); return; }
    setResolutions(v => v.filter(r => r.id !== selected.id));
    setSelected(null); setResolutionBusy(false);
  }
  async function saveTarget(targetRow: ResolutionTarget) {
    setTargetBusy(targetRow.id); setStatusError("");
    const supabase = createClient();
    const { data, error } = await supabase.from("resolution_targets")
      .update({ target_value: targetRow.target_value, unit: targetRow.unit, tracking_frequency: targetRow.tracking_frequency, updated_at: new Date().toISOString() })
      .eq("id", targetRow.id).eq("owner_id", currentUserId)
      .select("id,resolution_id,owner_id,target_value,current_value,unit,tracking_frequency").single();
    if (error || !data) {
      setStatusError(`Could not save your individual target: ${error?.message || "No target was updated."}`);
      setTargetBusy(null); return;
    }
    setTargets(v => v.map(item => item.id === data.id ? data as ResolutionTarget : item));
    setTargetBusy(null);
  }
  async function changeStatus(status: string) {
    if (!selected || statusBusy || selected.status === status) return;
    setStatusBusy(true); setStatusError("");
    const supabase = createClient();
    const { data, error } = await supabase.from("resolutions").update({ status }).eq("id", selected.id).select("id,status").single();
    if (error || !data) {
      setStatusError(`Could not update resolution status: ${error?.message || "No record was updated. Check your permissions and try again."}`);
      setStatusBusy(false); return;
    }
    setSelected(v => v ? { ...v, status: data.status } : v);
    setResolutions(v => v.map(r => r.id === selected.id ? { ...r, status: data.status } : r));
    setStatusBusy(false);
  }
  async function openJournal() {
    setJournalOpen(true);
    const supabase = createClient();
    const { data, error } = await supabase.from("reflections")
      .select("id,author_id,title,body,visibility,reflected_on,created_at")
      .eq("household_id", householdId).order("reflected_on", { ascending: false }).order("created_at", { ascending: false });
    if (!error) setReflections((data || []) as Reflection[]);
  }
  async function saveReflection(e: FormEvent) {
    e.preventDefault();
    if (!reflectionBody.trim()) return;
    setReflectionBusy(true); setStatusError("");
    const supabase = createClient();
    const values = {
      title: reflectionTitle.trim(), body: reflectionBody.trim(), visibility: reflectionVisibility,
    };
    if (editingReflectionId) {
      const { data, error } = await supabase.from("reflections").update(values)
        .eq("id", editingReflectionId).eq("author_id", currentUserId)
        .select("id,author_id,title,body,visibility,reflected_on,created_at").single();
      if (error || !data) {
        setStatusError(`Could not update reflection: ${error?.message || "Only the author can edit this reflection."}`);
        setReflectionBusy(false); return;
      }
      setReflections(v => v.map(item => item.id === data.id ? data as Reflection : item));
    } else {
      const { data, error } = await supabase.from("reflections").insert({
        household_id: householdId, author_id: currentUserId, ...values,
        reflected_on: new Date().toISOString().slice(0,10),
      }).select("id,author_id,title,body,visibility,reflected_on,created_at").single();
      if (error) { setStatusError(`Could not save reflection: ${error.message}`); setReflectionBusy(false); return; }
      setReflections(v => [data as Reflection, ...v]);
    }
    setReflectionTitle(""); setReflectionBody(""); setReflectionVisibility("personal");
    setEditingReflectionId(null); setReflectionBusy(false);
  }
  function beginEditReflection(reflection: Reflection) {
    setEditingReflectionId(reflection.id);
    setReflectionTitle(reflection.title || "");
    setReflectionBody(reflection.body);
    setReflectionVisibility(reflection.visibility);
    setStatusError("");
  }
  async function deleteReflection(reflection: Reflection) {
    if (reflection.author_id !== currentUserId || !window.confirm("Delete this reflection?")) return;
    const supabase = createClient();
    const { error } = await supabase.from("reflections").delete().eq("id", reflection.id).eq("author_id", currentUserId);
    if (error) { setStatusError(`Could not delete reflection: ${error.message}`); return; }
    setReflections(v => v.filter(item => item.id !== reflection.id));
  }
  async function signOut() { const supabase = createClient(); await supabase.auth.signOut(); router.push("/"); router.refresh(); }

  return <main className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><Heart size={16}/></div><span>OUR <b>2027</b></span></div><div className="side-label">YOUR SPACE</div><nav><a className="nav-item active" href="#top"><House size={17}/> Overview</a><a className="nav-item" href="#resolutions"><Target size={17}/> Resolutions</a><a className="nav-item" href="#categories"><Compass size={17}/> Categories</a></nav><div className="sidebar-bottom"><div className="profile-chip"><div className="avatar">{name.slice(0,1).toUpperCase()}</div><div><b>{name}</b><small>Your account</small></div><button className="icon-button" onClick={signOut} aria-label="Sign out"><LogOut size={16}/></button></div></div></aside>
    <div className="main-area"><header className="topbar"><div className="mobile-brand"><Heart size={17}/> OUR 2027</div><div className="topbar-right"><span className="private-label"><ShieldCheck size={14}/> {householdName.toUpperCase()}</span><div className="avatar small">{name.slice(0,1).toUpperCase()}</div></div></header>
      <div className="page-content" id="top"><div className="greeting-row"><div><div className="eyebrow">A YEAR TOGETHER</div><h1>Good evening, {name}.</h1><p className="subheading">A fresh year. A chance to be intentional about what matters.</p></div><div className="sparkle-bubble"><Sparkles size={22}/></div></div>
        <section className="overview-stats"><div className="overview-stat"><span>Active resolutions</span><b>{activeResolutions}</b></div><div className="overview-stat"><span>Completed</span><b>{completedResolutions}</b></div><div className="overview-stat"><span>Total planned</span><b>{visibleResolutions.length}</b></div></section>
        <section className="hero-card"><div className="hero-copy"><div className="hero-kicker">A YEAR LIVED INTENTIONALLY</div><h2>Small steps.<br/><em>A life you love.</em></h2><p>Decide what matters, make a plan, and keep showing up for it.</p><button className="hero-button" onClick={() => { resetBuilder(); setShow(true); }}>Create a resolution <ArrowRight size={16}/></button></div><div className="hero-art" aria-hidden="true"><div className="sun-disc"/><div className="art-line line-a"/><div className="art-line line-b"/><div className="art-leaf">✳</div></div></section>
        <section className="section-block" id="categories"><div className="section-heading"><div><div className="eyebrow">THE THINGS THAT MATTER</div><h2>Your life, in six parts.</h2></div><span className="muted-count">06 CATEGORIES</span></div><div className="category-grid">{counts.map(c => { const Icon = c.icon; return <button className="category-card" key={c.name} onClick={() => { resetBuilder(c.name); setShow(true); }}><div className={`category-icon ${c.tint}`}><Icon size={19}/></div><div className="category-title">{c.name}</div><p>{c.desc}</p><div className="category-foot"><span>{c.count} {c.count === 1 ? "resolution" : "resolutions"}</span><ChevronRight size={16}/></div></button>; })}</div></section>
        <section className="section-block resolutions-block" id="resolutions"><div className="section-heading"><div><div className="eyebrow">YOUR INTENTIONS, MADE REAL</div><h2>Resolutions</h2></div><div className="section-actions"><button className="text-button" onClick={openJournal}><BookOpen size={16}/> Reflections</button><button className="text-button" onClick={() => { resetBuilder(); setShow(true); }}><Plus size={16}/> Add resolution</button></div></div>
          {resolutions.length === 0 ? <div className="empty-state"><div className="empty-icon"><Target size={22}/></div><h3>Your story starts here.</h3><p>Add a resolution, then open it to record progress and reflections.</p><button className="outline-button" onClick={() => { resetBuilder(); setShow(true); }}><Plus size={16}/> Create a resolution</button></div> : <div className="resolution-list">{resolutions.map(r => <button type="button" className="resolution-row" key={r.id} onClick={() => openResolution(r)}><div className="resolution-dot"/><div className="resolution-main"><b>{r.title}</b><span>{r.category}</span></div><span className={`visibility-pill ${r.visibility}`}>{r.visibility === "shared" ? "Shared" : "Just me"}</span><ChevronRight size={17} className="row-chevron"/></button>)}</div>}
        </section>
        <section className="invite-strip"><div><div className="eyebrow">INVITE YOUR PARTNER</div><p>Share this code so they can join your space:</p></div><button type="button" className="invite-code" onClick={() => navigator.clipboard?.writeText(inviteCode)}>{inviteCode}<span>Copy</span></button></section>
        <footer className="page-footer">MADE FOR THE LIFE YOU’RE BUILDING <span>✳</span></footer>
      </div>
    </div>
    {journalOpen && <div className="modal-backdrop" onClick={() => setJournalOpen(false)}><div className="modal-card detail-card journal-card" onClick={e => e.stopPropagation()}>
      <div className="modal-top"><div><div className="eyebrow">PAUSE & LOOK BACK</div><h2>Our reflections</h2><p className="subheading">Capture what is changing, what matters and what you want to remember.</p></div><button className="icon-button" onClick={() => setJournalOpen(false)} aria-label="Close journal"><X size={19}/></button></div>
      <form className="detail-section" onSubmit={saveReflection}><div className="steps-heading"><h3>{editingReflectionId ? "Edit reflection" : "New reflection"}</h3>{editingReflectionId && <button type="button" className="text-button" onClick={() => { setEditingReflectionId(null); setReflectionTitle(""); setReflectionBody(""); setReflectionVisibility("personal"); }}>Cancel edit</button>}</div><label>Title (optional)<input maxLength={120} value={reflectionTitle} onChange={e => setReflectionTitle(e.target.value)} placeholder="A small win, a lesson, a moment…"/></label><label>Your reflection<textarea rows={4} required value={reflectionBody} onChange={e => setReflectionBody(e.target.value)} placeholder="What went well? What felt difficult? What do you want to remember?"/></label><label>Who can see this?<select value={reflectionVisibility} onChange={e => setReflectionVisibility(e.target.value)}><option value="personal">Just me</option><option value="shared">Both of us</option></select></label><button className="primary-button full" disabled={reflectionBusy || !reflectionBody.trim()}>{reflectionBusy ? "Saving…" : editingReflectionId ? "Save changes" : "Save reflection"}</button></form>{statusError && <p className="form-error" role="alert">{statusError}</p>}
      <section className="detail-section"><h3>Previous reflections</h3>{reflections.length ? <div className="timeline">{reflections.map(item => <article className="timeline-item" key={item.id}><div className="timeline-dot"/><div className="reflection-entry"><div className="timeline-heading"><b>{item.title || "Reflection"}</b><time>{new Date(item.reflected_on + "T12:00:00").toLocaleDateString()}</time></div><p>{item.body}</p><div className="timeline-heading"><span className="muted">{item.visibility === "shared" ? "Shared" : "Private"} · {members.find(m => m.id === item.author_id)?.name || "You"}</span>{item.author_id === currentUserId && <div className="builder-inline"><button type="button" className="text-button" onClick={() => beginEditReflection(item)}>Edit</button><button type="button" className="step-delete" onClick={() => deleteReflection(item)} aria-label="Delete reflection"><X size={14}/></button></div>}</div></div></article>)}</div> : <p className="muted">No reflections yet. Your first entry can be a small win or a lesson learned.</p>}</section>
    </div></div>}
    {show && <div className="modal-backdrop" onClick={() => setShow(false)}><div className="modal-card resolution-builder" onClick={e => e.stopPropagation()}>
      <div className="modal-top"><div><div className="eyebrow">MAKE AN INTENTION</div><h2>Build a resolution</h2><p className="subheading">Choose a category to reveal its tailored questions.</p></div><button className="icon-button" onClick={() => setShow(false)} aria-label="Close"><X size={19}/></button></div>
      <form onSubmit={add}>
        <label>What do you want to work towards?<input autoFocus required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder="Give your resolution a clear name"/></label>
        <label>What does this mean to you? (optional)<textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Add context, motivation or what success will feel like."/></label>
        <label>Category<select value={category} onChange={e => { setCategory(e.target.value); setDetails({}); }} required>{categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}</select></label>
        <section className="builder-section"><h3>{category}</h3><p>{selectedCategory.intro}</p><div className="builder-fields">{selectedCategory.fields.map(field => <label key={field.key}>{field.label}<input type={field.type || "text"} value={details[field.key] || ""} onChange={e => setDetails(v => ({ ...v, [field.key]: e.target.value }))} placeholder={field.placeholder}/></label>)}</div></section>
        <section className="builder-section"><h3>How will you measure success?</h3><p>Choose the tracking method that best fits this resolution.</p><div className="measurement-grid">{measurementOptions.map(option => <button type="button" key={option.value} className={measurement === option.value ? "measurement-option selected" : "measurement-option"} onClick={() => setMeasurement(option.value)}><b>{option.label}</b><small>{option.description}</small></button>)}</div>
          {measurement === "frequency" && <label>How often is your target?<select value={frequency} onChange={e => setFrequency(e.target.value)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>}
          {(measurement === "frequency" || measurement === "numeric") && <div className="builder-inline"><label>{measurement === "frequency" ? "Target number" : "Target amount"}<input type="number" min="0" step="any" value={target} onChange={e => setTarget(e.target.value)} placeholder={measurement === "frequency" ? "e.g. 3" : "e.g. 10000"}/></label><label>Unit<input value={unit} onChange={e => setUnit(e.target.value)} placeholder={measurement === "frequency" ? "e.g. sessions" : "e.g. NZD, km, kg"}/></label></div>}
          {(measurement === "milestone" || measurement === "custom" || measurement === "reflection") && <label>{measurement === "milestone" ? "What milestones will mark progress?" : measurement === "reflection" ? "What questions will guide your reflections?" : "Describe how you'll measure success"}<textarea rows={3} required={measurement === "custom"} value={customMeasure} onChange={e => setCustomMeasure(e.target.value)} placeholder={measurement === "milestone" ? "List the key steps you'll complete." : measurement === "reflection" ? "e.g. What went well? What would I change?" : "Describe what success looks like and how you'll record it."}/></label>}
          <label>Target date (optional)<input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)}/></label>
        </section>
        <section className="builder-section"><h3>Progress and privacy</h3><fieldset><legend>Who can add progress updates?</legend><div className="visibility-options"><button type="button" className={progressPermission === "both" ? "selected" : ""} onClick={() => setProgressPermission("both")}><Users size={17}/><b>Both partners</b><small>Either of you can update it</small></button><button type="button" className={progressPermission === "owner" ? "selected" : ""} onClick={() => setProgressPermission("owner")}><ShieldCheck size={17}/><b>Creator only</b><small>Only you can add updates</small></button></div></fieldset><label className="builder-check"><input type="checkbox" checked={allowComments} onChange={e => setAllowComments(e.target.checked)}/> Allow comments</label><fieldset><legend>Who is this resolution for?</legend><div className="visibility-options"><button type="button" className={visibility === "shared" ? "selected" : ""} onClick={() => setVisibility("shared")}><Users size={17}/><b>Both of us</b><small>Visible to both partners</small></button><button type="button" className={visibility === "personal" ? "selected" : ""} onClick={() => setVisibility("personal")}><ShieldCheck size={17}/><b>Just me</b><small>Only you can see it</small></button></div></fieldset></section>
        {error && <div className="form-error">{error}</div>}<button className="primary-button full" disabled={saving || !title.trim()}>{saving ? "Saving…" : "Create resolution"}<ArrowRight size={16}/></button>
      </form>
    </div></div>}
    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><div className="modal-card detail-card" onClick={e => e.stopPropagation()}>
      <div className="modal-top"><div><div className="eyebrow">{selected.category}</div><h2>{selected.title}</h2><p className="subheading">{selected.description || "Your resolution for 2027."}</p></div><div className="modal-actions">{selected.created_by === currentUserId && <><button type="button" className="text-button" onClick={beginEditResolution}>Edit</button><button type="button" className="step-delete" disabled={resolutionBusy} onClick={deleteResolution} aria-label="Delete resolution" title="Delete resolution"><X size={16}/></button></>}<button className="icon-button" onClick={() => setSelected(null)} aria-label="Close"><X size={19}/></button></div></div>
      {editingResolution && <form className="detail-section" onSubmit={saveResolutionEdits}><label>Resolution title<input required maxLength={120} value={editTitle} onChange={e => setEditTitle(e.target.value)}/></label><label>Description<textarea rows={3} value={editDescription} onChange={e => setEditDescription(e.target.value)}/></label><label>Target date<input type="date" value={editDate} onChange={e => setEditDate(e.target.value)}/></label><div className="builder-inline"><button className="primary-button" disabled={resolutionBusy || !editTitle.trim()}>{resolutionBusy ? "Saving…" : "Save changes"}</button><button type="button" className="outline-button" onClick={() => setEditingResolution(false)}>Cancel</button></div></form>}
      <div className="detail-meta"><span><Target size={14}/> {selected.measurement_type || "completion"}</span>{selected.target_date && <span><CalendarDays size={14}/> Due {selected.target_date}</span>}<span className={`visibility-pill ${selected.visibility}`}>{selected.visibility === "shared" ? "Shared" : "Just me"}</span></div>
      {selected.category_details && Object.keys(selected.category_details).length > 0 && <section className="detail-section"><h3>Plan</h3>{Object.entries(selected.category_details).filter(([,v]) => v).map(([k,v]) => <p key={k}><b>{k.replaceAll("_"," ")}:</b> {v}</p>)}</section>}
      {selected.success_criteria && <section className="detail-section"><h3>Success measure</h3><p>{selected.measurement_type === "frequency" ? `Target: ${selected.success_criteria.target || "Not set"} ${selected.success_criteria.unit || ""} · ${selected.success_criteria.frequency || "weekly"}` : selected.measurement_type === "numeric" ? `Target: ${selected.success_criteria.target || "Not set"} ${selected.success_criteria.unit || ""}` : selected.success_criteria.custom_description || "Record progress as you go."}</p></section>}
      {(selected.visibility === "shared" || selected.visibility === "personal") && <section className="detail-section"><div className="steps-heading"><div><h3>{selected.visibility === "shared" ? "Our individual targets" : "Your target"}</h3><p className="muted">{selected.visibility === "shared" ? "You each have your own target and progress towards the shared resolution." : "Track your own progress towards this resolution."}</p></div></div>
        {targets.length === 0 ? <p className="muted">Individual targets are being prepared. Close and reopen this resolution in a moment.</p> : <>
          {selected.visibility === "shared" && (() => { const comparable = targets.length > 0 && targets.every(t => t.unit === targets[0].unit && t.target_value !== null && t.tracking_frequency === targets[0].tracking_frequency); const totalTarget = targets.reduce((sum,t) => sum + (Number(t.target_value) || 0),0); const totalCurrent = targets.reduce((sum,t) => sum + currentPeriodTotal(t.owner_id, t.tracking_frequency),0); return comparable ? <div className="detail-success"><b>Combined {targets[0].tracking_frequency === "once" ? "overall" : targets[0].tracking_frequency} progress</b><p>{totalCurrent} / {totalTarget} {targets[0].unit} · {totalTarget > 0 ? Math.min(100, Math.round(totalCurrent / totalTarget * 100)) : 0}%</p></div> : null; })()}
          {targets.map(t => { const person = members.find(m => m.id === t.owner_id); const mine = t.owner_id === currentUserId; return <div className="target-card" key={t.id}><div className="steps-heading"><b>{mine ? "Your target" : (person?.name || "Partner") + "'s target"}</b><span className="muted">{t.current_value} / {t.target_value ?? "—"} {t.unit}</span></div>
            <div className="builder-inline"><label>Target<input type="number" min="0" step="any" disabled={!mine} value={t.target_value ?? ""} onChange={e => setTargets(v => v.map(x => x.id === t.id ? { ...x, target_value: e.target.value === "" ? null : Number(e.target.value) } : x))}/></label><label>Unit<input disabled={!mine} value={t.unit} onChange={e => setTargets(v => v.map(x => x.id === t.id ? { ...x, unit: e.target.value } : x))} placeholder="e.g. sessions, km, NZD"/></label></div>
            <div className="builder-inline"><label>Progress to date<input type="text" readOnly value={t.current_value} aria-label="Total progress to date"/></label><label>Tracking period<select disabled={!mine} value={t.tracking_frequency} onChange={e => setTargets(v => v.map(x => x.id === t.id ? { ...x, tracking_frequency: e.target.value } : x))}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="once">One-off</option></select></label></div>
            {mine && <button type="button" className="primary-button" disabled={targetBusy === t.id} onClick={() => saveTarget(t)}>{targetBusy === t.id ? "Saving…" : "Save your target"}</button>}
            {mine && selected.allow_progress_updates !== false && <div className="progress-log"><div className="steps-heading"><b>Log progress</b><span className="muted">This {t.tracking_frequency === "once" ? "overall" : t.tracking_frequency} · {currentPeriodTotal(t.owner_id, t.tracking_frequency)} {t.unit}</span></div>
              <form className="progress-entry-form" onSubmit={e => addProgressEntry(e, t)}><label>Amount<input type="number" min="0.01" step="any" required value={progressAmount} onChange={e => setProgressAmount(e.target.value)}/></label><label>Note (optional)<input value={progressNote} maxLength={240} onChange={e => setProgressNote(e.target.value)} placeholder="What did you do?"/></label><button className="primary-button" disabled={progressBusy || Number(progressAmount) <= 0}>{progressBusy ? "Saving…" : "Add entry"}</button></form>
              <div className="progress-history"><b>Recent entries</b>{progressEntries.filter(entry => entry.owner_id === t.owner_id).slice(0,8).map(entry => <div className="progress-history-row" key={entry.id}><span><b>{entry.amount} {t.unit}</b> <time>{entry.logged_on}</time>{entry.note && <small>{entry.note}</small>}</span><button type="button" className="step-delete" disabled={progressBusy} onClick={() => deleteProgressEntry(entry,t)} aria-label="Delete progress entry"><X size={13}/></button></div>)}{progressEntries.every(entry => entry.owner_id !== t.owner_id) && <p className="muted">No progress entries yet.</p>}</div>
            </div>}
          </div>; })}
        </>}
      </section>}
      <section className="detail-section resolution-steps"><div className="steps-heading"><div><h3>Steps</h3><p className="muted">Break this resolution into small actions you can tick off.</p></div><span className="steps-count">{steps.filter(step => step.completed_at).length}/{steps.length}</span></div>
        <form className="step-form" onSubmit={addStep}><input value={stepTitle} onChange={e => setStepTitle(e.target.value)} placeholder="Add a step…" maxLength={160} required/><button type="submit" className="primary-button" disabled={stepsBusy || !stepTitle.trim()}>{stepsBusy ? "Saving…" : "Add step"}</button></form>
        {steps.length > 0 ? <ul className="step-list">{steps.map(step => <li key={step.id} className={step.completed_at ? "step-item completed" : "step-item"}><label><input type="checkbox" checked={!!step.completed_at} disabled={stepsBusy} onChange={() => toggleStep(step)}/><span>{step.title}</span></label><button type="button" className="step-delete" aria-label={`Delete ${step.title}`} title="Delete step" disabled={stepsBusy} onClick={() => deleteStep(step)}><X size={15}/></button></li>)}</ul> : <p className="muted">No steps yet. Add the first one above.</p>}
      </section>
      <div className="detail-status"><label>Status<select value={selected.status} disabled={statusBusy} onChange={e => changeStatus(e.target.value)}><option value="active">In progress</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="archived">Archived</option></select></label>{statusBusy && <span className="muted">Saving status…</span>}</div>
      {statusError && <p className="form-error" role="alert">{statusError}</p>}
      <section className="detail-section"><h3><MessageCircle size={16}/> Progress & updates</h3>{selected.allow_progress_updates !== false && <form className="update-form" onSubmit={addUpdate}><select value={updateType} onChange={e => setUpdateType(e.target.value as "progress" | "comment")}><option value="progress">Progress update</option>{selected.allow_comments !== false && <option value="comment">Comment</option>}</select><textarea rows={3} value={updateText} onChange={e => setUpdateText(e.target.value)} placeholder="What progress have you made? Add a note, reflection or next step." required/><button className="primary-button full" disabled={updateBusy || !updateText.trim()}>{updateBusy ? "Posting…" : "Post update"}</button></form>}{loadingUpdates ? <p className="muted">Loading timeline…</p> : updates.length ? <div className="timeline">{updates.map(u => <article className="timeline-item" key={u.id}><div className="timeline-dot"/><div><div className="timeline-heading"><b>{u.entry_type === "comment" ? "Comment" : "Progress update"}</b><time>{new Date(u.created_at).toLocaleString()}</time></div><p>{u.body}</p></div></article>)}</div> : <p className="muted">No updates yet. Add the first one above.</p>}</section>
    </div></div>}
  </main>;
}
