import { useState } from "react";
import { useBusiness } from "@/lib/business-context";
import { 
  useListTables,
  useCreateTable,
  useUpdateTable,
  useDeleteTable,
  getListTablesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, Users, Utensils } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

const tableSchema = z.object({
  name: z.string().min(1, "Name is required"),
  capacity: z.coerce.number().min(1).optional(),
});

type TableFormValues = z.infer<typeof tableSchema>;

export default function Tables() {
  const { activeBusinessId } = useBusiness();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<any>(null);

  const { data: tables, isLoading } = useListTables(activeBusinessId!, {
    query: { enabled: !!activeBusinessId, queryKey: getListTablesQueryKey(activeBusinessId!) }
  });

  const createTable = useCreateTable();
  const updateTable = useUpdateTable();
  const deleteTable = useDeleteTable();

  const form = useForm<TableFormValues>({
    resolver: zodResolver(tableSchema),
    defaultValues: { name: "", capacity: 4 },
  });

  const openNewTableModal = () => {
    setEditingTable(null);
    form.reset({ name: "", capacity: 4 });
    setModalOpen(true);
  };

  const openEditTableModal = (table: any) => {
    setEditingTable(table);
    form.reset({ name: table.name, capacity: table.capacity || 4 });
    setModalOpen(true);
  };

  const onSubmit = (data: TableFormValues) => {
    if (editingTable) {
      updateTable.mutate({
        businessId: activeBusinessId!,
        tableId: editingTable.id,
        data
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTablesQueryKey(activeBusinessId!) });
          setModalOpen(false);
          toast({ title: "Table updated" });
        }
      });
    } else {
      createTable.mutate({
        businessId: activeBusinessId!,
        data
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTablesQueryKey(activeBusinessId!) });
          setModalOpen(false);
          toast({ title: "Table created" });
        }
      });
    }
  };

  const handleStatusChange = (id: number, status: 'available'|'occupied'|'reserved') => {
    updateTable.mutate({
      businessId: activeBusinessId!,
      tableId: id,
      data: { status }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTablesQueryKey(activeBusinessId!) });
      }
    });
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'available': return 'bg-green-100 text-green-800 border-green-200';
      case 'occupied': return 'bg-red-100 text-red-800 border-red-200';
      case 'reserved': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <div className="p-8 h-full flex flex-col animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tables & Layout</h1>
          <p className="text-muted-foreground mt-1">Manage dining areas and table status</p>
        </div>
        <Button onClick={openNewTableModal} className="gap-2">
          <Plus className="h-4 w-4" /> Add Table
        </Button>
      </div>

      <div className="flex-1 overflow-auto bg-muted/10 p-6 rounded-lg border border-border">
        {isLoading ? (
          <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : tables?.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <Utensils className="h-16 w-16 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-xl font-medium">No tables setup</h3>
            <p className="text-muted-foreground mt-2 mb-6">Create your first table to manage dining orders.</p>
            <Button onClick={openNewTableModal}>Add Table</Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
            {tables?.map(t => (
              <Card 
                key={t.id} 
                className={`relative overflow-hidden cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md border-2 ${t.status === 'occupied' ? 'border-red-200 shadow-sm' : t.status === 'reserved' ? 'border-yellow-200' : 'border-transparent'}`}
                onClick={() => openEditTableModal(t)}
              >
                <div className={`h-2 w-full ${t.status === 'available' ? 'bg-green-500' : t.status === 'occupied' ? 'bg-red-500' : 'bg-yellow-500'}`} />
                <CardContent className="p-6 flex flex-col items-center text-center">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-3 text-2xl font-bold text-foreground">
                    {t.name}
                  </div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground mb-3">
                    <Users className="h-4 w-4" /> <span>{t.capacity || '?'} seats</span>
                  </div>
                  
                  <div className="mt-auto pt-2 w-full flex flex-col gap-2" onClick={e => e.stopPropagation()}>
                    <Select value={t.status} onValueChange={(val: any) => handleStatusChange(t.id, val)}>
                      <SelectTrigger className={`h-8 text-xs font-semibold ${getStatusColor(t.status)}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="available">Available</SelectItem>
                        <SelectItem value="occupied">Occupied</SelectItem>
                        <SelectItem value="reserved">Reserved</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>{editingTable ? "Edit Table" : "Add New Table"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Table Name/Number</FormLabel>
                  <FormControl><Input placeholder="E.g. T1, Balcony-1" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              <FormField control={form.control} name="capacity" render={({ field }) => (
                <FormItem>
                  <FormLabel>Seating Capacity</FormLabel>
                  <FormControl><Input type="number" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <DialogFooter className="pt-4 flex justify-between sm:justify-between">
                {editingTable ? (
                  <Button type="button" variant="destructive" onClick={() => {
                    if(confirm("Delete this table?")) {
                      deleteTable.mutate({ businessId: activeBusinessId!, tableId: editingTable.id }, {
                        onSuccess: () => {
                          queryClient.invalidateQueries({ queryKey: getListTablesQueryKey(activeBusinessId!) });
                          setModalOpen(false);
                        }
                      });
                    }
                  }}>Delete</Button>
                ) : <div />}
                <div className="flex gap-2">
                  <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={createTable.isPending || updateTable.isPending}>
                    {(createTable.isPending || updateTable.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save
                  </Button>
                </div>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
