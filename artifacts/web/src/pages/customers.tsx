import { useState } from "react";
import { useBusiness } from "@/lib/business-context";
import { 
  useListCustomers, 
  useCreateCustomer,
  getListCustomersQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, Search, User, Mail, Phone, ShoppingBag } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { format } from "date-fns";

const customerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional(),
});

export default function Customers() {
  const { activeBusinessId } = useBusiness();
  const queryClient = useQueryClient();
  
  const [searchQuery, setSearchQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const { data: customers, isLoading } = useListCustomers(
    activeBusinessId!, 
    { search: searchQuery || undefined },
    { query: { enabled: !!activeBusinessId, queryKey: [...getListCustomersQueryKey(activeBusinessId!), searchQuery] } }
  );

  const createCustomer = useCreateCustomer();

  const form = useForm<z.infer<typeof customerSchema>>({
    resolver: zodResolver(customerSchema),
    defaultValues: { name: "", email: "", phone: "" },
  });

  const onSubmit = (data: z.infer<typeof customerSchema>) => {
    createCustomer.mutate({
      businessId: activeBusinessId!,
      data: {
        name: data.name,
        email: data.email || undefined,
        phone: data.phone || undefined
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCustomersQueryKey(activeBusinessId!) });
        setModalOpen(false);
        form.reset();
      }
    });
  };

  return (
    <div className="p-8 h-full flex flex-col animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Customers</h1>
          <p className="text-muted-foreground mt-1">Manage customer database and view order history</p>
        </div>
        <Button onClick={() => setModalOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add Customer
        </Button>
      </div>

      <div className="mb-6 relative w-full max-w-md">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Search customers by name or email..." 
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="flex-1 overflow-auto bg-card rounded-lg border border-border shadow-sm">
        {isLoading ? (
          <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : customers?.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center p-8">
            <User className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-lg font-medium">No customers found</h3>
            {searchQuery ? (
              <p className="text-muted-foreground mt-1">Try adjusting your search query.</p>
            ) : (
              <p className="text-muted-foreground mt-1">Add your first customer to get started.</p>
            )}
          </div>
        ) : (
          <div className="w-full">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-sm font-medium text-muted-foreground">
                  <th className="p-4 pl-6 font-medium">Customer Name</th>
                  <th className="p-4 font-medium hidden sm:table-cell">Contact Info</th>
                  <th className="p-4 font-medium text-right">Orders</th>
                  <th className="p-4 font-medium text-right pr-6">Total Spent</th>
                </tr>
              </thead>
              <tbody>
                {customers?.map(c => (
                  <tr key={c.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="p-4 pl-6 font-medium flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                        {c.name.charAt(0).toUpperCase()}
                      </div>
                      {c.name}
                    </td>
                    <td className="p-4 text-sm text-muted-foreground hidden sm:table-cell">
                      {c.email && <div className="flex items-center gap-2 mb-1"><Mail className="h-3 w-3" /> {c.email}</div>}
                      {c.phone && <div className="flex items-center gap-2"><Phone className="h-3 w-3" /> {c.phone}</div>}
                      {!c.email && !c.phone && <span className="italic opacity-50">No contact info</span>}
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold">
                        <ShoppingBag className="h-3 w-3" /> {c.totalOrders}
                      </div>
                    </td>
                    <td className="p-4 pr-6 text-right font-bold text-primary">
                      ${c.totalSpent.toFixed(2)}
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
            <DialogTitle>Add Customer</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl><Input placeholder="Jane Doe" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel>Email (Optional)</FormLabel>
                  <FormControl><Input type="email" placeholder="jane@example.com" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number (Optional)</FormLabel>
                  <FormControl><Input placeholder="+1 555 123 4567" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <DialogFooter className="pt-4">
                <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createCustomer.isPending}>
                  {createCustomer.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Add Customer
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
