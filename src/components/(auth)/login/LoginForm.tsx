"use client";

import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { cn } from "@/utils/className";
import { apiClient } from "@/libs/api/client";
import { ApiError } from "@/libs/api/errors";
import { FieldInput, type FieldInputField } from "@/components/FieldInput";
import { FormFeedback } from "@/components/FormFeedback";
import { Button } from "@/components/ui/Button";
import { useHydrated } from "@/hooks/useHydrated";
import { getSafeLoginReturnPath } from "@/utils/redirect";
import { replaceAuthBoundary } from "@/libs/navigation/auth-boundary";
import { loginSchema } from "@/services/auth/auth.schema";

type LoginFormValues = {
  email: string;
  password: string;
};

type LoginResponse = {
  data: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
  };
};

const fields: FieldInputField[] = [
  {
    id: "email",
    label: "Email",
    type: "email",
    required: true,
    autoComplete: "username",
    inputMode: "email",
    placeholder: "請輸入 Email",
  },
  {
    id: "password",
    label: "密碼",
    type: "password",
    required: true,
    autoComplete: "current-password",
    placeholder: "請輸入密碼",
  },
];

type LoginFormProps = Omit<
  React.FormHTMLAttributes<HTMLFormElement>,
  "action" | "method" | "onSubmit"
>;

export const LoginForm = ({ className, ...rest }: LoginFormProps) => {
  const searchParams = useSearchParams();
  const rawReturnTo = searchParams.get("returnTo");
  const passwordWasReset = searchParams.get("passwordReset") === "success";
  const returnTo = getSafeLoginReturnPath(rawReturnTo);
  const registerHref = rawReturnTo === returnTo
    ? `/register?returnTo=${encodeURIComponent(returnTo)}`
    : "/register";
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<LoginFormValues>>({});
  const [isLoading, setIsLoading] = useState(false);
  const submitting = useRef(false);
  const ready = useHydrated();

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name } = event.target;
    setError(null);
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || submitting.current) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const input = {
      email: String(formData.get("email") ?? "").trim(),
      password: String(formData.get("password") ?? ""),
    };
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
      const { email, password } = parsed.error.flatten().fieldErrors;
      setFieldErrors({ email: !input.email ? "請輸入 Email" : email?.[0], password: password?.[0] });
      const invalidInput = form.elements.namedItem(email ? "email" : "password");
      if (invalidInput instanceof HTMLElement) invalidInput.focus();
      return;
    }

    submitting.current = true;
    setFieldErrors({});
    setError(null);
    setIsLoading(true);

    try {
      const result = await apiClient<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: parsed.data,
      });

      replaceAuthBoundary(
        result.data.emailVerified ? returnTo : "/verify-email/pending",
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "登入失敗，請稍後再試");
      submitting.current = false;
      setIsLoading(false);
    }
  }

  return (
    <form
      {...rest}
      method="post"
      onSubmit={handleSubmit}
      noValidate
      aria-busy={isLoading || undefined}
      className={cn("flex flex-col gap-6", className)}
    >
      <div className="flex flex-col gap-4">
        {fields.map((field) => (
          <FieldInput
            key={field.id}
            field={{
              ...field,
              disabled: isLoading,
              error: fieldErrors[field.id as keyof LoginFormValues],
            }}
            onChange={handleChange}
          />
        ))}
      </div>

      <FormFeedback error={error} success={passwordWasReset && !error && !Object.values(fieldErrors).some(Boolean) ? "密碼已重設，請使用新密碼登入。" : null} />

      <div className="flex flex-col gap-4">
        <Link href="/forgot-password" className="self-end text-sm text-(--interactive-primary) hover:underline">忘記密碼？</Link>
        <Button
          type="submit"
          variant="primary"
          disabled={!ready || isLoading}
          isLoading={isLoading}
          className="w-full py-2.5 sm:text-base"
        >
          {isLoading ? "登入中..." : "登入"}
        </Button>
        {!ready && <p className="text-sm text-(--text-muted)">登入功能載入中。若按鈕持續無法使用，請啟用 JavaScript 並重新整理。</p>}

        <p className="text-center text-sm text-(--text-muted)">
          還沒有帳號？
          <Link
            href={registerHref}
            className="ml-1 text-(--interactive-primary) underline underline-offset-2"
          >
            前往註冊
          </Link>
        </p>
      </div>
    </form>
  );
};
