import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

// Opened in a new tab by an admin with a one-time token after "#t=". See src/lib/direct-login.ts.
export const Route = createFileRoute("/direct-login")({
  ssr: false,
  head: () => ({ meta: [{ title: "Opening member account — MW Grow" }, { name: "robots", content: "noindex" }] }),
  component: DirectLoginPage,
});

function DirectLoginPage() {
  const started = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("t");
    window.history.replaceState(null, "", window.location.pathname);
    if (!token) {
      setFailed(true);
      return;
    }
    void supabase.auth.verifyOtp({ token_hash: token, type: "magiclink" }).then(({ error }) => {
      if (error) setFailed(true);
      else window.location.replace("/dashboard");
    });
  }, []);

  return (
    <div className="site-container py-40 text-center">
      <h1 className="text-xl font-medium">{failed ? "This login link has already been used" : "Opening the member's dashboard…"}</h1>
      {failed && <p className="mt-2 text-sm text-muted-foreground">Close this tab and press Login again on the admin Members page.</p>}
    </div>
  );
}
