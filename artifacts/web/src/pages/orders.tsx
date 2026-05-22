import { useState } from "react";
import { useBusiness } from "@/lib/business-context";
import { 
  useListOrders, 
  useUpdateOrder,
  useCreatePayment,
  useGetOrder,
  getListOrdersQueryKey,
  getGetOrderQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Filter, Receipt, CreditCard, Banknote, DollarSign, Clock, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed' | 'cancelled';

export default function Orders() {
  const { activeBusinessId } = useBusiness();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<string>("all");
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash'|'card'|'gcash'|'maya'>('cash');
  const [amountTendered, setAmountTendered] = useState<string>("");

  const statusFilter = activeTab === "all" ? undefined : activeTab as OrderStatus;

  const { data: orders, isLoading } = useListOrders(
    activeBusinessId!, 
    { status: statusFilter as any }, 
    {
      query: { enabled: !!activeBusinessId, queryKey: [...getListOrdersQueryKey(activeBusinessId!), statusFilter] }
    }
  );

  const { data: selectedOrder, isLoading: loadingOrder } = useGetOrder(
    activeBusinessId!,
    selectedOrderId!,
    { query: { enabled: !!activeBusinessId && !!selectedOrderId, queryKey: getGetOrderQueryKey(activeBusinessId!, selectedOrderId!) } }
  );

  const updateOrder = useUpdateOrder();
  const createPayment = useCreatePayment();

  const handleUpdateStatus = (id: number, newStatus: OrderStatus) => {
    updateOrder.mutate({
      businessId: activeBusinessId!,
      orderId: id,
      data: { status: newStatus as any }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey(activeBusinessId!) });
        if (selectedOrderId === id) {
          queryClient.invalidateQueries({ queryKey: getGetOrderQueryKey(activeBusinessId!, id) });
        }
        toast({ title: "Order updated", description: `Status changed to ${newStatus}` });
      }
    });
  };

  const handleProcessPayment = () => {
    if (!selectedOrder) return;
    
    const amount = selectedOrder.total;
    const tendered = amountTendered ? parseFloat(amountTendered) : amount;
    
    if (tendered < amount) {
      toast({ title: "Invalid amount", description: "Amount tendered must be at least the total amount.", variant: "destructive" });
      return;
    }

    createPayment.mutate({
      businessId: activeBusinessId!,
      orderId: selectedOrder.id,
      data: {
        amount,
        method: paymentMethod as any,
        amountTendered: paymentMethod === 'cash' ? tendered : undefined
      }
    }, {
      onSuccess: () => {
        setPaymentModalOpen(false);
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey(activeBusinessId!) });
        queryClient.invalidateQueries({ queryKey: getGetOrderQueryKey(activeBusinessId!, selectedOrder.id) });
        toast({ title: "Payment successful", description: `Processed $${amount.toFixed(2)} via ${paymentMethod}` });
      }
    });
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200';
      case 'preparing': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200';
      case 'ready': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-green-200';
      case 'completed': return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border-gray-200';
      case 'cancelled': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border-gray-200';
    }
  };

  return (
    <div className="flex h-full animate-in fade-in duration-500">
      <div className="flex-1 flex flex-col min-w-0 border-r border-border">
        <div className="p-6 border-b border-border bg-card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
              <p className="text-muted-foreground mt-1">Manage and track customer orders</p>
            </div>
            <div className="flex gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search orders..." className="pl-9 w-[250px]" />
              </div>
              <Button variant="outline"><Filter className="h-4 w-4 mr-2" /> Filter</Button>
            </div>
          </div>
          
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="preparing">Preparing</TabsTrigger>
              <TabsTrigger value="ready">Ready</TabsTrigger>
              <TabsTrigger value="completed">Completed</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex-1 overflow-auto p-6 bg-muted/20">
          {isLoading ? (
            <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : orders?.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-8">
              <Receipt className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
              <h3 className="text-lg font-medium">No orders found</h3>
              <p className="text-muted-foreground mt-2 max-w-sm">There are no orders matching your current filters.</p>
            </div>
          ) : (
            <div className="grid gap-4 auto-rows-max">
              {orders?.map((order, i) => (
                <Card 
                  key={order.id} 
                  className={`cursor-pointer hover:border-primary transition-all duration-200 ${selectedOrderId === order.id ? 'border-primary ring-1 ring-primary/20' : ''}`}
                  onClick={() => setSelectedOrderId(order.id)}
                  style={{ animationDelay: `${i * 50}ms` }}
                >
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                        #{order.id}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{order.customerName || "Walk-in Customer"}</p>
                          <Badge variant="outline" className={getStatusColor(order.status)}>
                            {order.status}
                          </Badge>
                          {order.paymentStatus === 'paid' && <Badge variant="secondary" className="bg-green-100 text-green-800 border-none">Paid</Badge>}
                        </div>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                          <span className="flex items-center"><Clock className="h-3 w-3 mr-1"/> {format(new Date(order.createdAt), 'h:mm a')}</span>
                          <span>•</span>
                          <span className="capitalize">{order.orderType.replace('_', ' ')}</span>
                          {order.tableName && <><span>•</span><span>{order.tableName}</span></>}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold">${order.total.toFixed(2)}</p>
                      <p className="text-sm text-muted-foreground">{order.items?.length || 0} items</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detail View */}
      <div className="w-[450px] flex flex-col bg-card">
        {selectedOrderId ? (
          loadingOrder ? (
            <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : selectedOrder ? (
            <>
              <div className="p-6 border-b border-border flex items-center justify-between bg-muted/10">
                <div>
                  <h2 className="text-2xl font-bold">Order #{selectedOrder.id}</h2>
                  <p className="text-muted-foreground">{format(new Date(selectedOrder.createdAt), 'MMM d, yyyy • h:mm a')}</p>
                </div>
                <Badge className={getStatusColor(selectedOrder.status)} variant="outline">
                  {selectedOrder.status.toUpperCase()}
                </Badge>
              </div>

              <div className="flex-1 overflow-auto p-6 space-y-6">
                <div>
                  <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3">Order Details</h3>
                  <div className="space-y-4">
                    {selectedOrder.items?.map(item => (
                      <div key={item.id} className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">{item.quantity}x {item.productName}</p>
                          {item.notes && <p className="text-sm text-muted-foreground mt-1">Note: {item.notes}</p>}
                        </div>
                        <p className="font-medium">${item.subtotal.toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-border pt-6">
                  <div className="space-y-2">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span>${(selectedOrder.subtotal || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Tax</span>
                      <span>${(selectedOrder.tax || 0).toFixed(2)}</span>
                    </div>
                    {selectedOrder.discount && selectedOrder.discount > 0 && (
                      <div className="flex justify-between text-green-600">
                        <span>Discount</span>
                        <span>-${selectedOrder.discount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-xl pt-2 border-t border-border">
                      <span>Total</span>
                      <span>${selectedOrder.total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {selectedOrder.notes && (
                  <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-900/50 p-3 rounded-md text-sm">
                    <strong>Customer Note:</strong> {selectedOrder.notes}
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-border bg-muted/10 space-y-3">
                {selectedOrder.paymentStatus === 'unpaid' ? (
                  <Button 
                    className="w-full text-lg h-14 font-bold" 
                    onClick={() => setPaymentModalOpen(true)}
                  >
                    <DollarSign className="mr-2 h-5 w-5" /> Collect Payment
                  </Button>
                ) : (
                  <div className="flex items-center justify-center p-3 bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400 rounded-md border border-green-200 dark:border-green-900/50 font-medium">
                    <CheckCircle2 className="h-5 w-5 mr-2" />
                    Paid via {selectedOrder.paymentMethod}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {selectedOrder.status === 'pending' && (
                    <Button variant="outline" onClick={() => handleUpdateStatus(selectedOrder.id, 'preparing')} disabled={updateOrder.isPending}>
                      Start Preparing
                    </Button>
                  )}
                  {selectedOrder.status === 'preparing' && (
                    <Button variant="outline" onClick={() => handleUpdateStatus(selectedOrder.id, 'ready')} disabled={updateOrder.isPending}>
                      Mark Ready
                    </Button>
                  )}
                  {(selectedOrder.status === 'ready' || selectedOrder.status === 'pending') && (
                    <Button variant="default" onClick={() => handleUpdateStatus(selectedOrder.id, 'completed')} disabled={updateOrder.isPending}>
                      Complete Order
                    </Button>
                  )}
                  {selectedOrder.status !== 'completed' && selectedOrder.status !== 'cancelled' && (
                    <Button variant="destructive" onClick={() => handleUpdateStatus(selectedOrder.id, 'cancelled')} disabled={updateOrder.isPending}>
                      Cancel Order
                    </Button>
                  )}
                </div>
              </div>
            </>
          ) : null
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-muted/10">
            <Receipt className="h-16 w-16 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-xl font-medium">Select an order</h3>
            <p className="text-muted-foreground mt-2 max-w-[250px]">Click on an order from the list to view its details and process payment.</p>
          </div>
        )}
      </div>

      {/* Payment Modal */}
      <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Process Payment</DialogTitle>
            <DialogDescription>
              Collect payment for Order #{selectedOrder?.id}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-6 py-4">
            <div className="flex flex-col items-center justify-center p-6 bg-muted/30 rounded-lg">
              <span className="text-sm text-muted-foreground mb-1">Amount Due</span>
              <span className="text-4xl font-bold">${selectedOrder?.total.toFixed(2)}</span>
            </div>

            <div className="space-y-3">
              <Label>Payment Method</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button 
                  type="button" 
                  variant={paymentMethod === 'cash' ? 'default' : 'outline'} 
                  className={`h-16 flex flex-col items-center justify-center gap-1 ${paymentMethod === 'cash' ? 'border-primary' : ''}`}
                  onClick={() => setPaymentMethod('cash')}
                >
                  <Banknote className="h-5 w-5" />
                  <span>Cash</span>
                </Button>
                <Button 
                  type="button" 
                  variant={paymentMethod === 'card' ? 'default' : 'outline'} 
                  className={`h-16 flex flex-col items-center justify-center gap-1 ${paymentMethod === 'card' ? 'border-primary' : ''}`}
                  onClick={() => setPaymentMethod('card')}
                >
                  <CreditCard className="h-5 w-5" />
                  <span>Card</span>
                </Button>
                <Button 
                  type="button" 
                  variant={paymentMethod === 'gcash' ? 'default' : 'outline'} 
                  className={`h-16 flex flex-col items-center justify-center gap-1 ${paymentMethod === 'gcash' ? 'border-primary' : ''}`}
                  onClick={() => setPaymentMethod('gcash')}
                >
                  <div className="font-bold text-sm">GCash</div>
                </Button>
                <Button 
                  type="button" 
                  variant={paymentMethod === 'maya' ? 'default' : 'outline'} 
                  className={`h-16 flex flex-col items-center justify-center gap-1 ${paymentMethod === 'maya' ? 'border-primary' : ''}`}
                  onClick={() => setPaymentMethod('maya')}
                >
                  <div className="font-bold text-sm">Maya</div>
                </Button>
              </div>
            </div>

            {paymentMethod === 'cash' && (
              <div className="space-y-3">
                <Label htmlFor="tendered">Amount Tendered</Label>
                <Input 
                  id="tendered" 
                  type="number" 
                  placeholder={selectedOrder?.total.toString()} 
                  value={amountTendered}
                  onChange={(e) => setAmountTendered(e.target.value)}
                  className="text-lg h-12"
                />
                {amountTendered && parseFloat(amountTendered) > (selectedOrder?.total || 0) && (
                  <div className="flex justify-between text-sm pt-2 text-primary font-medium">
                    <span>Change:</span>
                    <span>${(parseFloat(amountTendered) - (selectedOrder?.total || 0)).toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentModalOpen(false)}>Cancel</Button>
            <Button onClick={handleProcessPayment} disabled={createPayment.isPending}>
              {createPayment.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
