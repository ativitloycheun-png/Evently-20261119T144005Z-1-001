"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/components/client-api";
import { Alert } from "@/components/ui";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      await api("/api/auth/login", {
        body: { email, password },
      });

      router.replace("/admin");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
      );
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="mb-m">
          <Alert kind="error">{error}</Alert>
        </div>
      )}

      <div className="form-row">
        <label htmlFor="email">อีเมล</label>
        <input
          id="email"
          className="field"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>

      <div className="form-row">
        <label htmlFor="password">รหัสผ่าน</label>
        <input
          id="password"
          className="field"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      <button
        className="primary-btn"
        style={{ width: "100%", minHeight: 46, padding: 13 }}
        disabled={busy || !email || !password}
        type="submit"
      >
        {busy && <span className="spinner" aria-hidden="true" />}
        เข้าสู่ระบบ
      </button>
    </form>
  );
}
