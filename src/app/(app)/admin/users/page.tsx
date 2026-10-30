import type { Metadata } from "next";
import Link from "next/link";
import { linkParent, setUserRole, toggleUserActive, unlinkParent } from "@/actions/admin";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { ActionForm, SubmitButton } from "@/components/form";
import { Avatar, Badge, Button, Card, Input, PageHeader, Select, Table } from "@/components/ui";
import { SearchIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Users" };

const ROLES = ["STUDENT", "INSTRUCTOR", "PARENT", "ADMIN"] as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const admin = await requireUserPage(["ADMIN"]);
  const { t, fmt } = await getI18n();
  const { q = "", role = "" } = await searchParams;
  const [users, counts] = await Promise.all([
    prisma.user.findMany({
      where: {
        ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {}),
        ...(ROLES.includes(role as (typeof ROLES)[number]) ? { role: role as (typeof ROLES)[number] } : {}),
      },
      include: { _count: { select: { enrollments: true, teaching: true } }, children: { include: { student: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.user.groupBy({ by: ["role"], _count: true }),
  ]);
  const countOf = (r: string) => counts.find((c) => c.role === r)?._count ?? 0;

  return (
    <>
      <PageHeader title={t("nav.users")} description={t("users.subtitle")} />
      <div className="mb-4 flex flex-wrap gap-2">
        {["", ...ROLES].map((r) => (
          <Link key={r} href={{ pathname: "/admin/users", query: { ...(q ? { q } : {}), ...(r ? { role: r } : {}) } }} className={`rounded-full px-4 py-2 text-sm font-semibold ${role === r ? "bg-ink text-page" : "bg-card text-muted ring-1 ring-line"}`}>
            {r ? t(`role.${r}` as MessageKey) : t("common.all")} {r && <span className="opacity-60">{countOf(r)}</span>}
          </Link>
        ))}
      </div>
      <form className="relative mb-4 max-w-sm">
        {role && <input type="hidden" name="role" value={role} />}
        <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <Input name="q" defaultValue={q} placeholder={t("users.search")} className="ps-10" aria-label={t("users.search")} />
      </form>
      <Card className="overflow-hidden">
        <Table className="min-w-[860px]">
          <thead>
            <tr>
              <th>{t("users.user")}</th>
              <th>{t("users.role")}</th>
              <th>{t("users.activity")}</th>
              <th>{t("users.joined")}</th>
              <th>{t("grades.status")}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === admin.id;
              return (
                <tr key={u.id} className={u.isActive ? undefined : "opacity-60"}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold">{u.name}{self && <span className="ms-1 text-xs text-faint">({t("users.you")})</span>}</div>
                        <div className="text-xs text-muted">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <form action={setUserRole} className="flex gap-1">
                      <input type="hidden" name="userId" value={u.id} />
                      <Select name="role" defaultValue={u.role} disabled={self} className="h-9 w-34 py-0 text-xs" aria-label={t("users.role")}>
                        {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}` as MessageKey)}</option>)}
                      </Select>
                      {!self && <Button variant="ghost" size="sm">{t("common.save")}</Button>}
                    </form>
                  </td>
                  <td className="text-muted">
                    {u.role === "PARENT" ? (
                      <div className="space-y-1.5">
                        {u.children.map((c) => (
                          <form key={c.id} action={unlinkParent} className="flex items-center gap-1">
                            <input type="hidden" name="linkId" value={c.id} />
                            <Badge tone="butter">{c.student.name} · {c.relation}</Badge>
                            <button className="text-xs text-faint hover:text-peach-ink" aria-label={t("users.unlink")}>×</button>
                          </form>
                        ))}
                        <details>
                          <summary className="cursor-pointer text-xs font-bold text-mint-ink">+ {t("users.linkChild")}</summary>
                          <ActionForm action={linkParent} className="mt-2 flex flex-wrap gap-1.5" resetOnSuccess>
                            <input type="hidden" name="parentId" value={u.id} />
                            <Input name="studentEmail" type="email" placeholder={t("users.childEmail")} className="h-9 w-44 text-xs" required dir="ltr" />
                            <Input name="relation" defaultValue="Parent" className="h-9 w-24 text-xs" required />
                            <SubmitButton size="sm">{t("users.link")}</SubmitButton>
                          </ActionForm>
                        </details>
                      </div>
                    ) : (
                      <>
                        {t("users.enrolledN", { n: u._count.enrollments })}
                        {u._count.teaching > 0 && ` · ${t("users.teachingN", { n: u._count.teaching })}`}
                      </>
                    )}
                  </td>
                  <td className="text-muted">{fmt.date(u.createdAt)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <Badge tone={u.isActive ? "mint" : "peach"}>{u.isActive ? t("users.active") : t("users.inactive")}</Badge>
                      {!self && (
                        <form action={toggleUserActive}>
                          <input type="hidden" name="userId" value={u.id} />
                          <Button variant="ghost" size="sm">{u.isActive ? t("users.deactivate") : t("users.reactivate")}</Button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
