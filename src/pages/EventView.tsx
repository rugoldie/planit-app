import { useParams, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  MoreVertical,
  MoreHorizontal,
  X,
  Send,
  Maximize2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Copy,
  Check,
  Download,
  Users,
  BarChart2,
  Clock,
  Pencil,
  Share2,
  Trash2,
} from "lucide-react";
import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import {
  IconConfetti, IconGlassFull, IconMusic, IconStar, IconCake, IconCrown,
  IconSun, IconWaveSine, IconTrees, IconFlower, IconMountain, IconSnowflake,
  IconPizza, IconBeer, IconCoffee, IconMeat, IconFish, IconSalad,
  IconTrophy, IconBallFootball, IconHorseToy, IconSwimming, IconBike, IconRun,
} from "@tabler/icons-react";
import { supabase } from "@/integrations/supabase/client";
import GifPicker from "@/components/GifPicker";
import { isGifUrl } from "@/lib/gif";
import {
  ConcentricCircles,
  StyledTitle,
  HostDivider,
  NoirDateCard,
  NoirDressCard,
  NoirLocationCard,
  NoirNotesCard,
  NoirAttendeeStrip,
} from "@/components/layouts/PlanitNoirLayout";
import {
  VintageCircles,
  VintageDivider,
  VintageHostDivider,
  VintageLocationCard,
  VintageDateCard,
  VintageDressCard,
  VintageNotesCard,
  VintageAttendeeStrip,
  VintageSharedSections,
  VintageRsvpBar,
} from "@/components/layouts/VintageLayout";
import { useAuth } from "@/contexts/AuthContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { createNotification } from "@/lib/notifications";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { useBuildIt } from "@/hooks/useBuildIt";
import BuildItOverlays from "@/components/buildit/BuildItOverlays";
import { extractBuiltPagePalette, withAlpha } from "@/lib/buildIt";
import BuiltPageFrame, { type BuiltPageFrameHandle } from "@/components/buildit/BuiltPageFrame";
import BuildItTextEditBar from "@/components/buildit/BuildItTextEditBar";

type Comment = { id: string; user_name: string; text: string; created_at: string; avatar_url?: string };
type RsvpEntry = { name: string; avatar_url?: string; status: string; user_id: string; username?: string | null };
type DM = { id: string; sender_id: string; text: string; created_at: string; sender_name?: string };
type StickerItem = { id: string; emoji: string; x: number; y: number; size: number };

const TABLER_ICON_MAP: Record<string, React.ComponentType<any>> = {
  "confetti": IconConfetti, "glass-full": IconGlassFull, "music": IconMusic, "star": IconStar, "cake": IconCake, "crown": IconCrown,
  "sun": IconSun, "wave-sine": IconWaveSine, "trees": IconTrees, "flower": IconFlower, "mountain": IconMountain, "snowflake": IconSnowflake,
  "pizza": IconPizza, "beer": IconBeer, "coffee": IconCoffee, "meat": IconMeat, "fish": IconFish, "salad": IconSalad,
  "trophy": IconTrophy, "ball-football": IconBallFootball, "horse-toy": IconHorseToy, "swimming": IconSwimming, "bike": IconBike, "run": IconRun,
};

const hexMuted = (hex: string) => {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},0.55)`;
};

const getPatternBgStyle = (key: string): React.CSSProperties => {
  switch (key) {
    case "planit-pattern:retro-stars":    return { backgroundColor: "#ede8d8" };
    case "planit-pattern:checkerboard":   return { backgroundImage: "repeating-conic-gradient(#000 0% 25%, #fff 0% 50%)", backgroundSize: "24px 24px" };
    case "planit-pattern:tie-dye":        return { background: "radial-gradient(circle at 50% 50%, #ff6b6b, #ffd93d 30%, #6bcb77 55%, #4d96ff 75%, #c77dff)" };
    case "planit-pattern:holographic":    return { background: "conic-gradient(from 0deg at 50% 50%, #ff9de2, #a78bfa, #67e8f9, #86efac, #fde68a, #ff9de2)" };
    case "planit-pattern:cherry-blossom": return { background: "linear-gradient(135deg, #fce4ec 0%, #f8bbd0 50%, #fce4ec 100%)" };
    case "planit-pattern:camo":           return { backgroundColor: "#4a5240" };
    case "planit-pattern:blueprint":      return { backgroundColor: "#0a1628", backgroundImage: "repeating-linear-gradient(rgba(56,189,248,0.12) 1px, transparent 1px), repeating-linear-gradient(90deg, rgba(56,189,248,0.12) 1px, transparent 1px)", backgroundSize: "20px 20px" };
    case "planit-pattern:groovy":         return { backgroundColor: "#fdf6e3" };
    case "solid-softwhite":               return { backgroundColor: "#fafafa" };
    case "solid-cream":                   return { backgroundColor: "#fdf6e3" };
    case "solid-blushpink":               return { backgroundColor: "#fde8f0" };
    case "solid-lavender":                return { backgroundColor: "#ede9fe" };
    case "solid-mint":                    return { backgroundColor: "#ecfdf5" };
    case "solid-sky":                     return { backgroundColor: "#e0f2fe" };
    case "solid-peach":                   return { backgroundColor: "#fff7ed" };
    case "solid-lemon":                   return { backgroundColor: "#fefce8" };
    default: return {};
  }
};

const isLightPattern = (key: string) =>
  ["planit-pattern:retro-stars","planit-pattern:holographic","planit-pattern:cherry-blossom","planit-pattern:groovy",
   "solid-softwhite","solid-cream","solid-blushpink","solid-lavender","solid-mint","solid-sky","solid-peach","solid-lemon"].includes(key);

const PatternOverlay = ({ patternKey }: { patternKey: string }) => {
  if (patternKey === "planit-pattern:retro-stars") {
    return (
      <>
        {Array.from({ length: 22 }).map((_, i) => (
          <div key={i} style={{ position: "absolute", left: `${(i*17+5)%90+2}%`, top: `${(i*13+7)%88+2}%`, fontSize: `${i%3===0?26:i%2===0?18:13}px`, color: "#e63946", opacity: 0.78, pointerEvents: "none" as const, lineHeight: 1 }}>★</div>
        ))}
      </>
    );
  }
  if (patternKey === "planit-pattern:cherry-blossom") {
    return (
      <>
        {Array.from({ length: 14 }).map((_, i) => (
          <div key={i} style={{ position: "absolute", left: `${(i*19+3)%86+4}%`, top: `${(i*11+9)%80+5}%`, fontSize: "22px", opacity: 0.45, pointerEvents: "none" as const, transform: `rotate(${i*25}deg)` }}>🌸</div>
        ))}
      </>
    );
  }
  if (patternKey === "planit-pattern:camo") {
    const blobs = [
      { x:8,  y:5,  w:120, h:70, c:"#3a4a32", r:-15 },
      { x:45, y:18, w:140, h:80, c:"#2d3a25", r:22  },
      { x:-5, y:48, w:110, h:65, c:"#5a6b4a", r:8   },
      { x:62, y:58, w:130, h:72, c:"#3a4a32", r:-28 },
      { x:15, y:68, w:100, h:60, c:"#2d3a25", r:18  },
      { x:72, y:28, w:90,  h:80, c:"#4a5a38", r:-12 },
      { x:30, y:82, w:115, h:55, c:"#35452d", r:30  },
    ];
    return (
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" as const }}>
        {blobs.map((b,i) => <div key={i} style={{ position:"absolute", left:`${b.x}%`, top:`${b.y}%`, width:`${b.w}px`, height:`${b.h}px`, backgroundColor:b.c, borderRadius:"50%", transform:`rotate(${b.r}deg)`, opacity:0.85 }} />)}
      </div>
    );
  }
  if (patternKey === "planit-pattern:blueprint") {
    return (
      <div style={{ position:"absolute", inset:0, pointerEvents:"none" as const }}>
        <svg style={{ position:"absolute", inset:0, width:"100%", height:"100%" }} xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="bp-sm-ev" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#4da6ff" strokeWidth="0.4" opacity="0.35"/>
            </pattern>
            <pattern id="bp-lg-ev" width="200" height="200" patternUnits="userSpaceOnUse">
              <rect width="200" height="200" fill="url(#bp-sm-ev)"/>
              <path d="M 200 0 L 0 0 0 200" fill="none" stroke="#4da6ff" strokeWidth="0.9" opacity="0.4"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#bp-lg-ev)"/>
          <circle cx="50%" cy="38%" r="90" fill="none" stroke="#4da6ff" strokeWidth="0.8" opacity="0.4"/>
          <circle cx="50%" cy="38%" r="55" fill="none" stroke="#4da6ff" strokeWidth="0.5" opacity="0.35"/>
          <circle cx="50%" cy="38%" r="130" fill="none" stroke="#4da6ff" strokeWidth="0.5" opacity="0.25"/>
          <line x1="50%" y1="15%" x2="50%" y2="62%" stroke="#4da6ff" strokeWidth="0.6" opacity="0.35"/>
          <line x1="25%" y1="38%" x2="75%" y2="38%" stroke="#4da6ff" strokeWidth="0.6" opacity="0.35"/>
        </svg>
      </div>
    );
  }
  if (patternKey === "planit-pattern:groovy") {
    return (
      <div style={{ position:"absolute", inset:0, pointerEvents:"none" as const }}>
        <svg style={{ position:"absolute", inset:0, width:"100%", height:"100%" }} viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
          <circle cx="80"  cy="180" r="110" fill="none" stroke="#c2410c" strokeWidth="6" opacity="0.28"/>
          <circle cx="230" cy="140" r="140" fill="none" stroke="#d97706" strokeWidth="6" opacity="0.22"/>
          <circle cx="340" cy="320" r="100" fill="none" stroke="#c2410c" strokeWidth="5" opacity="0.28"/>
          <circle cx="100" cy="420" r="130" fill="none" stroke="#d97706" strokeWidth="6" opacity="0.22"/>
          <circle cx="280" cy="510" r="120" fill="none" stroke="#c2410c" strokeWidth="5" opacity="0.28"/>
          <circle cx="60"  cy="640" r="90"  fill="none" stroke="#d97706" strokeWidth="5" opacity="0.22"/>
          <circle cx="350" cy="680" r="110" fill="none" stroke="#c2410c" strokeWidth="5" opacity="0.26"/>
          <circle cx="170" cy="300" r="18"  fill="#d97706" opacity="0.18"/>
          <circle cx="310" cy="200" r="12"  fill="#c2410c" opacity="0.18"/>
          <circle cx="200" cy="650" r="20"  fill="#d97706" opacity="0.16"/>
          <path d="M-20,80  Q60,50  120,80  Q180,110 240,80  Q300,50  360,80  Q420,110 480,80"  fill="none" stroke="#c2410c" strokeWidth="4" opacity="0.2"/>
          <path d="M-20,220 Q60,190 120,220 Q180,250 240,220 Q300,190 360,220 Q420,250 480,220" fill="none" stroke="#d97706" strokeWidth="4" opacity="0.2"/>
          <path d="M-20,560 Q60,530 120,560 Q180,590 240,560 Q300,530 360,560 Q420,590 480,560" fill="none" stroke="#c2410c" strokeWidth="4" opacity="0.2"/>
          <path d="M-20,720 Q60,690 120,720 Q180,750 240,720 Q300,690 360,720 Q420,750 480,720" fill="none" stroke="#d97706" strokeWidth="4" opacity="0.2"/>
        </svg>
      </div>
    );
  }
  return null;
};

const EventView = () => {
  const { code } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, profile, loading: authLoading } = useAuth();

  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [codeCopied, setCodeCopied] = useState(false);

  // Delete
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  // Guest list
  const [showGuestList, setShowGuestList] = useState(false);
  const [guestListTab, setGuestListTab] = useState<"going" | "waitlist">("going");
  const [waitlistProfiles, setWaitlistProfiles] = useState<{user_id: string; name: string; avatar_url?: string}[]>([]);

  // Polls
  const [showPollSheet, setShowPollSheet] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [pollMenuOpenId, setPollMenuOpenId] = useState<string | null>(null);
  const [editingPollId, setEditingPollId] = useState<string | null>(null);
  const [polls, setPolls] = useState<any[]>([]);
  const [myVotes, setMyVotes] = useState<Record<string, any>>({});
  const [pollKeyboardHeight, setPollKeyboardHeight] = useState(0);

  // RSVP deadline editor
  const [showRsvpDeadlineSheet, setShowRsvpDeadlineSheet] = useState(false);
  const [deadlineInput, setDeadlineInput] = useState("");

  // RSVP
  const [rsvp, setRsvp] = useState<string | null>(null);
  const [barMinimised, setBarMinimised] = useState(false);
  // Build It pages hide the standard RSVP bar (their own CTA is the only
  // affordance shown) until that CTA is actually tapped, at which point this
  // shows the exact same yes/maybe/no bar every other event uses.
  const [buildItRsvpOpen, setBuildItRsvpOpen] = useState(false);
  const [rsvpList, setRsvpList] = useState<RsvpEntry[]>([]);
  const [guestListExpanded, setGuestListExpanded] = useState(false);
  // Accepted-friend user ids for the viewer, used to sort attendee lists
  // friends-first. Kept in a ref too so the RSVP fetch (defined once per
  // event/user change) always reads the latest set without re-subscribing.
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const friendIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => { friendIdsRef.current = friendIds; }, [friendIds]);

  // Comments
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [showFullComments, setShowFullComments] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const fullCommentInputRef = useRef<HTMLInputElement>(null);

  // DMs - host sees all conversations
  const [showDMs, setShowDMs] = useState(false);
  const [dmThreads, setDmThreads] = useState<
    { user_id: string; name: string; avatar_url?: string; lastMsg: string; lastTime: string }[]
  >([]);
  const [activeThread, setActiveThread] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<DM[]>([]);
  const [dmDraft, setDmDraft] = useState("");

  // Gallery
  const [photos, setPhotos] = useState<{ id: string; photo_url: string; user_name?: string; avatar_url?: string }[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<{ photo_url: string; user_name?: string; avatar_url?: string } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !event) return;
    setUploadingPhoto(true);
    const filePath = `${event.id}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage.from("event-photos").upload(filePath, file);
    if (uploadError) {
      setUploadingPhoto(false);
      return;
    }
    const { data: urlData } = supabase.storage.from("event-photos").getPublicUrl(filePath);
    const photoUrl = urlData.publicUrl;
    setPhotos((prev) => [...prev, { id: crypto.randomUUID(), photo_url: photoUrl, user_name: profile?.name || "You", avatar_url: profile?.avatar_url || undefined }]);
    await supabase.from("event_photos").insert({ event_id: event.id, user_id: user.id, photo_url: photoUrl });
    setUploadingPhoto(false);
    e.target.value = "";
  };

  const fetchPolls = useCallback(async () => {
    if (!event) return;
    const { data: pollData } = await (supabase as any).from("polls").select("*").eq("event_id", event.id).order("created_at", { ascending: true });
    if (!pollData) return;
    const enriched = await Promise.all(pollData.map(async (poll: any) => {
      const { data: votes } = await (supabase as any).from("poll_votes").select("option").eq("poll_id", poll.id);
      const counts: Record<string, number> = {};
      (votes || []).forEach((v: any) => { counts[v.option] = (counts[v.option] || 0) + 1; });
      return { ...poll, voteCounts: counts, totalVotes: (votes || []).length };
    }));
    setPolls(enriched);
    if (user && pollData.length) {
      const { data: voteData } = await (supabase as any).from("poll_votes").select("poll_id, option").eq("user_id", user.id).in("poll_id", pollData.map((p: any) => p.id));
      if (voteData) {
        const map: Record<string, string> = {};
        voteData.forEach((v: any) => { map[v.poll_id] = v.option; });
        setMyVotes(map);
      }
    }
  }, [event, user]);

  const fetchWaitlist = useCallback(async () => {
    if (!event) return;
    const waitlist: string[] = (event as any).waitlist || [];
    if (!waitlist.length) { setWaitlistProfiles([]); return; }
    const { data } = await (supabase as any).from("profiles_public").select("user_id, name, avatar_url").in("user_id", waitlist);
    setWaitlistProfiles((data || []).map((p: any) => ({ user_id: p.user_id, name: p.name || "Guest", avatar_url: p.avatar_url })));
  }, [event]);

  // Fetch event
  useEffect(() => {
    if (!code) return;
    // React Router reuses this component instance across a /event/:codeA ->
    // /event/:codeB navigation (same route, same component) - without this
    // reset, the PREVIOUS event's data (and whatever it rendered, Build It
    // included) stays fully visible and interactive until the new fetch
    // resolves, which is also the one case `useBuildIt`'s own per-eventId
    // reset can't catch in time.
    setLoading(true);
    setEvent(null);
    supabase
      .from("events")
      .select("*")
      .eq("code", code)
      .single()
      .then(({ data }) => {
        console.log("[EventView] event loaded — capacity:", (data as any)?.capacity, "template:", (data as any)?.template_name, "full event:", data);
        setEvent(data);
        setLoading(false);
      });
  }, [code]);

  // Auto-RSVP host as "going"
  useEffect(() => {
    if (!event || !user || event.host_id !== user.id) return;
    const autoRsvp = async () => {
      const { data: existing } = await supabase
        .from("event_guests")
        .select("id, rsvp_status")
        .eq("event_id", event.id)
        .eq("user_id", user.id)
        .single();
      if (!existing) {
        await supabase.from("event_guests").insert({ event_id: event.id, user_id: user.id, rsvp_status: "yes" });
      }
      setRsvp(existing?.rsvp_status || "yes");
      setBarMinimised(true);
    };
    autoRsvp();
  }, [event, user]);

  // Fetch the viewer's accepted friends, used to sort attendee lists
  // friends-first (kept fresh via friendIdsRef so fetchRsvps doesn't need
  // to resubscribe its realtime channel whenever this changes).
  useEffect(() => {
    if (!user) { setFriendIds(new Set()); return; }
    (async () => {
      const { data } = await (supabase as any)
        .from("friendships")
        .select("requester_id, recipient_id")
        .eq("status", "accepted")
        .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`);
      const ids = new Set<string>((data || []).map((f: any) => (f.requester_id === user.id ? f.recipient_id : f.requester_id)));
      setFriendIds(ids);
    })();
  }, [user]);

  // Fetch RSVPs
  useEffect(() => {
    if (!event) return;
    const fetchRsvps = async () => {
      const { data } = await supabase.from("event_guests").select("user_id, rsvp_status").eq("event_id", event.id);
      if (data) {
        const userIds = data.map((d: any) => d.user_id);
        const { data: profiles } = await supabase
          .from("profiles_public" as any)
          .select("user_id, name, username, avatar_url")
          .in("user_id", userIds);
        const profileMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));
        const myFriendIds = friendIdsRef.current;
        const list: RsvpEntry[] = data.map((d: any) => {
          const p = profileMap.get(d.user_id);
          return { name: p?.name || "Guest", username: p?.username || null, avatar_url: p?.avatar_url, status: d.rsvp_status, user_id: d.user_id };
        });
        // Friends-first, otherwise keep arrival order.
        list.sort((a, b) => Number(myFriendIds.has(b.user_id)) - Number(myFriendIds.has(a.user_id)));
        setRsvpList(list);
        if (user) {
          const mine = data.find((d: any) => d.user_id === user.id);
          if (mine) {
            setRsvp(mine.rsvp_status);
            setBarMinimised(true);
          }
        }
      }
    };
    fetchRsvps();
    const channel = supabase
      .channel(`host-rsvps-${event.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_guests", filter: `event_id=eq.${event.id}` },
        () => fetchRsvps(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [event, user]);

  // Fetch comments — defined at component scope so sendComment can call it directly
  const fetchComments = useCallback(async () => {
    if (!event) return;
    const { data, error } = await supabase
      .from("comments")
      .select("*")
      .eq("event_id", event.id)
      .order("created_at", { ascending: true });
    if (error) {
      console.error("fetchComments error:", error);
      return;
    }
    if (data) {
      const userIds = [...new Set(data.map((c: any) => c.user_id))];
      const avatarMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, avatar_url")
          .in("user_id", userIds);
        (profiles || []).forEach((p: any) => avatarMap.set(p.user_id, p.avatar_url));
      }
      setComments(data.map((c: any) => ({ ...c, avatar_url: avatarMap.get(c.user_id) })));
    }
  }, [event]);

  useEffect(() => {
    if (!event) return;
    fetchComments();
    const channel = supabase
      .channel(`host-comments-${event.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "comments", filter: `event_id=eq.${event.id}` },
        () => fetchComments(),
      )
      .subscribe((status, err) => {
        console.log("comments realtime status:", status, err ? JSON.stringify(err) : "");
      });
    // Re-fetch when app returns to foreground — mobile browsers kill websockets in background
    const handleVisibility = () => {
      if (document.visibilityState === "visible") fetchComments();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      supabase.removeChannel(channel);
    };
  }, [event, fetchComments]);

  useEffect(() => { if (event) { fetchPolls(); fetchWaitlist(); } }, [event, fetchPolls, fetchWaitlist]);
  useEffect(() => { if (event?.rsvp_deadline) setDeadlineInput(new Date((event as any).rsvp_deadline).toISOString().slice(0, 16)); }, [event]);

  useEffect(() => {
    if (!showPollSheet) { setPollKeyboardHeight(0); return; }
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setPollKeyboardHeight(Math.max(0, window.innerHeight - vv.height));
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => { vv.removeEventListener("resize", update); vv.removeEventListener("scroll", update); };
  }, [showPollSheet]);

  // Fetch photos
  useEffect(() => {
    if (!event) return;
    const fetchPhotos = async () => {
      const { data } = await supabase
        .from("event_photos")
        .select("id, photo_url, user_id")
        .eq("event_id", event.id)
        .order("created_at", { ascending: true });
      if (data) {
        const uids = [...new Set(data.map((p: any) => p.user_id).filter(Boolean))];
        let profMap = new Map<string, { name: string; avatar_url: string | null }>();
        if (uids.length > 0) {
          const { data: profs } = await supabase.from("profiles").select("user_id, name, avatar_url").in("user_id", uids);
          if (profs) profMap = new Map(profs.map((p: any) => [p.user_id, p]));
        }
        setPhotos(data.map((p: any) => ({
          id: p.id,
          photo_url: p.photo_url,
          user_name: profMap.get(p.user_id)?.name || "Guest",
          avatar_url: profMap.get(p.user_id)?.avatar_url || undefined,
        })));
      }
    };
    fetchPhotos();
    const channel = supabase
      .channel(`host-photos-${event.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "event_photos", filter: `event_id=eq.${event.id}` },
        () => fetchPhotos(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [event]);

  useEffect(() => {
    if (!event || !user || event.host_id !== user.id) return;
    const fetchThreads = async () => {
      const { data } = await supabase
        .from("direct_messages")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false });
      if (!data || data.length === 0) {
        setDmThreads([]);
        return;
      }
      // Group by guest user_id
      const guestIds = new Set<string>();
      data.forEach((m: any) => {
        if (m.sender_id !== user.id) guestIds.add(m.sender_id);
        if (m.receiver_id !== user.id) guestIds.add(m.receiver_id);
      });
      const ids = [...guestIds];
      const { data: profiles } = await supabase
        .from("profiles_public" as any)
        .select("user_id, name, avatar_url")
        .in("user_id", ids);
      const profileMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));

      const threads = ids.map((gId) => {
        const msgs = data.filter((m: any) => m.sender_id === gId || m.receiver_id === gId);
        const last = msgs[0];
        const p = profileMap.get(gId);
        return {
          user_id: gId,
          name: p?.name || "Guest",
          avatar_url: p?.avatar_url,
          lastMsg: last?.text || "",
          lastTime: last?.created_at || "",
        };
      });
      setDmThreads(threads);
    };
    fetchThreads();
    const channel = supabase
      .channel(`host-dms-${event.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages", filter: `event_id=eq.${event.id}` },
        () => fetchThreads(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [event, user]);

  // Fetch thread messages when active
  useEffect(() => {
    if (!activeThread || !event || !user) return;
    const fetchThread = async () => {
      const { data } = await supabase
        .from("direct_messages")
        .select("*")
        .eq("event_id", event.id)
        .or(
          `and(sender_id.eq.${activeThread},receiver_id.eq.${user.id}),and(sender_id.eq.${user.id},receiver_id.eq.${activeThread})`,
        )
        .order("created_at", { ascending: true });
      if (data) {
        setThreadMessages(
          data.map((m: any) => ({ id: m.id, sender_id: m.sender_id, text: m.text, created_at: m.created_at })),
        );
      }
    };
    fetchThread();
    const channel = supabase
      .channel(`host-thread-${activeThread}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages", filter: `event_id=eq.${event.id}` },
        () => fetchThread(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeThread, event, user]);

  const goingList = useMemo(() => rsvpList.filter((r) => r.status === "yes"), [rsvpList]);
  const maybeList = useMemo(() => rsvpList.filter((r) => r.status === "maybe"), [rsvpList]);
  const eventCapacity = event ? (event as any).capacity as number | null : null;
  const rsvpDeadline = (event as any)?.rsvp_deadline ? new Date((event as any).rsvp_deadline) : null;
  const noReplyCount = rsvpList.filter(r => r.status !== "yes" && r.status !== "no").length;
  const deadlinePassed = rsvpDeadline && rsvpDeadline < new Date();

  // Fullscreen — must be before any early returns to satisfy rules of hooks
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Build It — called before the early returns below to satisfy rules of hooks,
  // so the host check is inlined here rather than reusing `isHost` (which is
  // derived further down, after those returns).
  const buildIt = useBuildIt({
    event,
    isHost: !authLoading && !!user && !!event && user.id === event.host_id,
    onEventUpdated: useCallback((patch: Record<string, unknown>) => {
      setEvent((prev: any) => (prev ? { ...prev, ...patch } : prev));
    }, []),
  });
  const builtPageFrameRef = useRef<BuiltPageFrameHandle>(null);

  if (loading)
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  if (!event)
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background px-6">
        <p className="text-foreground font-bold text-xl">Event not found</p>
        <button
          onClick={() => navigate("/home")}
          className="mt-4 text-muted-foreground underline text-sm font-semibold"
        >
          Go home
        </button>
      </div>
    );

  const titleClass =
    event.text_size === "Small"
      ? "text-lg font-bold"
      : event.text_size === "Large"
        ? "text-4xl font-extrabold"
        : "text-2xl font-extrabold";
  const vibeClass = event.text_size === "Small" ? "text-xs" : event.text_size === "Large" ? "text-base" : "text-sm";
  const bubbleTextClass =
    event.text_size === "Small"
      ? "text-xs font-medium"
      : event.text_size === "Large"
        ? "text-base font-bold"
        : "text-sm font-semibold";
  const isBgCssGradient = !!event.bg_photo && event.bg_photo.includes("gradient");
  const isBgUrl = !!event.bg_photo && (event.bg_photo.startsWith("blob:") || event.bg_photo.startsWith("http"));
  const bgStyle: React.CSSProperties = isBgUrl
    ? { backgroundImage: `url(${event.bg_photo})`, backgroundSize: "cover", backgroundPosition: "center" }
    : isBgCssGradient
      ? { background: event.bg_photo }
      : { backgroundColor: `hsl(${event.bg_color})` };
  const bubbleBg = event.bubble_color ? `hsl(${event.bubble_color})` : undefined;
  const bubbleText = event.bubble_text_color ? `hsl(${event.bubble_text_color})` : undefined;

  const handleRsvp = async (response: string) => {
    if (!user || !event) return;
    setRsvp(response);
    const { data: existing } = await supabase
      .from("event_guests")
      .select("id")
      .eq("event_id", event.id)
      .eq("user_id", user.id)
      .single();
    if (existing) {
      await supabase.from("event_guests").update({ rsvp_status: response }).eq("id", existing.id);
    } else {
      await supabase.from("event_guests").insert({ event_id: event.id, user_id: user.id, rsvp_status: response });
    }
    setTimeout(() => setBarMinimised(true), 1500);
  };

  const sendCommentText = async (text: string) => {
    if (!text.trim() || !event) return;
    if (!user) {
      console.error("sendComment: no authenticated user");
      toast.error("You must be logged in to send messages");
      return;
    }
    const payload = { event_id: event.id, user_id: user.id, user_name: profile?.name || "Host", text: text.trim() };
    console.log("sendComment payload:", payload);
    const result = await supabase.from("comments").insert(payload).select();
    console.log("sendComment full result:", JSON.stringify(result));
    const { error: commentError } = result;
    if (commentError) {
      console.error("sendComment error code:", commentError.code, "message:", commentError.message, "details:", commentError.details, "hint:", commentError.hint);
      toast.error(`Message failed: ${commentError.message}`);
    } else {
      await fetchComments();
    }
  };

  const sendComment = async () => {
    if (!commentDraft.trim()) return;
    await sendCommentText(commentDraft);
    setCommentDraft("");
  };

  const sendGif = async (gifUrl: string) => {
    setShowGifPicker(false);
    await sendCommentText(gifUrl);
  };

  const sendDM = async () => {
    if (!dmDraft.trim() || !user || !activeThread || !event) return;
    await supabase
      .from("direct_messages")
      .insert({ event_id: event.id, sender_id: user.id, receiver_id: activeThread, text: dmDraft.trim() });
    setDmDraft("");
  };

  const copyCode = () => {
    navigator.clipboard.writeText(event.code);
    setCodeCopied(true);
    toast.success("Event code copied!");
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const deleteEvent = async () => {
    if (!event || !isHost || !user) return;
    // `.select()` so a zero-row match (RLS rejected it, or `user`/`event` were
    // stale) surfaces as a visible error instead of silently doing nothing -
    // a plain delete() returns no error at all when it matches zero rows.
    const { data, error } = await supabase
      .from("events")
      .delete()
      .eq("id", event.id)
      .eq("host_id", user.id)
      .select("id");
    if (error) {
      // error.message alone (e.g. generic RLS/FK wording) isn't enough to
      // diagnose a rejected delete - the Postgres error code/details/hint
      // say exactly what was violated (23503 = FK violation naming the
      // blocking table/constraint, 42501 = RLS/permission denied, etc).
      console.error("[deleteEvent] delete failed:", JSON.stringify(error, null, 2));
      toast.error(`Could not delete event: ${error.message || error.code || "unknown error"}`);
      return;
    }
    if (!data || data.length === 0) {
      toast.error("Could not delete event — try logging out and back in.");
      return;
    }
    toast.success("Event deleted");
    setShowDeleteDialog(false);
    // Home's event list is a separate, already-mounted query instance with
    // its own cache - without this it keeps showing the just-deleted event
    // until its next poll (every 5s), reading as "delete didn't work."
    queryClient.invalidateQueries({ queryKey: ["user-events"] });
    navigate("/home", { replace: true });
  };

  const createPoll = async () => {
    const validOpts = pollOptions.filter(o => o.trim());
    if (!pollQuestion.trim() || validOpts.length < 2 || !event?.id) return;
    try {
      if (editingPollId) {
        const { error } = await (supabase as any).from("polls")
          .update({ question: pollQuestion.trim(), options: validOpts })
          .eq("id", editingPollId);
        if (error) { console.error("[createPoll] update error:", error); return; }
        await (supabase as any).from("poll_votes").delete().eq("poll_id", editingPollId);
        for (const guest of goingList) {
          if (guest.user_id && guest.user_id !== user?.id) {
            await createNotification(
              guest.user_id, "event", "Poll updated",
              `The host updated a poll for ${event.title || "an event"}. Cast your vote!`,
              { event_id: event.id, event_code: event.code }
            );
          }
        }
        setEditingPollId(null);
      } else {
        const { error } = await (supabase as any).from("polls").insert({
          event_id: event.id,
          question: pollQuestion.trim(),
          options: validOpts,
        });
        if (error) { console.error("[createPoll] insert error:", error); return; }
      }
      setPollQuestion("");
      setPollOptions(["", ""]);
      setShowPollSheet(false);
      await fetchPolls();
    } catch (err) {
      console.error("[createPoll] exception thrown:", err);
    }
  };

  const voteOnPoll = async (pollId: string, option: number) => {
    if (!user) return;
    if (myVotes[pollId] == option) {
      const { error: delError } = await (supabase as any).from("poll_votes").delete().eq("poll_id", pollId).eq("user_id", user.id);
      if (delError) { console.error("[voteOnPoll] delete error:", JSON.stringify(delError, null, 2)); return; }
      setMyVotes(prev => { const n = { ...prev }; delete n[pollId]; return n; });
    } else {
      const payload = { poll_id: pollId, user_id: user.id, option };
      console.log("[voteOnPoll] payload:", payload);
      const { error } = await (supabase as any).from("poll_votes").upsert(payload, { onConflict: "poll_id,user_id" });
      if (error) { console.error("[voteOnPoll] error:", JSON.stringify(error, null, 2)); return; }
      setMyVotes(prev => ({ ...prev, [pollId]: option }));
    }
    fetchPolls();
  };

  const deletePoll = async (pollId: string) => {
    await (supabase as any).from("polls").delete().eq("id", pollId);
    await fetchPolls();
  };

  const removeGuest = async (guestUserId: string) => {
    await supabase.from("event_guests").delete().eq("event_id", event.id).eq("user_id", guestUserId);
    await createNotification(guestUserId, "event", "Removed from event", `You have been removed from ${event.title || "an event"}`, { event_id: event.id });
    setRsvpList(prev => prev.filter(r => r.user_id !== guestUserId));
  };

  const approveWaitlist = async (guestUserId: string) => {
    const { data: existing } = await supabase.from("event_guests").select("id").eq("event_id", event.id).eq("user_id", guestUserId).single();
    if (existing) {
      await supabase.from("event_guests").update({ rsvp_status: "yes" }).eq("id", (existing as any).id);
    } else {
      await supabase.from("event_guests").insert({ event_id: event.id, user_id: guestUserId, rsvp_status: "yes" });
    }
    const newWaitlist = ((event as any).waitlist || []).filter((id: string) => id !== guestUserId);
    await (supabase as any).from("events").update({ waitlist: newWaitlist }).eq("id", event.id);
    await createNotification(guestUserId, "event", "You're in!", `You've been approved for ${event.title || "an event"}`, { event_id: event.id, event_code: event.code });
    setEvent((prev: any) => ({ ...prev, waitlist: newWaitlist }));
    fetchWaitlist();
  };

  const declineWaitlist = async (guestUserId: string) => {
    const newWaitlist = ((event as any).waitlist || []).filter((id: string) => id !== guestUserId);
    await (supabase as any).from("events").update({ waitlist: newWaitlist }).eq("id", event.id);
    setEvent((prev: any) => ({ ...prev, waitlist: newWaitlist }));
    fetchWaitlist();
  };

  const saveRsvpDeadline = async () => {
    if (!deadlineInput) return;
    await (supabase as any).from("events").update({ rsvp_deadline: new Date(deadlineInput).toISOString() }).eq("id", event.id);
    setEvent((prev: any) => ({ ...prev, rsvp_deadline: new Date(deadlineInput).toISOString() }));
    setShowRsvpDeadlineSheet(false);
    toast.success("Deadline saved");
  };

  const shareEvent = () => {
    const link = `${window.location.origin}/join/${event.code}`;
    navigator.clipboard.writeText(link);
    toast.success("Event link copied!");
    setShowMenu(false);
  };

  const rsvpLabel = rsvp === "yes" ? "You're going! 🎉" : rsvp === "no" ? "You're not going 👎" : "You're a maybe 🤷";
  const getInitials = (name: string) => name.charAt(0).toUpperCase();
  const formatTime = (ts: string) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const renderPolls = () => polls.length === 0 ? null : (
    <div className="mt-3 space-y-3">
      {polls.map(poll => (
        <div key={poll.id} className="relative rounded-2xl p-4" style={{ backgroundColor: isLightBg ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.10)", border: `1px solid ${isLightBg ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.14)"}` }}>
          <div className="flex items-start justify-between mb-3">
            <p className="text-sm font-bold text-white flex-1 mr-2">{poll.question}</p>
            {isHost && (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setPollMenuOpenId(pollMenuOpenId === poll.id ? null : poll.id)}
                  className="text-white/40 hover:text-white/80 transition-colors"
                  style={{ background: "none", border: "none", padding: "2px 4px" }}
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
                {pollMenuOpenId === poll.id && (
                  <>
                    <div className="fixed inset-0 z-[60]" onClick={() => setPollMenuOpenId(null)} />
                    <div className="absolute right-0 top-6 rounded-xl z-[70] overflow-hidden"
                      style={{ backgroundColor: "#1c1c1e", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 8px 32px rgba(0,0,0,0.5)", minWidth: "150px" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setPollMenuOpenId(null);
                          setPollQuestion(poll.question);
                          setPollOptions([...poll.options]);
                          setEditingPollId(poll.id);
                          setShowPollSheet(true);
                        }}
                        className="flex items-center gap-2 px-4 py-3 w-full text-left hover:bg-white/5 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                        <span className="text-sm font-semibold text-white">Edit poll</span>
                      </button>
                      <div className="mx-3" style={{ height: "1px", backgroundColor: "rgba(255,255,255,0.08)" }} />
                      <button
                        type="button"
                        onClick={() => { setPollMenuOpenId(null); deletePoll(poll.id); }}
                        className="flex items-center gap-2 px-4 py-3 w-full text-left hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0 text-red-400" />
                        <span className="text-sm font-semibold text-red-400">Delete poll</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
          {poll.chosen_option && (
            <div className="mb-2 px-2 py-1 rounded-lg inline-flex items-center gap-1" style={{ backgroundColor: bubbleBg ? bubbleBg.replace("hsl(", "hsla(").replace(")", ", 0.15)") : "rgba(170,238,68,0.15)", border: `1px solid ${bubbleBg ? bubbleBg.replace("hsl(", "hsla(").replace(")", ", 0.3)") : "rgba(170,238,68,0.3)"}` }}>
              <span style={{ color: accentColor, fontSize: 11, fontWeight: 700 }}>HOST'S CHOICE: {poll.chosen_option}</span>
            </div>
          )}
          <div className="flex flex-col gap-2">
            {(poll.options || []).map((opt: string, idx: number) => {
              const count = poll.voteCounts?.[idx] || 0;
              const pct = poll.totalVotes > 0 ? Math.round((count / poll.totalVotes) * 100) : 0;
              const myVote = myVotes[poll.id] == idx;
              const isChosen = poll.chosen_option === opt;
              const fillStyle = (isChosen || myVote) ? { width: `${pct}%`, backgroundColor: accentColor, opacity: isChosen ? 0.4 : 0.2 } : { width: `${pct}%`, backgroundColor: "rgba(255,255,255,0.07)" };
              const row = (
                <div className="relative rounded-lg overflow-hidden" style={{ backgroundColor: "#2a2a2a", height: "42px" }}>
                  <div className="absolute inset-y-0 left-0 rounded-lg transition-all duration-300" style={fillStyle} />
                  <div className="absolute inset-0 flex items-center justify-between px-3">
                    <span className="text-xs font-semibold relative" style={{ color: myVote ? accentColor : isChosen ? accentColor : "rgba(255,255,255,0.85)" }}>
                      {myVote ? `✓ ${opt}` : opt}
                    </span>
                    <span className="text-xs relative" style={{ color: "rgba(255,255,255,0.4)" }}>{pct}% · {count}</span>
                  </div>
                </div>
              );
              return (
                <div key={opt}>
                  {!poll.chosen_option ? (
                    <button type="button" onClick={() => voteOnPoll(poll.id, idx)} className="w-full text-left" style={{ background: "none", border: "none", padding: 0 }}>
                      {row}
                    </button>
                  ) : row}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const downloadPhoto = async (url: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "covo-photo.jpg";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch {
      window.open(url, "_blank");
    }
  };

  const statusBadge = (status: string) => {
    if (status === "yes")
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary text-primary-foreground">Going</span>
      );
    if (status === "maybe")
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">Maybe</span>
      );
    return (
      <span
        className="text-[10px] font-bold px-2 py-0.5 rounded-full text-muted-foreground"
        style={{ backgroundColor: "#2b2b2b" }}
      >
        Can't make it
      </span>
    );
  };

  const eventGradient = event.gradient_color || "#aaee44";
  const eventFontFamily =
    (
      {
        Bold: "'Bebas Neue', sans-serif",
        Handwritten: "'Caveat', cursive",
        Elegant: "'Playfair Display', serif",
      } as Record<string, string>
    )[event.font_style] || "'Bebas Neue', sans-serif";

  // On Build It pages the generated page's own palette stands in for the
  // app's usual bubble-color theming, so Who's Going/Chat/Gallery below it
  // read as part of the same designed page rather than a different screen.
  const builtPalette = buildIt.hasBuiltPage ? extractBuiltPagePalette(buildIt.builtHtml) : null;
  const accentColor = builtPalette ? builtPalette.accent : bubbleBg || "#2563eb";
  const accentText = builtPalette ? builtPalette.accentText : bubbleText || "#ffffff";

  // Auto-contrast: determine if bg is light so text on it should be dark
  const isLightBg = (() => {
    if (!event.bg_color) return false;
    // bg_color is HSL without "hsl()" wrapper, e.g. "0 0% 100%"
    const parts = event.bg_color.trim().split(/[\s,]+/);
    const l = parseFloat(parts[2]); // lightness %
    return l > 55;
  })();
  const bgTextColor = isLightBg ? "#111111" : "#ffffff";
  const bgTextMuted = isLightBg ? "rgba(17,17,17,0.6)" : "rgba(255,255,255,0.6)";
  const bgTextSoft = isLightBg ? "rgba(17,17,17,0.8)" : "rgba(255,255,255,0.8)";

  const eventDate = event.date_time ? new Date(event.date_time) : null;
  const monthName = eventDate ? eventDate.toLocaleString(undefined, { month: "short" }).toUpperCase() : "";
  const dayNum = eventDate ? eventDate.getDate() : "";
  const timeStr = eventDate ? eventDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  const dayOfWeek = eventDate ? eventDate.toLocaleString(undefined, { weekday: "long" }) : "";

  const isNoir = (event as any).template_name === "planit-noir";
  const isVintage = (event as any).template_name === "vintage";
  const isGalaxy = ((event as any).template_name || "").toLowerCase() === "galaxy";
  const isSunny = ((event as any).template_name || "").toLowerCase() === "sunny";
  const isMidnight = ((event as any).template_name || "").toLowerCase() === "midnight";
  const isOcean = ((event as any).template_name || "").toLowerCase() === "ocean";
  const isBlush = ((event as any).template_name || "").toLowerCase() === "blush";
  const isForest = ((event as any).template_name || "").toLowerCase() === "forest";
  const isCustom = ((event as any).template_name || "").toLowerCase() === "planit-custom";
  const galaxyAccent = (event as any).bubble_color ? `hsl(${(event as any).bubble_color})` : "#a855f7";
  const isHost = !authLoading && !!user && !!event && user.id === event.host_id;
  const vintageAccent = (event as any).gradient_color || "#8b7355";
  const containerBg = builtPalette
    ? builtPalette.background
    : isVintage
      ? "#f5f0e8"
      : isGalaxy
        ? "#0d0d2b"
        : isSunny
          ? "#ff6b35"
          : isMidnight
            ? event.bg_color
              ? `hsl(${event.bg_color})`
              : "#ffffff"
            : event.bg_color
              ? `hsl(${event.bg_color})`
              : isNoir
                ? "#0a0a0a"
                : "#1a1a1a";
  const noirFontSize = event.text_size === "Small" ? "28px" : event.text_size === "Large" ? "44px" : "36px";
  const builtTextColor = builtPalette?.textOnBackground ?? "#ffffff";

  // Who's going / Chat / Gallery sit directly below the generated page on
  // Build It pages, sharing its own extracted background (set on the
  // scrolling container itself, below) — no card, no border, no break:
  // the goal is that a viewer can't tell where the generated section ends.
  const sharedSectionCardStyle: React.CSSProperties = buildIt.hasBuiltPage
    ? {}
    : { backgroundColor: "#1e1e1e" };
  const sharedSectionClassName = buildIt.hasBuiltPage ? "mt-7 pt-5" : "mt-4 rounded-2xl p-4";
  const sharedSectionBorderStyle: React.CSSProperties = buildIt.hasBuiltPage
    ? { borderTop: `1px solid ${withAlpha(accentColor, 0.22)}` }
    : {};
  // Fills that read as "dark card" against the app's own default theme need
  // to become a translucent tint of the page's own accent instead, or they'd
  // reintroduce exactly the bolted-on-screen look this is fixing.
  const builtInnerFill = withAlpha(accentColor, 0.1);
  const builtInnerFillStrong = withAlpha(accentColor, 0.18);

  return (
    <div className="flex flex-col min-h-screen pb-28" style={{ background: containerBg }}>
      {buildIt.hasBuiltPage ? (
        /* ─── Built page (Build It) — stands in for the template invitation.
               Everything below it (who's going, polls, chat, gallery, RSVP)
               still renders via the shared content area. ─── */
        <>
          {buildIt.textEditOpen ? (
            <BuildItTextEditBar
              saving={buildIt.textEditSaving}
              onCancel={buildIt.closeTextEdit}
              onDone={() => buildIt.saveTextEdit(builtPageFrameRef.current?.extractHtml() ?? buildIt.builtHtml!)}
            />
          ) : (
            // Fixed (not just in normal flow) so the way out is never scrolled
            // out of view once the page beneath it (iframe plus who's going/
            // chat/gallery) gets tall enough to scroll, and so it stays
            // reachable above the chat edit panel's backdrop even while that's open.
            <div
              className="fixed top-0 inset-x-0 z-[40] flex items-center justify-between px-5"
              style={{
                paddingTop: "max(14px, env(safe-area-inset-top, 0px))",
                paddingBottom: "10px",
                backgroundColor: "#0a0a0a",
              }}
            >
              <button onClick={() => navigate("/home")} aria-label="Back">
                <ArrowLeft className="w-6 h-6 text-white/50" />
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }}
                >
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button
                  onClick={() => setShowDMs(true)}
                  aria-label="Messages"
                  className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <MessageCircle className="w-4 h-4 text-white/50" />
                </button>
                {isHost && (
                  <button
                    onClick={() => setShowMenu(!showMenu)}
                    aria-label="Event menu"
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                  >
                    <MoreVertical className="w-4 h-4 text-white/50" />
                  </button>
                )}
              </div>
            </div>
          )}
          <div style={{ paddingTop: 58 }}>
            <BuiltPageFrame
              ref={builtPageFrameRef}
              html={buildIt.builtHtml!}
              title={event.title || "Event page"}
              offsetPx={58}
              editable={buildIt.textEditOpen}
              onCtaClick={() => {
                // eslint-disable-next-line no-console
                console.log("[EventView] onCtaClick fired, opening RSVP bar");
                setBuildItRsvpOpen(true);
                // eslint-disable-next-line no-console
                console.log("[EventView] setBuildItRsvpOpen(true) called");
              }}
            />
          </div>
        </>
      ) : isVintage ? (
        /* ═══ VINTAGE LAYOUT ═══ */
        <>
          <div className="relative" style={{ minHeight: "260px" }}>
            {/* Navigation */}
            <div className="flex items-center justify-between px-5 pt-6 relative z-20">
              <button onClick={() => navigate("/home")} className="self-start">
                <ArrowLeft className="w-6 h-6" style={{ color: vintageAccent }} />
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ backgroundColor: `${vintageAccent}1f`, color: vintageAccent }}
                >
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: `${vintageAccent}1f` }}
                  >
                    <MessageCircle className="w-4 h-4" style={{ color: vintageAccent }} />
                  </div>
                  <span style={{ fontSize: "9px", fontWeight: 600, color: vintageAccent }}>Messages</span>
                </button>
                {isHost && (
                  <div className="relative">
                    <button
                      onClick={() => setShowMenu(!showMenu)}
                      className="w-9 h-9 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: `${vintageAccent}1f` }}
                    >
                      <MoreVertical className="w-4 h-4" style={{ color: vintageAccent }} />
                    </button>
                  </div>
                )}
              </div>
            </div>
            {/* Title area */}
            <div className="relative z-10 px-6 pt-6 pb-2 text-center">
              <p
                style={{
                  fontFamily: "'Playfair Display', serif",
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.2em",
                  color: vintageAccent,
                  textTransform: "uppercase",
                }}
              >
                You are invited to
              </p>
              <h1
                className="mt-3"
                style={{
                  fontFamily: "'Playfair Display', serif",
                  fontSize: noirFontSize,
                  fontWeight: 900,
                  color: "#2c1810",
                  lineHeight: 1.1,
                }}
              >
                {event.title || "Untitled Event"}
              </h1>
              <VintageHostDivider hostName={profile?.name || "Host"} accentColor={vintageAccent} />
              <VintageDivider accentColor={vintageAccent} />
            </div>
          </div>

          <div className="px-5 pt-0">
            <div className="flex flex-col gap-3">
              {event.location && <VintageLocationCard location={event.location} accentColor={vintageAccent} />}
              {(eventDate || event.dress_code) && (
                <div className="flex gap-3">
                  {eventDate && (
                    <VintageDateCard
                      monthName={monthName}
                      dayNum={String(dayNum)}
                      timeStr={timeStr}
                      dayOfWeek={dayOfWeek}
                      accentColor={vintageAccent}
                    />
                  )}
                  {event.dress_code && <VintageDressCard dressCode={event.dress_code} accentColor={vintageAccent} />}
                </div>
              )}
              {event.extra && <VintageNotesCard notes={event.extra} accentColor={vintageAccent} />}
              <VintageAttendeeStrip goingList={goingList} getInitials={getInitials} accentColor={vintageAccent} onClick={() => setShowGuestList(true)} />
            </div>
          </div>

          {/* RSVP deadline banner */}
          {isHost && rsvpDeadline && (
            <div className="mx-5 mb-3 rounded-xl px-4 py-3 flex items-start gap-2" style={{ backgroundColor: "rgba(249,115,22,0.12)", border: "1px solid rgba(249,115,22,0.3)" }}>
              <span style={{ color: "#f97316", fontSize: "16px" }}>⏰</span>
              <div>
                <p className="text-sm font-semibold" style={{ color: "#f97316" }}>
                  {deadlinePassed ? "RSVP deadline has passed" : `RSVP deadline: ${rsvpDeadline.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`}
                </p>
                {noReplyCount > 0 && (
                  <p className="text-xs mt-0.5" style={{ color: "rgba(249,115,22,0.7)" }}>
                    {noReplyCount} guest{noReplyCount > 1 ? "s" : ""} {deadlinePassed ? "didn't reply" : "haven't replied"}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Vintage shared sections */}
          <div className="px-5">
            <VintageSharedSections
              goingList={goingList}
              maybeList={maybeList}
              rsvpList={rsvpList}
              rsvp={rsvp}
              guestListExpanded={guestListExpanded}
              onOpenGuestList={() => setShowGuestList(true)}
              comments={comments}
              commentDraft={commentDraft}
              setCommentDraft={setCommentDraft}
              sendComment={sendComment}
              showFullComments={showFullComments}
              setShowFullComments={setShowFullComments}
              photos={photos}
              uploadingPhoto={uploadingPhoto}
              photoInput={photoInput}
              handlePhotoUpload={handlePhotoUpload}
              getInitials={getInitials}
              formatTime={formatTime}
              statusBadge={statusBadge}
              accentColor={vintageAccent}
            />
          </div>

          {/* Vintage RSVP bar */}
          <VintageRsvpBar
            rsvp={rsvp}
            barMinimised={barMinimised}
            setBarMinimised={setBarMinimised}
            handleRsvp={handleRsvp}
            rsvpLabel={rsvpLabel}
            accentColor={vintageAccent}
          />

          {/* Delete dialog, DM overlays, etc. reuse existing below */}
        </>
      ) : isGalaxy ? (
        /* ═══ GALAXY LAYOUT ═══ */
        <>
          <div style={{ backgroundColor: "#0d0d2b", minHeight: "100vh", position: "relative", overflow: "hidden" }}>
            <div
              style={{
                position: "absolute",
                top: "-40px",
                right: "-40px",
                width: "140px",
                height: "140px",
                borderRadius: "50%",
                background: "rgba(147,51,234,0.18)",
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "absolute",
                top: "80px",
                left: "-30px",
                width: "90px",
                height: "90px",
                borderRadius: "50%",
                background: "rgba(236,72,153,0.12)",
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "absolute",
                bottom: "200px",
                right: "-20px",
                width: "70px",
                height: "70px",
                borderRadius: "50%",
                background: "rgba(99,102,241,0.15)",
                pointerEvents: "none",
              }}
            />

            <div className="flex items-center justify-between px-5 pt-6 relative z-10">
              <button onClick={() => navigate("/home")}>
                <ArrowLeft className="w-6 h-6" style={{ color: "rgba(255,255,255,0.4)" }} />
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: "rgba(168,85,247,0.15)",
                    border: "1px solid rgba(168,85,247,0.3)",
                    color: galaxyAccent,
                  }}
                >
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: "rgba(168,85,247,0.15)", border: "1px solid rgba(168,85,247,0.3)" }}
                  >
                    <MessageCircle className="w-4 h-4" style={{ color: galaxyAccent }} />
                  </div>
                  <span className="text-[9px] font-semibold" style={{ color: galaxyAccent }}>
                    Messages
                  </span>
                </button>
                {isHost && (
                  <button
                    onClick={() => setShowMenu(!showMenu)}
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: "rgba(168,85,247,0.15)", border: "1px solid rgba(168,85,247,0.3)" }}
                  >
                    <MoreVertical className="w-4 h-4" style={{ color: galaxyAccent }} />
                  </button>
                )}
              </div>
            </div>

            <div className="text-center px-6 pt-6 pb-4 relative z-10">
              <p
                style={{
                  fontSize: "10px",
                  color: galaxyAccent,
                  letterSpacing: "2px",
                  textTransform: "uppercase" as const,
                  marginBottom: "6px",
                  fontFamily: "sans-serif",
                }}
              >
                ✦ You are invited to ✦
              </p>
              <h1
                style={{
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: "28px",
                  fontWeight: 800,
                  color: "#fff",
                  lineHeight: 1.1,
                  marginBottom: "4px",
                }}
              >
                {event.title || "Untitled Event"}
              </h1>
              {event.vibe && (
                <p
                  style={{
                    fontSize: "13px",
                    color: "rgba(255,255,255,0.45)",
                    fontStyle: "italic",
                    fontFamily: "sans-serif",
                    marginBottom: "8px",
                  }}
                >
                  {event.vibe}
                </p>
              )}
              <p
                style={{
                  fontSize: "11px",
                  color: "rgba(255,255,255,0.3)",
                  fontFamily: "sans-serif",
                  marginBottom: "10px",
                }}
              >
                hosted by {profile?.name || "Host"}
              </p>
              <div
                style={{
                  width: "40px",
                  height: "2px",
                  background: `linear-gradient(90deg, ${galaxyAccent}, #ec4899)`,
                  margin: "0 auto",
                }}
              />
            </div>

            <div className="px-5 flex flex-col gap-3 relative z-10 pb-6">
              {event.location && (
                <div
                  style={{
                    background: "rgba(168,85,247,0.12)",
                    border: "1px solid rgba(168,85,247,0.3)",
                    borderRadius: "14px",
                    padding: "14px 16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                  }}
                >
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      background: "rgba(168,85,247,0.25)",
                      borderRadius: "12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "22px",
                      flexShrink: 0,
                    }}
                  >
                    📍
                  </div>
                  <div>
                    <p
                      style={{
                        fontSize: "9px",
                        color: galaxyAccent,
                        textTransform: "uppercase" as const,
                        letterSpacing: "2px",
                        margin: "0 0 3px",
                        fontFamily: "sans-serif",
                      }}
                    >
                      Location
                    </p>
                    <p
                      style={{ fontSize: "16px", fontWeight: 800, color: "#fff", margin: 0, fontFamily: "sans-serif" }}
                    >
                      {event.location}
                    </p>
                  </div>
                </div>
              )}
              {eventDate && (
                <div
                  style={{
                    background: "rgba(236,72,153,0.12)",
                    border: "1px solid rgba(236,72,153,0.3)",
                    borderRadius: "14px",
                    padding: "14px 16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                  }}
                >
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      background: "rgba(236,72,153,0.25)",
                      borderRadius: "12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "22px",
                      flexShrink: 0,
                    }}
                  >
                    🗓️
                  </div>
                  <div>
                    <p
                      style={{
                        fontSize: "9px",
                        color: "#ec4899",
                        textTransform: "uppercase" as const,
                        letterSpacing: "2px",
                        margin: "0 0 3px",
                        fontFamily: "sans-serif",
                      }}
                    >
                      Date
                    </p>
                    <p
                      style={{ fontSize: "16px", fontWeight: 800, color: "#fff", margin: 0, fontFamily: "sans-serif" }}
                    >
                      {dayOfWeek} {dayNum} {monthName} · {timeStr}
                    </p>
                  </div>
                </div>
              )}
              {event.dress_code && (
                <div
                  style={{
                    background: "rgba(99,102,241,0.12)",
                    border: "1px solid rgba(99,102,241,0.3)",
                    borderRadius: "14px",
                    padding: "14px 16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                  }}
                >
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      background: "rgba(99,102,241,0.25)",
                      borderRadius: "12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "22px",
                      flexShrink: 0,
                    }}
                  >
                    🎭
                  </div>
                  <div>
                    <p
                      style={{
                        fontSize: "9px",
                        color: "#818cf8",
                        textTransform: "uppercase" as const,
                        letterSpacing: "2px",
                        margin: "0 0 3px",
                        fontFamily: "sans-serif",
                      }}
                    >
                      Dress code
                    </p>
                    <p
                      style={{ fontSize: "16px", fontWeight: 800, color: "#fff", margin: 0, fontFamily: "sans-serif" }}
                    >
                      {event.dress_code}
                    </p>
                  </div>
                </div>
              )}
              {event.extra && (
                <div
                  style={{
                    background: "rgba(168,85,247,0.08)",
                    border: "1px solid rgba(168,85,247,0.15)",
                    borderRadius: "14px",
                    padding: "14px 16px",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "14px",
                  }}
                >
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      background: "rgba(168,85,247,0.15)",
                      borderRadius: "12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "22px",
                      flexShrink: 0,
                    }}
                  >
                    ✦
                  </div>
                  <div>
                    <p
                      style={{
                        fontSize: "9px",
                        color: galaxyAccent,
                        textTransform: "uppercase" as const,
                        letterSpacing: "2px",
                        margin: "0 0 3px",
                        fontFamily: "sans-serif",
                      }}
                    >
                      Note from host
                    </p>
                    <p
                      style={{
                        fontSize: "13px",
                        color: "rgba(255,255,255,0.55)",
                        fontStyle: "italic",
                        margin: 0,
                        fontFamily: "sans-serif",
                      }}
                    >
                      {event.extra}
                    </p>
                  </div>
                </div>
              )}
              <div>
                <button
                  onClick={() => setShowGuestList(true)}
                  className="flex items-center justify-between w-full mb-2"
                >
                  <h2 style={{ fontSize: "14px", fontWeight: 700, color: "#fff", fontFamily: "'Fredoka', sans-serif" }}>
                    Who's going
                  </h2>
                  <div className="flex items-center gap-2">
                    {goingList.length > 0 && (
                      <span
                        style={{ fontSize: "11px", fontWeight: 700, color: galaxyAccent, fontFamily: "sans-serif" }}
                      >
                        {goingList.length} going
                      </span>
                    )}
                    {guestListExpanded ? (
                      <ChevronUp className="w-4 h-4" style={{ color: galaxyAccent }} />
                    ) : (
                      <ChevronDown className="w-4 h-4" style={{ color: galaxyAccent }} />
                    )}
                  </div>
                </button>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {goingList.length === 0 && (
                    <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.3)", fontFamily: "sans-serif" }}>
                      No one yet
                    </p>
                  )}
                  {goingList.map((r, i) => (
                    <div key={i} className="flex flex-col items-center shrink-0">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden"
                        style={{ border: `2px solid ${galaxyAccent}`, backgroundColor: "#1a0a2e" }}
                      >
                        {r.avatar_url ? (
                          <img src={r.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span style={{ fontSize: "12px", fontWeight: 700, color: galaxyAccent }}>
                            {getInitials(r.name)}
                          </span>
                        )}
                      </div>
                      <span
                        style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)", fontFamily: "sans-serif" }}
                        className="mt-1 max-w-[40px] truncate"
                      >
                        {r.name.split(" ")[0]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {renderPolls()}
              <div
                style={{
                  background: "rgba(168,85,247,0.08)",
                  border: "1px solid rgba(168,85,247,0.15)",
                  borderRadius: "14px",
                  padding: "12px 14px",
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontSize: "14px", fontWeight: 700, color: "#fff", fontFamily: "sans-serif" }}>Chat</h2>
                  <button onClick={() => setShowFullComments(true)}>
                    <Maximize2 className="w-4 h-4" style={{ color: galaxyAccent }} />
                  </button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
                  {comments.length === 0 && (
                    <p
                      style={{
                        fontSize: "12px",
                        color: "rgba(255,255,255,0.3)",
                        textAlign: "center",
                        padding: "12px 0",
                        fontFamily: "sans-serif",
                      }}
                    >
                      No messages yet — be the first!
                    </p>
                  )}
                  {comments.map((c, i) => (
                    <div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor: "rgba(26,10,46,0.8)" }}>
                      <div className="flex items-center gap-2">
                        <span
                          style={{ fontSize: "12px", fontWeight: 700, color: galaxyAccent, fontFamily: "sans-serif" }}
                        >
                          {c.user_name}
                        </span>
                        <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.3)", fontFamily: "sans-serif" }}>
                          {formatTime(c.created_at)}
                        </span>
                      </div>
                      <p style={{ fontSize: "13px", color: "#e9d5ff", marginTop: "2px", fontFamily: "sans-serif" }}>
                        {isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendComment(); } }}
                    placeholder="Write a message..."
                    className="flex-1 rounded-full px-4 py-2 text-sm outline-none"
                    style={{
                      backgroundColor: "rgba(26,10,46,0.8)",
                      color: "#e9d5ff",
                      border: `1px solid rgba(168,85,247,0.3)`,
                    }}
                  />
                  <button
                    type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendComment(); }}
                    className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: `linear-gradient(135deg, ${galaxyAccent}, #ec4899)` }}
                  >
                    <Send className="w-4 h-4" style={{ color: "#fff" }} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  background: "rgba(168,85,247,0.08)",
                  border: "1px solid rgba(168,85,247,0.15)",
                  borderRadius: "14px",
                  padding: "12px 14px",
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontSize: "14px", fontWeight: 700, color: "#fff", fontFamily: "sans-serif" }}>
                    Gallery
                  </h2>
                  <button
                    onClick={() => photoInput.current?.click()}
                    className="text-xs font-bold rounded-full px-3 py-1"
                    style={{
                      background: `linear-gradient(135deg, ${galaxyAccent}, #ec4899)`,
                      color: "#fff",
                      fontFamily: "sans-serif",
                    }}
                  >
                    Add photo
                  </button>
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </div>
                {uploadingPhoto && (
                  <p
                    style={{
                      fontSize: "12px",
                      color: galaxyAccent,
                      textAlign: "center",
                      padding: "8px 0",
                      fontFamily: "sans-serif",
                    }}
                  >
                    Uploading...
                  </p>
                )}
                {photos.length === 0 && !uploadingPhoto ? (
                  <p
                    style={{
                      fontSize: "12px",
                      color: "rgba(255,255,255,0.3)",
                      textAlign: "center",
                      padding: "16px 0",
                      fontFamily: "sans-serif",
                    }}
                  >
                    No photos yet — add the first one!
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {photos.map((p) => (
                      <div key={p.id} className="aspect-square rounded-xl overflow-hidden">
                        <img src={p.photo_url} alt="" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : isSunny ? (
        /* ═══ SUNNY LAYOUT ═══ */
        <>
          <div
            style={{
              background: "linear-gradient(180deg, #ff6b35 0%, #ff8c00 40%, #2a0e00 100%)",
              minHeight: "100vh",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "-60px",
                right: "-60px",
                width: "180px",
                height: "180px",
                borderRadius: "50%",
                background: "rgba(255,200,100,0.15)",
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "absolute",
                top: "60px",
                left: "-40px",
                width: "120px",
                height: "120px",
                borderRadius: "50%",
                background: "rgba(255,150,50,0.1)",
                pointerEvents: "none",
              }}
            />

            <div className="flex items-center justify-between px-5 pt-6 relative z-10">
              <button onClick={() => navigate("/home")}>
                <ArrowLeft className="w-6 h-6 text-white/60" />
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.15)",
                    border: "1px solid rgba(255,255,255,0.25)",
                    color: "#fff",
                  }}
                >
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)" }}
                  >
                    <MessageCircle className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-[9px] font-semibold text-white/70">Messages</span>
                </button>
                {isHost && (
                  <button
                    onClick={() => setShowMenu(!showMenu)}
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)" }}
                  >
                    <MoreVertical className="w-4 h-4 text-white" />
                  </button>
                )}
              </div>
            </div>

            <div className="text-center px-6 pt-6 pb-4 relative z-10">
              <p
                style={{
                  fontFamily: "'Caveat', cursive",
                  fontSize: "14px",
                  color: "rgba(255,255,255,0.6)",
                  fontStyle: "italic",
                  marginBottom: "4px",
                }}
              >
                you're invited to
              </p>
              <h1
                style={{
                  fontFamily: "'Caveat', cursive",
                  fontSize: "38px",
                  fontWeight: 700,
                  color: "#fff",
                  lineHeight: 1.1,
                  marginBottom: "4px",
                }}
              >
                {event.title || "Untitled Event"}
              </h1>
              {event.vibe && (
                <p
                  style={{
                    fontFamily: "'Caveat', cursive",
                    fontSize: "16px",
                    fontStyle: "italic",
                    color: "rgba(255,255,255,0.7)",
                    marginBottom: "4px",
                  }}
                >
                  {event.vibe}
                </p>
              )}
              <p
                style={{
                  fontFamily: "'Caveat', cursive",
                  fontSize: "13px",
                  color: "rgba(255,255,255,0.4)",
                  marginBottom: "12px",
                }}
              >
                hosted by {profile?.name || "Host"}
              </p>
              <div className="flex items-center gap-3 justify-center">
                <div className="flex-1 h-px" style={{ backgroundColor: "rgba(255,255,255,0.2)" }} />
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "16px" }}>☀</span>
                <div className="flex-1 h-px" style={{ backgroundColor: "rgba(255,255,255,0.2)" }} />
              </div>
            </div>

            <div className="px-5 flex flex-col gap-3 relative z-10 pb-6">
              {event.location && (
                <div
                  style={{
                    background: "rgba(255,255,255,0.2)",
                    border: "1px solid rgba(255,255,255,0.35)",
                    borderRadius: "50px",
                    padding: "10px 20px",
                    textAlign: "center" as const,
                  }}
                >
                  <span style={{ fontFamily: "'Caveat', cursive", fontSize: "20px", fontWeight: 700, color: "#fff" }}>
                    📍 {event.location}
                  </span>
                </div>
              )}
              {eventDate && (
                <div
                  style={{
                    background: "rgba(255,255,255,0.2)",
                    border: "1px solid rgba(255,255,255,0.35)",
                    borderRadius: "50px",
                    padding: "10px 20px",
                    textAlign: "center" as const,
                  }}
                >
                  <span style={{ fontFamily: "'Caveat', cursive", fontSize: "20px", fontWeight: 700, color: "#fff" }}>
                    🗓️ {dayOfWeek} {dayNum} {monthName} · {timeStr}
                  </span>
                </div>
              )}
              {event.dress_code && (
                <div
                  style={{
                    background: "rgba(255,255,255,0.2)",
                    border: "1px solid rgba(255,255,255,0.35)",
                    borderRadius: "50px",
                    padding: "10px 20px",
                    textAlign: "center" as const,
                  }}
                >
                  <span style={{ fontFamily: "'Caveat', cursive", fontSize: "20px", fontWeight: 700, color: "#fff" }}>
                    🎭 {event.dress_code}
                  </span>
                </div>
              )}
              {event.extra && (
                <div
                  style={{
                    background: "rgba(0,0,0,0.25)",
                    border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: "20px",
                    padding: "12px 16px",
                    textAlign: "center" as const,
                  }}
                >
                  <p
                    style={{
                      fontSize: "9px",
                      color: "rgba(255,255,255,0.5)",
                      textTransform: "uppercase" as const,
                      letterSpacing: "2px",
                      margin: "0 0 4px",
                      fontFamily: "sans-serif",
                    }}
                  >
                    ✦ from the host
                  </p>
                  <p
                    style={{
                      fontFamily: "'Caveat', cursive",
                      fontSize: "17px",
                      color: "rgba(255,255,255,0.85)",
                      margin: 0,
                      fontStyle: "italic",
                    }}
                  >
                    {event.extra}
                  </p>
                </div>
              )}

              <div
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "16px",
                  padding: "12px 14px",
                }}
              >
                <button
                  onClick={() => setShowGuestList(true)}
                  className="flex items-center justify-between w-full mb-2"
                >
                  <h2 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "18px", fontWeight: 700, color: "#fff" }}>
                    Who's going
                  </h2>
                  <div className="flex items-center gap-2">
                    {goingList.length > 0 && (
                      <span
                        style={{ fontFamily: "'Caveat', cursive", fontSize: "13px", color: "rgba(255,255,255,0.6)" }}
                      >
                        {goingList.length} going
                      </span>
                    )}
                    {guestListExpanded ? (
                      <ChevronUp className="w-4 h-4 text-white/60" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-white/60" />
                    )}
                  </div>
                </button>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {goingList.length === 0 && (
                    <p style={{ fontFamily: "'Caveat', cursive", fontSize: "14px", color: "rgba(255,255,255,0.4)" }}>
                      No one yet
                    </p>
                  )}
                  {goingList.map((r, i) => (
                    <div key={i} className="flex flex-col items-center shrink-0">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden"
                        style={{ border: "2px solid rgba(255,255,255,0.4)", backgroundColor: "rgba(255,255,255,0.15)" }}
                      >
                        {r.avatar_url ? (
                          <img src={r.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span
                            style={{
                              fontFamily: "'Caveat', cursive",
                              fontSize: "14px",
                              fontWeight: 700,
                              color: "#fff",
                            }}
                          >
                            {getInitials(r.name)}
                          </span>
                        )}
                      </div>
                      <span
                        style={{ fontFamily: "'Caveat', cursive", fontSize: "12px", color: "rgba(255,255,255,0.6)" }}
                        className="mt-1 max-w-[40px] truncate"
                      >
                        {r.name.split(" ")[0]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {renderPolls()}
              <div
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "16px",
                  padding: "12px 14px",
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontFamily: "'Caveat', cursive", fontSize: "18px", fontWeight: 700, color: "#fff" }}>
                    Chat
                  </h2>
                  <button onClick={() => setShowFullComments(true)}>
                    <Maximize2 className="w-4 h-4 text-white/60" />
                  </button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
                  {comments.length === 0 && (
                    <p
                      style={{
                        fontFamily: "'Caveat', cursive",
                        fontSize: "14px",
                        color: "rgba(255,255,255,0.4)",
                        textAlign: "center",
                        padding: "12px 0",
                      }}
                    >
                      No messages yet — be the first!
                    </p>
                  )}
                  {comments.map((c, i) => (
                    <div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor: "rgba(0,0,0,0.2)" }}>
                      <div className="flex items-center gap-2">
                        <span
                          style={{ fontFamily: "'Caveat', cursive", fontSize: "14px", fontWeight: 700, color: "#fff" }}
                        >
                          {c.user_name}
                        </span>
                        <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)" }}>
                          {formatTime(c.created_at)}
                        </span>
                      </div>
                      <p
                        style={{
                          fontFamily: "'Caveat', cursive",
                          fontSize: "15px",
                          color: "rgba(255,255,255,0.85)",
                          marginTop: "2px",
                        }}
                      >
                        {isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendComment(); } }}
                    placeholder="Write a message..."
                    className="flex-1 rounded-full px-4 py-2 text-sm outline-none"
                    style={{
                      fontFamily: "'Caveat', cursive",
                      backgroundColor: "rgba(0,0,0,0.2)",
                      color: "#fff",
                      border: "1px solid rgba(255,255,255,0.2)",
                    }}
                  />
                  <button
                    type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendComment(); }}
                    className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: "rgba(255,255,255,0.9)" }}
                  >
                    <Send className="w-4 h-4" style={{ color: "#c8440a" }} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "16px",
                  padding: "12px 14px",
                  marginBottom: "20px",
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontFamily: "'Caveat', cursive", fontSize: "18px", fontWeight: 700, color: "#fff" }}>
                    Gallery
                  </h2>
                  <button
                    onClick={() => photoInput.current?.click()}
                    className="text-xs font-bold rounded-full px-3 py-1"
                    style={{
                      backgroundColor: "rgba(255,255,255,0.9)",
                      color: "#c8440a",
                      fontFamily: "'Caveat', cursive",
                    }}
                  >
                    Add photo
                  </button>
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </div>
                {uploadingPhoto && (
                  <p
                    style={{
                      fontFamily: "'Caveat', cursive",
                      fontSize: "14px",
                      color: "rgba(255,255,255,0.6)",
                      textAlign: "center",
                      padding: "8px 0",
                    }}
                  >
                    Uploading...
                  </p>
                )}
                {photos.length === 0 && !uploadingPhoto ? (
                  <p
                    style={{
                      fontFamily: "'Caveat', cursive",
                      fontSize: "14px",
                      color: "rgba(255,255,255,0.4)",
                      textAlign: "center",
                      padding: "16px 0",
                    }}
                  >
                    No photos yet — add the first one!
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {photos.map((p) => (
                      <div key={p.id} className="aspect-square rounded-xl overflow-hidden">
                        <img src={p.photo_url} alt="" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : isMidnight ? (
        /* ═══ MIDNIGHT LAYOUT ═══ */
        <>
          <div style={{ backgroundColor: containerBg, minHeight: "100vh" }}>
            <div className="flex items-center justify-between px-5 pt-6 relative z-10">
              <button onClick={() => navigate("/home")}>
                <ArrowLeft className="w-6 h-6" style={{ color: accentColor }} />
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: `${accentColor}18`,
                    border: `1px solid ${accentColor}40`,
                    color: accentColor,
                  }}
                >
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: `${accentColor}18`, border: `1px solid ${accentColor}40` }}
                  >
                    <MessageCircle className="w-4 h-4" style={{ color: accentColor }} />
                  </div>
                  <span className="text-[9px] font-semibold" style={{ color: accentColor }}>
                    Messages
                  </span>
                </button>
                {isHost && (
                  <button
                    onClick={() => setShowMenu(!showMenu)}
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: `${accentColor}18`, border: `1px solid ${accentColor}40` }}
                  >
                    <MoreVertical className="w-4 h-4" style={{ color: accentColor }} />
                  </button>
                )}
              </div>
            </div>

            <div className="px-5 pt-6 pb-4">
              <div className="flex gap-3">
                <div style={{ width: "4px", borderRadius: "2px", backgroundColor: accentColor, flexShrink: 0 }} />
                <div>
                  {event.vibe && (
                    <p
                      style={{
                        fontFamily: "'Inter', sans-serif",
                        fontSize: "10px",
                        fontWeight: 700,
                        letterSpacing: "0.18em",
                        textTransform: "uppercase" as const,
                        color: isLightBg ? "#888" : "#555",
                        marginBottom: "6px",
                      }}
                    >
                      {event.vibe}
                    </p>
                  )}
                  <h1
                    style={{
                      fontFamily: eventFontFamily,
                      fontSize: noirFontSize,
                      fontWeight: 900,
                      color: bgTextColor,
                      lineHeight: 1.1,
                    }}
                  >
                    {event.title || "Untitled Event"}
                  </h1>
                  <p
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "11px",
                      color: isLightBg ? "#999" : "#555",
                      marginTop: "6px",
                    }}
                  >
                    hosted by {profile?.name || "Host"}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-5 pb-6 flex flex-col gap-3">
              <div style={{ display: "grid", gridTemplateColumns: "80px 1fr", gap: "10px" }}>
                <div
                  style={{
                    backgroundColor: `${accentColor}22`,
                    border: `1px solid ${accentColor}40`,
                    borderRadius: "12px",
                    padding: "10px 8px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "8px",
                      fontWeight: 700,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase" as const,
                      color: accentColor,
                    }}
                  >
                    {monthName}
                  </span>
                  <span
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "30px",
                      fontWeight: 900,
                      color: bgTextColor,
                      lineHeight: 1,
                    }}
                  >
                    {dayNum || "?"}
                  </span>
                  <span
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "9px",
                      color: accentColor,
                      opacity: 0.6,
                      marginTop: "2px",
                    }}
                  >
                    {timeStr}
                  </span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {event.location && (
                    <div>
                      <p
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "8px",
                          fontWeight: 700,
                          letterSpacing: "0.14em",
                          textTransform: "uppercase" as const,
                          color: accentColor,
                        }}
                      >
                        📍 Location
                      </p>
                      <p
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "15px",
                          fontWeight: 700,
                          color: bgTextColor,
                          marginTop: "2px",
                        }}
                      >
                        {event.location}
                      </p>
                    </div>
                  )}
                  {event.location && event.dress_code && (
                    <div style={{ height: "1px", backgroundColor: isLightBg ? "#e5e5e5" : "#222" }} />
                  )}
                  {event.dress_code && (
                    <div>
                      <p
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "8px",
                          fontWeight: 700,
                          letterSpacing: "0.14em",
                          textTransform: "uppercase" as const,
                          color: accentColor,
                        }}
                      >
                        🎭 Dress code
                      </p>
                      <p
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "15px",
                          fontWeight: 700,
                          color: bgTextColor,
                          marginTop: "2px",
                        }}
                      >
                        {event.dress_code}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {event.extra && (
                <div
                  style={{
                    backgroundColor: isLightBg ? "#f5f5f5" : "#111",
                    borderRadius: "12px",
                    padding: "12px 14px",
                  }}
                >
                  <p
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "8px",
                      fontWeight: 700,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase" as const,
                      color: isLightBg ? "#888" : "#444",
                      marginBottom: "4px",
                    }}
                  >
                    From the host
                  </p>
                  <p
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "13px",
                      color: isLightBg ? "#333" : "#aaa",
                      lineHeight: 1.5,
                    }}
                  >
                    {event.extra}
                  </p>
                </div>
              )}

              <div
                style={{ backgroundColor: isLightBg ? "#f5f5f5" : "#111", borderRadius: "12px", padding: "12px 14px" }}
              >
                <button
                  onClick={() => setShowGuestList(true)}
                  className="flex items-center justify-between w-full mb-2"
                >
                  <h2
                    style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "13px", fontWeight: 700, color: bgTextColor }}
                  >
                    Who's going
                  </h2>
                  <div className="flex items-center gap-2">
                    {goingList.length > 0 && (
                      <span
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "11px",
                          fontWeight: 700,
                          color: accentColor,
                        }}
                      >
                        {goingList.length} going
                      </span>
                    )}
                    {guestListExpanded ? (
                      <ChevronUp className="w-4 h-4" style={{ color: accentColor }} />
                    ) : (
                      <ChevronDown className="w-4 h-4" style={{ color: accentColor }} />
                    )}
                  </div>
                </button>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {goingList.length === 0 && (
                    <p
                      style={{
                        fontFamily: "'Inter', sans-serif",
                        fontSize: "12px",
                        color: isLightBg ? "#aaa" : "#555",
                      }}
                    >
                      No one yet
                    </p>
                  )}
                  {goingList.map((r, i) => (
                    <div key={i} className="flex flex-col items-center shrink-0">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center overflow-hidden"
                        style={{
                          border: `2px solid ${accentColor}`,
                          backgroundColor: isLightBg ? "#e5e5e5" : "#1a1a1a",
                        }}
                      >
                        {r.avatar_url ? (
                          <img src={r.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span
                            style={{
                              fontFamily: "'Inter', sans-serif",
                              fontSize: "12px",
                              fontWeight: 700,
                              color: accentColor,
                            }}
                          >
                            {getInitials(r.name)}
                          </span>
                        )}
                      </div>
                      <span
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "10px",
                          color: isLightBg ? "#888" : "#555",
                        }}
                        className="mt-1 max-w-[40px] truncate"
                      >
                        {r.name.split(" ")[0]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {renderPolls()}
              <div
                style={{ backgroundColor: isLightBg ? "#f5f5f5" : "#111", borderRadius: "12px", padding: "12px 14px" }}
              >
                <div className="flex items-center justify-between mb-3">
                  <h2
                    style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: bgTextColor }}
                  >
                    Chat
                  </h2>
                  <button onClick={() => setShowFullComments(true)}>
                    <Maximize2 className="w-4 h-4" style={{ color: accentColor }} />
                  </button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
                  {comments.length === 0 && (
                    <p
                      style={{
                        fontFamily: "'Inter', sans-serif",
                        fontSize: "12px",
                        color: isLightBg ? "#aaa" : "#555",
                        textAlign: "center",
                        padding: "12px 0",
                      }}
                    >
                      No messages yet — be the first!
                    </p>
                  )}
                  {comments.map((c, i) => (
                    <div
                      key={i}
                      className="rounded-xl px-3 py-2"
                      style={{ backgroundColor: isLightBg ? "#ebebeb" : "#1a1a1a" }}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          style={{
                            fontFamily: "'Inter', sans-serif",
                            fontSize: "11px",
                            fontWeight: 700,
                            color: accentColor,
                          }}
                        >
                          {c.user_name}
                        </span>
                        <span style={{ fontSize: "10px", color: isLightBg ? "#bbb" : "#444" }}>
                          {formatTime(c.created_at)}
                        </span>
                      </div>
                      <p
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "13px",
                          color: bgTextColor,
                          marginTop: "2px",
                        }}
                      >
                        {isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendComment(); } }}
                    placeholder="Write a message..."
                    className="flex-1 rounded-full px-4 py-2 text-sm outline-none"
                    style={{
                      backgroundColor: isLightBg ? "#ebebeb" : "#1a1a1a",
                      color: bgTextColor,
                      border: `1px solid ${accentColor}30`,
                    }}
                  />
                  <button
                    type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendComment(); }}
                    className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Send className="w-4 h-4" style={{ color: isLightBg ? "#fff" : "#111" }} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: isLightBg ? "#f5f5f5" : "#111",
                  borderRadius: "12px",
                  padding: "12px 14px",
                  marginBottom: "20px",
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <h2
                    style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: bgTextColor }}
                  >
                    Gallery
                  </h2>
                  <button
                    onClick={() => photoInput.current?.click()}
                    className="text-xs font-bold rounded-full px-3 py-1"
                    style={{
                      backgroundColor: accentColor,
                      color: isLightBg ? "#fff" : "#111",
                      fontFamily: "'Inter', sans-serif",
                    }}
                  >
                    Add photo
                  </button>
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </div>
                {uploadingPhoto && (
                  <p
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "12px",
                      color: accentColor,
                      textAlign: "center",
                      padding: "8px 0",
                    }}
                  >
                    Uploading...
                  </p>
                )}
                {photos.length === 0 && !uploadingPhoto ? (
                  <p
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "12px",
                      color: isLightBg ? "#aaa" : "#555",
                      textAlign: "center",
                      padding: "16px 0",
                    }}
                  >
                    No photos yet — add the first one!
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {photos.map((p) => (
                      <div key={p.id} className="aspect-square rounded-xl overflow-hidden">
                        <img src={p.photo_url} alt="" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : isOcean ? (
        /* ═══ OCEAN LAYOUT ═══ */
        <>
          <div style={{ backgroundColor: "#0c1929", minHeight: "100vh", position: "relative", overflow: "hidden" }}>
            {/* Glow orbs */}
            <div style={{ position: "absolute", top: "-80px", right: "-80px", width: "280px", height: "280px", borderRadius: "50%", background: "radial-gradient(circle, rgba(56,189,248,0.06) 0%, transparent 70%)", pointerEvents: "none" }} />
            <div style={{ position: "absolute", bottom: "120px", left: "-50px", width: "160px", height: "160px", borderRadius: "50%", background: "radial-gradient(circle, rgba(14,165,233,0.04) 0%, transparent 70%)", pointerEvents: "none" }} />

            {/* Nav */}
            <div className="flex items-center justify-between px-5 pt-6 relative z-10">
              <button onClick={() => navigate("/home")}>
                <ArrowLeft className="w-6 h-6" style={{ color: "rgba(56,189,248,0.6)" }} />
              </button>
              <div className="flex items-center gap-2">
                <button onClick={copyCode} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold" style={{ backgroundColor: "rgba(56,189,248,0.1)", border: "1px solid rgba(56,189,248,0.25)", color: "rgb(56,189,248)", fontFamily: "'Inter', sans-serif" }}>
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.2)" }}>
                    <MessageCircle className="w-4 h-4" style={{ color: "rgba(56,189,248,0.7)" }} />
                  </div>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 600, color: "rgba(56,189,248,0.5)" }}>Messages</span>
                </button>
                {isHost && (
                  <button onClick={() => setShowMenu(!showMenu)} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.2)" }}>
                    <MoreVertical className="w-4 h-4" style={{ color: "rgba(56,189,248,0.7)" }} />
                  </button>
                )}
              </div>
            </div>

            {/* Header */}
            <div className="px-5 pt-10 pb-2 relative z-10 text-center">
              <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 700, letterSpacing: "0.28em", textTransform: "uppercase", color: "rgba(56,189,248,0.5)", marginBottom: "10px" }}>You're Invited</p>
              <h1 style={{ fontFamily: "'Inter', sans-serif", fontSize: noirFontSize, fontWeight: 900, color: "#ffffff", lineHeight: 1.1, marginBottom: "8px" }}>{event.title || "Untitled Event"}</h1>
              {event.vibe && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontStyle: "italic", color: "rgba(56,189,248,0.45)", marginBottom: "6px" }}>{event.vibe}</p>}
              <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "11px", color: "rgba(56,189,248,0.35)", marginBottom: "16px" }}>hosted by {profile?.name || "Host"}</p>
              <svg viewBox="0 0 320 20" style={{ width: "100%", maxWidth: "280px", margin: "0 auto", display: "block", marginBottom: "20px" }}>
                <path d="M0,10 C26.7,2 53.3,18 80,10 C106.7,2 133.3,18 160,10 C186.7,2 213.3,18 240,10 C266.7,2 293.3,18 320,10" stroke="rgba(56,189,248,0.22)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
              </svg>
            </div>

            <div className="px-5 pb-10 relative z-10 flex flex-col gap-3">
              {/* Stat cards */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                {/* DAY */}
                <div style={{ backgroundColor: "rgba(56,189,248,0.07)", border: "1px solid rgba(56,189,248,0.15)", borderRadius: "16px", padding: "14px 8px", textAlign: "center" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "7px", fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(56,189,248,0.5)", marginBottom: "4px" }}>Day</p>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "34px", fontWeight: 900, color: "#ffffff", lineHeight: 1, display: "block" }}>{dayNum || "—"}</span>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 700, color: "rgb(56,189,248)", textTransform: "uppercase", marginTop: "2px" }}>{monthName || "TBD"}</p>
                </div>
                {/* TIME */}
                <div style={{ backgroundColor: "rgba(56,189,248,0.07)", border: "1px solid rgba(56,189,248,0.15)", borderRadius: "16px", padding: "14px 8px", textAlign: "center" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "7px", fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(56,189,248,0.5)", marginBottom: "4px" }}>Time</p>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: eventDate ? "16px" : "28px", fontWeight: 900, color: eventDate ? "#ffffff" : "rgba(255,255,255,0.18)", lineHeight: 1.1, display: "block" }}>{timeStr || "—"}</span>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 700, color: "rgb(56,189,248)", textTransform: "uppercase", marginTop: "2px" }}>{dayOfWeek ? dayOfWeek.slice(0, 3).toUpperCase() : "TBD"}</p>
                </div>
                {/* GOING */}
                <div style={{ backgroundColor: "rgba(56,189,248,0.07)", border: "1px solid rgba(56,189,248,0.15)", borderRadius: "16px", padding: "14px 8px", textAlign: "center" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "7px", fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(56,189,248,0.5)", marginBottom: "4px" }}>Going</p>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "34px", fontWeight: 900, color: "#ffffff", lineHeight: 1, display: "block" }}>{goingList.length}</span>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 700, color: "rgb(56,189,248)", textTransform: "uppercase", marginTop: "2px" }}>Guests</p>
                </div>
              </div>

              {/* Location pill */}
              {event.location && (
                <div style={{ borderRadius: "50px", backgroundColor: "rgba(56,189,248,0.07)", border: "1px solid rgba(56,189,248,0.15)", padding: "14px 22px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "8px", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(56,189,248,0.5)", marginBottom: "3px" }}>📍 Location</p>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "14px", fontWeight: 600, color: "#ffffff" }}>{event.location}</p>
                </div>
              )}

              {/* Dress code pill */}
              {event.dress_code && (
                <div style={{ borderRadius: "50px", backgroundColor: "rgba(56,189,248,0.07)", border: "1px solid rgba(56,189,248,0.15)", padding: "14px 22px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "8px", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(56,189,248,0.5)", marginBottom: "3px" }}>👗 Dress Code</p>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "14px", fontWeight: 600, color: "#ffffff" }}>{event.dress_code}</p>
                </div>
              )}

              {/* Notes card */}
              {event.extra && (
                <div style={{ backgroundColor: "rgba(10,25,50,0.8)", border: "1px solid rgba(56,189,248,0.1)", borderRadius: "16px", padding: "14px 16px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "8px", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(56,189,248,0.45)", marginBottom: "6px" }}>From the host</p>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", color: "rgba(255,255,255,0.65)", lineHeight: 1.5 }}>{event.extra}</p>
                </div>
              )}

              {/* Who's going */}
              <div style={{ backgroundColor: "rgba(56,189,248,0.06)", border: "1px solid rgba(56,189,248,0.12)", borderRadius: "16px", padding: "12px 14px" }}>
                <button onClick={() => setShowGuestList(true)} className="flex items-center justify-between w-full mb-2">
                  <h2 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "13px", fontWeight: 700, color: "#ffffff" }}>Who's going</h2>
                  <div className="flex items-center gap-2">
                    {goingList.length > 0 && <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "11px", fontWeight: 700, color: "rgb(56,189,248)" }}>{goingList.length} going</span>}
                    {guestListExpanded ? <ChevronUp className="w-4 h-4" style={{ color: "rgb(56,189,248)" }} /> : <ChevronDown className="w-4 h-4" style={{ color: "rgb(56,189,248)" }} />}
                  </div>
                </button>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {goingList.length === 0 && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(56,189,248,0.35)" }}>No one yet</p>}
                  {goingList.map((r, i) => (
                    <div key={i} className="flex flex-col items-center shrink-0">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center overflow-hidden" style={{ border: "2px solid rgba(56,189,248,0.5)", backgroundColor: "rgba(56,189,248,0.1)" }}>
                        {r.avatar_url ? <img src={r.avatar_url} alt="" className="w-full h-full object-cover" /> : <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", fontWeight: 700, color: "rgb(56,189,248)" }}>{getInitials(r.name)}</span>}
                      </div>
                      <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "10px", color: "rgba(56,189,248,0.5)" }} className="mt-1 max-w-[40px] truncate">{r.name.split(" ")[0]}</span>
                    </div>
                  ))}
                </div>
              </div>

              {renderPolls()}
              {/* Chat */}
              <div style={{ backgroundColor: "rgba(56,189,248,0.06)", border: "1px solid rgba(56,189,248,0.12)", borderRadius: "16px", padding: "12px 14px" }}>
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: "#ffffff" }}>Chat</h2>
                  <button onClick={() => setShowFullComments(true)}><Maximize2 className="w-4 h-4" style={{ color: "rgba(56,189,248,0.6)" }} /></button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
                  {comments.length === 0 && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(56,189,248,0.35)", textAlign: "center", padding: "12px 0" }}>No messages yet — be the first!</p>}
                  {comments.map((c, i) => (
                    <div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor: "rgba(56,189,248,0.06)" }}>
                      <div className="flex items-center gap-2">
                        <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "11px", fontWeight: 700, color: "rgb(56,189,248)" }}>{c.user_name}</span>
                        <span style={{ fontSize: "10px", color: "rgba(56,189,248,0.35)" }}>{formatTime(c.created_at)}</span>
                      </div>
                      <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", color: "rgba(255,255,255,0.8)", marginTop: "2px" }}>{isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendComment(); } }} placeholder="Write a message..." className="flex-1 rounded-full px-4 py-2 text-sm outline-none" style={{ backgroundColor: "rgba(56,189,248,0.07)", color: "#ffffff", border: "1px solid rgba(56,189,248,0.2)", fontFamily: "'Inter', sans-serif" }} />
                  <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendComment(); }} className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: "rgb(56,189,248)" }}>
                    <Send className="w-4 h-4" style={{ color: "#0c1929" }} />
                  </button>
                </div>
              </div>

              {/* Gallery */}
              <div style={{ backgroundColor: "rgba(56,189,248,0.06)", border: "1px solid rgba(56,189,248,0.12)", borderRadius: "16px", padding: "12px 14px", marginBottom: "20px" }}>
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: "#ffffff" }}>Gallery</h2>
                  <button onClick={() => photoInput.current?.click()} className="text-xs font-bold rounded-full px-3 py-1" style={{ backgroundColor: "rgb(56,189,248)", color: "#0c1929", fontFamily: "'Inter', sans-serif" }}>Add photo</button>
                  <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                </div>
                {uploadingPhoto && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgb(56,189,248)", textAlign: "center", padding: "8px 0" }}>Uploading...</p>}
                {photos.length === 0 && !uploadingPhoto ? (
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(56,189,248,0.35)", textAlign: "center", padding: "16px 0" }}>No photos yet — add the first one!</p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {photos.map((p) => (
                      <div key={p.id} className="aspect-square rounded-xl overflow-hidden">
                        <img src={p.photo_url} alt="" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : isBlush ? (
        /* ═══ BLUSH LAYOUT ═══ */
        <>
          <div style={{ backgroundColor: "#1a0a10", minHeight: "100vh", position: "relative" }}>
            {/* Nav */}
            <div className="flex items-center justify-between px-5 pt-6 relative z-10">
              <button onClick={() => navigate("/home")}>
                <ArrowLeft className="w-6 h-6" style={{ color: "rgba(244,114,182,0.6)" }} />
              </button>
              <div className="flex items-center gap-2">
                <button onClick={copyCode} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold" style={{ backgroundColor: "rgba(244,114,182,0.1)", border: "1px solid rgba(244,114,182,0.25)", color: "#f472b6", fontFamily: "'Inter', sans-serif" }}>
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(244,114,182,0.1)", border: "1px solid rgba(244,114,182,0.25)" }}>
                    <MessageCircle className="w-4 h-4" style={{ color: "rgba(244,114,182,0.7)" }} />
                  </div>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 600, color: "rgba(244,114,182,0.5)" }}>Messages</span>
                </button>
                {isHost && (
                  <button onClick={() => setShowMenu(!showMenu)} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(244,114,182,0.1)", border: "1px solid rgba(244,114,182,0.25)" }}>
                    <MoreVertical className="w-4 h-4" style={{ color: "rgba(244,114,182,0.7)" }} />
                  </button>
                )}
              </div>
            </div>

            {/* Header: pill badge top-left, title, hosted by */}
            <div className="px-5 pt-6 pb-3 relative z-10">
              {event.vibe && (
                <div style={{ display: "inline-block", backgroundColor: "rgba(244,114,182,0.14)", border: "1px solid rgba(244,114,182,0.3)", borderRadius: "50px", padding: "4px 14px", marginBottom: "12px" }}>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "10px", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase" as const, color: "#f472b6" }}>{event.vibe}</span>
                </div>
              )}
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: noirFontSize, fontWeight: 900, color: "#ffffff", lineHeight: 1.1, marginBottom: "6px" }}>{event.title || "Untitled Event"}</h1>
              <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(244,114,182,0.4)" }}>hosted by {profile?.name || "Host"}</p>
            </div>

            {/* Full-width striped stat bar — no rounded corners */}
            <div style={{ display: "flex", borderTop: "1px solid rgba(244,114,182,0.2)", borderBottom: "1px solid rgba(244,114,182,0.2)" }}>
              <div style={{ flex: 1, backgroundColor: "rgba(244,114,182,0.12)", padding: "16px 8px", textAlign: "center" as const, borderRight: "1px solid rgba(244,114,182,0.2)" }}>
                <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "30px", fontWeight: 900, color: "#fff", display: "block", lineHeight: 1 }}>{dayNum || "—"}</span>
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase" as const, color: "#f472b6", marginTop: "5px", display: "block" }}>{monthName || "TBD"}</span>
              </div>
              <div style={{ flex: 1, backgroundColor: "rgba(244,114,182,0.12)", padding: "16px 8px", textAlign: "center" as const, borderRight: "1px solid rgba(244,114,182,0.2)" }}>
                <span style={{ fontFamily: "'Playfair Display', serif", fontSize: eventDate ? "20px" : "30px", fontWeight: 900, color: eventDate ? "#fff" : "rgba(255,255,255,0.2)", display: "block", lineHeight: 1 }}>{timeStr || "—"}</span>
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase" as const, color: "#f472b6", marginTop: "5px", display: "block" }}>Start</span>
              </div>
              <div style={{ flex: 1, backgroundColor: "rgba(244,114,182,0.12)", padding: "16px 8px", textAlign: "center" as const }}>
                <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "30px", fontWeight: 900, color: "#fff", display: "block", lineHeight: 1 }}>{goingList.length}</span>
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase" as const, color: "#f472b6", marginTop: "5px", display: "block" }}>Going</span>
              </div>
            </div>

            <div className="px-5 pt-4 pb-10 relative z-10 flex flex-col gap-3">
              {event.location && (
                <div style={{ backgroundColor: "rgba(244,114,182,0.08)", border: "1px solid rgba(244,114,182,0.2)", borderRadius: "12px", padding: "14px 16px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "8px", fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase" as const, color: "rgba(244,114,182,0.6)", marginBottom: "6px" }}>Location</p>
                  <p style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: 700, color: "#fff", lineHeight: 1.2 }}>{event.location}</p>
                </div>
              )}
              {event.dress_code && (
                <div style={{ backgroundColor: "rgba(244,114,182,0.08)", border: "1px solid rgba(244,114,182,0.2)", borderRadius: "12px", padding: "14px 16px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "8px", fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase" as const, color: "rgba(244,114,182,0.6)", marginBottom: "6px" }}>Dress Code</p>
                  <p style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: 700, color: "#fff", lineHeight: 1.2 }}>{event.dress_code}</p>
                </div>
              )}
              {event.extra && (
                <div style={{ backgroundColor: "rgba(244,114,182,0.05)", border: "1px solid rgba(244,114,182,0.12)", borderRadius: "12px", padding: "12px 16px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "8px", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase" as const, color: "rgba(244,114,182,0.5)", marginBottom: "6px" }}>From the host</p>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", color: "rgba(255,255,255,0.65)", lineHeight: 1.5 }}>{event.extra}</p>
                </div>
              )}

              {/* Who's going */}
              <div style={{ backgroundColor: "rgba(244,114,182,0.06)", border: "1px solid rgba(244,114,182,0.15)", borderRadius: "12px", padding: "12px 14px" }}>
                <button onClick={() => setShowGuestList(true)} className="flex items-center justify-between w-full mb-2">
                  <h2 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "13px", fontWeight: 700, color: "#fff" }}>Who's going</h2>
                  <div className="flex items-center gap-2">
                    {goingList.length > 0 && <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "11px", fontWeight: 700, color: "#f472b6" }}>{goingList.length} going</span>}
                    {guestListExpanded ? <ChevronUp className="w-4 h-4" style={{ color: "#f472b6" }} /> : <ChevronDown className="w-4 h-4" style={{ color: "#f472b6" }} />}
                  </div>
                </button>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {goingList.length === 0 && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(244,114,182,0.4)" }}>No one yet</p>}
                  {goingList.map((r, i) => (
                    <div key={i} className="flex flex-col items-center shrink-0">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center overflow-hidden" style={{ border: "2px solid rgba(244,114,182,0.5)", backgroundColor: "rgba(244,114,182,0.1)" }}>
                        {r.avatar_url ? <img src={r.avatar_url} alt="" className="w-full h-full object-cover" /> : <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", fontWeight: 700, color: "#f472b6" }}>{getInitials(r.name)}</span>}
                      </div>
                      <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "10px", color: "rgba(244,114,182,0.5)" }} className="mt-1 max-w-[40px] truncate">{r.name.split(" ")[0]}</span>
                    </div>
                  ))}
                </div>
              </div>

              {renderPolls()}
              {/* Chat */}
              <div style={{ backgroundColor: "rgba(244,114,182,0.06)", border: "1px solid rgba(244,114,182,0.15)", borderRadius: "12px", padding: "12px 14px" }}>
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: "#fff" }}>Chat</h2>
                  <button onClick={() => setShowFullComments(true)}><Maximize2 className="w-4 h-4" style={{ color: "rgba(244,114,182,0.6)" }} /></button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
                  {comments.length === 0 && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(244,114,182,0.35)", textAlign: "center", padding: "12px 0" }}>No messages yet — be the first!</p>}
                  {comments.map((c, i) => (
                    <div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor: "rgba(244,114,182,0.07)" }}>
                      <div className="flex items-center gap-2">
                        <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "11px", fontWeight: 700, color: "#f472b6" }}>{c.user_name}</span>
                        <span style={{ fontSize: "10px", color: "rgba(244,114,182,0.4)" }}>{formatTime(c.created_at)}</span>
                      </div>
                      <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", color: "rgba(255,255,255,0.8)", marginTop: "2px" }}>{isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendComment(); } }} placeholder="Write a message..." className="flex-1 rounded-full px-4 py-2 text-sm outline-none" style={{ backgroundColor: "rgba(244,114,182,0.07)", color: "#fff", border: "1px solid rgba(244,114,182,0.2)", fontFamily: "'Inter', sans-serif" }} />
                  <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendComment(); }} className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: "#f472b6" }}>
                    <Send className="w-4 h-4" style={{ color: "#1a0a10" }} />
                  </button>
                </div>
              </div>

              {/* Gallery */}
              <div style={{ backgroundColor: "rgba(244,114,182,0.06)", border: "1px solid rgba(244,114,182,0.15)", borderRadius: "12px", padding: "12px 14px", marginBottom: "20px" }}>
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: "#fff" }}>Gallery</h2>
                  <button onClick={() => photoInput.current?.click()} className="text-xs font-bold rounded-full px-3 py-1" style={{ backgroundColor: "#f472b6", color: "#1a0a10", fontFamily: "'Inter', sans-serif" }}>Add photo</button>
                  <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                </div>
                {uploadingPhoto && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "#f472b6", textAlign: "center", padding: "8px 0" }}>Uploading...</p>}
                {photos.length === 0 && !uploadingPhoto ? (
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(244,114,182,0.35)", textAlign: "center", padding: "16px 0" }}>No photos yet — add the first one!</p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {photos.map((p) => (
                      <div key={p.id} className="aspect-square rounded-xl overflow-hidden">
                        <img src={p.photo_url} alt="" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : isForest ? (
        /* ═══ FOREST LAYOUT ═══ */
        <>
          <div style={{ backgroundColor: "#0a1f0a", minHeight: "100vh", position: "relative" }}>
            <div style={{ position: "absolute", inset: "12px", border: "1px solid rgba(74,222,128,0.08)", borderRadius: "8px", pointerEvents: "none" as const, zIndex: 0 }} />

            {/* Nav */}
            <div className="flex items-center justify-between px-5 pt-6 relative z-10">
              <button onClick={() => navigate("/home")}>
                <ArrowLeft className="w-6 h-6" style={{ color: "rgba(74,222,128,0.6)" }} />
              </button>
              <div className="flex items-center gap-2">
                <button onClick={copyCode} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold" style={{ backgroundColor: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.2)", color: "#4ade80", fontFamily: "'Inter', sans-serif" }}>
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.2)" }}>
                    <MessageCircle className="w-4 h-4" style={{ color: "rgba(74,222,128,0.7)" }} />
                  </div>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 600, color: "rgba(74,222,128,0.5)" }}>Messages</span>
                </button>
                {isHost && (
                  <button onClick={() => setShowMenu(!showMenu)} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.2)" }}>
                    <MoreVertical className="w-4 h-4" style={{ color: "rgba(74,222,128,0.7)" }} />
                  </button>
                )}
              </div>
            </div>

            {/* Header */}
            <div className="px-6 pt-6 pb-4 relative z-10">
              <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 700, letterSpacing: "0.3em", textTransform: "uppercase" as const, color: "rgba(74,222,128,0.5)", marginBottom: "10px" }}>An Invitation</p>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: noirFontSize, fontWeight: 900, color: "#ffffff", lineHeight: 1.1, marginBottom: "6px" }}>{event.title || "Untitled Event"}</h1>
              {event.vibe && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", fontStyle: "italic", color: "rgba(74,222,128,0.45)", marginBottom: "14px" }}>{event.vibe}</p>}
              {!event.vibe && <div style={{ marginBottom: "14px" }} />}

              {/* Diamond divider */}
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
                <div style={{ flex: 1, height: "1px", backgroundColor: "rgba(74,222,128,0.25)" }} />
                <span style={{ color: "rgba(74,222,128,0.6)", fontSize: "13px" }}>◆</span>
                <div style={{ flex: 1, height: "1px", backgroundColor: "rgba(74,222,128,0.25)" }} />
              </div>

              {/* Single inline date · time · going row */}
              <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "14px", fontWeight: 500, color: "rgba(255,255,255,0.75)", letterSpacing: "0.01em" }}>
                {dayNum ? `${dayNum} ${monthName}` : "—"}
                <span style={{ color: "rgba(74,222,128,0.45)", margin: "0 8px" }}>·</span>
                {timeStr || "—"}
                <span style={{ color: "rgba(74,222,128,0.45)", margin: "0 8px" }}>·</span>
                {goingList.length} going
              </p>
            </div>

            <div className="px-5 pb-10 relative z-10 flex flex-col gap-3">
              {event.location && (
                <div style={{ backgroundColor: "rgba(74,222,128,0.13)", border: "1px solid rgba(74,222,128,0.28)", borderRadius: "14px", padding: "14px 16px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "8px", fontWeight: 700, letterSpacing: "0.25em", textTransform: "uppercase" as const, color: "rgba(74,222,128,0.7)", marginBottom: "6px" }}>Location</p>
                  <p style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: 700, color: "#fff", lineHeight: 1.2 }}>{event.location}</p>
                </div>
              )}
              {event.dress_code && (
                <div style={{ backgroundColor: "rgba(74,222,128,0.13)", border: "1px solid rgba(74,222,128,0.28)", borderRadius: "14px", padding: "14px 16px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "8px", fontWeight: 700, letterSpacing: "0.25em", textTransform: "uppercase" as const, color: "rgba(74,222,128,0.7)", marginBottom: "6px" }}>Dress Code</p>
                  <p style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: 700, color: "#fff", lineHeight: 1.2 }}>{event.dress_code}</p>
                </div>
              )}
              {event.extra && (
                <div style={{ border: "1px solid rgba(74,222,128,0.15)", borderRadius: "12px", padding: "12px 16px" }}>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "7px", fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(74,222,128,0.5)", marginBottom: "6px" }}>From the host</p>
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", color: "rgba(255,255,255,0.65)", lineHeight: 1.5 }}>{event.extra}</p>
                </div>
              )}

              {/* Who's going */}
              <div style={{ border: "1px solid rgba(74,222,128,0.18)", borderRadius: "12px", padding: "12px 14px" }}>
                <button onClick={() => setShowGuestList(true)} className="flex items-center justify-between w-full mb-2">
                  <h2 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "13px", fontWeight: 700, color: "#fff" }}>Who's going</h2>
                  <div className="flex items-center gap-2">
                    {goingList.length > 0 && <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "11px", fontWeight: 700, color: "#4ade80" }}>{goingList.length} going</span>}
                    {guestListExpanded ? <ChevronUp className="w-4 h-4" style={{ color: "#4ade80" }} /> : <ChevronDown className="w-4 h-4" style={{ color: "#4ade80" }} />}
                  </div>
                </button>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {goingList.length === 0 && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(74,222,128,0.4)" }}>No one yet</p>}
                  {goingList.map((r, i) => (
                    <div key={i} className="flex flex-col items-center shrink-0">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center overflow-hidden" style={{ border: "2px solid rgba(74,222,128,0.5)", backgroundColor: "rgba(74,222,128,0.1)" }}>
                        {r.avatar_url ? <img src={r.avatar_url} alt="" className="w-full h-full object-cover" /> : <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", fontWeight: 700, color: "#4ade80" }}>{getInitials(r.name)}</span>}
                      </div>
                      <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "10px", color: "rgba(74,222,128,0.5)" }} className="mt-1 max-w-[40px] truncate">{r.name.split(" ")[0]}</span>
                    </div>
                  ))}
                </div>
              </div>

              {renderPolls()}
              {/* Chat */}
              <div style={{ border: "1px solid rgba(74,222,128,0.18)", borderRadius: "12px", padding: "12px 14px" }}>
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: "#fff" }}>Chat</h2>
                  <button onClick={() => setShowFullComments(true)}><Maximize2 className="w-4 h-4" style={{ color: "rgba(74,222,128,0.6)" }} /></button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
                  {comments.length === 0 && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(74,222,128,0.35)", textAlign: "center", padding: "12px 0" }}>No messages yet — be the first!</p>}
                  {comments.map((c, i) => (
                    <div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor: "rgba(74,222,128,0.06)" }}>
                      <div className="flex items-center gap-2">
                        <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "11px", fontWeight: 700, color: "#4ade80" }}>{c.user_name}</span>
                        <span style={{ fontSize: "10px", color: "rgba(74,222,128,0.4)" }}>{formatTime(c.created_at)}</span>
                      </div>
                      <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", color: "rgba(255,255,255,0.8)", marginTop: "2px" }}>{isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendComment(); } }} placeholder="Write a message..." className="flex-1 rounded-full px-4 py-2 text-sm outline-none" style={{ backgroundColor: "rgba(74,222,128,0.06)", color: "#fff", border: "1px solid rgba(74,222,128,0.2)", fontFamily: "'Inter', sans-serif" }} />
                  <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendComment(); }} className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: "#4ade80" }}>
                    <Send className="w-4 h-4" style={{ color: "#0a1f0a" }} />
                  </button>
                </div>
              </div>

              {/* Gallery */}
              <div style={{ border: "1px solid rgba(74,222,128,0.18)", borderRadius: "12px", padding: "12px 14px", marginBottom: "20px" }}>
                <div className="flex items-center justify-between mb-3">
                  <h2 style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: "#fff" }}>Gallery</h2>
                  <button onClick={() => photoInput.current?.click()} className="text-xs font-bold rounded-full px-3 py-1" style={{ backgroundColor: "#4ade80", color: "#0a1f0a", fontFamily: "'Inter', sans-serif" }}>Add photo</button>
                  <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                </div>
                {uploadingPhoto && <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "#4ade80", textAlign: "center", padding: "8px 0" }}>Uploading...</p>}
                {photos.length === 0 && !uploadingPhoto ? (
                  <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "12px", color: "rgba(74,222,128,0.35)", textAlign: "center", padding: "16px 0" }}>No photos yet — add the first one!</p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {photos.map((p) => (
                      <div key={p.id} className="aspect-square rounded-xl overflow-hidden">
                        <img src={p.photo_url} alt="" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : isCustom ? (
        /* ═══ PLANIT CUSTOM LAYOUT ═══ */
        <>
          {(() => {
            const bp = (event as any).bg_photo as string | null;
            const isCssGradient = !!(bp && (
              bp.startsWith("linear-gradient") || bp.startsWith("radial-gradient") ||
              bp.startsWith("conic-gradient") || bp.startsWith("repeating-")
            ));
            const isPattern = !isCssGradient && !!(bp?.startsWith("planit-pattern:") || bp?.startsWith("solid-"));
            const bgColorHsl = (event as any).bg_color as string | null;
            const patStyle: React.CSSProperties = isPattern
              ? getPatternBgStyle(bp!)
              : isCssGradient
                ? { backgroundImage: bp!, backgroundSize: "auto", backgroundColor: bgColorHsl ? `hsl(${bgColorHsl})` : "" }
                : bp && (bp.startsWith("http") || bp.startsWith("blob:"))
                  ? { backgroundImage: `url(${bp})`, backgroundSize: "cover", backgroundPosition: "center" }
                  : { backgroundColor: bgColorHsl ? `hsl(${bgColorHsl})` : "#111111" };
            const bgL = bgColorHsl ? parseFloat(bgColorHsl.trim().split(/[\s,]+/)[2] ?? "0") : 0;
            const isLight = isPattern ? isLightPattern(bp!) : isCssGradient ? bgL > 55 : false;
            const storedFontColor = ((event as any).font_color as string | null) || "#ffffff";
            const tCol = storedFontColor;
            const tMuted = hexMuted(tCol);
            const frostBg = isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.09)";
            const frostBorder = isLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.16)";
            const titleSz = event.text_size === "Small" ? "28px" : event.text_size === "Large" ? "48px" : "36px";
            const customSubtitleSz = event.text_size === "Small" ? "9px" : event.text_size === "Large" ? "13px" : "11px";
            const customLabelSz = event.text_size === "Small" ? "8px" : event.text_size === "Large" ? "10px" : "9px";
            const customValueSz = event.text_size === "Small" ? "12px" : event.text_size === "Large" ? "16px" : "14px";
            const customHostedBySz = event.text_size === "Small" ? "10px" : event.text_size === "Large" ? "13px" : "11px";
            const titleWt = event.font_style === "Bold" ? 400 : 800;
            let stickerItems: StickerItem[] = [];
            let customLayout: "cards" | "editorial" | "ocean" = "cards";
            let bubbleStyleVal: "frosted" | "solid" | "outlined" = "frosted";
            try {
              const parsed = JSON.parse((event as any).stickers || "[]");
              if (Array.isArray(parsed)) { stickerItems = parsed; }
              else {
                stickerItems = parsed.items || [];
                const cl = parsed.customLayout as string;
                customLayout = (cl === "centred" ? "cards" : cl === "ocean" ? "ocean" : cl === "editorial" ? "editorial" : "cards") as "cards" | "editorial" | "ocean";
                bubbleStyleVal = parsed.bubbleStyle || "frosted";
              }
            } catch {}
            const infoBubbleStyle: React.CSSProperties = bubbleStyleVal === "solid"
              ? { borderRadius:"20px",padding:"16px 18px",backgroundColor:accentColor }
              : bubbleStyleVal === "outlined"
                ? { borderRadius:"20px",border:`2px solid ${accentColor}`,padding:"16px 18px",backgroundColor:"transparent" }
                : { borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" };
            const infoTextColor = bubbleStyleVal === "solid" ? `hsl(${event.bubble_text_color || "0 0% 0%"})` : tCol;
            const infoLabelColor = bubbleStyleVal === "solid" ? `hsl(${event.bubble_text_color || "0 0% 0%"})` : accentColor;
            return (
              <div style={{ minHeight: "100vh", position: "relative", overflow: "hidden", ...patStyle }}>
                {isPattern && bp?.startsWith("planit-pattern:") && <PatternOverlay patternKey={bp!} />}
                {/* Photo scrim — only for real images, not CSS gradients */}
                {!isPattern && !isCssGradient && bp && <div style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", zIndex: 1, pointerEvents: "none" }} />}
                {stickerItems.map(stk => {
                  const isTabler = stk.emoji.startsWith("tabler:");
                  const TablerIcon = isTabler ? TABLER_ICON_MAP[stk.emoji.replace("tabler:", "")] : null;
                  return (
                    <div key={stk.id} style={{ position: "absolute", left: `${stk.x}%`, top: `${stk.y}%`, fontSize: `${stk.size}px`, zIndex: 30, pointerEvents: "none" }}>
                      {TablerIcon ? <TablerIcon size={stk.size} stroke={1.5} color={tCol} /> : stk.emoji}
                    </div>
                  );
                })}
                {/* Nav */}
                <div className="flex items-center justify-between px-5 pt-5 relative z-10">
                  <button onClick={() => navigate("/home")}><ArrowLeft className="w-6 h-6" style={{ color: tCol }} /></button>
                  <div className="flex items-center gap-2">
                    <button onClick={copyCode} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold" style={{ backgroundColor: frostBg, border: `1px solid ${frostBorder}`, color: accentColor, fontFamily: "'Inter', sans-serif", backdropFilter: "blur(8px)" }}>
                      {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {event.code}
                    </button>
                    <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: frostBg, border: `1px solid ${frostBorder}`, backdropFilter: "blur(8px)" }}>
                        <MessageCircle className="w-4 h-4" style={{ color: accentColor }} />
                      </div>
                      <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "9px", fontWeight: 600, color: tMuted }}>Messages</span>
                    </button>
                    {isHost && (
                      <button onClick={() => setShowMenu(!showMenu)} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: frostBg, border: `1px solid ${frostBorder}`, backdropFilter: "blur(8px)" }}>
                        <MoreVertical className="w-4 h-4" style={{ color: accentColor }} />
                      </button>
                    )}
                  </div>
                </div>
                {/* Content — three layout variants */}
                {customLayout === "ocean" ? (
                  <div className="relative z-10 pb-6">
                    <div className="relative z-10 px-5 pt-6 pb-2 text-center">
                      <p style={{ fontFamily:"'Inter',sans-serif",fontSize:"9px",fontWeight:700,letterSpacing:"0.28em",textTransform:"uppercase" as const,color:accentColor,marginBottom:"10px" }}>You're Invited</p>
                      <h1 style={{ fontFamily:eventFontFamily,fontSize:titleSz,fontWeight:900,color:tCol,lineHeight:1.1,marginBottom:"8px" }}>{event.title||"Untitled Event"}</h1>
                      {event.vibe && <p style={{ fontFamily:"'Inter',sans-serif",fontSize:"13px",fontStyle:"italic",color:accentColor,opacity:0.6,marginBottom:"6px" }}>{event.vibe}</p>}
                      <p style={{ fontFamily:"'Inter',sans-serif",fontSize:"11px",color:tMuted,marginBottom:"16px" }}>hosted by {profile?.name||"Host"}</p>
                      <svg viewBox="0 0 320 20" style={{ width:"100%",maxWidth:"280px",margin:"0 auto",display:"block",marginBottom:"20px" }}>
                        <path d="M0,10 C26.7,2 53.3,18 80,10 C106.7,2 133.3,18 160,10 C186.7,2 213.3,18 240,10 C266.7,2 293.3,18 320,10" stroke={accentColor} strokeWidth="1.5" fill="none" strokeLinecap="round" style={{ opacity:0.3 }} />
                      </svg>
                    </div>
                    <div className="flex flex-col gap-3 px-5">
                      {isHost && rsvpDeadline && <div className="w-full rounded-xl px-4 py-3 flex items-start gap-2 text-left" style={{ backgroundColor:"rgba(249,115,22,0.12)",border:"1px solid rgba(249,115,22,0.3)" }}><span style={{ color:"#f97316",fontSize:"16px" }}>⏰</span><div><p className="text-sm font-semibold" style={{ color:"#f97316" }}>{deadlinePassed?"RSVP deadline has passed":`RSVP deadline: ${rsvpDeadline.toLocaleDateString(undefined,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}`}</p>{noReplyCount>0&&<p className="text-xs mt-0.5" style={{ color:"rgba(249,115,22,0.7)" }}>{noReplyCount} guest{noReplyCount>1?"s":""} {deadlinePassed?"didn't reply":"haven't replied"}</p>}</div></div>}
                      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:"8px" }}>
                        <div style={{ ...infoBubbleStyle,borderRadius:"16px",padding:"14px 8px",textAlign:"center" as const }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"7px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"4px" }}>Day</p><span style={{ fontFamily:eventFontFamily,fontSize:"34px",fontWeight:900,color:infoTextColor,lineHeight:1,display:"block" }}>{dayNum||"—"}</span><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"9px",fontWeight:700,color:infoLabelColor,textTransform:"uppercase" as const,marginTop:"2px" }}>{monthName||"TBD"}</p></div>
                        <div style={{ ...infoBubbleStyle,borderRadius:"16px",padding:"14px 8px",textAlign:"center" as const }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"7px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"4px" }}>Time</p><span style={{ fontFamily:eventFontFamily,fontSize:eventDate?"16px":"28px",fontWeight:900,color:infoTextColor,lineHeight:1.1,display:"block" }}>{timeStr||"—"}</span><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"9px",fontWeight:700,color:infoLabelColor,textTransform:"uppercase" as const,marginTop:"2px" }}>{dayOfWeek?dayOfWeek.slice(0,3).toUpperCase():"TBD"}</p></div>
                        <div style={{ ...infoBubbleStyle,borderRadius:"16px",padding:"14px 8px",textAlign:"center" as const }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"7px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"4px" }}>Going</p><span style={{ fontFamily:eventFontFamily,fontSize:"34px",fontWeight:900,color:infoTextColor,lineHeight:1,display:"block" }}>{goingList.length}</span><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"9px",fontWeight:700,color:infoLabelColor,textTransform:"uppercase" as const,marginTop:"2px" }}>Guests</p></div>
                      </div>
                      {event.location && <div style={{ ...infoBubbleStyle,borderRadius:"50px",padding:"14px 22px" }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.18em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"3px" }}>📍 Location</p><p style={{ fontFamily:eventFontFamily,fontSize:"14px",fontWeight:600,color:infoTextColor }}>{event.location}</p></div>}
                      {event.dress_code && <div style={{ ...infoBubbleStyle,borderRadius:"50px",padding:"14px 22px" }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.18em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"3px" }}>👗 Dress Code</p><p style={{ fontFamily:eventFontFamily,fontSize:"14px",fontWeight:600,color:infoTextColor }}>{event.dress_code}</p></div>}
                      {event.extra && <div style={{ ...infoBubbleStyle,borderRadius:"16px",padding:"14px 16px" }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.18em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"6px" }}>From the host</p><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"13px",color:infoTextColor,lineHeight:1.5 }}>{event.extra}</p></div>}
                      {goingList.length > 0 && (<div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}><p style={{ fontFamily:"'Fredoka', sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor,marginBottom:"8px" }}>Who's going</p><div style={{ display:"flex",flexWrap:"wrap" as const,gap:"8px",justifyContent:"center" }}>{goingList.map((r)=>(<div key={r.user_id} style={{ width:"30px",height:"30px",borderRadius:"50%",backgroundColor:accentColor,display:"flex",alignItems:"center",justifyContent:"center" }}><span style={{ fontFamily:"'Inter',sans-serif",fontSize:"11px",fontWeight:700,color:accentText }}>{getInitials(r.name)}</span></div>))}</div></div>)}
                      {renderPolls()}
                      <div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}>
                        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"10px" }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor,margin:0 }}>Chat</p><button onClick={()=>setShowFullComments(true)}><Maximize2 className="w-4 h-4" style={{ color:accentColor }} /></button></div>
                        <div className="space-y-2 max-h-48 overflow-y-auto mb-3">{comments.length===0&&<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:tMuted,textAlign:"center",padding:"12px 0" }}>No messages yet — be the first!</p>}{comments.map((c,i)=>(<div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor:isLight?"rgba(0,0,0,0.06)":"rgba(255,255,255,0.08)" }}><div className="flex items-center gap-2"><span style={{ fontFamily:"'Inter',sans-serif",fontSize:"11px",fontWeight:700,color:accentColor }}>{c.user_name}</span><span style={{ fontSize:"10px",color:tMuted }}>{formatTime(c.created_at)}</span></div><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"13px",color:tCol,marginTop:"2px" }}>{isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}</p></div>))}</div>
                        <div className="flex gap-2"><input value={commentDraft} onChange={(e)=>setCommentDraft(e.target.value)} enterKeyHint="send" onKeyDown={(e)=>{if(e.key==="Enter"){e.preventDefault();sendComment();}}} placeholder="Write a message..." className="flex-1 rounded-full px-4 py-2 text-sm outline-none" style={{ backgroundColor:isLight?"rgba(0,0,0,0.06)":"rgba(255,255,255,0.08)",color:tCol,border:`1px solid ${frostBorder}`,fontFamily:"'Inter',sans-serif" }} /><button type="button" onClick={(e)=>{e.preventDefault();e.stopPropagation();sendComment();}} className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor:accentColor }}><Send className="w-4 h-4" style={{ color:accentText }} /></button></div>
                      </div>
                      <div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}>
                        <div className="flex items-center justify-between mb-3"><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor }}>Gallery</p><button onClick={()=>photoInput.current?.click()} className="text-xs font-bold rounded-full px-3 py-1" style={{ backgroundColor:accentColor,color:accentText,fontFamily:"'Inter',sans-serif" }}>Add photo</button><input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} /></div>
                        {uploadingPhoto&&<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:accentColor,textAlign:"center",padding:"8px 0" }}>Uploading...</p>}
                        {photos.length===0&&!uploadingPhoto?<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:tMuted,textAlign:"center",padding:"16px 0" }}>No photos yet — add the first one!</p>:<div className="grid grid-cols-3 gap-1.5">{photos.map((p)=>(<div key={p.id} className="aspect-square rounded-xl overflow-hidden cursor-pointer" onClick={()=>setSelectedPhoto(p)}><img src={p.photo_url} alt="" className="w-full h-full object-cover" /></div>))}</div>}
                      </div>
                    </div>
                  </div>
                ) : customLayout === "editorial" ? (
                  <div className="flex flex-col relative z-10 pb-6">
                    <div className="flex flex-col px-6 pt-6">
                      {event.vibe && <span style={{ fontFamily:"'Inter',sans-serif",fontSize:customSubtitleSz,fontWeight:700,letterSpacing:"0.18em",textTransform:"uppercase" as const,color:accentColor,marginBottom:"8px",display:"block" }}>{event.vibe}</span>}
                      {isHost && rsvpDeadline && <div className="w-full mb-3 rounded-xl px-4 py-3 flex items-start gap-2" style={{ backgroundColor:"rgba(249,115,22,0.12)",border:"1px solid rgba(249,115,22,0.3)" }}><span style={{ color:"#f97316",fontSize:"16px" }}>⏰</span><div><p className="text-sm font-semibold" style={{ color:"#f97316" }}>{deadlinePassed?"RSVP deadline has passed":`RSVP deadline: ${rsvpDeadline.toLocaleDateString(undefined,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}`}</p>{noReplyCount>0&&<p className="text-xs mt-0.5" style={{ color:"rgba(249,115,22,0.7)" }}>{noReplyCount} guest{noReplyCount>1?"s":""} {deadlinePassed?"didn't reply":"haven't replied"}</p>}</div></div>}
                      <h1 style={{ fontFamily:eventFontFamily,fontSize:titleSz,fontWeight:900,color:tCol,lineHeight:0.95,marginBottom:"10px",textShadow:isLight?"none":"0 2px 12px rgba(0,0,0,0.5)" }}>{event.title||"Untitled Event"}</h1>
                      <p style={{ fontFamily:"'Inter',sans-serif",fontSize:customHostedBySz,color:tMuted,marginBottom:"14px" }}>hosted by {profile?.name||"Host"}</p>
                      <div style={{ width:"48px",height:"3px",backgroundColor:accentColor,marginBottom:"16px",borderRadius:"2px" }} />
                      {eventDate && <p style={{ fontFamily:"'Inter',sans-serif",fontSize:"14px",color:tCol,marginBottom:"16px",fontWeight:500 }}>📅 {dayNum} {monthName} · {timeStr}</p>}
                    </div>
                    <div className="w-full flex flex-col gap-3 px-5 mt-1">
                      {event.location && <div style={infoBubbleStyle}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:customLabelSz,fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"5px" }}>Location</p><p style={{ fontFamily:eventFontFamily,fontSize:customValueSz,fontWeight:titleWt,color:infoTextColor,lineHeight:1.2 }}>{event.location}</p></div>}
                      {event.dress_code && <div style={infoBubbleStyle}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:customLabelSz,fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"5px" }}>Dress Code</p><p style={{ fontFamily:eventFontFamily,fontSize:customValueSz,fontWeight:titleWt,color:infoTextColor,lineHeight:1.2 }}>{event.dress_code}</p></div>}
                      {event.extra && <div style={infoBubbleStyle}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:customLabelSz,fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"5px" }}>From the host</p><p style={{ fontFamily:"'Inter',sans-serif",fontSize:customValueSz,color:infoTextColor,lineHeight:1.5 }}>{event.extra}</p></div>}
                      {goingList.length > 0 && (<div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}><p style={{ fontFamily:"'Fredoka', sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor,marginBottom:"8px" }}>Who's going</p><div style={{ display:"flex",flexWrap:"wrap" as const,gap:"8px" }}>{goingList.map((r)=>(<div key={r.user_id} style={{ width:"30px",height:"30px",borderRadius:"50%",backgroundColor:accentColor,display:"flex",alignItems:"center",justifyContent:"center" }}><span style={{ fontFamily:"'Inter',sans-serif",fontSize:"11px",fontWeight:700,color:accentText }}>{getInitials(r.name)}</span></div>))}</div></div>)}
                      {renderPolls()}
                      <div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}>
                        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"10px" }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor,margin:0 }}>Chat</p><button onClick={()=>setShowFullComments(true)}><Maximize2 className="w-4 h-4" style={{ color:accentColor }} /></button></div>
                        <div className="space-y-2 max-h-48 overflow-y-auto mb-3">{comments.length===0&&<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:tMuted,textAlign:"center",padding:"12px 0" }}>No messages yet — be the first!</p>}{comments.map((c,i)=>(<div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor:isLight?"rgba(0,0,0,0.06)":"rgba(255,255,255,0.08)" }}><div className="flex items-center gap-2"><span style={{ fontFamily:"'Inter',sans-serif",fontSize:"11px",fontWeight:700,color:accentColor }}>{c.user_name}</span><span style={{ fontSize:"10px",color:tMuted }}>{formatTime(c.created_at)}</span></div><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"13px",color:tCol,marginTop:"2px" }}>{isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}</p></div>))}</div>
                        <div className="flex gap-2"><input value={commentDraft} onChange={(e)=>setCommentDraft(e.target.value)} enterKeyHint="send" onKeyDown={(e)=>{if(e.key==="Enter"){e.preventDefault();sendComment();}}} placeholder="Write a message..." className="flex-1 rounded-full px-4 py-2 text-sm outline-none" style={{ backgroundColor:isLight?"rgba(0,0,0,0.06)":"rgba(255,255,255,0.08)",color:tCol,border:`1px solid ${frostBorder}`,fontFamily:"'Inter',sans-serif" }} /><button type="button" onClick={(e)=>{e.preventDefault();e.stopPropagation();sendComment();}} className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor:accentColor }}><Send className="w-4 h-4" style={{ color:accentText }} /></button></div>
                      </div>
                      <div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}>
                        <div className="flex items-center justify-between mb-3"><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor }}>Gallery</p><button onClick={()=>photoInput.current?.click()} className="text-xs font-bold rounded-full px-3 py-1" style={{ backgroundColor:accentColor,color:accentText,fontFamily:"'Inter',sans-serif" }}>Add photo</button><input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} /></div>
                        {uploadingPhoto&&<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:accentColor,textAlign:"center",padding:"8px 0" }}>Uploading...</p>}
                        {photos.length===0&&!uploadingPhoto?<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:tMuted,textAlign:"center",padding:"16px 0" }}>No photos yet — add the first one!</p>:<div className="grid grid-cols-3 gap-1.5">{photos.map((p)=>(<div key={p.id} className="aspect-square rounded-xl overflow-hidden cursor-pointer" onClick={()=>setSelectedPhoto(p)}><img src={p.photo_url} alt="" className="w-full h-full object-cover" /></div>))}</div>}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* ── Cards layout ── */
                  <div className="flex flex-col items-center text-center relative z-10 pb-6">
                    <div className="flex flex-col items-center text-center px-5 pt-6">
                      {event.vibe && <div style={{ border:`1px solid ${accentColor}50`,borderRadius:"50px",padding:"3px 12px",backgroundColor:`${accentColor}15`,backdropFilter:"blur(8px)",WebkitBackdropFilter:"blur(8px)",marginBottom:"10px",display:"inline-block" }}><span style={{ fontFamily:"'Inter',sans-serif",fontSize:customSubtitleSz,fontWeight:700,letterSpacing:"0.18em",textTransform:"uppercase" as const,color:accentColor }}>{event.vibe}</span></div>}
                      <h1 style={{ fontFamily:eventFontFamily,fontSize:titleSz,fontWeight:titleWt,color:tCol,lineHeight:1.05,marginBottom:"6px",textShadow:isLight?"none":"0 1px 8px rgba(0,0,0,0.5)" }}>{event.title||"Untitled Event"}</h1>
                      <p style={{ fontFamily:"'Inter',sans-serif",fontSize:customHostedBySz,color:tMuted,marginBottom:"18px" }}>hosted by {profile?.name||"Host"}</p>
                      {isHost && rsvpDeadline && <div className="w-full mb-3 rounded-xl px-4 py-3 flex items-start gap-2 text-left" style={{ backgroundColor:"rgba(249,115,22,0.12)",border:"1px solid rgba(249,115,22,0.3)" }}><span style={{ color:"#f97316",fontSize:"16px" }}>⏰</span><div><p className="text-sm font-semibold" style={{ color:"#f97316" }}>{deadlinePassed?"RSVP deadline has passed":`RSVP deadline: ${rsvpDeadline.toLocaleDateString(undefined,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}`}</p>{noReplyCount>0&&<p className="text-xs mt-0.5" style={{ color:"rgba(249,115,22,0.7)" }}>{noReplyCount} guest{noReplyCount>1?"s":""} {deadlinePassed?"didn't reply":"haven't replied"}</p>}</div></div>}
                      {eventDate && <div style={{ borderRadius:"50px",border:`1px solid ${frostBorder}`,padding:"8px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)",marginBottom:"18px",display:"inline-block" }}><span style={{ fontFamily:eventFontFamily,fontSize:customValueSz,fontWeight:titleWt,color:accentColor }}>{dayNum} {monthName}<span style={{ color:tMuted,margin:"0 8px" }}>·</span>{timeStr}<span style={{ color:tMuted,margin:"0 8px" }}>·</span>{goingList.length} going</span></div>}
                    </div>
                    <div className="w-full flex flex-col gap-3 px-5">
                      {event.location && <div style={infoBubbleStyle}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:customLabelSz,fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"5px" }}>Location</p><p style={{ fontFamily:eventFontFamily,fontSize:customValueSz,fontWeight:titleWt,color:infoTextColor,lineHeight:1.2 }}>{event.location}</p></div>}
                      {event.dress_code && <div style={infoBubbleStyle}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:customLabelSz,fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"5px" }}>Dress Code</p><p style={{ fontFamily:eventFontFamily,fontSize:customValueSz,fontWeight:titleWt,color:infoTextColor,lineHeight:1.2 }}>{event.dress_code}</p></div>}
                      {event.extra && <div style={infoBubbleStyle}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:customLabelSz,fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:infoLabelColor,marginBottom:"5px" }}>From the host</p><p style={{ fontFamily:"'Inter',sans-serif",fontSize:customValueSz,color:infoTextColor,lineHeight:1.5 }}>{event.extra}</p></div>}
                      {goingList.length > 0 && (<div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}><p style={{ fontFamily:"'Fredoka', sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor,marginBottom:"8px" }}>Who's going</p><div style={{ display:"flex",flexWrap:"wrap" as const,gap:"8px",justifyContent:"center" }}>{goingList.map((r)=>(<div key={r.user_id} style={{ width:"30px",height:"30px",borderRadius:"50%",backgroundColor:accentColor,display:"flex",alignItems:"center",justifyContent:"center" }}><span style={{ fontFamily:"'Inter',sans-serif",fontSize:"11px",fontWeight:700,color:accentText }}>{getInitials(r.name)}</span></div>))}</div></div>)}
                      {renderPolls()}
                      <div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}>
                        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"10px" }}><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor,margin:0 }}>Chat</p><button onClick={()=>setShowFullComments(true)}><Maximize2 className="w-4 h-4" style={{ color:accentColor }} /></button></div>
                        <div className="space-y-2 max-h-48 overflow-y-auto mb-3">{comments.length===0&&<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:tMuted,textAlign:"center",padding:"12px 0" }}>No messages yet — be the first!</p>}{comments.map((c,i)=>(<div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor:isLight?"rgba(0,0,0,0.06)":"rgba(255,255,255,0.08)" }}><div className="flex items-center gap-2"><span style={{ fontFamily:"'Inter',sans-serif",fontSize:"11px",fontWeight:700,color:accentColor }}>{c.user_name}</span><span style={{ fontSize:"10px",color:tMuted }}>{formatTime(c.created_at)}</span></div><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"13px",color:tCol,marginTop:"2px" }}>{isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}</p></div>))}</div>
                        <div className="flex gap-2"><input value={commentDraft} onChange={(e)=>setCommentDraft(e.target.value)} enterKeyHint="send" onKeyDown={(e)=>{if(e.key==="Enter"){e.preventDefault();sendComment();}}} placeholder="Write a message..." className="flex-1 rounded-full px-4 py-2 text-sm outline-none" style={{ backgroundColor:isLight?"rgba(0,0,0,0.06)":"rgba(255,255,255,0.08)",color:tCol,border:`1px solid ${frostBorder}`,fontFamily:"'Inter',sans-serif" }} /><button type="button" onClick={(e)=>{e.preventDefault();e.stopPropagation();sendComment();}} className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor:accentColor }}><Send className="w-4 h-4" style={{ color:accentText }} /></button></div>
                      </div>
                      <div style={{ borderRadius:"20px",border:`1px solid ${frostBorder}`,padding:"16px 18px",backgroundColor:frostBg,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)" }}>
                        <div className="flex items-center justify-between mb-3"><p style={{ fontFamily:"'Inter',sans-serif",fontSize:"8px",fontWeight:700,letterSpacing:"0.22em",textTransform:"uppercase" as const,color:accentColor }}>Gallery</p><button onClick={()=>photoInput.current?.click()} className="text-xs font-bold rounded-full px-3 py-1" style={{ backgroundColor:accentColor,color:accentText,fontFamily:"'Inter',sans-serif" }}>Add photo</button><input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} /></div>
                        {uploadingPhoto&&<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:accentColor,textAlign:"center",padding:"8px 0" }}>Uploading...</p>}
                        {photos.length===0&&!uploadingPhoto?<p style={{ fontFamily:"'Inter',sans-serif",fontSize:"12px",color:tMuted,textAlign:"center",padding:"16px 0" }}>No photos yet — add the first one!</p>:<div className="grid grid-cols-3 gap-1.5">{photos.map((p)=>(<div key={p.id} className="aspect-square rounded-xl overflow-hidden cursor-pointer" onClick={()=>setSelectedPhoto(p)}><img src={p.photo_url} alt="" className="w-full h-full object-cover" /></div>))}</div>}
                      </div>
                    </div>
                  </div>
                )}
                <div style={{ height: "100px" }} />
              </div>
            );
          })()}
        </>
      ) : isNoir ? (
        /* ═══ PLANIT NOIR LAYOUT ═══ */
        <>
          <div className="relative" style={{ minHeight: "280px" }}>
            <ConcentricCircles accentColor={accentColor} />
            {/* Navigation overlay */}
            <div className="flex items-center justify-between px-5 pt-6 relative z-20">
              <button onClick={() => navigate("/home")} className="self-start">
                <ArrowLeft className="w-6 h-6 text-white/40" />
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}
                >
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                  >
                    <MessageCircle className="w-4 h-4 text-white/40" />
                  </div>
                  <span className="text-[9px] font-semibold text-white/40">Messages</span>
                </button>
                {isHost && (
                  <div className="relative">
                    <button
                      onClick={() => setShowMenu(!showMenu)}
                      className="w-9 h-9 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                    >
                      <MoreVertical className="w-4 h-4 text-white/40" />
                    </button>
                  </div>
                )}
              </div>
            </div>
            {/* Title area */}
            <div className="relative z-10 px-6 pt-4 pb-4">
              <p
                style={{
                  fontFamily: "'Playfair Display', serif",
                  fontSize: "13px",
                  fontStyle: "italic",
                  color: "rgba(255,255,255,0.4)",
                }}
              >
                you're invited to
              </p>
              <div className="mt-2">
                <StyledTitle
                  title={event.title || "Untitled Event"}
                  accentColor={accentColor}
                  fontFamily={eventFontFamily}
                  fontSize={noirFontSize}
                />
              </div>
              {event.vibe && (
                <p
                  className="mt-2"
                  style={{
                    fontFamily: "'Playfair Display', serif",
                    fontSize: "13px",
                    fontStyle: "italic",
                    color: "rgba(255,255,255,0.4)",
                  }}
                >
                  {event.vibe}
                </p>
              )}
              <HostDivider hostName={profile?.name || "Host"} />
            </div>
          </div>

          <div className="px-5 pt-2">
            <div className="flex flex-col gap-3">
              {(eventDate || event.dress_code) && (
                <div className="flex gap-3">
                  {eventDate && (
                    <NoirDateCard
                      monthName={monthName}
                      dayNum={String(dayNum)}
                      timeStr={timeStr}
                      accentColor={accentColor}
                    />
                  )}
                  {event.dress_code && <NoirDressCard dressCode={event.dress_code} />}
                </div>
              )}
              {event.location && <NoirLocationCard location={event.location} accentColor={accentColor} />}
              {event.extra && <NoirNotesCard notes={event.extra} accentColor={accentColor} />}
              <NoirAttendeeStrip goingList={goingList} accentColor={accentColor} getInitials={getInitials} onClick={() => setShowGuestList(true)} />
            </div>
          </div>
        </>
      ) : (
        /* ═══ DEFAULT LAYOUT ═══ */
        <>
          <div
            className="relative"
            style={{
              background: `linear-gradient(to bottom, ${eventGradient} 0%, ${containerBg} 100%)`,
              minHeight: "220px",
            }}
          >
            <div className="flex items-center justify-between px-5 pt-6">
              <button onClick={() => navigate("/home")} className="self-start">
                <ArrowLeft className="w-6 h-6 text-[#111]" />
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ backgroundColor: "rgba(0,0,0,0.15)", color: "#111" }}
                >
                  {codeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {event.code}
                </button>
                <button onClick={() => setShowDMs(true)} className="flex flex-col items-center gap-0.5">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center border border-[#111]/20"
                    style={{ backgroundColor: "rgba(0,0,0,0.15)" }}
                  >
                    <MessageCircle className="w-4 h-4 text-[#111]" />
                  </div>
                  <span className="text-[9px] font-semibold text-[#111]">Messages</span>
                </button>
                {isHost && (
                  <div className="relative">
                    <button
                      onClick={() => setShowMenu(!showMenu)}
                      className="w-9 h-9 rounded-full flex items-center justify-center border border-[#111]/20"
                      style={{ backgroundColor: "rgba(0,0,0,0.15)" }}
                    >
                      <MoreVertical className="w-4 h-4 text-[#111]" />
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="absolute bottom-0 left-0 right-0 px-6 pb-5">
              <h1
                className={`${titleClass} drop-shadow-lg`}
                style={{ fontFamily: eventFontFamily, color: bgTextColor }}
              >
                {event.title || "Untitled Event"}
              </h1>
              {event.vibe && (
                <p className={`mt-1 ${vibeClass}`} style={{ fontFamily: eventFontFamily, color: bgTextMuted }}>
                  {event.vibe}
                </p>
              )}
            </div>
          </div>

          <div className="px-5 pt-4">
            {(event.location || event.date_time || event.dress_code || event.extra) && (
              <div className="flex flex-col gap-3">
                {event.location && (
                  <div className="overflow-hidden" style={{ backgroundColor: accentColor, borderRadius: "16px" }}>
                    <div className="px-4 py-1.5" style={{ backgroundColor: "rgba(0,0,0,0.2)" }}>
                      <span className="text-xs font-bold uppercase tracking-wider" style={{ color: accentText }}>
                        Location
                      </span>
                    </div>
                    <div className="p-4 flex items-center gap-4">
                      <span style={{ fontSize: "28px" }}>📍</span>
                      <div className="flex-1 min-w-0">
                        <span className="text-xl font-bold block truncate" style={{ color: accentText }}>
                          {event.location}
                        </span>
                      </div>
                      <span className="text-lg font-bold" style={{ color: accentText, opacity: 0.4 }}>
                        ›
                      </span>
                    </div>
                  </div>
                )}
                {(eventDate || event.dress_code) && (
                  <div className="flex gap-3">
                    {eventDate && (
                      <div
                        className="flex-1 overflow-hidden"
                        style={{ borderRadius: "16px", backgroundColor: accentColor }}
                      >
                        <div className="px-3 py-1.5 text-center" style={{ backgroundColor: "rgba(0,0,0,0.2)" }}>
                          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: accentText }}>
                            {monthName}
                          </span>
                        </div>
                        <div className="flex flex-col items-center py-3 px-3">
                          <span className="text-4xl font-extrabold leading-none" style={{ color: accentText }}>
                            {dayNum}
                          </span>
                          <span className="text-xs font-semibold mt-1" style={{ color: accentText, opacity: 0.7 }}>
                            {timeStr}
                          </span>
                          <span className="text-[10px] font-medium mt-0.5" style={{ color: accentText, opacity: 0.5 }}>
                            {dayOfWeek}
                          </span>
                        </div>
                      </div>
                    )}
                    {event.dress_code && (
                      <div
                        className="flex-1 overflow-hidden"
                        style={{ borderRadius: "16px", backgroundColor: accentColor }}
                      >
                        <div
                          className="px-3 py-1.5 flex items-center gap-2"
                          style={{ backgroundColor: "rgba(0,0,0,0.2)" }}
                        >
                          <span style={{ fontSize: "18px" }}>🎭</span>
                          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: accentText }}>
                            Dress Code
                          </span>
                        </div>
                        <div className="flex flex-col py-3 px-3">
                          <span className="text-lg font-bold leading-tight" style={{ color: accentText }}>
                            {event.dress_code}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {event.extra && (
                  <div
                    className="p-4 flex items-start gap-3"
                    style={{
                      borderRadius: "16px",
                      backgroundColor: bubbleBg
                        ? bubbleBg.replace("hsl(", "hsla(").replace(")", ", 0.15)")
                        : "rgba(170,238,68,0.15)",
                      border: `1px solid ${bubbleBg ? bubbleBg.replace("hsl(", "hsla(").replace(")", ", 0.3)") : "rgba(170,238,68,0.3)"}`,
                    }}
                  >
                    <span className="text-lg mt-0.5" style={{ color: bgTextMuted }}>
                      ✦
                    </span>
                    <div className="flex-1">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider block"
                        style={{ color: accentColor }}
                      >
                        Notes from host
                      </span>
                      <span className="text-sm mt-1 block" style={{ color: bgTextSoft }}>
                        {event.extra}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Shared content area — also used by the built page, whose own layout
          replaces the invitation but not the rest of the event. On Build It
          pages this whole area shares the generated page's own extracted
          palette (set on the scrolling container above), so it reads as a
          continuation of that page rather than a separate screen bolted on
          below it — no divider, no card, no border at the seam. */}
      {(buildIt.hasBuiltPage ||
        (!isVintage && !isGalaxy && !isSunny && !isMidnight && !isOcean && !isBlush && !isForest && !isCustom)) && (
        <div className="px-5 pt-4">
          {/* Who's going section */}
          <div className={buildIt.hasBuiltPage ? "mt-2" : "mt-4 rounded-2xl p-4"} style={sharedSectionCardStyle}>
            <button
              onClick={() => setShowGuestList(true)}
              className="flex items-center justify-between w-full mb-3"
            >
              <h2
                className="font-bold text-sm"
                style={{ fontFamily: "'Fredoka', sans-serif", color: buildIt.hasBuiltPage ? builtTextColor : "#ffffff" }}
              >
                Who's going
              </h2>
              <div className="flex items-center gap-2">
                {goingList.length > 0 && (
                  <span className="font-bold text-xs" style={{ color: accentColor }}>
                    {goingList.length} going
                  </span>
                )}
                {guestListExpanded ? (
                  <ChevronUp className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
            </button>
            {!guestListExpanded ? (
              <>
                <div className="flex items-center gap-2 overflow-x-auto mb-2">
                  {goingList.length === 0 && <p className="text-muted-foreground text-xs">No one yet</p>}
                  {goingList.map((r, i) => (
                    <div key={i} className="flex flex-col items-center shrink-0">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden"
                        style={{ border: `2px solid ${accentColor}`, backgroundColor: buildIt.hasBuiltPage ? builtInnerFill : "#2a2a2a" }}
                      >
                        {r.avatar_url ? (
                          <img src={r.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold" style={{ color: accentColor }}>
                            {getInitials(r.name)}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground mt-1 max-w-[40px] truncate">
                        {r.name.split(" ")[0]}
                      </span>
                    </div>
                  ))}
                </div>
                {maybeList.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto">
                    {maybeList.map((r, i) => (
                      <div key={i} className="flex flex-col items-center shrink-0">
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center overflow-hidden opacity-60">
                          {r.avatar_url ? (
                            <img src={r.avatar_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[10px] font-bold text-muted-foreground">{getInitials(r.name)}</span>
                          )}
                        </div>
                        <span className="text-[9px] text-muted-foreground mt-0.5 max-w-[36px] truncate">
                          {r.name.split(" ")[0]}
                        </span>
                      </div>
                    ))}
                    <span className="text-muted-foreground text-[10px] font-semibold shrink-0">
                      {maybeList.length} maybe
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {rsvpList.length === 0 && (
                  <p className="text-muted-foreground text-xs text-center py-3">No RSVPs yet</p>
                )}
                {rsvpList.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-xl px-3 py-2"
                    style={{ backgroundColor: buildIt.hasBuiltPage ? builtInnerFill : "#2a2a2a" }}
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden shrink-0"
                      style={{ border: `2px solid ${accentColor}`, backgroundColor: buildIt.hasBuiltPage ? builtInnerFillStrong : "#1a1a1a" }}
                    >
                      {r.avatar_url ? (
                        <img src={r.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[10px] font-bold" style={{ color: accentColor }}>
                          {getInitials(r.name)}
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-semibold flex-1" style={{ color: buildIt.hasBuiltPage ? builtTextColor : "#ffffff" }}>{r.name}</span>
                    {statusBadge(r.status)}
                  </div>
                ))}
              </div>
            )}
          </div>

          {renderPolls()}
          {/* Chat section */}
          <div className={sharedSectionClassName} style={{ ...sharedSectionCardStyle, ...sharedSectionBorderStyle }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-sm" style={{ color: buildIt.hasBuiltPage ? builtTextColor : "#ffffff" }}>Chat</h2>
              <button onClick={() => setShowFullComments(true)}>
                <Maximize2 className="w-4 h-4" style={{ color: accentColor }} />
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
              {comments.length === 0 && (
                <p className="text-muted-foreground text-xs text-center py-3">No messages yet — be the first!</p>
              )}
              {comments.map((c, i) => (
                <div key={i} className="rounded-xl px-3 py-2" style={{ backgroundColor: buildIt.hasBuiltPage ? builtInnerFill : "#2a2a2a" }}>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold" style={{ color: accentColor }}>
                      {c.user_name}
                    </span>
                    <span className="text-muted-foreground text-[10px]">{formatTime(c.created_at)}</span>
                  </div>
                  <p className="text-sm mt-0.5" style={{ color: buildIt.hasBuiltPage ? builtTextColor : "#ffffff" }}>{isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendComment(); } }}
                placeholder="Write a message..."
                className="flex-1 rounded-full px-4 py-2 text-sm placeholder:text-muted-foreground outline-none"
                style={{ backgroundColor: buildIt.hasBuiltPage ? builtInnerFill : "#2a2a2a", color: buildIt.hasBuiltPage ? builtTextColor : "#ffffff" }}
              />
              <button
                type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendComment(); }}
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: buildIt.hasBuiltPage ? accentColor : "#b8f55a" }}
              >
                <Send className="w-4 h-4" style={{ color: buildIt.hasBuiltPage ? accentText : "#111" }} />
              </button>
            </div>
          </div>

          {/* Gallery section */}
          <div className={sharedSectionClassName} style={{ ...sharedSectionCardStyle, ...sharedSectionBorderStyle }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-sm" style={{ color: buildIt.hasBuiltPage ? builtTextColor : "#ffffff" }}>Gallery</h2>
              <button
                onClick={() => photoInput.current?.click()}
                className="text-xs font-bold rounded-full px-3 py-1"
                style={{ backgroundColor: buildIt.hasBuiltPage ? accentColor : "#b8f55a", color: buildIt.hasBuiltPage ? accentText : "#111" }}
              >
                Add photo
              </button>
              <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </div>
            {uploadingPhoto && (
              <p className="text-xs text-center py-2" style={{ color: accentColor }}>
                Uploading...
              </p>
            )}
            {photos.length === 0 && !uploadingPhoto ? (
              <p className="text-muted-foreground text-xs text-center py-4">No photos yet — add the first one!</p>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {photos.map((p) => (
                  <div key={p.id} className="aspect-square rounded-xl overflow-hidden">
                    <img src={p.photo_url} alt="" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* RSVP floating bar - hidden by default on Build It pages (the
          generated page's own CTA is the only affordance shown up front, so
          there's never two RSVP buttons at once) but tapping that CTA
          (intercepted in BuiltPageFrame) opens this exact same yes/maybe/no
          bar, same as every other event. */}
      {(!buildIt.hasBuiltPage || buildItRsvpOpen) && (
      <div className="fixed bottom-4 left-4 right-4 z-50">
        {barMinimised && rsvp ? (
          <button
            onClick={() => setBarMinimised(false)}
            className="mx-auto block backdrop-blur-sm rounded-full px-5 py-2.5 text-sm font-bold border border-border"
            style={{ backgroundColor: "rgba(56,56,56,0.95)", color: "#2563eb" }}
          >
            {rsvpLabel}
          </button>
        ) : (
          <div
            className="backdrop-blur-sm rounded-[var(--radius)] p-4 border border-border"
            style={{ backgroundColor: "rgba(56,56,56,0.95)" }}
          >
            <p className="text-muted-foreground text-xs font-semibold text-center mb-3">
              {rsvp ? rsvpLabel : "Are you going?"}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => handleRsvp("yes")}
                className={`flex-1 rounded-full py-2.5 text-sm font-bold ${rsvp === "yes" ? "bg-primary text-primary-foreground" : "bg-muted text-secondary-foreground border border-border"}`}
              >
                Yes 🙌
              </button>
              <button
                onClick={() => handleRsvp("no")}
                className={`flex-1 rounded-full py-2.5 text-sm font-bold ${rsvp === "no" ? "bg-primary text-primary-foreground" : "bg-muted text-secondary-foreground border border-border"}`}
              >
                No 👎
              </button>
              <button
                onClick={() => handleRsvp("maybe")}
                className={`flex-1 rounded-full py-2.5 text-sm font-bold ${rsvp === "maybe" ? "bg-primary text-primary-foreground" : "bg-muted text-secondary-foreground border border-border"}`}
              >
                Maybe 🤷
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Full-screen chat overlay - all templates */}
      {showFullComments && (
        <div className="fixed inset-0 z-[60] flex flex-col overflow-x-hidden" style={{ backgroundColor: "#2b2b2b" }}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h2 className="text-white font-bold text-base">Chat</h2>
            <button onClick={() => setShowFullComments(false)}>
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {comments.length === 0 && (
              <p className="text-muted-foreground text-sm text-center mt-10">No messages yet — be the first!</p>
            )}
            {comments.map((c, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
                  {c.avatar_url ? (
                    <img src={c.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[10px] font-bold text-muted-foreground">{getInitials(c.user_name)}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-primary text-xs font-bold">{c.user_name}</span>
                    <span className="text-muted-foreground text-[10px]">{formatTime(c.created_at)}</span>
                  </div>
                  <div
                    className="rounded-2xl rounded-tl-sm px-3 py-2 inline-block max-w-full"
                    style={{ backgroundColor: "#383838" }}
                  >
                    <p className="text-white text-sm break-words">{isGifUrl(c.text) ? <img src={c.text} alt="GIF" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10, marginTop: 4, display: "block" }} /> : c.text}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="relative px-4 py-3 border-t border-border flex gap-2" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
            {showGifPicker && (
              <GifPicker onSelect={sendGif} onClose={() => setShowGifPicker(false)} />
            )}
            <input
              ref={fullCommentInputRef}
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendComment(); } }}
              onFocus={() => setTimeout(() => fullCommentInputRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 300)}
              placeholder="Write a message..."
              className="flex-1 rounded-full px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground outline-none border border-border"
              style={{ backgroundColor: "#383838" }}
            />
            <button
              type="button"
              onClick={() => setShowGifPicker((v) => !v)}
              className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 border border-border"
              style={{ backgroundColor: "#383838" }}
            >
              <span className="text-[11px] font-extrabold text-white">GIF</span>
            </button>
            <button
              type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendComment(); }}
              className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4 text-primary-foreground" />
            </button>
          </div>
        </div>
      )}

      {/* DM overlay - all templates */}
      {showDMs && (
        <div className="fixed inset-0 z-[60] flex flex-col overflow-x-hidden" style={{ backgroundColor: "#2b2b2b" }}>
          {!activeThread ? (
            <>
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <h2 className="text-white font-bold text-base">Private Messages</h2>
                <button onClick={() => setShowDMs(false)}>
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
                {dmThreads.length === 0 && (
                  <p className="text-muted-foreground text-sm text-center mt-10">
                    No messages yet. Guests can message you privately.
                  </p>
                )}
                {dmThreads.map((t) => (
                  <button
                    key={t.user_id}
                    onClick={() => setActiveThread(t.user_id)}
                    className="w-full flex items-center gap-3 rounded-xl px-4 py-3 border border-border"
                    style={{ backgroundColor: "#383838" }}
                  >
                    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
                      {t.avatar_url ? (
                        <img src={t.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-bold text-muted-foreground">{getInitials(t.name)}</span>
                      )}
                    </div>
                    <div className="flex-1 text-left min-w-0">
                      <p className="text-white text-sm font-semibold">{t.name}</p>
                      <p className="text-muted-foreground text-xs truncate">{t.lastMsg}</p>
                    </div>
                    {t.lastTime && (
                      <span className="text-muted-foreground text-[10px] shrink-0">{formatTime(t.lastTime)}</span>
                    )}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
                <button
                  onClick={() => {
                    setActiveThread(null);
                    setThreadMessages([]);
                  }}
                >
                  <ArrowLeft className="w-5 h-5 text-muted-foreground" />
                </button>
                <h2 className="text-white font-bold text-base">
                  {dmThreads.find((t) => t.user_id === activeThread)?.name || "Guest"}
                </h2>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                {threadMessages.length === 0 && (
                  <p className="text-muted-foreground text-sm text-center mt-10">No messages yet</p>
                )}
                {threadMessages.map((m) => (
                  <div key={m.id} className={`flex ${m.sender_id === user?.id ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${m.sender_id === user?.id ? "bg-primary text-primary-foreground" : "border border-border"}`}
                      style={m.sender_id !== user?.id ? { backgroundColor: "#383838" } : undefined}
                    >
                      <p className="text-sm break-words" style={m.sender_id !== user?.id ? { color: "white" } : undefined}>
                        {m.text}
                      </p>
                      <p className="text-[10px] opacity-50 mt-0.5">{formatTime(m.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-t border-border flex gap-2">
                <input
                  value={dmDraft}
                  onChange={(e) => setDmDraft(e.target.value)}
                  enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendDM(); } }}
                  placeholder="Type a reply..."
                  className="flex-1 rounded-full px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground outline-none border border-border"
                  style={{ backgroundColor: "#383838" }}
                />
                <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendDM(); }} className="w-11 h-11 rounded-full bg-primary flex items-center justify-center">
                  <Send className="w-4 h-4 text-primary-foreground" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Host menu - all templates */}
      {showMenu && isHost && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setShowMenu(false)} />
          <div
            className="fixed top-16 right-5 rounded-2xl z-[70] overflow-hidden"
            style={{ backgroundColor: "#1c1c1e", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 8px 32px rgba(0,0,0,0.5)", minWidth: "210px" }}
          >
            {/* Group 1: Guest actions */}
            <button
              onClick={() => { setShowMenu(false); setShowGuestList(true); fetchWaitlist(); }}
              className="flex items-center gap-3 px-4 py-3.5 w-full text-left transition-colors hover:bg-white/5"
            >
              <Users className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
              <span className="text-sm font-semibold text-white">Guest list</span>
            </button>
            <button
              onClick={() => { setShowMenu(false); setShowPollSheet(true); }}
              className="flex items-center gap-3 px-4 py-3.5 w-full text-left transition-colors hover:bg-white/5"
            >
              <BarChart2 className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
              <span className="text-sm font-semibold text-white">Add a poll</span>
            </button>
            <button
              onClick={() => { setShowMenu(false); setShowRsvpDeadlineSheet(true); }}
              className="flex items-center gap-3 px-4 py-3.5 w-full text-left transition-colors hover:bg-white/5"
            >
              <Clock className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
              <span className="text-sm font-semibold text-white">RSVP deadline</span>
            </button>

            {/* Divider */}
            <div className="mx-3" style={{ height: "1px", backgroundColor: "rgba(255,255,255,0.08)" }} />

            {/* Group 2: Event management */}
            <button
              onClick={() => {
                setShowMenu(false);
                if (buildIt.hasBuiltPage) buildIt.openEdit();
                else buildIt.openSheet();
              }}
              className="flex items-center gap-3 px-4 py-3.5 w-full text-left transition-colors hover:bg-white/5"
            >
              <span className="w-4 shrink-0 text-center" style={{ color: accentColor, fontSize: 14 }}>✦</span>
              <span className="text-sm font-semibold text-white">
                {buildIt.hasBuiltPage ? "Edit built page" : "Build It"}
              </span>
            </button>
            {/* Straight into tap-to-edit text mode, skipping the AI chat.
                Lived in a floating button next to the ✦ FAB until both were
                removed for overlapping the generated page's RSVP button. */}
            {buildIt.hasBuiltPage && (
              <button
                onClick={() => { setShowMenu(false); buildIt.openTextEdit(); }}
                className="flex items-center gap-3 px-4 py-3.5 w-full text-left transition-colors hover:bg-white/5"
              >
                <Pencil className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                <span className="text-sm font-semibold text-white">Edit text directly</span>
              </button>
            )}
            {/* On a Build It page, editing goes through the chat above - a
                second "Edit event" entry into the old HostEvent.tsx form
                would let title/date/location drift out of sync with what's
                actually baked into the generated page. */}
            {!buildIt.hasBuiltPage && (
              <button
                onClick={() => { setShowMenu(false); navigate(`/host?edit=${event.code}`); }}
                className="flex items-center gap-3 px-4 py-3.5 w-full text-left transition-colors hover:bg-white/5"
              >
                <Pencil className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                <span className="text-sm font-semibold text-white">Edit event</span>
              </button>
            )}
            <button
              onClick={shareEvent}
              className="flex items-center gap-3 px-4 py-3.5 w-full text-left transition-colors hover:bg-white/5"
            >
              <Share2 className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
              <span className="text-sm font-semibold text-white">Share event</span>
            </button>

            {/* Divider */}
            <div className="mx-3" style={{ height: "1px", backgroundColor: "rgba(255,255,255,0.08)" }} />

            {/* Group 3: Danger */}
            <button
              onClick={() => { setShowMenu(false); setShowDeleteDialog(true); }}
              className="flex items-center gap-3 px-4 py-3.5 w-full text-left transition-colors hover:bg-red-500/10"
            >
              <Trash2 className="w-4 h-4 shrink-0 text-red-400" />
              <span className="text-sm font-semibold text-red-400">Delete event</span>
            </button>
          </div>
        </>
      )}

      {/* ─── Photo lightbox ─── */}
      {selectedPhoto && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 200, backgroundColor: "rgba(0,0,0,0.95)", display: "flex", flexDirection: "column" }}
          onClick={(e) => { if (e.target === e.currentTarget) setSelectedPhoto(null); }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {selectedPhoto.avatar_url ? (
                <img src={selectedPhoto.avatar_url} alt="" style={{ width: "32px", height: "32px", borderRadius: "50%", objectFit: "cover" }} />
              ) : (
                <div style={{ width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 700, color: "#fff" }}>
                    {(selectedPhoto.user_name || "G").charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "14px", fontWeight: 600, color: "#fff" }}>
                {selectedPhoto.user_name || "Guest"}
              </span>
            </div>
            <button onClick={() => setSelectedPhoto(null)} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px" }}>
              <X className="w-6 h-6" style={{ color: "#fff" }} />
            </button>
          </div>
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", padding: "0 16px" }}>
            <img src={selectedPhoto.photo_url} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: "8px" }} />
          </div>
          <div style={{ padding: "24px 20px", flexShrink: 0, display: "flex", justifyContent: "center" }}>
            <button
              onClick={() => downloadPhoto(selectedPhoto.photo_url)}
              style={{ display: "flex", alignItems: "center", gap: "8px", backgroundColor: "#fff", color: "#000", border: "none", borderRadius: "50px", padding: "13px 28px", fontFamily: "'Inter', sans-serif", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}
            >
              <Download className="w-4 h-4" />
              Save to Camera Roll
            </button>
          </div>
        </div>
      )}

      {/* Guest list sheet */}
      <Drawer open={showGuestList} onOpenChange={setShowGuestList}>
        <DrawerContent className="bg-background border-t border-border max-h-[85vh] flex flex-col">
          <div className="px-5 pt-5 pb-3 border-b border-border shrink-0">
            <h2 className="text-lg font-bold text-foreground">Guest list</h2>
            <div className="flex gap-2 mt-3">
              {(["going", "waitlist"] as const).map(tab => (
                <button key={tab} onClick={() => setGuestListTab(tab)} className="px-4 py-1.5 rounded-full text-sm font-semibold" style={{ background: guestListTab === tab ? "#2563eb" : "#1e1e1e", color: guestListTab === tab ? "#ffffff" : "#fff", border: "none" }}>
                  {tab === "going"
                    ? (eventCapacity ? `Going · ${goingList.length}/${eventCapacity}` : `Going · ${goingList.length}`)
                    : "Waitlist"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {guestListTab === "going" ? (
              rsvpList.length === 0
                ? <p className="text-muted-foreground text-sm text-center py-8">No guests yet</p>
                : <div className="space-y-2">
                    {rsvpList.map(r => (
                      <div
                        key={r.user_id}
                        role="button"
                        tabIndex={0}
                        onClick={() => { setShowGuestList(false); navigate(r.user_id === user?.id ? "/profile" : `/u/${r.user_id}`); }}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { setShowGuestList(false); navigate(r.user_id === user?.id ? "/profile" : `/u/${r.user_id}`); } }}
                        className="flex items-center gap-3 bg-card rounded-2xl px-4 py-3 border border-border cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0 overflow-hidden">
                          {r.avatar_url ? <img src={r.avatar_url} alt="" className="w-full h-full object-cover" /> : <span className="font-bold text-sm text-foreground">{r.name.charAt(0).toUpperCase()}</span>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-sm text-foreground truncate">{r.name}</p>
                            {friendIds.has(r.user_id) && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ backgroundColor: "rgba(37,99,235,0.15)", color: "#2563eb" }}>Friend</span>
                            )}
                          </div>
                          {r.username && <p className="text-xs text-muted-foreground truncate">@{r.username}</p>}
                          <p className="text-xs text-muted-foreground">{r.status === "yes" ? "Going" : r.status === "maybe" ? "Maybe" : "Not going"}</p>
                        </div>
                        {r.user_id !== user?.id && (
                          <button onClick={(e) => { e.stopPropagation(); removeGuest(r.user_id); }} className="text-xs text-red-400 font-semibold px-2 py-1 rounded hover:bg-red-500/10 shrink-0">Remove</button>
                        )}
                      </div>
                    ))}
                  </div>
            ) : (
              waitlistProfiles.length === 0
                ? <p className="text-muted-foreground text-sm text-center py-8">No one on waitlist</p>
                : <div className="space-y-2">
                    {waitlistProfiles.map(p => (
                      <div key={p.user_id} className="flex items-center gap-3 bg-card rounded-2xl px-4 py-3 border border-border">
                        <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0 overflow-hidden">
                          {p.avatar_url ? <img src={p.avatar_url} alt="" className="w-full h-full object-cover" /> : <span className="font-bold text-sm text-foreground">{p.name.charAt(0).toUpperCase()}</span>}
                        </div>
                        <div className="flex-1 min-w-0"><p className="font-semibold text-sm text-foreground truncate">{p.name}</p></div>
                        <div className="flex gap-2">
                          <button onClick={() => approveWaitlist(p.user_id)} className="text-xs font-bold px-3 py-1.5 rounded-full" style={{ background: "#2563eb", color: "#ffffff", border: "none" }}>Approve</button>
                          <button onClick={() => declineWaitlist(p.user_id)} className="text-xs font-bold px-3 py-1.5 rounded-full border border-red-500/50 text-red-400">Decline</button>
                        </div>
                      </div>
                    ))}
                  </div>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Add / edit poll sheet */}
      <Drawer open={showPollSheet} onOpenChange={(open) => { setShowPollSheet(open); if (!open) { setEditingPollId(null); setPollQuestion(""); setPollOptions(["", ""]); } }}>
        <DrawerContent
          className="bg-background border-t border-border max-h-[85vh] flex flex-col"
          style={{ bottom: pollKeyboardHeight, transition: "bottom 0.15s ease-out" }}
        >
          <div className="px-5 pt-5 pb-3 border-b border-border shrink-0 flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground">{editingPollId ? "Edit poll" : "Add a poll"}</h2>
            <button type="button" onClick={createPoll} className="text-sm font-bold px-4 py-1.5 rounded-full" style={{ backgroundColor: accentColor, color: "#111" }}>{editingPollId ? "Update" : "Save"}</button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4" style={{ paddingBottom: 24 }}>
            <div>
              <p className="text-xs text-muted-foreground font-semibold uppercase tracking-widest mb-2">Question</p>
              <input
                value={pollQuestion}
                onChange={e => setPollQuestion(e.target.value)}
                onFocus={e => e.currentTarget.scrollIntoView({ block: "nearest", behavior: "smooth" })}
                placeholder="Ask your guests something..."
                className="w-full bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none"
              />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold uppercase tracking-widest mb-2">Options</p>
              <div className="space-y-2">
                {pollOptions.map((opt, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={opt}
                      onChange={e => { const n = [...pollOptions]; n[i] = e.target.value; setPollOptions(n); }}
                      onFocus={e => e.currentTarget.scrollIntoView({ block: "nearest", behavior: "smooth" })}
                      placeholder={`Option ${i + 1}`}
                      className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none"
                    />
                    {pollOptions.length > 2 && <button onClick={() => setPollOptions(pollOptions.filter((_, j) => j !== i))} className="text-muted-foreground px-2">✕</button>}
                  </div>
                ))}
                {pollOptions.length < 4 && (
                  <button onClick={() => setPollOptions([...pollOptions, ""])} className="text-sm text-muted-foreground border border-dashed border-border rounded-xl px-4 py-3 w-full text-left">+ Add option</button>
                )}
              </div>
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      {/* RSVP deadline sheet */}
      <Drawer open={showRsvpDeadlineSheet} onOpenChange={setShowRsvpDeadlineSheet}>
        <DrawerContent className="bg-background border-t border-border">
          <div className="px-5 pt-5 pb-8">
            <h2 className="text-lg font-bold text-foreground mb-4">RSVP deadline</h2>
            <input type="datetime-local" value={deadlineInput} onChange={e => setDeadlineInput(e.target.value)} className="w-full bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground outline-none mb-4" />
            <button onClick={saveRsvpDeadline} className="w-full py-3.5 rounded-xl text-sm font-bold" style={{ background: "#2563eb", color: "#ffffff", border: "none" }}>Save deadline</button>
          </div>
        </DrawerContent>
      </Drawer>

      {/* Delete confirmation - all templates */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent style={{ backgroundColor: "#2b2b2b", border: "1px solid #444" }}>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete Event</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This will delete the event for all guests. Are you sure?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border text-white hover:bg-muted">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteEvent} className="bg-red-600 text-white hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Build It: entry button / editor FAB / form sheet / edit chat panel */}
      <BuildItOverlays buildIt={buildIt} />
    </div>
  );
};

export default EventView;
