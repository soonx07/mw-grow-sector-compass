import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { authField, authLabel } from "@/components/member/AuthShell";
import { goldButton, panel } from "@/components/member/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_COLORS, isHexColor, POPUP_MAX_WORDS, siteSettingsQuery, wordCount } from "@/lib/site-settings";
import { adminUpdateOwnLogin } from "@/lib/site-settings.functions";

type Patch = Database["public"]["Tables"]["site_settings"]["Update"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

function useSaveSite(done: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Patch) => {
      const { data, error } = await supabase
        .from("site_settings")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", true)
        .select("id");
      if (error) throw new Error(/check constraint/i.test(error.message) ? "One of these values is not allowed. Please check and try again." : error.message);
      if (data.length === 0) throw new Error("Only an admin can change this");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["site", "settings"] });
      toast.success(done);
    },
    onError: (e) => toast.error(e.message),
  });
}

/** Uploads a picture for the popup or logo and returns where it was stored. */
async function uploadImage(kind: "popup" | "logo", file: File) {
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new Error("Choose a PNG, JPG or WebP picture");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("The picture must be 5 MB or smaller");
  const path = `${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("site-assets").upload(path, file, { contentType: file.type });
  if (error) throw new Error("The picture could not be uploaded. Please try again.");
  return path;
}

function Toggle({ id, label, hint, checked, onChange, disabled }: { id: string; label: string; hint: string; checked: boolean; onChange?: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-3.5 last:border-0">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} {...(onChange ? { onCheckedChange: onChange } : {})} disabled={disabled} />
    </div>
  );
}

function Card({ title, text, children, onSubmit }: { title: string; text: string; children: ReactNode; onSubmit: () => void }) {
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSubmit();
      }}
      className={`${panel} md:p-6`}
    >
      <h2 className="text-xl font-medium">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
      {children}
    </form>
  );
}

const saveLabel = (pending: boolean, label: string) => (pending ? "Saving…" : label);

export function WebsiteSettings() {
  const { data: site } = useSuspenseQuery(siteSettingsQuery());
  const [prefix, setPrefix] = useState(site.memberIdPrefix);
  const [registration, setRegistration] = useState(site.registrationOpen);
  const [blocked, setBlocked] = useState(site.siteBlocked);
  const [oneMobile, setOneMobile] = useState(site.oneMobileOneId);
  const [colors, setColors] = useState({
    main: site.colorMain ?? DEFAULT_COLORS.main,
    highlight: site.colorHighlight ?? DEFAULT_COLORS.highlight,
    accent: site.colorAccent ?? DEFAULT_COLORS.accent,
  });
  const [description, setDescription] = useState(site.metaDescription);
  const general = useSaveSite("Website settings saved");
  const look = useSaveSite("Colours saved");
  const meta = useSaveSite("Description saved");
  const logo = useSaveSite("Logo changed");
  const upload = useMutation({ mutationFn: (file: File) => uploadImage("logo", file), onSuccess: (path) => logo.mutate({ logo_path: path }), onError: (e) => toast.error(e.message) });

  const onLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) upload.mutate(file);
  };
  const colorRows: { key: keyof typeof colors; label: string; hint: string }[] = [
    { key: "main", label: "Main colour", hint: "Menus, headings and dark panels" },
    { key: "highlight", label: "Button colour", hint: "Buttons and highlights" },
    { key: "accent", label: "Accent colour", hint: "Small labels and links" },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card
        title="Registration and access"
        text="Who can join and whether the website is open."
        onSubmit={() => {
          const value = prefix.trim().toUpperCase();
          if (!/^[A-Z]{2,5}$/.test(value)) {
            toast.error("The Member ID prefix must be 2 to 5 letters");
            return;
          }
          general.mutate({ member_id_prefix: value, registration_open: registration, site_blocked: blocked, one_mobile_one_id: oneMobile });
        }}
      >
        <div className="mt-5">
          <label htmlFor="site-prefix" className={authLabel}>
            Member ID prefix
          </label>
          <input id="site-prefix" maxLength={5} value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} className={authField} />
          <p className="mt-1.5 text-xs text-muted-foreground">New members get IDs like {prefix || "MW"}875623. Existing members keep their IDs.</p>
        </div>
        <div className="mt-3">
          <Toggle id="site-registration" label="Registration" hint="Off: nobody new can join." checked={registration} onChange={setRegistration} />
          <Toggle id="site-blocked" label="Block website" hint="Yes: every page shows a blank white screen. The admin area stays open." checked={blocked} onChange={setBlocked} />
          <Toggle id="site-one-mobile" label="One mobile, one ID" hint="Off: the same mobile number can register more than one ID." checked={oneMobile} onChange={setOneMobile} />
          <Toggle id="site-one-email" label="One email, one ID" hint="Always on: each login needs its own email address." checked disabled />
        </div>
        <button type="submit" disabled={general.isPending} className={`${goldButton} mt-5`}>
          {saveLabel(general.isPending, "Save")}
        </button>
      </Card>

      <Card
        title="Colour theme"
        text="Changes the colours on every page of the website and member area."
        onSubmit={() => {
          if (!Object.values(colors).every(isHexColor)) {
            toast.error("Each colour needs a code like #151F4A");
            return;
          }
          look.mutate({ color_main: colors.main, color_highlight: colors.highlight, color_accent: colors.accent });
        }}
      >
        <div className="mt-5 grid gap-4">
          {colorRows.map((c) => (
            <div key={c.key} className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-3">
              <input
                type="color"
                aria-label={`${c.label} picker`}
                value={isHexColor(colors[c.key]) ? colors[c.key] : "#000000"}
                onChange={(e) => setColors((v) => ({ ...v, [c.key]: e.target.value }))}
                className="h-12 w-14 cursor-pointer rounded-lg border border-input bg-background p-1"
              />
              <div>
                <label htmlFor={`site-color-${c.key}`} className={authLabel}>
                  {c.label} <span className="font-normal text-muted-foreground">· {c.hint}</span>
                </label>
                <input id={`site-color-${c.key}`} maxLength={7} value={colors[c.key]} onChange={(e) => setColors((v) => ({ ...v, [c.key]: e.target.value.trim() }))} className={authField} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="submit" disabled={look.isPending} className={goldButton}>
            {saveLabel(look.isPending, "Save colours")}
          </button>
          <button
            type="button"
            onClick={() => {
              setColors(DEFAULT_COLORS);
              look.mutate({ color_main: null, color_highlight: null, color_accent: null });
            }}
            className="inline-flex h-11 items-center rounded-full border border-border px-6 text-sm font-medium"
          >
            Back to original colours
          </button>
        </div>
      </Card>

      <Card title="Logo" text="Shown in the website header and the member menu. PNG, JPG or WebP, up to 5 MB." onSubmit={() => undefined}>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <span className="grid h-16 min-w-24 place-items-center rounded-2xl border border-border bg-card px-4">
            {site.logoUrl ? <img src={site.logoUrl} alt="Current logo" className="h-10 w-auto" /> : <span className="text-xs text-muted-foreground">Original logo</span>}
          </span>
          <label className={`${goldButton} cursor-pointer`}>
            {upload.isPending || logo.isPending ? "Uploading…" : "Upload new logo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onLogo} className="sr-only" />
          </label>
          {site.logoUrl && (
            <button type="button" onClick={() => logo.mutate({ logo_path: null })} className="text-sm font-medium text-destructive underline">
              Use original logo
            </button>
          )}
        </div>
      </Card>

      <Card title="Meta description" text="The short description search engines and link previews show for the website." onSubmit={() => meta.mutate({ meta_description: description.trim() })}>
        <label htmlFor="site-description" className="sr-only">
          Meta description
        </label>
        <textarea id="site-description" rows={4} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} className={`${authField} mt-5 h-auto py-3`} />
        <p className="mt-1.5 text-xs text-muted-foreground">{description.length} / 300 characters. Leave empty to use the original description.</p>
        <button type="submit" disabled={meta.isPending} className={`${goldButton} mt-5`}>
          {saveLabel(meta.isPending, "Save description")}
        </button>
      </Card>
    </div>
  );
}

export function PopupNewsSettings() {
  const { data: site } = useSuspenseQuery(siteSettingsQuery());
  const [popupOn, setPopupOn] = useState(site.popupEnabled);
  const [onHome, setOnHome] = useState(site.popupOnHome);
  const [onDashboard, setOnDashboard] = useState(site.popupOnDashboard);
  const [note, setNote] = useState(site.popupNote);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [newsOn, setNewsOn] = useState(site.newsEnabled);
  const [news, setNews] = useState(site.newsText);
  const savePopup = useSaveSite("Popup saved");
  const saveNews = useSaveSite("News saved");
  const words = wordCount(note);
  const shown = removeImage ? null : (preview ?? site.popupImageUrl);

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!picked) return;
    if (!IMAGE_TYPES[picked.type]) return void toast.error("Choose a PNG, JPG or WebP picture");
    if (picked.size > MAX_IMAGE_BYTES) return void toast.error("The picture must be 5 MB or smaller");
    if (preview) URL.revokeObjectURL(preview);
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
    setRemoveImage(false);
  };

  const popup = useMutation({
    mutationFn: async () => {
      if (words > POPUP_MAX_WORDS) throw new Error(`The note can have at most ${POPUP_MAX_WORDS} words`);
      const path = file ? await uploadImage("popup", file) : undefined;
      await savePopup.mutateAsync({
        popup_enabled: popupOn,
        popup_on_home: onHome,
        popup_on_dashboard: onDashboard,
        popup_note: note.trim(),
        ...(path ? { popup_image_path: path } : removeImage ? { popup_image_path: null } : {}),
      });
      setFile(null);
    },
    onError: (e) => {
      // Save errors are already shown by the save itself.
      if (!savePopup.isError) toast.error(e.message);
    },
  });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Popup" text="A picture and a short note that opens when someone visits the homepage or their dashboard." onSubmit={() => popup.mutate()}>
        <div className="mt-3">
          <Toggle id="popup-on" label="Show popup" hint="Off: nobody sees it." checked={popupOn} onChange={setPopupOn} />
          <Toggle id="popup-home" label="On the homepage" hint="Shown to every visitor." checked={onHome} onChange={setOnHome} />
          <Toggle id="popup-dashboard" label="On the member dashboard" hint="Shown to members after they log in." checked={onDashboard} onChange={setOnDashboard} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="inline-flex h-11 cursor-pointer items-center rounded-full border border-border px-6 text-sm font-medium">
            {shown ? "Change picture" : "Upload picture"}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onFile} className="sr-only" />
          </label>
          <span className="text-xs text-muted-foreground">PNG, JPG or WebP, up to 5 MB</span>
          {shown && (
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPreview(null);
                setRemoveImage(true);
              }}
              className="text-sm font-medium text-destructive underline"
            >
              Remove picture
            </button>
          )}
        </div>
        {shown && <img src={shown} alt="Popup picture preview" className="mt-4 max-h-64 rounded-2xl border border-border object-contain" />}
        <div className="mt-5">
          <label htmlFor="popup-note" className={authLabel}>
            Note
          </label>
          <textarea id="popup-note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} className={`${authField} h-auto py-3`} />
          <p className={`mt-1.5 text-xs ${words > POPUP_MAX_WORDS ? "text-destructive" : "text-muted-foreground"}`}>
            {words} / {POPUP_MAX_WORDS} words
          </p>
        </div>
        <button type="submit" disabled={popup.isPending} className={`${goldButton} mt-5`}>
          {saveLabel(popup.isPending, "Save popup")}
        </button>
      </Card>

      <Card title="News" text="A scrolling line at the top of every member's dashboard." onSubmit={() => saveNews.mutate({ news_enabled: newsOn, news_text: news.trim() })}>
        <div className="mt-3">
          <Toggle id="news-on" label="Show news" hint="Off: the news line is hidden." checked={newsOn} onChange={setNewsOn} />
        </div>
        {newsOn && (
          <div className="mt-4">
            <label htmlFor="news-text" className={authLabel}>
              News message
            </label>
            <textarea id="news-text" rows={4} maxLength={500} value={news} onChange={(e) => setNews(e.target.value)} className={`${authField} h-auto py-3`} />
            <p className="mt-1.5 text-xs text-muted-foreground">{news.length} / 500 characters</p>
          </div>
        )}
        <button type="submit" disabled={saveNews.isPending} className={`${goldButton} mt-5`}>
          {saveLabel(saveNews.isPending, "Save news")}
        </button>
      </Card>
    </div>
  );
}

/** Changes the signed-in admin's own login. The action password is asked instead of the current password. */
export function AdminLoginForm({ currentEmail }: { currentEmail: string }) {
  const update = useServerFn(adminUpdateOwnLogin);
  const [email, setEmail] = useState(currentEmail);
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const nextEmail = email.trim().toLowerCase();
      const emailChanged = nextEmail !== currentEmail.toLowerCase();
      if (emailChanged && !/^\S+@\S+\.\S+$/.test(nextEmail)) throw new Error("Enter a valid email address");
      if (password !== "" && password.length < 8) throw new Error("The new password needs at least 8 characters");
      if (!emailChanged && password === "") throw new Error("Change the email or enter a new password");
      if (pin === "") throw new Error("Enter the action password");
      const res = await update({ data: { pin, ...(emailChanged ? { email: nextEmail } : {}), ...(password ? { password } : {}) } });
      if (!res.ok) throw new Error(res.message);
    },
    onSuccess: async () => {
      setPassword("");
      setPin("");
      await supabase.auth.refreshSession();
      toast.success("Admin login changed. Use the new details next time you log in.");
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Card title="Admin email and password" text="Changes the login of the admin account you are using now. Your current password is not needed, only the action password." onSubmit={() => save.mutate()}>
      <div className="mt-5 grid gap-4">
        <div>
          <label htmlFor="admin-new-email" className={authLabel}>
            Admin email
          </label>
          <input id="admin-new-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className={authField} />
        </div>
        <div>
          <label htmlFor="admin-new-password" className={authLabel}>
            New password (leave empty to keep the current one)
          </label>
          <input id="admin-new-password" type="text" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={authField} />
        </div>
        <div>
          <label htmlFor="admin-login-pin" className={authLabel}>
            Action password
          </label>
          <input id="admin-login-pin" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} className={authField} />
        </div>
      </div>
      <button type="submit" disabled={save.isPending} className={`${goldButton} mt-5`}>
        {saveLabel(save.isPending, "Change admin login")}
      </button>
    </Card>
  );
}
