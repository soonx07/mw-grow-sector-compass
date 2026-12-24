import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";

export function MemberError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="site-container py-20 text-center">
      <h1 className="text-xl font-medium">We couldn't load your details</h1>
      <p className="mt-2 text-sm text-muted-foreground">Please check your connection and try again.</p>
      <button
        type="button"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
        className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
      >
        Try again
      </button>
    </div>
  );
}

export function MemberNotFound() {
  return (
    <div className="site-container py-20 text-center">
      <h1 className="text-xl font-medium">Member profile not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">This account has no member profile. Please register again or contact us.</p>
    </div>
  );
}
