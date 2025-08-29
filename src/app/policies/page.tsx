"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { FileText, Plus, Calendar, Loader2 } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SidebarTrigger } from "@/components/ui/sidebar";
import Link from "next/link";
import { useQuery } from '@tanstack/react-query';
import { getPolicySpaces, PolicySpace } from '@/lib/api';
import { useState } from 'react';
import { CreatePolicySpaceDialog } from "@/components/create-policy-space-dialog";

export default function PoliciesPage() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  
  const { data: policySpaces, isLoading, error } = useQuery({
    queryKey: ['policy-spaces'],
    queryFn: () => getPolicySpaces(true), // Only fetch active policy spaces
  });

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2">
        <div className="flex items-center gap-2 px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4"
          />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden md:block">
                <BreadcrumbLink href="/">
                  Dashboard
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>Policy Management</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Policy Spaces</h1>
            <p className="text-muted-foreground mt-2">
              Manage your policy spaces and their associated documents and rules
            </p>
          </div>
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Create New Policy Space
          </Button>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <span className="ml-2 text-muted-foreground">Loading policy spaces...</span>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center py-12">
            <FileText className="h-16 w-16 text-red-500/50 mb-4" />
            <h3 className="text-lg font-medium mb-2 text-red-600">Failed to load policy spaces</h3>
            <p className="text-muted-foreground text-center max-w-sm">
              There was an error loading your policy spaces. Please try again.
            </p>
          </div>
        )}

        {!isLoading && !error && policySpaces && policySpaces.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {policySpaces.map((space) => (
              <Link key={space.id} href={`/policies/${space.id}`}>
                <Card className="cursor-pointer hover:shadow-md transition-shadow">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      {space.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">
                      {space.description}
                    </p>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Created by</span>
                        <span className="font-medium">{space.created_by}</span>
                      </div>
                      <Separator className="my-2" />
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        Created {new Date(space.created_at).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        Updated {new Date(space.updated_at).toLocaleDateString()}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}

        {!isLoading && !error && (!policySpaces || policySpaces.length === 0) && (
          <div className="flex flex-col items-center justify-center py-12">
            <FileText className="h-16 w-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No policy spaces yet</h3>
            <p className="text-muted-foreground text-center max-w-sm mb-4">
              Create your first policy space to start organizing your documents and generating AI-powered rules.
            </p>
            <Button onClick={() => setShowCreateDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create New Policy Space
            </Button>
          </div>
        )}
      </div>
      
      <CreatePolicySpaceDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
      />
    </>
  );
}