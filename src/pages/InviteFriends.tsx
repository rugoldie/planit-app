import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, Search, Share2, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { generateCode } from "@/lib/eventCode";
import { toast } from "sonner";

const COVO_BLUE = "#2563eb";
const CARD_BG = "#1a1a1a";

type EventRow = {
  id: string;
  code: string;
  code_enabled: boolean;
  capacity: number | null;
  title: string | null;
  host_id: string;
};

type FriendProfile = { user_id: string; name: string; username: string | null; avatar_url: string | null };

const Avatar = ({ p }: { p: FriendProfile }) => (
  <div className="w-10 h-10 rounded-full overflow-hidden bg-secondary flex items-center justify-center shrink-0">
    {p.avatar_url ? (
      <img src={p.avatar_url} alt="" className="w-full h-full object-cover" />
    ) : (
      <span className="font-bold text-foreground text-sm">{(p.name || "?").charAt(0).toUpperCase()}</span>
    )}
  </div>
);

/**
 * Reached two ways (both host-only): the next-step arrow shown right after
 * creating an event (Build It, Template, or Start Blank - all three funnel
 * through EventView, so one arrow there covers all three flows), and the
 * "Share event" item in the event page's own menu, available any time.
 *
 * `code`/`code_enabled` split: `code` is the app's existing internal routing
 * slug - unchanged, still generated at creation, still what /event/:code and
 * /guest/:code use. `code_enabled` is the new part: whether the host has
 * actually turned that code into something guests can use to join (shown
 * here, and checked by /join's manual entry). The share LINK below always
 * works off the permanent code regardless - it's just a URL, not the
 * opt-in "type this in" code experience.
 */
const InviteFriends = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [event, setEvent] = useState<EventRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundOrNotHost, setNotFoundOrNotHost] = useState(false);

  const [capacityInput, setCapacityInput] = useState("");
  const [enablingCode, setEnablingCode] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(true);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());
  const [sendingTo, setSendingTo] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");

  const loadEvent = useCallback(async () => {
    if (!code || !user) return;
    const { data } = await supabase
      .from("events")
      .select("id, code, code_enabled, capacity, title, host_id")
      .eq("code", code)
      .single();
    if (!data || (data as any).host_id !== user.id) {
      setNotFoundOrNotHost(true);
      setLoading(false);
      return;
    }
    setEvent(data as any);
    setCapacityInput((data as any).capacity ? String((data as any).capacity) : "");
    setLoading(false);
  }, [code, user]);

  useEffect(() => { loadEvent(); }, [loadEvent]);

  // Accepted friends + who's already invited/RSVP'd, so re-opening this
  // screen shows correct state instead of letting a friend be invited twice.
  const loadFriendsAndInvites = useCallback(async () => {
    if (!user || !event) return;
    setLoadingFriends(true);
    const { data: friendships } = await (supabase as any)
      .from("friendships")
      .select("requester_id, recipient_id")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .eq("status", "accepted");

    const otherIds: string[] = (friendships || []).map((f: any) =>
      f.requester_id === user.id ? f.recipient_id : f.requester_id
    );

    if (otherIds.length > 0) {
      // `profiles` RLS only allows reading your own row - profiles_public is
      // the readable-cross-user view, same pattern as Friends.tsx.
      const { data: profiles } = await supabase
        .from("profiles_public")
        .select("user_id, name, username, avatar_url")
        .in("user_id", otherIds);
      setFriends((profiles || []) as FriendProfile[]);
    } else {
      setFriends([]);
    }

    const { data: guests } = await supabase
      .from("event_guests")
      .select("user_id")
      .eq("event_id", event.id);
    setInvitedIds(new Set((guests || []).map((g: any) => g.user_id)));
    setLoadingFriends(false);
  }, [user, event]);

  useEffect(() => { loadFriendsAndInvites(); }, [loadFriendsAndInvites]);

  const filteredFriends = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) => f.name.toLowerCase().includes(q) || (f.username || "").toLowerCase().includes(q)
    );
  }, [friends, search]);

  const inviteFriend = async (friendUserId: string) => {
    if (!event || sendingTo.has(friendUserId)) return;
    setSendingTo((prev) => new Set(prev).add(friendUserId));
    const { error } = await supabase
      .from("event_guests")
      .upsert({ event_id: event.id, user_id: friendUserId, rsvp_status: "invited" }, { onConflict: "event_id,user_id" });
    setSendingTo((prev) => { const next = new Set(prev); next.delete(friendUserId); return next; });
    if (error) {
      toast.error(`Couldn't invite — ${error.message}`);
      return;
    }
    setInvitedIds((prev) => new Set(prev).add(friendUserId));
  };

  const enableCode = async () => {
    if (!event) return;
    setEnablingCode(true);
    const newCode = generateCode();
    const { error } = await supabase
      .from("events")
      .update({ code: newCode, code_enabled: true })
      .eq("id", event.id);
    setEnablingCode(false);
    if (error) {
      toast.error(`Couldn't generate a code — ${error.message}`);
      return;
    }
    setEvent((prev) => (prev ? { ...prev, code: newCode, code_enabled: true } : prev));
  };

  const saveCapacity = async () => {
    if (!event) return;
    const value = capacityInput.trim() ? parseInt(capacityInput, 10) : null;
    await supabase.from("events").update({ capacity: value }).eq("id", event.id);
  };

  const shareLink = event ? `${window.location.origin}/guest/${event.code}` : "";

  const copyCode = () => {
    if (!event) return;
    navigator.clipboard.writeText(event.code);
    setCodeCopied(true);
    toast.success("Code copied!");
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const handleShareLink = () => {
    if (navigator.share) {
      navigator.share({ title: `Join ${event?.title || "my event"} on Covo!`, url: shareLink });
    } else {
      navigator.clipboard.writeText(shareLink);
      toast.success("Link copied!");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  if (notFoundOrNotHost || !event) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background px-6 text-center">
        <p className="text-foreground font-semibold mb-2">Can't open this page</p>
        <p className="text-muted-foreground text-sm mb-6">Only the host can invite people to this event.</p>
        <button onClick={() => navigate("/home")} className="text-sm font-semibold" style={{ color: COVO_BLUE }}>
          Back to home
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <div className="flex items-center gap-3 px-5 pt-10 pb-4">
        <button type="button" onClick={() => navigate(`/event/${event.code}`)}>
          <ArrowLeft className="w-6 h-6 text-muted-foreground" />
        </button>
        <h1 className="text-xl font-bold text-foreground">Invite friends</h1>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-10 space-y-6">
        {/* Share link - always available, independent of the optional code */}
        <button
          type="button"
          onClick={handleShareLink}
          className="w-full rounded-2xl py-3.5 font-bold text-sm flex items-center justify-center gap-2"
          style={{ background: COVO_BLUE, color: "#ffffff", border: "none" }}
        >
          <Share2 className="w-4 h-4" /> Share invite link
        </button>

        {/* Optional joinable code */}
        {event.code_enabled ? (
          <div className="space-y-3">
            <div className="flex items-center rounded-2xl px-4 py-3" style={{ backgroundColor: CARD_BG }}>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Event code</p>
                <p className="font-black text-foreground text-lg tracking-[0.18em]" style={{ fontFamily: "'Courier New', monospace" }}>
                  {event.code}
                </p>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="ml-3 w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: codeCopied ? COVO_BLUE : "rgba(255,255,255,0.07)" }}
              >
                {codeCopied ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
              </button>
            </div>
            <div className="flex items-center gap-3 rounded-2xl px-4 py-3" style={{ backgroundColor: CARD_BG }}>
              <div className="flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Guest limit</p>
                <input
                  type="number"
                  min="1"
                  value={capacityInput}
                  onChange={(e) => setCapacityInput(e.target.value)}
                  onBlur={saveCapacity}
                  placeholder="Unlimited"
                  className="w-full bg-transparent text-foreground font-semibold text-sm outline-none placeholder:text-muted-foreground/50"
                />
              </div>
              <span className="text-muted-foreground text-xs">guests max</span>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl px-4 py-4" style={{ backgroundColor: CARD_BG }}>
            <p className="text-foreground font-semibold text-sm mb-1">Want a code for your event?</p>
            <p className="text-muted-foreground text-xs mb-3">
              A short code guests can type in to join, instead of using the link above.
            </p>
            <button
              type="button"
              onClick={enableCode}
              disabled={enablingCode}
              className="rounded-full px-4 py-2 text-xs font-bold disabled:opacity-50"
              style={{ background: COVO_BLUE, color: "#ffffff", border: "none" }}
            >
              {enablingCode ? "Generating..." : "Generate a code"}
            </button>
          </div>
        )}

        {/* Friends search + list */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search your friends..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-foreground rounded-full pl-10 pr-4 py-2.5 text-sm outline-none placeholder:text-muted-foreground"
              style={{ backgroundColor: CARD_BG }}
            />
          </div>

          {loadingFriends ? (
            <p className="text-sm text-muted-foreground text-center py-8">Loading friends...</p>
          ) : friends.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-sm text-muted-foreground">No friends to invite yet</p>
              <button type="button" onClick={() => navigate("/friends")} className="text-xs font-semibold mt-1" style={{ color: COVO_BLUE }}>
                Add friends first
              </button>
            </div>
          ) : filteredFriends.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No friends match "{search}"</p>
          ) : (
            <div className="space-y-2">
              {filteredFriends.map((f) => {
                const invited = invitedIds.has(f.user_id);
                const sending = sendingTo.has(f.user_id);
                return (
                  <div key={f.user_id} className="flex items-center gap-3 rounded-2xl px-4 py-3" style={{ backgroundColor: CARD_BG }}>
                    <Avatar p={f} />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground text-sm truncate">{f.name}</p>
                      {f.username && <p className="text-xs text-muted-foreground">@{f.username}</p>}
                    </div>
                    {invited ? (
                      <span className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ backgroundColor: "rgba(37,99,235,0.15)", color: COVO_BLUE }}>
                        Invited
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => inviteFriend(f.user_id)}
                        disabled={sending}
                        className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full disabled:opacity-50"
                        style={{ background: COVO_BLUE, color: "#ffffff", border: "none" }}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        {sending ? "..." : "Invite"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InviteFriends;
