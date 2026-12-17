"use client";
import { Turnstile, TurnstileInstance } from "@marsidev/react-turnstile";
import { useId, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { cn } from "@/utils/className";
import { apiClient } from "@/libs/api/client";
import { ApiError } from "@/libs/api/errors";
import { FieldInput, type FieldInputField } from "@/components/FieldInput";
import { FormFeedback } from "@/components/FormFeedback";
import { Button } from "@/components/ui/Button";
import { getSafeReturnPath } from "@/utils/redirect";
import { NEXT_PUBLIC_TURNSTILE_SITE_KEY } from "@/libs/env";
import { registerSchema } from "@/services/auth/auth.schema";

const fields = [
  {
    id: "email",
    label: "Email",
    type: "email",
    required: true,
    autoComplete: "email",
    inputMode: "email",
    placeholder: "請輸入 Email",
  },
  {
    id: "name",
    label: "帳號名稱",
    type: "text",
    required: true,
    autoComplete: "name",
    placeholder: "請輸入您的帳號名稱",
  },
  {
    id: "real_name",
    label: "真實姓名",
    type: "text",
    required: true,
    autoComplete: "given-name",
    placeholder: "請輸入您的真實姓名",
  },
  {
    id: "phone",
    label: "電話",
    type: "tel",
    required: true,
    autoComplete: "tel",
    placeholder: "請輸入您的電話號碼",
  },
  {
    id: "password",
    label: "密碼",
    type: "password",
    required: true,
    autoComplete: "new-password",
    placeholder: "請輸入密碼",
    hint: "8～128 字元，含大小寫英文、數字與符號",
  },
  {
    id: "confirmPassword",
    label: "確認密碼",
    type: "password",
    required: true,
    autoComplete: "new-password",
    placeholder: "請再次輸入密碼",
  },
] as const satisfies readonly FieldInputField[];

type RegisterFieldId = (typeof fields)[number]["id"];

type RegisterFormValues = Record<RegisterFieldId, string> & {
  acceptTerms: boolean;
};

type FieldErrors = Partial<Record<RegisterFieldId | "acceptTerms", string>>;

type RegistrationResult = {
  data: {
    id: string;
    email: string;
    name: string;
    emailVerification: "sent" | "delivery_failed";
  };
};

const INITIAL_VALUES: RegisterFormValues = {
  email: "",
  name: "",
  real_name: "",
  phone: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
};
type RegisterFormProps = Omit<
  React.FormHTMLAttributes<HTMLFormElement>,
  "onSubmit"
>;

export const RegisterForm = ({ className, ...rest }: RegisterFormProps) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawReturnTo = searchParams.get("returnTo");
  const returnTo = getSafeReturnPath(rawReturnTo);
  const loginHref =
    rawReturnTo === returnTo
      ? `/login?returnTo=${encodeURIComponent(returnTo)}`
      : "/login";
  const acceptTermsId = useId();

  const [values, setValues] = useState<RegisterFormValues>(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [registrationResult, setRegistrationResult] = useState<
    RegistrationResult["data"] | null
  >(null);

  const turnstileRef = useRef<TurnstileInstance>(null);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    setValues((prev) => ({ ...prev, [name]: value }));
    setFormError(null);
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  function handleAcceptTermsChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { checked } = event.target;

    setValues((prev) => ({ ...prev, acceptTerms: checked }));
    setFormError(null);
    setFieldErrors((prev) => ({ ...prev, acceptTerms: undefined }));
  }

  function focusFirstInvalidField(errors: FieldErrors) {
    const firstField = [...fields.map(({ id }) => id), "acceptTerms"].find(
      (field) => errors[field as keyof FieldErrors],
    );
    if (firstField) {
      const fieldId = firstField === "acceptTerms" ? acceptTermsId : firstField;
      requestAnimationFrame(() => document.getElementById(fieldId)?.focus());
    }
  }

  function validate(): FieldErrors {
    const result = registerSchema.safeParse(values);
    if (result.success) return {};
    const flattened = result.error.flatten().fieldErrors;
    return Object.fromEntries(
      Object.entries(flattened)
        .filter((entry): entry is [string, string[]] => Boolean(entry[1]?.length))
        .map(([field, messages]) => [field, messages[0]]),
    ) as FieldErrors;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const errors = validate();
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField(errors);
      return;
    }

    if (!turnstileToken) {
      setFormError("請完成安全驗證");
      return;
    }

    setFormError(null);
    setIsLoading(true);

    try {
      const result = await apiClient<RegistrationResult>("/api/auth/register", {
        method: "POST",
        body: {
          name: values.name,
          email: values.email,
          password: values.password,
          confirmPassword: values.confirmPassword,
          acceptTerms: values.acceptTerms,
          turnstileToken,
          real_name: values.real_name,
          phone: values.phone,
        },
      });
      setRegistrationResult(result.data);
    } catch (err) {
      turnstileRef.current?.reset();
      setTurnstileToken("");
      if (err instanceof ApiError && err.errors) {
        const apiFieldErrors = Object.fromEntries(
          Object.entries(err.errors)
            .filter((entry): entry is [string, string[]] => Boolean(entry[1]?.length))
            .map(([field, messages]) => [field, messages[0]]),
        ) as FieldErrors;
        setFieldErrors(apiFieldErrors);
        focusFirstInvalidField(apiFieldErrors);
        setFormError(
          Object.keys(apiFieldErrors).length > 0 ? null : err.message,
        );
      } else {
        setFormError(
          err instanceof ApiError ? err.message : "註冊失敗，請稍後再試",
        );
      }
    } finally {
      setIsLoading(false);
    }
  }

  if (registrationResult) {
    const wasSent = registrationResult.emailVerification === "sent";
    return (
      <section
        role="status"
        aria-live="polite"
        className={cn("flex flex-col gap-5", className)}
      >
        <div className="rounded-xl border border-(--border-default) bg-(--surface-subtle) p-4">
          <h2 className="font-semibold text-(--text-primary)">帳號已建立</h2>
          <p className="mt-2 text-sm leading-6 text-(--text-muted)">
            {wasSent
              ? "我們已將 Email 驗證信寄到你的信箱。請完成驗證，以確保日後能正常收到網站通知。"
              : "帳號已建立，但驗證信暫時無法寄出。請先登入，你可以稍後重新寄送。"}
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          className="w-full"
          onClick={() => router.push(loginHref)}
        >
          前往登入
        </Button>
      </section>
    );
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
              error: fieldErrors[field.id],
            }}
            value={values[field.id]}
            onChange={handleChange}
          />
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={acceptTermsId}
          className="flex items-start gap-2 text-sm text-(--text-primary)"
        >
          <input
            id={acceptTermsId}
            name="acceptTerms"
            type="checkbox"
            checked={values.acceptTerms}
            onChange={handleAcceptTermsChange}
            disabled={isLoading}
            required
            aria-invalid={!!fieldErrors.acceptTerms}
            aria-describedby={
              fieldErrors.acceptTerms ? `${acceptTermsId}-error` : undefined
            }
            className="mt-0.5 size-4 shrink-0 rounded border-(--border-default) accent-(--interactive-primary)"
          />

          <span className="flex flex-wrap items-center gap-1">
            我已閱讀並同意
            <Link
              href="/terms"
              className="text-(--interactive-primary) hover:underline"
            >
              使用條款
            </Link>
            與
            <Link
              href="/privacy"
              className="text-(--interactive-primary) hover:underline"
            >
              隱私權政策
            </Link>
          </span>
        </label>

        {fieldErrors.acceptTerms && (
          <p
            id={`${acceptTermsId}-error`}
            role="alert"
            className="text-xs text-(--status-danger)"
          >
            {fieldErrors.acceptTerms}
          </p>
        )}
      </div>

      <div className="flex justify-center">
        <Turnstile
          ref={turnstileRef}
          siteKey={NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          onSuccess={(token) => {
            setTurnstileToken(token);
          }}
          onExpire={() => {
            setTurnstileToken("");
          }}
          onError={() => {
            setTurnstileToken("");
            setFormError("安全驗證失敗，請重新嘗試");
          }}
        />
      </div>

      <FormFeedback error={formError} />

      <div className="flex flex-col gap-4">
        <Button
          type="submit"
          variant="primary"
          disabled={isLoading || !turnstileToken}
          isLoading={isLoading}
          className="w-full py-2.5 sm:text-base"
        >
          {isLoading ? "建立中..." : "建立帳號"}
        </Button>

        <p className="text-center text-sm text-(--text-muted)">
          已經有帳號？
          <Link
            href={loginHref}
            className="ml-1 text-(--interactive-primary) hover:underline"
          >
            前往登入
          </Link>
        </p>
      </div>
    </form>
  );
};
