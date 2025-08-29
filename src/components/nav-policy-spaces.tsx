"use client";

import { useQuery } from "@tanstack/react-query";
import { FileText, Loader2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getPolicySpaces } from "@/lib/api";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { CreatePolicySpaceDialog } from "@/components/create-policy-space-dialog";

interface NavPolicySpacesProps {
  showCreateDialog: boolean;
  setShowCreateDialog: (show: boolean) => void;
}

export function NavPolicySpaces({
  showCreateDialog,
  setShowCreateDialog,
}: NavPolicySpacesProps) {
  const pathname = usePathname();

  const {
    data: policySpaces,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["policy-spaces"],
    queryFn: () => getPolicySpaces(true), // Only fetch active policy spaces
  });

  return (
    <>
      <SidebarMenu>
        {isLoading && (
          <SidebarMenuItem>
            <SidebarMenuButton>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading...
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}

        {error && (
          <SidebarMenuItem>
            <SidebarMenuButton>
              <FileText className="mr-2 h-4 w-4 text-red-500" />
              Failed to load
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}

        {policySpaces?.map((space) => {
          const isActive = pathname === `/policies/${space.id}`;
          return (
            <SidebarMenuItem key={space.id}>
              <SidebarMenuButton asChild isActive={isActive}>
                <Link href={`/policies/${space.id}`}>
                  <FileText className="mr-2 h-4 w-4" />
                  <span className="truncate">{space.name}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}

        {!isLoading &&
          !error &&
          (!policySpaces || policySpaces.length === 0) && (
            <SidebarMenuItem>
              <SidebarMenuButton>
                <FileText className="mr-2 h-4 w-4 text-muted-foreground" />
                No policy spaces
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
      </SidebarMenu>

      <CreatePolicySpaceDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
      />
    </>
  );
}
