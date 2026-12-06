"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/inputs";
import { useMembers } from "@/components/providers";
import { Badge, Button, Card, Empty, Loaded, PageHeader } from "@/components/ui";
import { date } from "@/lib/format";
import { MemberForm } from "./member-form";

export default function MembersPage() {
  const members = useMembers();
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  return (
    <>
      <PageHeader title="Members"><Button onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />Add member</Button></PageHeader>
      {adding && <MemberForm onClose={() => setAdding(false)} />}
      <Loaded query={members}>
        {(all) => {
          const list = all.filter((m) => `${m.fullName} ${m.phone} ${m.username}`.toLowerCase().includes(search.trim().toLowerCase()));
          return (
            <Card title={`${all.filter((m) => m.isActive).length} active`} flush
              action={all.length > 5 && <input type="search" className="control h-9 max-w-56" placeholder="Search name or phone" aria-label="Search members" value={search} onChange={(e) => setSearch(e.target.value)} />}>
              {list.length === 0 ? <Empty title={all.length ? "Nobody matches" : "No members yet"}>{!all.length && "Add everyone who lives here, including yourself."}</Empty> : (
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>Name</th><th>Phone</th><th>Username</th><th>Joined</th><th>Status</th></tr></thead>
                    <tbody>
                      {list.map((m) => (
                        <tr key={m.id}>
                          <td><Link href={`/members/${m.id}`} className="flex items-center gap-3 font-medium hover:underline"><Avatar name={m.fullName} photoId={m.photoId} />{m.fullName}</Link></td>
                          <td className="whitespace-nowrap">{m.phone}</td><td>{m.username}</td><td className="whitespace-nowrap">{date(m.joiningDate)}</td>
                          <td>{m.isActive ? <Badge tone="good">{m.isOwner ? "Owner" : "Active"}</Badge> : <Badge>Left {m.leavingDate && date(m.leavingDate)}</Badge>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          );
        }}
      </Loaded>
    </>
  );
}
