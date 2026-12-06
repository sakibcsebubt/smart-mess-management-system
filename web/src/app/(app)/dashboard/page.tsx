"use client";

import { useMe } from "@/components/providers";
import { MemberHome } from "./member-home";
import { OwnerHome } from "./owner-home";

export default function DashboardPage() {
  return useMe().data?.role === "Owner" ? <OwnerHome /> : <MemberHome />;
}
