import { useState } from "react";
import { useBusiness } from "@/lib/business-context";
import { 
  useListStaff,
  useInviteStaff,
  useUpdateStaff,
  useRemoveStaff,
  getListStaffQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, UserPlus, Shield, UserCog, Mail, ShieldAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

const inviteSchema = z.object({
  email: z.string().email("Invalid email"),
  name: z.string().optional(),
  role: z.enum(['manager', 'cashier', 'kitchen']),
});

export default function Staff() {
  const { activeBusinessId } = useBusiness();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [modalOpen, setModalOpen] = useState(false);

  const { data: staff, isLoading } = useListStaff(activeBusinessId!, {
    query: { enabled: !!activeBusinessId, queryKey: getListStaffQueryKey(activeBusinessId!) }
  });

  const inviteStaff = useInviteStaff();
  const updateStaff = useUpdateStaff();
  const removeStaff = useRemoveStaff();

  const form = useForm<z.infer<typeof inviteSchema>>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", name: "", role: "cashier" },
  });

  const onSubmit = (data: z.infer<typeof inviteSchema>) => {
    inviteStaff.mutate({
      businessId: activeBusinessId!,
      data
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListStaffQueryKey(activeBusinessId!) });
        setModalOpen(false);
        form.reset();
        toast({ title: "Invitation sent" });
      }
    });
  };

  const handleUpdateRole = (staffId: number, role: 'manager'|'cashier'|'kitchen') => {
    updateStaff.mutate({
      businessId: activeBusinessId!,
      staffId,
      data: { role }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListStaffQueryKey(activeBusinessId!) });
        toast({ title: "Role updated" });
      }
    });
  };

  const handleUpdateStatus = (staffId: number, status: 'active'|'inactive') => {
    updateStaff.mutate({
      businessId: activeBusinessId!,
      staffId,
      data: { status }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListStaffQueryKey(activeBusinessId!) });
      }
    });
  };

  const handleRemove = (staffId: number) => {
    if (confirm("Are you sure you want to remove this team member? They will lose access immediately.")) {
      removeStaff.mutate({
        businessId: activeBusinessId!,
        staffId
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListStaffQueryKey(activeBusinessId!) });
          toast({ title: "Staff member removed" });
        }
      });
    }
  };

  return (
    <div className="p-8 h-full flex flex-col animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Staff Management</h1>
          <p className="text-muted-foreground mt-1">Manage team access and roles</p>
        </div>
        <Button onClick={() => setModalOpen(true)} className="gap-2">
          <UserPlus className="h-4 w-4" /> Invite Team Member
        </Button>
      </div>

      <div className="flex-1 overflow-auto bg-card rounded-lg border border-border shadow-sm">
        {isLoading ? (
          <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : staff?.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center p-8">
            <UserCog className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-lg font-medium">No team members</h3>
            <p className="text-muted-foreground mt-1 mb-6">Invite staff to help manage your business.</p>
            <Button onClick={() => setModalOpen(true)}>Invite Staff</Button>
          </div>
        ) : (
          <div className="w-full">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-sm font-medium text-muted-foreground">
                  <th className="p-4 pl-6 font-medium">Team Member</th>
                  <th className="p-4 font-medium">Role</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff?.map(s => (
                  <tr key={s.id} className={`border-b border-border last:border-0 hover:bg-muted/20 transition-colors ${s.status === 'inactive' ? 'opacity-50' : ''}`}>
                    <td className="p-4 pl-6">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center font-bold text-lg">
                          {(s.name || s.email).charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium">{s.name || 'Unnamed'}</p>
                          <p className="text-sm text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3"/>{s.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      {s.role === 'owner' ? (
                        <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                          <ShieldAlert className="h-4 w-4" /> Owner
                        </div>
                      ) : (
                        <Select value={s.role} onValueChange={(val: any) => handleUpdateRole(s.id, val)}>
                          <SelectTrigger className="w-[130px] h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="manager">Manager</SelectItem>
                            <SelectItem value="cashier">Cashier</SelectItem>
                            <SelectItem value="kitchen">Kitchen</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </td>
                    <td className="p-4">
                      <Badge variant="outline" className={
                        s.status === 'active' ? 'bg-green-100 text-green-800 border-green-200' :
                        s.status === 'invited' ? 'bg-yellow-100 text-yellow-800 border-yellow-200' :
                        'bg-gray-100 text-gray-800 border-gray-200'
                      }>
                        {s.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="p-4 pr-6 text-right space-x-2">
                      {s.role !== 'owner' && (
                        <>
                          <Button variant="outline" size="sm" onClick={() => handleUpdateStatus(s.id, s.status === 'active' ? 'inactive' : 'active')}>
                            {s.status === 'active' ? 'Deactivate' : 'Activate'}
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => handleRemove(s.id)}>Remove</Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
            <DialogDescription>Send an email invitation to join TapTapos.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel>Email Address</FormLabel>
                  <FormControl><Input type="email" placeholder="staff@example.com" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Name (Optional)</FormLabel>
                  <FormControl><Input placeholder="John Smith" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="role" render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="manager">Manager (Full access)</SelectItem>
                      <SelectItem value="cashier">Cashier (Orders & payments)</SelectItem>
                      <SelectItem value="kitchen">Kitchen (View orders only)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              <DialogFooter className="pt-4">
                <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={inviteStaff.isPending}>
                  {inviteStaff.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Send Invitation
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
