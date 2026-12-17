"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";

export function EmailVerificationConfirmForm() {
  const [isPending, setIsPending] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (isPending) {
      event.preventDefault();
      return;
    }

    setIsPending(true);
  }

  return (
    <form
      action="/api/auth/email-verification/confirm"
      method="post"
      onSubmit={handleSubmit}
    >
      <Button
        type="submit"
        variant="primary"
        isLoading={isPending}
        disabled={isPending}
        className="w-full sm:w-auto"
      >
        確認 Email
      </Button>
    </form>
  );
}
