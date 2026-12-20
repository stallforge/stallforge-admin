"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { API_BASE, api, loadSession, type Session } from "@/lib/api";

export default function SettingsPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [health, setHealth] = useState<string>("—");
  const [openapi, setOpenapi] = useState<string>("—");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [principal, setPrincipal] = useState("clerk");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setSession(loadSession());
    void api<{ status: string }>("/health")
      .then((h) => setHealth(h.status))
      .catch(() => setHealth("unreachable"));
    fetch(`${API_BASE}/openapi.json`)
      .then((r) => setOpenapi(r.ok ? "available" : "missing"))
      .catch(() => setOpenapi("unreachable"));
  }, []);

  async function register(e: FormEvent) {
    e.preventDefault();
    const s = loadSession();
    if (!s) return;
    try {
      await api("/v1/auth/register", {
        method: "POST",
        token: s.token,
        body: JSON.stringify({ email, password, principal }),
      });
      setMsg(`Registered ${email} as ${principal}`);
      setErr(null);
      setEmail("");
      setPassword("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "register failed");
    }
  }

  async function persist() {
    const s = loadSession();
    if (!s) return;
    try {
      await api("/v1/admin/persist", { method: "POST", token: s.token });
      setMsg("Persist requested");
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "persist failed");
    }
  }

  return (
    <AppShell title="Settings" subtitle="API connection, users, persistence">
      <PageBody>
        <Notice err={err} msg={msg} />
        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Kernel connection</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">API base</dt>
                  <dd className="font-mono text-xs">{API_BASE}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Health</dt>
                  <dd>{health}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">OpenAPI</dt>
                  <dd>{openapi}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Signed in as</dt>
                  <dd>
                    {session?.email} ({session?.principal})
                  </dd>
                </div>
              </dl>
            </CardContent>
            <CardFooter>
              <Button type="button" variant="outline" onClick={() => void persist()}>
                Force SQLite persist
              </Button>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Register user</CardTitle>
              <CardDescription>
                Owner-only. Maps email to RBAC principal (`owner` / `clerk`).
              </CardDescription>
            </CardHeader>
            <form onSubmit={register}>
              <CardContent>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="reg-email">Email</FieldLabel>
                    <Input
                      id="reg-email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      type="email"
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="reg-password">Password</FieldLabel>
                    <Input
                      id="reg-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      type="password"
                      minLength={8}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Principal</FieldLabel>
                    <Select value={principal} onValueChange={setPrincipal}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="clerk">clerk</SelectItem>
                          <SelectItem value="owner">owner</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </FieldGroup>
              </CardContent>
              <CardFooter>
                <Button type="submit">Create user</Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      </PageBody>
    </AppShell>
  );
}
