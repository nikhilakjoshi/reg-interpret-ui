"use client";

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createPolicySpace, CreatePolicySpaceRequest } from '@/lib/api';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";

interface CreatePolicySpaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface FormData {
  id: string;
  name: string;
  description: string;
}

export function CreatePolicySpaceDialog({ open, onOpenChange }: CreatePolicySpaceDialogProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  
  const form = useForm<FormData>({
    defaultValues: {
      id: '',
      name: '',
      description: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: CreatePolicySpaceRequest) => createPolicySpace(data),
    onSuccess: (newSpace) => {
      queryClient.invalidateQueries({ queryKey: ['policy-spaces'] });
      onOpenChange(false);
      form.reset();
      router.push(`/policies/${newSpace.id}`);
    },
    onError: (error) => {
      console.error('Failed to create policy space:', error);
    },
  });

  const onSubmit = (data: FormData) => {
    createMutation.mutate({
      ...data,
      created_by: 'current-user', // This would come from auth context in a real app
    });
  };

  const generateId = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  };

  const handleNameChange = (name: string) => {
    form.setValue('name', name);
    if (!form.getValues('id')) {
      form.setValue('id', generateId(name));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create Policy Space</DialogTitle>
          <DialogDescription>
            Create a new policy space to organize your documents and rules.
          </DialogDescription>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              rules={{ required: "Name is required" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="HR Policies"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        handleNameChange(e.target.value);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="id"
              rules={{ 
                required: "ID is required",
                pattern: {
                  value: /^[a-z0-9-]+$/,
                  message: "ID can only contain lowercase letters, numbers, and hyphens"
                }
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ID</FormLabel>
                  <FormControl>
                    <Input placeholder="hr-policies" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="description"
              rules={{ required: "Description is required" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Policy space for human resources related documents and rules"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create Policy Space
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}